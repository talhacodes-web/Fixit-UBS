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

function toStaffComplaint(complaint) {
  const record =
    typeof complaint.toObject === 'function'
      ? complaint.toObject()
      : complaint
  const {
    _id,
    title,
    description,
    category,
    status,
    priority,
    location,
    attachments,
    resolutionNotes,
    resolutionNotesHistory,
    statusHistory,
    assignmentHistory,
    resolvedAt,
    isClosed,
    createdAt,
    updatedAt,
  } = record

  return {
    _id,
    title,
    description,
    category,
    status,
    priority,
    location,
    attachments: (attachments || []).map(({ mimeType, size, url }) => ({
      mimeType,
      size,
      ...(url ? { url } : {}),
    })),
    resolutionNotes,
    resolutionNotesHistory: (resolutionNotesHistory || []).map(
      ({ note, addedAt }) => ({ note, addedAt }),
    ),
    statusHistory: (statusHistory || []).map(
      ({ previousStatus, newStatus, note, changedAt }) => ({
        previousStatus,
        newStatus,
        note,
        changedAt,
      }),
    ),
    assignmentHistory: (assignmentHistory || []).map(
      ({
        previousSupervisor,
        newSupervisor,
        previousStaffMember,
        newStaffMember,
        changedAt,
        note,
      }) => ({
        previousSupervisor,
        newSupervisor,
        previousStaffMember,
        newStaffMember,
        changedAt,
        note,
      }),
    ),
    resolvedAt,
    isClosed,
    createdAt,
    updatedAt,
  }
}

async function getAssignedComplaints(staffMemberId) {
  const complaints = await Complaint.find({
    assignedStaffMember: staffMemberId,
  })
    .select(
      '-submittedBy -statusHistory.updatedBy -assignmentHistory.changedBy -resolutionNotesHistory.addedBy',
    )
    .sort({ createdAt: -1 })
  return complaints.map(toStaffComplaint)
}

async function getStaffDashboard(staffMemberId) {
  const [statusCounts, recentComplaints, notificationSummary] =
    await Promise.all([
      Complaint.aggregate([
        { $match: { assignedStaffMember: staffMemberId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Complaint.find({ assignedStaffMember: staffMemberId })
        .select(
          '-submittedBy -statusHistory.updatedBy -assignmentHistory.changedBy -resolutionNotesHistory.addedBy',
        )
        .sort({ createdAt: -1 })
        .limit(5),
      getRecipientNotificationSummary(staffMemberId),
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
    recentComplaints: recentComplaints.map(toStaffComplaint),
  }
}

async function getAssignedComplaint(staffMemberId, complaintId) {
  const complaint = await Complaint.findOne({
    _id: complaintId,
    assignedStaffMember: staffMemberId,
  })
    .select(
      '-submittedBy -statusHistory.updatedBy -assignmentHistory.changedBy -resolutionNotesHistory.addedBy',
    )
  return complaint ? toStaffComplaint(complaint) : null
}

async function updateAssignedComplaint(staffMemberId, complaintId, input) {
  const complaint = await Complaint.findOne({
    _id: complaintId,
    assignedStaffMember: staffMemberId,
  })
  if (!complaint) {
    throw createHttpError(404, 'Complaint was not found.')
  }

  if (complaint.isClosed || ['Resolved', 'Rejected'].includes(complaint.status)) {
    throw createHttpError(409, 'Closed complaints cannot be updated.')
  }
  if (input.status === 'Resolved' && !input.resolutionNotes?.trim()) {
    throw createHttpError(400, 'Add a resolution note before closing the complaint.')
  }
  if (!complaint.assignedSupervisor) {
    throw createHttpError(
      409,
      'The complaint has no assigned Supervisor to notify.',
    )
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
  const previousResolvedBy = complaint.resolvedBy
  const previousResolvedAt = complaint.resolvedAt
  const previousIsClosed = complaint.isClosed
  const previousStatusHistoryLength = complaint.statusHistory.length
  const previousNotesHistoryLength = complaint.resolutionNotesHistory.length

  if (statusChanged) {
    complaint.status = input.status
    complaint.statusHistory.push({
      previousStatus,
      newStatus: input.status,
      updatedBy: staffMemberId,
      note,
    })
    if (input.status === 'Resolved') {
      complaint.resolvedBy = staffMemberId
      complaint.resolvedAt = new Date()
      complaint.isClosed = true
    }
  }

  if (note) {
    complaint.resolutionNotes = previousNotes
      ? `${previousNotes}\n\n${note}`
      : note
    complaint.resolutionNotesHistory.push({
      note,
      addedBy: staffMemberId,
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
    const notifications = [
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
      {
        recipient: complaint.assignedSupervisor,
        title:
          statusChanged && input.status === 'Resolved'
            ? 'Team complaint resolved'
            : title,
        message:
          statusChanged && input.status === 'Resolved'
            ? `${complaint.title} was resolved by its assigned Staff Member.`
            : message,
        relatedComplaint: complaint._id,
      },
    ]
    await insertNotificationBatch(notifications)
  } catch (error) {
    complaint.status = previousStatus
    complaint.resolutionNotes = previousNotes
    complaint.resolvedBy = previousResolvedBy
    complaint.resolvedAt = previousResolvedAt
    complaint.isClosed = previousIsClosed
    complaint.statusHistory.splice(previousStatusHistoryLength)
    complaint.resolutionNotesHistory.splice(previousNotesHistoryLength)
    try {
      await complaint.save()
    } catch (rollbackError) {
      error.rollbackError = rollbackError
    }
    throw error
  }

  return toStaffComplaint(complaint)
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
  toStaffComplaint,
  updateAssignedComplaint,
}
