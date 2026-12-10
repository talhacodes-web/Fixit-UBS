const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const app = require('../src/app')
const { jwtSecret } = require('../src/config/env.config')
const User = require('../src/models/user.model')
const AuthSession = require('../src/models/authSession.model')
const authController = require('../src/controllers/auth.controller')
const {
  AUTH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  authorizeRoles,
  issueAccessToken,
  issueRefreshToken,
  requireAuth,
  setAuthCookie,
  setRefreshCookie,
  verifyRefreshToken,
} = require('../src/middleware/auth.middleware')
const { hashPassword, verifyPassword } = require('../src/utils/password.util')
const isAuthorizedStudentEmail = require('../src/validators/studentEmail.validator')

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

test('password utility hashes and verifies passwords', async () => {
  const hash = await hashPassword('a-secure-demo-password')
  assert.notEqual(hash, 'a-secure-demo-password')
  assert.equal(await verifyPassword('a-secure-demo-password', hash), true)
  assert.equal(await verifyPassword('not-the-password', hash), false)
})

test('student email validation accepts authorized UVAS programs and suffixes only', () => {
  for (const email of [
    '2024-cs@uvas.edu.pk',
    '2024-cse@uvas.edu.pk',
    '2024-bba@uvas.edu.pk',
    '2024-bbae@uvas.edu.pk',
    '2024-cs-123@uvas.edu.pk',
  ]) {
    assert.equal(isAuthorizedStudentEmail(email), true, email)
  }

  for (const email of [
    '2024-arts-123@uvas.edu.pk',
    '1999-cs@uvas.edu.pk',
    '2024-cs-abc@uvas.edu.pk',
    '2024-cs-123@example.com',
  ]) {
    assert.equal(isAuthorizedStudentEmail(email), false, email)
  }
})

test('issued access token carries user identity and role', () => {
  const token = issueAccessToken({ id: 'user-id-123', role: 'Staff' })
  const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
  assert.equal(payload.sub, 'user-id-123')
  assert.equal(payload.role, 'Staff')
})

test('refresh tokens are scoped to a user and server-side session', () => {
  const sessionId = new mongoose.Types.ObjectId()
  const token = issueRefreshToken(
    { id: 'user-id-123', role: 'Student', sessionVersion: 4 },
    sessionId,
  )
  const payload = verifyRefreshToken(token)

  assert.equal(payload.sub, 'user-id-123')
  assert.equal(payload.sid, String(sessionId))
  assert.equal(payload.sessionVersion, 4)
  assert.equal(payload.tokenUse, 'refresh')
})

