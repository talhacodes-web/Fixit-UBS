const express = require('express')
const { body, param } = require('express-validator')
const {
  getAssignedComplaintDetails,
  getDashboard,
  listAssignedComplaints,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateComplaint,
} = require('../controllers/staff.controller')
const {
  authorizeRoles,
  requireAuth,
} = require('../middleware/auth.middleware')
const verifyRequestOrigin = require('../middleware/requestOrigin.middleware')
const validateRequest = require('../middleware/validation.middleware')

const router = express.Router()
const requireStaff = [requireAuth, authorizeRoles('Staff')]
const validComplaintId = param('complaintId')
  .isMongoId()
  .withMessage('Complaint ID is invalid.')
const validNotificationId = param('notificationId')
  .isMongoId()
  .withMessage('Notification ID is invalid.')

router.get('/dashboard', ...requireStaff, getDashboard)
router.get('/complaints', ...requireStaff, listAssignedComplaints)
router.get(
  '/complaints/:complaintId',
  ...requireStaff,
  validComplaintId,
  validateRequest,
  getAssignedComplaintDetails,
)
router.patch(
  '/complaints/:complaintId',
  verifyRequestOrigin,
  ...requireStaff,
  [
    validComplaintId,
    body('status')
      .optional()
      .isIn(['Pending', 'In Progress', 'Resolved'])
      .withMessage('Staff may use Pending, In Progress, or Resolved.'),
    body('resolutionNotes')
      .optional()
      .isString()
      .withMessage('Resolution notes must be text.')
      .bail()
      .trim()
      .isLength({ min: 1, max: 2000 }),
    body().custom((_, { req }) => {
      if (req.body.status === undefined && req.body.resolutionNotes === undefined) {
        throw new Error('Provide a status change or resolution note.')
      }
      return true
    }),
  ],
  validateRequest,
  updateComplaint,
)

router.get('/notifications', ...requireStaff, listNotifications)
router.patch(
  '/notifications/read-all',
  verifyRequestOrigin,
  ...requireStaff,
  markAllNotificationsRead,
)
router.patch(
  '/notifications/:notificationId/read',
  verifyRequestOrigin,
  ...requireStaff,
  validNotificationId,
  validateRequest,
  markNotificationRead,
)

module.exports = router
