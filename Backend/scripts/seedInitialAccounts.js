const { randomBytes } = require('node:crypto')
const mongoose = require('mongoose')
const User = require('../src/models/user.model')
const { hashPassword } = require('../src/utils/password.util')
const {
  StaffAccountConfigurationError,
  buildTeamAccounts,
} = require('../src/config/staffAccounts.config')
const {
  getCredentialRecord,
  saveCredentialRecord,
  credentialsFile,
} = require('./credentialStore')

class SeedConfigurationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'SeedConfigurationError'
  }
}

function requiredValue(environment, key) {
  const value = environment[key]
  if (typeof value !== 'string' || !value.trim()) {
    throw new SeedConfigurationError(`Set ${key} before running the account seed.`)
  }
  return value.trim()
}

function normalizeEmail(value, key) {
  const email = requiredValue({ [key]: value }, key).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new SeedConfigurationError(`${key} must be a valid email address.`)
  }
  return email
}

function validateSeedPassword(password, key) {
  const byteLength = Buffer.byteLength(password, 'utf8')
  if (byteLength < 12 || byteLength > 72) {
    throw new SeedConfigurationError(
      `${key} must be between 12 and 72 UTF-8 bytes.`,
    )
  }
}

function buildSeedAccounts(environment) {
  const adminName = requiredValue(environment, 'INITIAL_ADMIN_NAME')
  if (adminName.length < 2 || adminName.length > 100) {
    throw new SeedConfigurationError(
      'INITIAL_ADMIN_NAME must be between 2 and 100 characters.',
    )
  }

  const adminEmail = normalizeEmail(
    environment.INITIAL_ADMIN_EMAIL,
    'INITIAL_ADMIN_EMAIL',
  )
  const adminPassword = requiredValue(environment, 'INITIAL_ADMIN_PASSWORD')
  validateSeedPassword(adminPassword, 'INITIAL_ADMIN_PASSWORD')

  let teamAccounts
  try {
    teamAccounts = buildTeamAccounts(environment)
  } catch (error) {
    if (error instanceof StaffAccountConfigurationError) {
      throw new SeedConfigurationError(error.message)
    }
    throw error
  }

  const accounts = [
    {
      label: 'Admin',
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      role: 'Admin',
      teamId: undefined,
    },
    ...teamAccounts,
  ]
  const distinctEmails = new Set(accounts.map((account) => account.email))
  if (distinctEmails.size !== accounts.length) {
    throw new SeedConfigurationError(
      'Each initial Admin, Supervisor, and Staff Member must use a distinct email address.',
    )
  }

  return accounts
}

function ensureExistingAccountMatches(existing, expected, supervisorId) {
  const teamMatches = existing.teamId === expected.teamId
  const supervisorMatches =
    expected.role !== 'Staff Member' ||
    String(existing.supervisorId) === String(supervisorId)
  if (existing.role !== expected.role || !teamMatches || !supervisorMatches) {
    throw new SeedConfigurationError(
      `Existing account for ${expected.label} has a different role or team assignment.`,
    )
  }
}

async function seedAccount(account, supervisorIds) {
  const supervisorId = account.supervisorTeamId
    ? supervisorIds.get(account.supervisorTeamId)
    : undefined
  if (account.role === 'Staff Member' && !supervisorId) {
    throw new SeedConfigurationError(
      `Create the ${account.teamId} Supervisor before seeding its Staff Members.`,
    )
  }

  const existing = await User.findOne({ email: account.email }).select(
    '_id role teamId supervisorId',
  )
  if (existing) {
  ensureExistingAccountMatches(existing, account, supervisorId)

  if (account.role === 'Admin') {
    existing.name = account.name
    existing.password = await hashPassword(account.password)
    existing.isActive = true

    await existing.save()

    console.log('Initial Admin account updated from environment variables.')
  } else {
    console.log(`Initial ${account.label} account already exists.`)
  }

  return existing._id
}

  let password = account.password
  if (account.role !== 'Admin') {
    const savedCredential = await getCredentialRecord(account.email)
    password = savedCredential?.password || randomBytes(32).toString('base64url')
    await saveCredentialRecord({
      email: account.email,
      name: account.name,
      password,
      role: account.role,
      teamId: account.teamId,
      status: 'pending',
    })
  }

  const user = new User({
    name: account.name,
    email: account.email,
    password: await hashPassword(password),
    role: account.role,
    teamId: account.teamId,
    supervisorId,
    assignedCategories: [],
    isActive: true,
  })

  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000) {
      const concurrentAccount = await User.findOne({ email: account.email })
        .select('_id role teamId supervisorId')
      if (!concurrentAccount) throw error
      ensureExistingAccountMatches(concurrentAccount, account, supervisorId)
      return concurrentAccount._id
    }
    throw error
  }

  if (account.role !== 'Admin') {
    await saveCredentialRecord({
      email: account.email,
      name: account.name,
      password,
      role: account.role,
      teamId: account.teamId,
      status: 'ready',
    })
  }
  console.log(`Created initial ${account.label} account.`)
  return user._id
}

async function runSeed(environment = process.env) {
  require('../src/config/env.config')

  const accounts = buildSeedAccounts(environment)
  const connectDB = require('../src/config/db.config.js')
  const supervisorIds = new Map()

  try {
    await connectDB()
    await User.init()
    for (const account of accounts.filter((item) => item.role !== 'Staff Member')) {
      const id = await seedAccount(account, supervisorIds)
      if (account.role === 'Supervisor') {
        supervisorIds.set(account.teamId, id)
      }
    }
    for (const account of accounts.filter((item) => item.role === 'Staff Member')) {
      await seedAccount(account, supervisorIds)
    }
    console.log(`Initial team credentials are stored in ${credentialsFile}.`)
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect()
    }
  }
}

if (require.main === module) {
  runSeed().catch((error) => {
    if (error instanceof SeedConfigurationError) {
      console.error(`Initial account setup failed: ${error.message}`)
    } else {
      const code = error.code ? ` (${error.code})` : ''
      console.error(`Initial account setup failed (${error.name}${code}).`)
    }
    process.exitCode = 1
  })
}

module.exports = {
  buildSeedAccounts,
  runSeed,
  SeedConfigurationError,
}
