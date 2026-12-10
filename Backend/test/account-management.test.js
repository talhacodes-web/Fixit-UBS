const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Department = require('../src/models/department.model')
const User = require('../src/models/user.model')
const {
  createManagedAccount,
  setManagedAccountPassword,
} = require('../src/services/accountManagement.service')
const { verifyPassword } = require('../src/utils/password.util')

test('Admin-created Supervisor account uses the password entered by the Admin', async () => {
  const departmentId = new mongoose.Types.ObjectId()
  const department = {
    _id: departmentId,
    isActive: true,
    legacyTeamId: 'electrical',
    supervisor: null,
    async save() {},
  }
  const originalDepartmentFindOne = Department.findOne
  const originalUserSave = User.prototype.save
  Department.findOne = () => ({ populate: async () => department })
  User.prototype.save = async function saveAccount() {
    return this
  }

  try {
    const { account } = await createManagedAccount({
      name: 'Electrical Supervisor',
      email: 'electrical-supervisor@example.test',
      role: 'Supervisor',
      departmentId,
      password: 'a-secure-password',
    })

    assert.equal(account.role, 'Supervisor')
    assert.equal(String(account.department), String(departmentId))
    assert.equal(account.mustChangePassword, false)
    assert.equal(await verifyPassword('a-secure-password', account.password), true)
    assert.equal(String(department.supervisor), String(account._id))
  } finally {
    Department.findOne = originalDepartmentFindOne
    User.prototype.save = originalUserSave
  }
})

test('Admin password reset updates a Student password and revokes existing sessions', async () => {
  const account = {
    _id: new mongoose.Types.ObjectId(),
    role: 'Student',
    password: 'old-password-hash',
    passwordResetTokenHash: 'old-reset-token-hash',
    passwordResetExpiresAt: new Date(),
    mustChangePassword: true,
    sessionVersion: 4,
    isActive: true,
    async save() {},
  }
  const originalUserFindById = User.findById
  User.findById = () => ({
    select: async () => account,
  })

  try {
    await setManagedAccountPassword(account._id, 'a-new-secure-password')
    assert.equal(
      await verifyPassword('a-new-secure-password', account.password),
      true,
    )
    assert.equal(account.passwordResetTokenHash, undefined)
    assert.equal(account.passwordResetExpiresAt, undefined)
    assert.equal(account.mustChangePassword, false)
    assert.equal(account.sessionVersion, 5)
    assert.equal(account.isActive, true)
  } finally {
    User.findById = originalUserFindById
  }
})