test('existing access tokens without a token-use claim remain valid during rollout', async () => {
  const userId = new mongoose.Types.ObjectId()
  const token = jwt.sign(
    { role: 'Student', sessionVersion: 0 },
    jwtSecret,
    { algorithm: 'HS256', subject: String(userId), expiresIn: '15m' },
  )
  const originalFindById = User.findById
  User.findById = () => ({
    select: async () => ({
      _id: userId,
      role: 'Student',
      isActive: true,
      sessionVersion: 0,
    }),
  })
  const response = {
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  let authenticated = false

  try {
    await requireAuth(
      { cookies: { [AUTH_COOKIE_NAME]: token } },
      response,
      () => { authenticated = true },
    )
    assert.equal(authenticated, true)
  } finally {
    User.findById = originalFindById
  }
})

test('authorization middleware allows matching roles and denies other roles', () => {
  const response = {
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  let nextCalled = false
  authorizeRoles('Staff')(
    { user: { role: 'Staff' } },
    response,
    () => { nextCalled = true },
  )
  assert.equal(nextCalled, true)

  const deniedResponse = {
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  authorizeRoles('Admin')(
    { user: { role: 'Staff' } },
    deniedResponse,
    () => assert.fail('Unexpected authorization'),
  )
  assert.equal(deniedResponse.statusCode, 403)

  for (const role of ['Supervisor', 'Staff Member']) {
    let roleAccepted = false
    authorizeRoles(role)(
      { user: { role } },
      {
        status(code) {
          this.statusCode = code
          return this
        },
        json(body) {
          this.body = body
          return this
        },
      },
      () => { roleAccepted = true },
    )
    assert.equal(roleAccepted, true)
  }
})

test('auth cookie is HTTP-only and same-site in development', () => {
  const response = {
    cookie(name, value, options) {
      this.cookieData = { name, value, options }
    },
  }
  setAuthCookie(response, 'signed-token')
  assert.equal(response.cookieData.name, 'fixit_access')
  assert.equal(response.cookieData.options.httpOnly, true)
  assert.equal(response.cookieData.options.sameSite, 'lax')
  assert.equal(response.cookieData.options.secure, false)
})

test('refresh cookie is HTTP-only and limited to auth routes', () => {
  const response = {
    cookie(name, value, options) {
      this.cookieData = { name, value, options }
    },
  }
  setRefreshCookie(response, 'refresh-token')

  assert.equal(response.cookieData.name, REFRESH_COOKIE_NAME)
  assert.equal(response.cookieData.options.httpOnly, true)
  assert.equal(response.cookieData.options.path, '/api/auth')
})

test('refresh rotates the stored session token and issues both auth cookies', async () => {
  const userId = new mongoose.Types.ObjectId()
  const sessionId = new mongoose.Types.ObjectId()
  const user = {
    _id: userId,
    id: String(userId),
    role: 'Student',
    sessionVersion: 2,
    isActive: true,
    toJSON: () => ({ id: String(userId), role: 'Student' }),
  }
  const refreshToken = issueRefreshToken(user, sessionId)
  const originalFindById = User.findById
  const originalUpdateOne = AuthSession.updateOne
  let updateArguments
  User.findById = () => ({ select: async () => user })
  AuthSession.updateOne = async (...args) => {
    updateArguments = args
    return { modifiedCount: 1 }
  }
  const response = {
    cookies: [],
    status(code) {
      this.statusCode = code
      return this
    },
    cookie(name, value, options) {
      this.cookies.push({ name, value, options })
    },
    clearCookie() {
      assert.fail('Unexpected cookie clearing.')
    },
    json(body) {
      this.body = body
      return this
    },
  }

  try {
    await authController.refresh(
      { cookies: { [REFRESH_COOKIE_NAME]: refreshToken } },
      response,
    )
    assert.equal(response.statusCode, 200)
    assert.equal(response.cookies.length, 2)
    assert.deepEqual(
      response.cookies.map(({ name }) => name).sort(),
      [AUTH_COOKIE_NAME, REFRESH_COOKIE_NAME].sort(),
    )
    assert.equal(updateArguments[0]._id, String(sessionId))
    assert.equal(
      verifyRefreshToken(
        response.cookies.find(({ name }) => name === REFRESH_COOKIE_NAME).value,
      ).sid,
      String(sessionId),
    )
  } finally {
    User.findById = originalFindById
    AuthSession.updateOne = originalUpdateOne
  }
})

test('logout revokes the refresh session and clears both cookies', async () => {
  const userId = new mongoose.Types.ObjectId()
  const sessionId = new mongoose.Types.ObjectId()
  const refreshToken = issueRefreshToken(
    { id: String(userId), role: 'Student', sessionVersion: 0 },
    sessionId,
  )
  const originalDeleteOne = AuthSession.deleteOne
  let deletedSession
  AuthSession.deleteOne = async (filter) => {
    deletedSession = filter
    return { deletedCount: 1 }
  }
  const clearedCookies = []
  const response = {
    status(code) {
      this.statusCode = code
      return this
    },
    clearCookie(name, options) {
      clearedCookies.push({ name, options })
    },
    json(body) {
      this.body = body
      return this
    },
  }

  try {
    await authController.logout(
      { cookies: { [REFRESH_COOKIE_NAME]: refreshToken } },
      response,
    )
    assert.equal(response.statusCode, 200)
    assert.equal(String(deletedSession._id), String(sessionId))
    assert.deepEqual(
      clearedCookies.map(({ name }) => name).sort(),
      [AUTH_COOKIE_NAME, REFRESH_COOKIE_NAME].sort(),
    )
  } finally {
    AuthSession.deleteOne = originalDeleteOne
  }
})

test('auth routes reject unauthenticated requests and public registration', async () => {
  const currentUser = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(currentUser.status, 401)

  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:5173',
    },
    body: JSON.stringify({}),
  })
  assert.equal(registration.status, 404)

  const refresh = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { origin: 'http://localhost:5173' },
  })
  assert.equal(refresh.status, 401)
  assert.equal(
    refresh.headers.get('access-control-allow-origin'),
    'http://localhost:5173',
  )
  assert.equal(refresh.headers.get('access-control-allow-credentials'), 'true')

  const rejectedOrigin = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { origin: 'https://untrusted.example' },
  })
  assert.equal(rejectedOrigin.status, 403)

  const unsupportedRoleLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:5173',
    },
    body: JSON.stringify({
      email: 'member@example.test',
      password: 'a-secure-demo-password',
      role: 'Team Manager',
    }),
  })
  assert.equal(unsupportedRoleLogin.status, 400)
})

test('complaint submission rejects missing and invalid priorities', async () => {
  const studentId = '507f1f77bcf86cd799439011'
  const token = issueAccessToken({ id: studentId, role: 'Student' })
  const originalFindById = User.findById
  User.findById = () => ({
    select: async () => ({
      _id: studentId,
      role: 'Student',
      isActive: true,
      sessionVersion: 0,
    }),
  })

  try {
    for (const priority of [undefined, 'Urgent']) {
      const response = await fetch(`${baseUrl}/api/complaints`, {
        method: 'POST',
        headers: {
          cookie: `${AUTH_COOKIE_NAME}=${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          description: 'The power outlet sparks when equipment is connected to it.',
          subcategoryId: '507f1f77bcf86cd799439012',
          location: 'Room 14',
          ...(priority ? { priority } : {}),
        }),
      })
      const payload = await response.json()

      assert.equal(response.status, 400)
      assert.equal(
        payload.errors.some(({ field }) => field === 'priority'),
        true,
      )
      assert.equal(
        payload.errors.some(({ field }) => field === 'title'),
        false,
      )
    }
  } finally {
    User.findById = originalFindById
  }
})
