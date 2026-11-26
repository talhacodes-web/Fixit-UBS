const createHttpError = require('../utils/httpError.util')
const {
  getAssignedComplaint,
  getAssignedComplaints,
  getStaffDashboard,
  getStaffNotifications,
  markAllStaffNotificationsRead,
  markStaffNotificationRead,
  updateAssignedComplaint,
} = require('../services/staffComplaint.service')

async function getDashboard(req, res) {
  const dashboard = await getStaffDashboard(req.user._id)
  res.status(200).json({ success: true, data: dashboard })
}

async function listAssignedComplaints(req, res) {
  const complaints = await getAssignedComplaints(req.user._id)
  res.status(200).json({ success: true, data: { complaints } })
}

async function getAssignedComplaintDetails(req, res) {
  const complaint = await getAssignedComplaint(
    req.user._id,
    req.params.complaintId,
  )
  if (!complaint) {
    throw createHttpError(404, 'Complaint was not found.')
  }

  res.status(200).json({ success: true, data: { complaint } })
}

async function updateComplaint(req, res) {
  const complaint = await updateAssignedComplaint(
    req.user._id,
    req.params.complaintId,
    req.body,
  )
  res.status(200).json({ success: true, data: { complaint } })
}

async function listNotifications(req, res) {
  const notifications = await getStaffNotifications(req.user._id)
  res.status(200).json({ success: true, data: { notifications } })
}

async function markNotificationRead(req, res) {
  const notification = await markStaffNotificationRead(
    req.user._id,
    req.params.notificationId,
  )
  if (!notification) {
    throw createHttpError(404, 'Notification was not found.')
  }

  res.status(200).json({ success: true, data: { notification } })
}

async function markAllNotificationsRead(req, res) {
  const result = await markAllStaffNotificationsRead(req.user._id)
  res.status(200).json({
    success: true,
    data: { updatedCount: result.modifiedCount },
  })
}

module.exports = {
  getDashboard,
  getAssignedComplaintDetails,
  listAssignedComplaints,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateComplaint,
}
