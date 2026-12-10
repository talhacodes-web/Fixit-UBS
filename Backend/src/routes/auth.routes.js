const express = require('express')
const rateLimit = require('express-rate-limit')
const { body } = require('express-validator')
const validatePassword = require('../validators/password.validator')
const {
  changePassword,
  getCurrentUser,
  login,
  logout,
  refresh,
  resetPassword,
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

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset attempts. Please try again later.',
  },
})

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
router.post('/refresh', verifyRequestOrigin, refresh)
router.post(
  '/password/reset',
  verifyRequestOrigin,
  passwordResetLimiter,
  [
    body('token').isString().isLength({ min: 40, max: 100 }),
    validatePassword('newPassword'),
  ],
  validateRequest,
  resetPassword,
)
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
