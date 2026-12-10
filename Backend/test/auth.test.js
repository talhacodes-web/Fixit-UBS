const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const {
  clientOrigins,
  jwtRefreshSecret,
  jwtSecret,
} = require('../src/config/env.config')
const User = require('../src/models/user.model')
const {
  AUTH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  authorizeRoles,
  issueAccessToken,
  issueRefreshToken,
  setAuthCookie,
  setRefreshCookie,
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
  assert.equal(payload.exp - payload.iat, 15 * 60)
})

test('refresh token and cookie both expire after seven days', () => {
  const sessionId = '507f1f77bcf86cd799439012'
  const token = issueRefreshToken(
    { id: 'user-id-123', role: 'Student' },
    sessionId,
  )
  const payload = jwt.verify(token, jwtRefreshSecret, { algorithms: ['HS256'] })
  const response = {
    cookie(name, value, options) {
      this.cookieData = { name, value, options }
    },
  }
  setRefreshCookie(response, token)

  assert.equal(payload.exp - payload.iat, 7 * 24 * 60 * 60)
  assert.equal(response.cookieData.name, REFRESH_COOKIE_NAME)
  assert.equal(response.cookieData.options.maxAge, 7 * 24 * 60 * 60 * 1000)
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

test('auth routes reject unauthenticated requests and public registration', async () => {
  const allowedOrigin = 'https://fixit-ubs.vercel.app'
  const preflight = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: {
      origin: allowedOrigin,
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type',
    },
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin)
  assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true')

  const currentUser = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(currentUser.status, 401)

  const refresh = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
  })
  assert.equal(refresh.status, 401)

  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: allowedOrigin,
    },
    body: JSON.stringify({}),
  })
  assert.equal(registration.status, 404)

  const unsupportedRoleLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: allowedOrigin,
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
