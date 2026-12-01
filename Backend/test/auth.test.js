const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { jwtSecret } = require('../src/config/env.config')
const {
  authorizeRoles,
  issueAccessToken,
  setAuthCookie,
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

test('auth routes reject unauthenticated requests and public role escalation', async () => {
  const currentUser = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(currentUser.status, 401)

  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:5173',
    },
    body: JSON.stringify({
      name: 'Attempted Admin',
      email: 'attempted-admin@example.test',
      password: 'a-secure-demo-password',
      role: 'Admin',
    }),
  })
  assert.equal(registration.status, 400)
  assert.match((await registration.json()).message, /Validation failed/)

  const unauthorizedStudentEmail = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:5173',
    },
    body: JSON.stringify({
      name: 'Unauthorized Email',
      email: '2024-cs-123@example.com',
      password: 'a-secure-demo-password',
    }),
  })
  assert.equal(unauthorizedStudentEmail.status, 400)
  const unauthorizedEmailResponse = await unauthorizedStudentEmail.json()
  assert.equal(
    unauthorizedEmailResponse.errors.some(({ message }) =>
      /authorized UVAS student email/.test(message),
    ),
    true,
  )

  const teamAssignmentRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:5173',
    },
    body: JSON.stringify({
      name: 'Attempted Team Assignment',
      email: 'attempted-team@example.test',
      password: 'a-secure-demo-password',
      teamId: 'electrical',
      supervisorId: '507f1f77bcf86cd799439011',
    }),
  })
  assert.equal(teamAssignmentRegistration.status, 400)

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
