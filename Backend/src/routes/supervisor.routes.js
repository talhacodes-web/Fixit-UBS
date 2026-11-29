const express = require('express')
const { body, param } = require('express-validator')
const {
  assignComplaint,
  getComplaintDetails,
  getDashboard,
  listComplaints,
} = require('../controllers/supervisor.controller')
const {
  authorizeRoles,
  requireAuth,
} = require('../middleware/auth.middleware')
const verifyRequestOrigin = require('../middleware/requestOrigin.middleware')
const validateRequest = require('../middleware/validation.middleware')

const router = express.Router()
router.use(requireAuth, authorizeRoles('Supervisor'))

const validComplaintId = param('complaintId')
  .isMongoId()
  .withMessage('Complaint ID is invalid.')

function validateAssignmentBody(req) {
  const allowedFields = ['staffMemberId', 'note']
  if (
    !req.body ||
    typeof req.body !== 'object' ||
    Array.isArray(req.body) ||
    Object.keys(req.body).some((key) => !allowedFields.includes(key))
  ) {
    throw new Error('Provide only a Staff Member ID and an optional note.')
  }
  return true
}

router.get('/dashboard', getDashboard)
router.get('/complaints', listComplaints)
router.get(
  '/complaints/:complaintId',
  validComplaintId,
  validateRequest,
  getComplaintDetails,
)
router.patch(
  '/complaints/:complaintId/assignment',
  verifyRequestOrigin,
  validComplaintId,
  body('staffMemberId').isMongoId().withMessage('Staff Member ID is invalid.'),
  body('note').optional().isString().trim().isLength({ max: 1000 }),
  body().custom((_, { req }) => validateAssignmentBody(req)),
  validateRequest,
  assignComplaint,
)

module.exports = router
