const mongoose = require('mongoose')
const { assignedStaffByCategory } = require('../src/constants/complaintCategories')
const User = require('../src/models/user.model')
const { hashPassword } = require('../src/utils/password.util')

class SeedConfigurationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'SeedConfigurationError'
  }
}

const staffSeedConfig = [
  {
    prefix: 'INITIAL_SANITARY',
    category: 'Bathroom / Cleanliness',
  },
  {
    prefix: 'INITIAL_ELECTRICAL',
    category: 'Electrical Problems',
  },
  {
    prefix: 'INITIAL_MAINTENANCE',
    category: 'Furniture Problems',
  },
  {
    prefix: 'INITIAL_IT',
    category: 'Internet / Computer Issues',
  },
  {
    prefix: 'INITIAL_INFRASTRUCTURE',
    category: 'Classroom Infrastructure',
  },
]

function requiredValue(environment, key) {
  const value = environment[key]
  if (typeof value !== 'string' || !value.trim()) {
    throw new SeedConfigurationError(`Set ${key} before running the account seed.`)
  }
  return value
}

function normalizeEmail(value, key) {
  const email = requiredValue({ [key]: value }, key).trim().toLowerCase()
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
  const adminName = requiredValue(environment, 'INITIAL_ADMIN_NAME').trim()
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

  const accounts = [
    {
      label: 'Admin',
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      role: 'Admin',
      assignedCategories: [],
    },
  ]

  for (const { prefix, category } of staffSeedConfig) {
    const emailKey = `${prefix}_EMAIL`
    const passwordKey = `${prefix}_PASSWORD`
    const assignedStaffName = assignedStaffByCategory[category]
    const password = requiredValue(environment, passwordKey)
    validateSeedPassword(password, passwordKey)
    accounts.push({
      label: assignedStaffName,
      name: assignedStaffName,
      email: normalizeEmail(environment[emailKey], emailKey),
      password,
      role: 'Staff',
      assignedCategories: [category],
    })
  }

  const distinctEmails = new Set(accounts.map((account) => account.email))
  if (distinctEmails.size !== accounts.length) {
    throw new SeedConfigurationError(
      'Each initial Admin and Staff account must use a distinct email address.',
    )
  }

  return accounts
}

function ensureExistingAccountMatches(existing, expected) {
  const categories = [...existing.assignedCategories].sort()
  const expectedCategories = [...expected.assignedCategories].sort()
  const categoriesMatch =
    categories.length === expectedCategories.length &&
    categories.every((category, index) => category === expectedCategories[index])

  if (existing.role !== expected.role || !categoriesMatch) {
    throw new SeedConfigurationError(
      `Existing account for ${expected.label} has a different role or category assignment.`,
    )
  }
}

async function seedAccount(account) {
  const existing = await User.findOne({ email: account.email }).select(
    'role assignedCategories',
  )
  if (existing) {
    ensureExistingAccountMatches(existing, account)
    console.log(`Initial ${account.label} account already exists.`)
    return
  }

  const passwordHash = await hashPassword(account.password)
  try {
    await User.create({
      name: account.name,
      email: account.email,
      password: passwordHash,
      role: account.role,
      assignedCategories: account.assignedCategories,
      isActive: true,
    })
    console.log(`Created initial ${account.label} account.`)
  } catch (error) {
    if (error.code !== 11000) throw error

    const concurrentAccount = await User.findOne({ email: account.email }).select(
      'role assignedCategories',
    )
    if (!concurrentAccount) throw error
    ensureExistingAccountMatches(concurrentAccount, account)
    console.log(`Initial ${account.label} account already exists.`)
  }
}

async function runSeed(environment = process.env) {
  require('../src/config/env.config')
  const accounts = buildSeedAccounts(environment)
  const connectDB = require('../src/config/db.config')

  try {
    await connectDB()
    await User.init()
    for (const account of accounts) {
      await seedAccount(account)
    }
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

module.exports = { buildSeedAccounts, runSeed, SeedConfigurationError }
