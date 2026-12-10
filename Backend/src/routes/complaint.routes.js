const express = require('express')
const { body, param } = require('express-validator')
const {
  getStudentComplaintDetails,
  getDashboard,
  listStudentComplaints,
  submitStudentComplaint,
  listRoutingOptions,
} = require('../controllers/complaint.controller')
const {
  authorizeRoles,
  requireAuth,
} = require('../middleware/auth.middleware')
const validateRequest = require('../middleware/validation.middleware')
const complaintUpload = require('../middleware/complaintUpload.middleware')
const { complaintCategories } = require('../constants/complaintCategories')
const { complaintPriorities } = require('../constants/complaintPriorities')

const router = express.Router()
const requireStudent = [requireAuth, authorizeRoles('Student')]

router.get('/routing-options', ...requireStudent, listRoutingOptions)

router.post(
  '/',
  ...requireStudent,
  complaintUpload,
  [
    body('title').if((_, { req }) => !req.body?.subcategoryId)
      .isString()
      .withMessage('Complaint title is required.')
      .bail()
      .trim()
      .isLength({ min: 3, max: 160 }),
    body('description')
      .isString()
      .withMessage('Complaint description is required.')
      .bail()
      .trim()
      .isLength({ min: 20, max: 5000 }),
    body('priority')
      .isString()
      .withMessage('Complaint priority is required.')
      .bail()
      .isIn(complaintPriorities)
      .withMessage('Select a valid complaint priority.'),
    body('category')
      .optional()
      .isString()
      .withMessage('Complaint category must be a string.')
      .bail()
      .isIn(complaintCategories)
      .withMessage('Select one of the supported complaint categories.'),
    body('subcategoryId').optional().isMongoId(),
    body('location')
      .isString()
      .withMessage('Complaint location is required.')
      .bail()
      .trim()
      .isLength({ min: 1, max: 250 }),
    body().custom((_, { req }) => {
      if (!req.body?.subcategoryId && !req.body?.category) {
        throw new Error('Select a department subcategory.')
      }
      return true
    }),
  ],
  validateRequest,
  submitStudentComplaint,
)

router.get('/', ...requireStudent, listStudentComplaints)
router.get('/dashboard', ...requireStudent, getDashboard)
router.get(
  '/:complaintId',
  ...requireStudent,
  [param('complaintId').isMongoId().withMessage('Complaint ID is invalid.')],
  validateRequest,
  getStudentComplaintDetails,
)

module.exports = router
