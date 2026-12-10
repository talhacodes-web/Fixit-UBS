const jwt = require('jsonwebtoken')
const User = require('../models/user.model')
const {
  jwtRefreshSecret,
  jwtSecret,
  nodeEnv,
} = require('../config/env.config')

const AUTH_COOKIE_NAME = 'fixit_access'
const REFRESH_COOKIE_NAME = 'fixit_refresh'
const accessTokenLifetime = '15m'
const refreshTokenLifetime = '30d'
const accessCookieMaxAge = 15 * 60 * 1000
const refreshCookieMaxAge = 30 * 24 * 60 * 60 * 1000
const accessCookieOptions = Object.freeze({
  httpOnly: true,
  secure: nodeEnv === 'production',
  sameSite: nodeEnv === 'production' ? 'none' : 'lax',
  path: '/',
})
const refreshCookieOptions = Object.freeze({
  ...accessCookieOptions,
  path: '/api/auth',
})

function issueAccessToken(user) {
  return jwt.sign(
    {
      role: user.role,
      sessionVersion: user.sessionVersion || 0,
      tokenUse: 'access',
    },
    jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: accessTokenLifetime,
      subject: user.id,
    },
  )
}

function issueRefreshToken(user, sessionId) {
  return jwt.sign(
    {
      role: user.role,
      sessionVersion: user.sessionVersion || 0,
      tokenUse: 'refresh',
      sid: String(sessionId),
    },
    jwtRefreshSecret,
    {
      algorithm: 'HS256',
      expiresIn: refreshTokenLifetime,
      subject: String(user._id || user.id),
    },
  )
}

function verifyRefreshToken(token) {
  return jwt.verify(token, jwtRefreshSecret, { algorithms: ['HS256'] })
}

function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...accessCookieOptions,
    maxAge: accessCookieMaxAge,
  })
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...refreshCookieOptions,
    maxAge: refreshCookieMaxAge,
  })
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, accessCookieOptions)
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions)
}

function clearAuthCookies(res) {
  clearAuthCookie(res)
  clearRefreshCookie(res)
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

  if (payload.tokenUse && payload.tokenUse !== 'access') {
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
  REFRESH_COOKIE_NAME,
  accessCookieOptions,
  authorizeRoles,
  clearAuthCookies,
  clearAuthCookie,
  clearRefreshCookie,
  issueAccessToken,
  issueRefreshToken,
  requireAuth,
  setAuthCookie,
  setRefreshCookie,
  verifyRefreshToken,
}
