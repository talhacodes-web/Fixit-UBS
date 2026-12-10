const bcrypt = require('bcryptjs')
const User = require('../models/user.model')
const createHttpError = require('../utils/httpError.util')
const { hashPassword, verifyPassword } = require('../utils/password.util')
const { resetPasswordWithToken } = require('../services/accountManagement.service')
const {
  clearAuthCookie,
  issueAccessToken,
  setAuthCookie,
} = require('../middleware/auth.middleware')

function sendAuthenticatedUser(res, user, statusCode = 200) {
  setAuthCookie(res, issueAccessToken(user))
  res.status(statusCode).json({
    success: true,
    data: { user: user.toJSON() },
  })
}

async function login(req, res) {
  const { email, password, role } = req.body
  const user = await User.findOne({
    email,
    role,
    isActive: true,
  }).select('+password +sessionVersion')

  if (!user || !(await verifyPassword(password, user.password))) {
    throw createHttpError(401, 'Invalid email, password, or account role.')
  }

  sendAuthenticatedUser(res, user)
}

function logout(req, res) {
  clearAuthCookie(res)
  res.status(200).json({ success: true, message: 'Logged out successfully.' })
}

async function resetPassword(req, res) {
  await resetPasswordWithToken(req.body.token, req.body.newPassword)
  clearAuthCookie(res)
  res.status(200).json({
    success: true,
    message: 'Password reset successfully. Please log in again.',
  })
}

function getCurrentUser(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user.toJSON() },
  })
}

async function updateProfile(req, res) {
  req.user.name = req.body.name
  await req.user.save()
  res.status(200).json({
    success: true,
    data: { user: req.user.toJSON() },
  })
}

async function changePassword(req, res) {
  const user = await User.findById(req.user.id).select('+password +sessionVersion')
  if (!user) {
    throw createHttpError(404, 'User account was not found.')
  }

  if (!(await verifyPassword(req.body.currentPassword, user.password))) {
    throw createHttpError(400, 'Current password is incorrect.')
  }

  if (await bcrypt.compare(req.body.newPassword, user.password)) {
    throw createHttpError(400, 'New password must be different from the current password.')
  }

  user.password = await hashPassword(req.body.newPassword)
  user.mustChangePassword = false
  user.sessionVersion = (user.sessionVersion || 0) + 1
  user.passwordResetTokenHash = undefined
  user.passwordResetExpiresAt = undefined
  await user.save()
  clearAuthCookie(res)
  res.status(200).json({
    success: true,
    message: 'Password changed. Please log in again.',
  })
}

module.exports = {
  changePassword,
  getCurrentUser,
  login,
  logout,
  resetPassword,
  updateProfile,
}
