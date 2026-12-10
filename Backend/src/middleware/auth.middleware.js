const jwt = require('jsonwebtoken')
const User = require('../models/user.model')
const { jwtSecret, nodeEnv } = require('../config/env.config')

const AUTH_COOKIE_NAME = 'fixit_access'
const accessTokenLifetime = '15m'
const accessCookieOptions = Object.freeze({
  httpOnly: true,
  secure: nodeEnv === 'production',
  sameSite: nodeEnv === 'production' ? 'none' : 'lax',
  path: '/',
})

function issueAccessToken(user) {
  return jwt.sign(
    { role: user.role, sessionVersion: user.sessionVersion || 0 },
    jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: accessTokenLifetime,
      subject: user.id,
    },
  )
}

function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...accessCookieOptions,
    maxAge: 15 * 60 * 1000,
  })
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, accessCookieOptions)
}

async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME]
  if (!token) {
    res.status(401).json({ success: false, message: 'Authentication is required.' })
    return
  }

  let payload
  try {
    payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
  } catch {
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  const user = await User.findById(payload.sub).select('+sessionVersion')
  if (!user || !user.isActive) {
    res.status(401).json({ success: false, message: 'Account is unavailable.' })
    return
  }
  if ((payload.sessionVersion || 0) !== (user.sessionVersion || 0)) {
    res.status(401).json({ success: false, message: 'Session is invalid or expired.' })
    return
  }

  req.user = user
  next()
}

function authorizeRoles(...allowedRoles) {
  return function authorizeRole(req, res, next) {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication is required.' })
      return
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ success: false, message: 'You do not have permission to access this resource.' })
      return
    }

    next()
  }
}

module.exports = {
  AUTH_COOKIE_NAME,
  accessCookieOptions,
  authorizeRoles,
  clearAuthCookie,
  issueAccessToken,
  requireAuth,
  setAuthCookie,
}
