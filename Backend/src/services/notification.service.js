const mongoose = require('mongoose')
const Notification = require('../models/notification.model')
const User = require('../models/user.model')

const defaultPageSize = 25
const maximumPageSize = 100

function getRecipientNotifications(recipientId) {
  return Notification.find({ recipient: recipientId })
    .sort({ createdAt: -1 })
    .populate('relatedComplaint', 'title category status priority')
}

async function listRecipientNotifications(recipientId, query = {}) {
  const page = Number(query.page || 1)
  const limit = Math.min(Number(query.limit || defaultPageSize), maximumPageSize)
  const filter = { recipient: recipientId }
  if (query.unreadOnly) filter.isRead = false
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('relatedComplaint', 'title category status priority'),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: recipientId, isRead: false }),
  ])
  return {
    notifications,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    unreadCount,
  }
}

function getRecipientNotificationSummary(recipientId) {
  return Notification.countDocuments({
    recipient: recipientId,
    isRead: false,
  }).then((unreadCount) => ({ unreadCount }))
}

function markRecipientNotificationRead(recipientId, notificationId) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, recipient: recipientId },
    { $set: { isRead: true } },
    { new: true },
  ).populate('relatedComplaint', 'title category status priority')
}

function markAllRecipientNotificationsRead(recipientId) {
  return Notification.updateMany(
    { recipient: recipientId, isRead: false },
    { $set: { isRead: true } },
  )
}

async function getActiveAdminIds(excludedAdminId) {
  const filter = { role: 'Admin', isActive: true }
  if (excludedAdminId) filter._id = { $ne: excludedAdminId }
  const admins = await User.find(filter).select('_id').lean()
  return admins.map((admin) => admin._id)
}

async function insertNotificationBatch(inputs) {
  if (!inputs.length) return []
  const notifications = inputs.map((input) => ({
    ...input,
    _id: new mongoose.Types.ObjectId(),
  }))
  try {
    return await Notification.insertMany(notifications)
  } catch (error) {
    try {
      await Notification.deleteMany({
        _id: { $in: notifications.map((notification) => notification._id) },
      })
    } catch (rollbackError) {
      error.notificationRollbackError = rollbackError
    }
    throw error
  }
}

module.exports = {
  getRecipientNotificationSummary,
  getRecipientNotifications,
  getActiveAdminIds,
  insertNotificationBatch,
  listRecipientNotifications,
  markAllRecipientNotificationsRead,
  markRecipientNotificationRead,
}
