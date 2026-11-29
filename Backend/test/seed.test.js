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
    SUPERVISOR_EMAIL_TEMPLATE: 'supervisor+{team}@example.test',
    INITIAL_FURNITURE_MEMBER_1_EMAIL: 'furniture1@example.test',
    INITIAL_FURNITURE_MEMBER_2_EMAIL: 'furniture2@example.test',
    INITIAL_FURNITURE_MEMBER_3_EMAIL: 'furniture3@example.test',
    INITIAL_FURNITURE_MEMBER_4_EMAIL: 'furniture4@example.test',
    INITIAL_INFRASTRUCTURE_MEMBER_1_EMAIL: 'infrastructure1@example.test',
    INITIAL_INFRASTRUCTURE_MEMBER_2_EMAIL: 'infrastructure2@example.test',
    INITIAL_INFRASTRUCTURE_MEMBER_3_EMAIL: 'infrastructure3@example.test',
    INITIAL_INFRASTRUCTURE_MEMBER_4_EMAIL: 'infrastructure4@example.test',
  }
}

test('seed configuration creates one Admin, five Supervisors, and twenty team members', () => {
  const accounts = buildSeedAccounts(sampleEnvironment())
  assert.equal(accounts.length, 26)
  assert.equal(accounts.filter((account) => account.role === 'Admin').length, 1)
  const supervisors = accounts.filter((account) => account.role === 'Supervisor')
  const members = accounts.filter((account) => account.role === 'Staff Member')
  assert.equal(supervisors.length, 5)
  assert.equal(members.length, 20)
  assert.deepEqual(
    supervisors.map((account) => account.teamId).sort(),
    ['electrical', 'furniture-maintenance', 'infrastructure', 'it', 'sanitary'],
  )
  for (const supervisor of supervisors) {
    assert.equal(
      members.filter((member) => member.supervisorTeamId === supervisor.teamId).length,
      4,
    )
  }
  assert.equal(
    members.find((account) => account.teamId === 'electrical').email,
    '2020-ets-001@uvas.edu.pk',
  )
  assert.equal(
    members.find((account) => account.teamId === 'sanitary').email,
    '2024-sts-001@uvas.edu.pk',
  )
  assert.equal(
    members.find((account) => account.teamId === 'it').email,
    '2020-its-001@uvas.edu.pk',
  )
  assert.equal(members.every((account) => account.password === undefined), true)
})

test('seed configuration rejects missing email approvals and duplicate emails', () => {
  const missingTemplate = sampleEnvironment()
  delete missingTemplate.SUPERVISOR_EMAIL_TEMPLATE
  assert.throws(
    () => buildSeedAccounts(missingTemplate),
    (error) => error instanceof SeedConfigurationError,
  )

  const missingApprovedAddress = sampleEnvironment()
  delete missingApprovedAddress.INITIAL_FURNITURE_MEMBER_1_EMAIL
  assert.throws(
    () => buildSeedAccounts(missingApprovedAddress),
    (error) => error instanceof SeedConfigurationError,
  )

  const duplicateEmail = sampleEnvironment()
  duplicateEmail.INITIAL_FURNITURE_MEMBER_1_EMAIL =
    duplicateEmail.INITIAL_ADMIN_EMAIL
  assert.throws(
    () => buildSeedAccounts(duplicateEmail),
    (error) => error instanceof SeedConfigurationError,
  )
})
