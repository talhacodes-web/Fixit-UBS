const assert = require('node:assert/strict')
const test = require('node:test')
const {
  buildSeedAccounts,
  SeedConfigurationError,
} = require('../scripts/seedInitialAccounts')

function sampleEnvironment() {
  return {
    INITIAL_ADMIN_NAME: 'FixIt Admin',
    INITIAL_ADMIN_EMAIL: 'admin@example.test',
    INITIAL_ADMIN_PASSWORD: 'admin-passphrase-123',
    INITIAL_SANITARY_EMAIL: 'sanitary@example.test',
    INITIAL_SANITARY_PASSWORD: 'sanitary-passphrase-123',
    INITIAL_ELECTRICAL_EMAIL: 'electrical@example.test',
    INITIAL_ELECTRICAL_PASSWORD: 'electrical-passphrase-123',
    INITIAL_MAINTENANCE_EMAIL: 'maintenance@example.test',
    INITIAL_MAINTENANCE_PASSWORD: 'maintenance-passphrase-123',
    INITIAL_IT_EMAIL: 'it@example.test',
    INITIAL_IT_PASSWORD: 'it-passphrase-123',
    INITIAL_INFRASTRUCTURE_EMAIL: 'infrastructure@example.test',
    INITIAL_INFRASTRUCTURE_PASSWORD: 'infrastructure-passphrase-123',
  }
}

test('seed configuration creates exactly one admin and five category-bound staff accounts', () => {
  const accounts = buildSeedAccounts(sampleEnvironment())
  assert.equal(accounts.length, 6)
  assert.equal(accounts.filter((account) => account.role === 'Admin').length, 1)
  assert.equal(accounts.filter((account) => account.role === 'Staff').length, 5)
  assert.deepEqual(
    accounts.filter((account) => account.role === 'Staff').map((account) => account.assignedCategories[0]),
    [
      'Bathroom / Cleanliness',
      'Electrical Problems',
      'Furniture Problems',
      'Internet / Computer Issues',
      'Classroom Infrastructure',
    ],
  )
})

test('seed configuration rejects missing credentials and duplicate emails', () => {
  const missingPassword = sampleEnvironment()
  delete missingPassword.INITIAL_IT_PASSWORD
  assert.throws(
    () => buildSeedAccounts(missingPassword),
    (error) => error instanceof SeedConfigurationError,
  )

  const duplicateEmail = sampleEnvironment()
  duplicateEmail.INITIAL_IT_EMAIL = duplicateEmail.INITIAL_ADMIN_EMAIL
  assert.throws(
    () => buildSeedAccounts(duplicateEmail),
    (error) => error instanceof SeedConfigurationError,
  )
})
