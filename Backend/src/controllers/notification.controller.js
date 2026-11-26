const createHttpError = require('../utils/httpError.util')
const {
  getRecipientNotificationSummary,
  listRecipientNotifications,
  markAllRecipientNotificationsRead,
  markRecipientNotificationRead,
} = require('../services/notification.service')

async function listNotifications(req, res) {
  const result = await listRecipientNotifications(req.user._id, req.query)
  res.status(200).json({ success: true, data: result })
}

async function getNotificationSummary(req, res) {
  const summary = await getRecipientNotificationSummary(req.user._id)
  res.status(200).json({ success: true, data: summary })
}

async function markNotificationRead(req, res) {
  const notification = await markRecipientNotificationRead(
    req.user._id,
    req.params.notificationId,
  )
  if (!notification) {
    throw createHttpError(404, 'Notification was not found.')
  }
  res.status(200).json({ success: true, data: { notification } })
}

async function markAllNotificationsRead(req, res) {
  const result = await markAllRecipientNotificationsRead(req.user._id)
  res.status(200).json({
    success: true,
    data: { updatedCount: result.modifiedCount },
  })
}

module.exports = {
  getNotificationSummary,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
}
