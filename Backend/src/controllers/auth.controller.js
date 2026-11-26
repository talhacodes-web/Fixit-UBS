const bcrypt = require('bcryptjs')
const User = require('../models/user.model')
const createHttpError = require('../utils/httpError.util')
const { hashPassword, verifyPassword } = require('../utils/password.util')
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

async function registerStudent(req, res) {
  const { name, email, password, studentId } = req.body
  const passwordHash = await hashPassword(password)
  const user = new User({
    name,
    email,
    password: passwordHash,
    studentId: studentId || undefined,
    role: 'Student',
  })

  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(409, 'An account already exists for this email or student ID.')
    }
    throw error
  }

  sendAuthenticatedUser(res, user, 201)
}

async function login(req, res) {
  const { email, password, role } = req.body
  const user = await User.findOne({
    email,
    role,
    isActive: true,
  }).select('+password')

  if (!user || !(await verifyPassword(password, user.password))) {
    throw createHttpError(401, 'Invalid email, password, or account role.')
  }

  sendAuthenticatedUser(res, user)
}

function logout(req, res) {
  clearAuthCookie(res)
  res.status(200).json({ success: true, message: 'Logged out successfully.' })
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
  const user = await User.findById(req.user.id).select('+password')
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
  registerStudent,
  updateProfile,
}
