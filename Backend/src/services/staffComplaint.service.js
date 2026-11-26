const Complaint = require('../models/complaint.model')
const {
  getActiveAdminIds,
  getRecipientNotificationSummary,
  getRecipientNotifications,
  insertNotificationBatch,
  markAllRecipientNotificationsRead,
  markRecipientNotificationRead,
} = require('./notification.service')
const createHttpError = require('../utils/httpError.util')

const staffStatusTransitions = Object.freeze({
  Pending: ['In Progress'],
  'In Progress': ['Resolved'],
  Resolved: [],
  Rejected: [],
})
const complaintStatuses = Object.freeze([
  'Pending',
  'In Progress',
  'Resolved',
  'Rejected',
])

function getAssignedComplaints(staffId) {
  return Complaint.find({ assignedStaff: staffId })
    .sort({ createdAt: -1 })
    .populate('submittedBy', 'name studentId')
}

async function getStaffDashboard(staffId) {
  const [statusCounts, recentComplaints, notificationSummary] =
    await Promise.all([
      Complaint.aggregate([
        { $match: { assignedStaff: staffId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Complaint.find({ assignedStaff: staffId })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('submittedBy', 'name studentId'),
      getRecipientNotificationSummary(staffId),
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

function getAssignedComplaint(staffId, complaintId) {
  return Complaint.findOne({
    _id: complaintId,
    assignedStaff: staffId,
  })
    .populate('submittedBy', 'name studentId')
    .populate('statusHistory.updatedBy', 'name role')
    .populate('resolutionNotesHistory.addedBy', 'name role')
}

async function updateAssignedComplaint(staffId, complaintId, input) {
  const complaint = await Complaint.findOne({
    _id: complaintId,
    assignedStaff: staffId,
  })
  if (!complaint) {
    throw createHttpError(404, 'Complaint was not found.')
  }

  if (complaint.status === 'Rejected') {
    throw createHttpError(409, 'Rejected complaints can only be updated by Admin.')
  }

  const statusChanged =
    input.status !== undefined && input.status !== complaint.status
  if (
    statusChanged &&
    !staffStatusTransitions[complaint.status]?.includes(input.status)
  ) {
    throw createHttpError(
      409,
      `Staff cannot change complaint status from ${complaint.status} to ${input.status}.`,
    )
  }

  const note = input.resolutionNotes?.trim()
  if (note && complaint.resolutionNotes.length + note.length + 2 > 5000) {
    throw createHttpError(400, 'Resolution notes cannot exceed 5000 characters.')
  }

  if (!statusChanged && !note) {
    throw createHttpError(400, 'Provide a status change or a resolution note.')
  }

  const previousStatus = complaint.status
  const previousNotes = complaint.resolutionNotes
  const previousStatusHistoryLength = complaint.statusHistory.length
  const previousNotesHistoryLength = complaint.resolutionNotesHistory.length

  if (statusChanged) {
    complaint.status = input.status
    complaint.statusHistory.push({
      previousStatus,
      newStatus: input.status,
      updatedBy: staffId,
      note,
    })
  }

  if (note) {
    complaint.resolutionNotes = previousNotes
      ? `${previousNotes}\n\n${note}`
      : note
    complaint.resolutionNotesHistory.push({
      note,
      addedBy: staffId,
    })
  }

  await complaint.save()

  try {
    const adminIds = await getActiveAdminIds()
    const title = statusChanged
      ? `Complaint status updated to ${complaint.status}`
      : 'Resolution note added'
    const message = statusChanged
      ? `${complaint.title} is now ${complaint.status}.`
      : `The assigned staff added a note to ${complaint.title}.`
    await insertNotificationBatch([
      {
        recipient: complaint.submittedBy,
        title,
        message,
        relatedComplaint: complaint._id,
      },
      ...adminIds.map((adminId) => ({
        recipient: adminId,
        title,
        message: `${message} Category: ${complaint.category}.`,
        relatedComplaint: complaint._id,
      })),
    ])
  } catch (error) {
    complaint.status = previousStatus
    complaint.resolutionNotes = previousNotes
    complaint.statusHistory.splice(previousStatusHistoryLength)
    complaint.resolutionNotesHistory.splice(previousNotesHistoryLength)
    try {
      await complaint.save()
    } catch (rollbackError) {
      error.rollbackError = rollbackError
    }
    throw error
  }

  return complaint
}

function getStaffNotifications(staffId) {
  return getRecipientNotifications(staffId)
}

function markStaffNotificationRead(staffId, notificationId) {
  return markRecipientNotificationRead(staffId, notificationId)
}

function markAllStaffNotificationsRead(staffId) {
  return markAllRecipientNotificationsRead(staffId)
}

module.exports = {
  getAssignedComplaint,
  getAssignedComplaints,
  getStaffDashboard,
  getStaffNotifications,
  markAllStaffNotificationsRead,
  markStaffNotificationRead,
  updateAssignedComplaint,
}
