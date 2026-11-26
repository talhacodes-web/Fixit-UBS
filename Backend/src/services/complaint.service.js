const Complaint = require('../models/complaint.model')
const User = require('../models/user.model')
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
  const staff = await User.findOne({
    role: 'Staff',
    assignedCategories: input.category,
    isActive: true,
  })
    .sort({ _id: 1 })
    .select('_id')

  if (!staff) {
    throw createHttpError(
      503,
      'No active staff account is available for this complaint category.',
    )
  }

  const complaint = new Complaint({
    title: input.title,
    description: input.description,
    category: input.category,
    submittedBy: student._id,
    assignedStaff: staff._id,
    status: 'Pending',
    priority: 'Medium',
    location: input.location,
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
        recipient: staff._id,
        title: 'New complaint assigned',
        message: `${complaint.title} was assigned to your team.`,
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

  await complaint.populate('assignedStaff', 'name assignedCategories')
  return complaint
}

function getStudentComplaints(studentId) {
  return Complaint.find({ submittedBy: studentId })
    .sort({ createdAt: -1 })
    .populate('assignedStaff', 'name assignedCategories')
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
        .populate('assignedStaff', 'name assignedCategories'),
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
    .populate('statusHistory.updatedBy', 'name role')
}

module.exports = {
  createStudentComplaint,
  getStudentDashboard,
  getStudentComplaint,
  getStudentComplaints,
}
