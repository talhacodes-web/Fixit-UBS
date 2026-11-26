const express = require('express')
const { body, param } = require('express-validator')
const {
  getStudentComplaintDetails,
  getDashboard,
  listStudentComplaints,
  submitStudentComplaint,
} = require('../controllers/complaint.controller')
const {
  authorizeRoles,
  requireAuth,
} = require('../middleware/auth.middleware')
const validateRequest = require('../middleware/validation.middleware')
const { complaintCategories } = require('../constants/complaintCategories')

const router = express.Router()
const requireStudent = [requireAuth, authorizeRoles('Student')]

router.post(
  '/',
  ...requireStudent,
  [
    body('title')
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
    body('category')
      .isString()
      .withMessage('Complaint category must be a string.')
      .bail()
      .isIn(complaintCategories)
      .withMessage('Select one of the supported complaint categories.'),
    body('location')
      .isString()
      .withMessage('Complaint location is required.')
      .bail()
      .trim()
      .isLength({ min: 1, max: 250 }),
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
