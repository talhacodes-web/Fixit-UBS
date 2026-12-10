const Complaint = require('../models/complaint.model')
const User = require('../models/user.model')
const Department = require('../models/department.model')
const mongoose = require('mongoose')
const Subcategory = require('../models/subcategory.model')
const { getTeamForCategory } = require('../constants/complaintCategories')
const {
  getActiveAdminIds,
  getRecipientNotificationSummary,
  insertNotificationBatch,
} = require('./notification.service')
const createHttpError = require('../utils/httpError.util')

const complaintStatuses = Object.freeze([
  'Pending',
  'In Progress',
  'Resolved',
  'Rejected',
])

async function createStudentComplaint(student, input) {
  let subcategory
  let department
  let supervisor
  let team = null
  if (input.subcategoryId) {
    subcategory = await Subcategory.findOne({
      _id: input.subcategoryId,
      isActive: true,
    }).populate('department', '_id name code isActive supervisor legacyTeamId')
    if (!subcategory) {
      throw createHttpError(404, 'Active subcategory was not found.')
    }
    department = subcategory.department
    if (!department || !department.isActive) {
      throw createHttpError(503, 'The subcategory department is inactive or unavailable.')
    }
    supervisor = await User.findOne({
      _id: department.supervisor,
      role: 'Supervisor',
      department: department._id,
      isActive: true,
    }).select('_id name teamId department isActive')
    if (!supervisor) {
      throw createHttpError(
        503,
        `No active Supervisor is available for the ${department.name} department.`,
      )
    }
  } else {
    team = getTeamForCategory(input.category)
    if (!team) {
      throw createHttpError(400, 'Select a valid department subcategory.')
    }
    if (mongoose.connection.readyState === 1) {
      department = await Department.findOne({
        legacyTeamId: team.id,
        isActive: true,
      }).populate('supervisor', '_id name teamId department isActive')
    }
    if (department) {
      supervisor = department.supervisor
    } else {
      supervisor = await User.findOne({
        role: 'Supervisor',
        teamId: team.id,
        isActive: true,
      }).select('_id name teamId')
    }
    if (!supervisor) {
      throw createHttpError(503, `No active Supervisor is available for the ${team.name}.`)
    }
  }

  const departmentId = department?._id
  const departmentName = department?.name || team?.name || 'department'

  const complaint = new Complaint({
    title: subcategory ? subcategory.name : input.title,
    description: input.description,
    ...(team ? { category: input.category } : {}),
    submittedBy: student._id,
    department: departmentId,
    subcategory: subcategory?._id,
    assignedSupervisor: supervisor._id,
    status: 'Pending',
    priority: input.priority,
    location: input.location,
    attachments: input.attachments || [],
    assignmentHistory: [
      {
        newSupervisor: supervisor._id,
        changedBy: student._id,
        note: `Automatically routed to the ${departmentName} Supervisor.`,
      },
    ],
    statusHistory: [
      {
        newStatus: 'Pending',
        updatedBy: student._id,
        note: 'Complaint submitted.',
      },
    ],
  })

  await complaint.save()

  try {
    const adminIds = await getActiveAdminIds()
    await insertNotificationBatch([
      {
        recipient: supervisor._id,
        title: 'New department complaint',
        message: `${complaint.title} was routed to the ${departmentName} department.`,
        relatedComplaint: complaint._id,
      },
      ...adminIds.map((adminId) => ({
        recipient: adminId,
        title: 'New complaint submitted',
        message: `${complaint.title} was submitted and assigned to the ${departmentName} department.`,
        relatedComplaint: complaint._id,
      })),
    ])
  } catch (error) {
    try {
      await Complaint.deleteOne({ _id: complaint._id })
    } catch (rollbackError) {
      error.rollbackError = rollbackError
    }
    throw error
  }

  await complaint.populate('assignedSupervisor', 'name email teamId')
  return complaint
}

function getStudentComplaints(studentId) {
  return Complaint.find({ submittedBy: studentId })
    .sort({ createdAt: -1 })
    .populate('department', 'name code')
    .populate('subcategory', 'name')
    .populate('assignedStaff', 'name assignedCategories')
    .populate('assignedSupervisor', 'name email teamId')
    .populate('assignedStaffMember', 'name email role teamId')
    .populate('resolvedBy', 'name role')
}

async function getStudentDashboard(studentId) {
  const [statusCounts, recentComplaints, notificationSummary] =
    await Promise.all([
      Complaint.aggregate([
        { $match: { submittedBy: studentId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Complaint.find({ submittedBy: studentId })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('department', 'name code')
        .populate('subcategory', 'name')
        .populate('assignedStaff', 'name assignedCategories')
        .populate('assignedSupervisor', 'name email teamId')
        .populate('assignedStaffMember', 'name email role teamId'),
      getRecipientNotificationSummary(studentId),
    ])
  const complaintsByStatus = Object.fromEntries(
    complaintStatuses.map((status) => [status, 0]),
  )
  for (const row of statusCounts) complaintsByStatus[row._id] = row.count

  return {
    complaintsByStatus,
    totalComplaints: Object.values(complaintsByStatus).reduce(
      (total, count) => total + count,
      0,
    ),
    unreadNotifications: notificationSummary.unreadCount,
    recentComplaints,
  }
}

function getStudentComplaint(studentId, complaintId) {
  return Complaint.findOne({
    _id: complaintId,
    submittedBy: studentId,
  })
    .populate('department', 'name code')
    .populate('subcategory', 'name')
    .populate('assignedStaff', 'name assignedCategories')
    .populate('assignedSupervisor', 'name email teamId')
    .populate('assignedStaffMember', 'name email role teamId')
    .populate('resolvedBy', 'name role')
    .populate('statusHistory.updatedBy', 'name role')
    .populate('assignmentHistory.previousSupervisor', 'name role teamId')
    .populate('assignmentHistory.newSupervisor', 'name role teamId')
    .populate('assignmentHistory.previousStaffMember', 'name role teamId')
    .populate('assignmentHistory.newStaffMember', 'name role teamId')
}

module.exports = {
  createStudentComplaint,
  getStudentDashboard,
  getStudentComplaint,
  getStudentComplaints,
}
