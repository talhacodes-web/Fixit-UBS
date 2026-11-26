const express = require('express')
const { param, query } = require('express-validator')
const {
  getNotificationSummary,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../controllers/notification.controller')
const { requireAuth } = require('../middleware/auth.middleware')
const verifyRequestOrigin = require('../middleware/requestOrigin.middleware')
const validateRequest = require('../middleware/validation.middleware')

const router = express.Router()
router.use(requireAuth)

router.get(
  '/',
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('unreadOnly').optional().isBoolean().toBoolean(),
  validateRequest,
  listNotifications,
)
router.get('/summary', getNotificationSummary)
router.patch(
  '/read-all',
  verifyRequestOrigin,
  markAllNotificationsRead,
)
router.patch(
  '/:notificationId/read',
  verifyRequestOrigin,
  param('notificationId').isMongoId().withMessage('Notification ID is invalid.'),
  validateRequest,
  markNotificationRead,
)

module.exports = router
