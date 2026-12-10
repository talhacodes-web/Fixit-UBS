const bcrypt = require('bcryptjs')
const { createHash } = require('node:crypto')
const mongoose = require('mongoose')
const User = require('../models/user.model')
const AuthSession = require('../models/authSession.model')
const createHttpError = require('../utils/httpError.util')
const { hashPassword, verifyPassword } = require('../utils/password.util')
const { resetPasswordWithToken } = require('../services/accountManagement.service')
const {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  issueAccessToken,
  issueRefreshToken,
  setAuthCookie,
  setRefreshCookie,
  verifyRefreshToken,
} = require('../middleware/auth.middleware')

const refreshTokenLifetimeMs = 30 * 24 * 60 * 60 * 1000

function hashRefreshToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

async function sendAuthenticatedUser(res, user, statusCode = 200) {
  const sessionId = new mongoose.Types.ObjectId()
  const refreshToken = issueRefreshToken(user, sessionId)
  await AuthSession.create({
    _id: sessionId,
    user: user._id,
    refreshTokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(Date.now() + refreshTokenLifetimeMs),
  })
  setAuthCookie(res, issueAccessToken(user))
  setRefreshCookie(res, refreshToken)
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

  await sendAuthenticatedUser(res, user)
}

async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME]
  if (!token) {
    clearAuthCookies(res)
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  let payload
  try {
    payload = verifyRefreshToken(token)
  } catch {
    clearAuthCookies(res)
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  if (payload.tokenUse !== 'refresh' || !mongoose.isValidObjectId(payload.sid)) {
    clearAuthCookies(res)
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  const user = await User.findById(payload.sub).select('+sessionVersion')
  if (
    !user ||
    !user.isActive ||
    (payload.sessionVersion || 0) !== (user.sessionVersion || 0)
  ) {
    clearAuthCookies(res)
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  const nextRefreshToken = issueRefreshToken(user, payload.sid)
  const update = await AuthSession.updateOne(
    {
      _id: payload.sid,
      user: user._id,
      refreshTokenHash: hashRefreshToken(token),
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        refreshTokenHash: hashRefreshToken(nextRefreshToken),
        expiresAt: new Date(Date.now() + refreshTokenLifetimeMs),
      },
    },
  )

  if (update.modifiedCount !== 1) {
    clearAuthCookies(res)
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  setAuthCookie(res, issueAccessToken(user))
  setRefreshCookie(res, nextRefreshToken)
  res.status(200).json({
    success: true,
    data: { user: user.toJSON() },
  })
}

async function logout(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME]
  if (token) {
    try {
      const payload = verifyRefreshToken(token)
      if (payload.tokenUse === 'refresh' && mongoose.isValidObjectId(payload.sid)) {
        await AuthSession.deleteOne({
          _id: payload.sid,
          user: payload.sub,
          refreshTokenHash: hashRefreshToken(token),
        })
      }
    } catch (error) {
      if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') {
        throw error
      }
    }
  }

  clearAuthCookies(res)
  res.status(200).json({ success: true, message: 'Logged out successfully.' })
}

async function resetPassword(req, res) {
  const user = await resetPasswordWithToken(req.body.token, req.body.newPassword)
  await AuthSession.deleteMany({ user: user._id })
  clearAuthCookies(res)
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
  await AuthSession.deleteMany({ user: user._id })
  clearAuthCookies(res)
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
  refresh,
  resetPassword,
  updateProfile,
}
