const Complaint = require('../models/complaint.model')
const User = require('../models/user.model')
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
  const team = getTeamForCategory(input.category)
  if (!team) {
    throw createHttpError(400, 'Select one of the supported complaint categories.')
  }

  const supervisor = await User.findOne({
    role: 'Supervisor',
    teamId: team.id,
    isActive: true,
  })
    .select('_id name teamId')

  if (!supervisor) {
    throw createHttpError(
      503,
      `No active Supervisor is available for the ${team.name}.`,
    )
  }

  const complaint = new Complaint({
    title: input.title,
    description: input.description,
    category: input.category,
    submittedBy: student._id,
    assignedSupervisor: supervisor._id,
    status: 'Pending',
    priority: 'Medium',
    location: input.location,
    assignmentHistory: [
      {
        newSupervisor: supervisor._id,
        changedBy: student._id,
        note: `Automatically routed to the ${team.name} Supervisor.`,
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
        title: 'New team complaint',
        message: `${complaint.title} was routed to the ${team.name}.`,
        relatedComplaint: complaint._id,
      },
      ...adminIds.map((adminId) => ({
        recipient: adminId,
        title: 'New complaint submitted',
        message: `${complaint.title} was submitted and assigned to its category team.`,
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
