const express = require('express')
const rateLimit = require('express-rate-limit')
const { body } = require('express-validator')
const validatePassword = require('../validators/password.validator')
const isAuthorizedStudentEmail = require('../validators/studentEmail.validator')
const {
  changePassword,
  getCurrentUser,
  login,
  logout,
  registerStudent,
  updateProfile,
} = require('../controllers/auth.controller')
const { requireAuth } = require('../middleware/auth.middleware')
const verifyRequestOrigin = require('../middleware/requestOrigin.middleware')
const validateRequest = require('../middleware/validation.middleware')
const { userRoles } = require('../models/user.model')

const router = express.Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
})

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many registration attempts. Please try again later.',
  },
})

router.post(
  '/register',
  verifyRequestOrigin,
  registrationLimiter,
  [
    body('name').isString().withMessage('Name is required.').bail().trim().isLength({ min: 2, max: 100 }),
    body('email')
      .isString()
      .withMessage('Email is required.')
      .bail()
      .trim()
      .isEmail()
      .withMessage('Enter a valid email address.')
      .bail()
      .normalizeEmail()
      .custom(isAuthorizedStudentEmail)
      .withMessage('Use your authorized UVAS student email (20xx-cs/cse/bba/bbae@uvas.edu.pk).'),
    validatePassword('password'),
    body('studentId').optional().isString().trim().isLength({ max: 50 }),
    body('role').not().exists().withMessage('Public registration only supports Student accounts.'),
    body('assignedCategories').not().exists().withMessage('Staff categories are assigned by Admin.'),
    body('teamId').not().exists().withMessage('Team assignments are managed by Admin.'),
    body('supervisorId').not().exists().withMessage('Supervisor assignments are managed by Admin.'),
  ],
  validateRequest,
  registerStudent,
)

router.post(
  '/login',
  verifyRequestOrigin,
  loginLimiter,
  [
    body('email').isString().withMessage('Email is required.').bail().trim().isEmail().normalizeEmail(),
    body('password').isString().withMessage('Password is required.'),
    body('role').isIn(userRoles).withMessage('Select a valid account role.'),
  ],
  validateRequest,
  login,
)

router.post('/logout', verifyRequestOrigin, logout)
router.get('/me', requireAuth, getCurrentUser)
router.patch(
  '/profile',
  verifyRequestOrigin,
  requireAuth,
  [body('name').isString().withMessage('Name is required.').bail().trim().isLength({ min: 2, max: 100 })],
  validateRequest,
  updateProfile,
)
router.patch(
  '/password',
  verifyRequestOrigin,
  requireAuth,
  [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required.'),
    validatePassword('newPassword'),
  ],
  validateRequest,
  changePassword,
)

module.exports = router
