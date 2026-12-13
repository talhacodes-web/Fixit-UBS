const { createHash } = require('node:crypto')
const mongoose = require('mongoose')
const Department = require('../models/department.model')
const User = require('../models/user.model')
const Complaint = require('../models/complaint.model')
const Subcategory = require('../models/subcategory.model')
const { hashPassword } = require('../utils/password.util')
const createHttpError = require('../utils/httpError.util')

function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

async function ensureSupervisorAvailable(supervisorId, departmentId) {
  const supervisor = await User.findOne({
    _id: supervisorId,
    role: 'Supervisor',
    isActive: true,
  })
  if (!supervisor) throw createHttpError(404, 'Active Supervisor was not found.')

  if (
    supervisor.department &&
    String(supervisor.department) !== String(departmentId)
  ) {
    throw createHttpError(409, 'This Supervisor is already assigned to another department.')
  }
  return supervisor
}

async function runWithOptionalTransaction(work) {
  if (mongoose.connection.readyState !== 1) return work(null)
  const session = await mongoose.startSession()
  try {
    let result
    await session.withTransaction(async () => {
      result = await work(session)
    })
    return result
  } catch (error) {
    if (/Transaction numbers are only allowed|does not support retryable writes|Invalid transaction/i.test(error.message || '')) {
      return work(null)
    }
    throw error
  } finally {
    await session.endSession()
  }
}

async function listDepartments(query = {}) {
  const filter = {}
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const search = new RegExp(escaped, 'i')
    filter.$or = [{ name: search }, { code: search }, { description: search }]
  }
  if (query.status === 'active') filter.isActive = true
  if (query.status === 'inactive') filter.isActive = false
  if (query.supervisor === 'assigned') filter.supervisor = { $ne: null }
  if (query.supervisor === 'unassigned') filter.$or = [
    ...(filter.$or || []),
    { supervisor: { $exists: false } },
    { supervisor: null },
  ]

  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100)
  const skip = (page - 1) * limit

  const [departments, total] = await Promise.all([
    Department.find(filter)
      .populate('supervisor', 'name email isActive department')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Department.countDocuments(filter),
  ])
  return {
    departments,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

async function createDepartment(input) {
  const departmentData = {
    name: input.name,
    code: input.code.trim().toUpperCase(),
    description: input.description || '',
    isActive: input.isActive !== false,
  }
  return runWithOptionalTransaction(async (session) => {
    const conflicting = await Department.findOne({
      $or: [{ name: departmentData.name }, { code: departmentData.code }],
    }).session(session)
    if (conflicting) throw createHttpError(409, 'Department name or code already exists.')

    const department = new Department(departmentData)
    await department.save({ session })
    if (input.supervisorId) {
      const supervisor = await ensureSupervisorAvailable(input.supervisorId, department._id)
      if (supervisor.department) {
        throw createHttpError(409, 'This Supervisor is already assigned to another department.')
      }
      department.supervisor = supervisor._id
      supervisor.department = department._id
      await Promise.all([department.save({ session }), supervisor.save({ session })])
    }
    return Department.findById(department._id)
      .session(session)
      .populate('supervisor', 'name email isActive department')
  })
}

async function updateDepartment(departmentId, input) {
  const department = await Department.findById(departmentId)
  if (!department) throw createHttpError(404, 'Department was not found.')

  return runWithOptionalTransaction(async (session) => {
    if (input.name !== undefined) department.name = input.name
    if (input.code !== undefined) department.code = input.code.trim().toUpperCase()
    if (input.description !== undefined) department.description = input.description

    if (input.isActive === false && department.isActive) {
      const [staffCount, openComplaintCount] = await Promise.all([
        User.countDocuments({ department: department._id, isActive: true }).session(session),
        Complaint.countDocuments({
          department: department._id,
          status: { $nin: ['Resolved', 'Rejected'] },
        }).session(session),
      ])
      if (staffCount || openComplaintCount) {
        throw createHttpError(
          409,
          'Transfer or deactivate the department users and reassign open complaints before deactivation.',
        )
      }
    }

    if (input.supervisorId !== undefined) {
      const supervisor = await ensureSupervisorAvailable(input.supervisorId, department._id)
      if (
        supervisor.department &&
        String(supervisor.department) !== String(department._id)
      ) {
        throw createHttpError(409, 'This Supervisor is already assigned to another department.')
      }

      const previousSupervisorId = department.supervisor
      department.supervisor = supervisor._id
      supervisor.department = department._id

      if (previousSupervisorId && String(previousSupervisorId) !== String(supervisor._id)) {
        const previousSupervisor = await User.findById(previousSupervisorId).session(session)
        if (previousSupervisor) {
          previousSupervisor.department = undefined
          await previousSupervisor.save({ session })
        }
        await User.updateMany(
          { department: department._id, role: 'Staff Member' },
          { $set: { supervisorId: supervisor._id } },
          { session },
        )
      }
      await supervisor.save({ session })
    }

    if (input.isActive !== undefined) department.isActive = input.isActive
    await department.save({ session })
    return Department.findById(department._id)
      .session(session)
      .populate('supervisor', 'name email isActive department')
  })
}

async function createManagedAccount(input) {
  if (!['Student', 'Supervisor', 'Staff Member'].includes(input.role)) {
    throw createHttpError(400, 'Role must be Student, Supervisor, or Staff Member.')
  }
  const accountData = {
    name: input.name,
    email: input.email,
    role: input.role,
    isActive: true,
    mustChangePassword: false,
  }
  if (input.role === 'Student') {
    const studentId = typeof input.studentId === 'string' ? input.studentId.trim() : ''
    if (!studentId || studentId.length > 50) {
      throw createHttpError(400, 'A registration number is required for Students.')
    }
    accountData.studentId = studentId
  }
  let department
  let supervisorId
  if (input.role !== 'Student') {
    if (!input.departmentId) throw createHttpError(400, 'A department is required.')

    department = await Department.findOne({
      _id: input.departmentId,
      isActive: true,
    }).populate('supervisor', '_id name isActive')
    if (!department) throw createHttpError(404, 'Active department was not found.')

    if (input.role === 'Supervisor') {
      if (department.supervisor?.isActive) {
        throw createHttpError(409, 'The department already has an active Supervisor.')
      }
    } else {
      if (!department.supervisor?.isActive) {
        throw createHttpError(409, 'The department must have an active Supervisor.')
      }
      supervisorId = department.supervisor._id
    }

    accountData.department = department._id
    accountData.teamId = department.legacyTeamId
    if (supervisorId) accountData.supervisorId = supervisorId
  }

  accountData.password = await hashPassword(input.password)
  const account = new User(accountData)
  try {
    await account.save()
  } catch (error) {
    if (error.code === 11000) throw createHttpError(409, 'An account already uses this email.')
    throw error
  }

  if (input.role === 'Supervisor') {
    department.supervisor = account._id
    await department.save()
  }

  return { account }
}

async function updateManagedAccount(accountId, input) {
  const account = await User.findById(accountId).select('+sessionVersion')
  if (!account) throw createHttpError(404, 'User account was not found.')
  if (account.role === 'Admin') throw createHttpError(403, 'Admin accounts cannot be changed through ordinary account management.')

  if (input.name !== undefined) account.name = input.name
  if (input.email !== undefined) account.email = input.email
  if (input.studentId !== undefined) {
    if (account.role !== 'Student') throw createHttpError(400, 'studentId is only permitted for Students.')
    account.studentId = input.studentId || undefined
  }
  if (input.isActive !== undefined) {
    if (account.role === 'Admin' && input.isActive === false) {
      throw createHttpError(403, 'Admin accounts cannot be self-deactivated.')
    }
    account.isActive = input.isActive
    if (!input.isActive) account.sessionVersion = (account.sessionVersion || 0) + 1
  }

  if (input.departmentId !== undefined && ['Supervisor', 'Staff Member'].includes(account.role)) {
    const department = await Department.findOne({ _id: input.departmentId, isActive: true })
    if (!department) throw createHttpError(404, 'Active department was not found.')
    if (account.role === 'Supervisor') {
      if (department.supervisor && String(department.supervisor) !== String(account._id)) {
        throw createHttpError(409, 'The destination department already has an active Supervisor.')
      }
      const oldDepartmentId = account.department
      if (oldDepartmentId) {
        await Department.updateOne({ _id: oldDepartmentId }, { $unset: { supervisor: 1 } })
      }
      department.supervisor = account._id
      await department.save()
      await User.updateMany(
        { department: department._id, role: 'Staff Member' },
        { $set: { supervisorId: account._id } },
      )
    } else {
      if (!department.supervisor) throw createHttpError(409, 'Destination department has no active Supervisor.')
      account.supervisorId = department.supervisor
    }
    account.department = department._id
    account.teamId = department.legacyTeamId
  }

  await account.save()
  return account
}

async function listManagedAccounts(query = {}) {
  const filter = {}
  if (query.role) filter.role = query.role
  if (query.departmentId) filter.department = query.departmentId
  if (query.supervisorId) filter.supervisorId = query.supervisorId
  if (query.status === 'active') filter.isActive = true
  if (query.status === 'inactive') filter.isActive = false
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const search = new RegExp(escaped, 'i')
    filter.$or = [{ name: search }, { email: search }, { studentId: search }]
  }
  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100)
  const skip = (page - 1) * limit
  const [accounts, total] = await Promise.all([
    User.find(filter)
      .select('name email role studentId department isActive teamId supervisorId mustChangePassword createdAt')
      .populate('department', 'name code isActive')
      .populate('supervisorId', 'name email isActive')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ])
  return { accounts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

async function setManagedAccountPassword(accountId, newPassword) {
  const account = await User.findById(accountId).select(
    '+passwordResetTokenHash +passwordResetExpiresAt +sessionVersion',
  )
  if (!account) throw createHttpError(404, 'User account was not found.')
  if (account.role === 'Admin') {
    throw createHttpError(403, 'Admin passwords cannot be reset through ordinary account management.')
  }

  account.password = await hashPassword(newPassword)
  account.passwordResetTokenHash = undefined
  account.passwordResetExpiresAt = undefined
  account.mustChangePassword = false
  account.sessionVersion = (account.sessionVersion || 0) + 1
  await account.save()
}

async function resetPasswordWithToken(token, newPassword) {
  if (!token) throw createHttpError(400, 'Reset token is required.')
  const tokenHash = hashResetToken(token)
  const account = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt +sessionVersion')
  if (!account) throw createHttpError(400, 'Reset token is invalid or expired.')

  account.password = await hashPassword(newPassword)
  account.passwordResetTokenHash = undefined
  account.passwordResetExpiresAt = undefined
  account.mustChangePassword = false
  account.sessionVersion = (account.sessionVersion || 0) + 1
  account.isActive = true
  await account.save()
  return account
}

async function deleteDepartment(departmentId) {
  const department = await Department.findById(departmentId)
  if (!department) throw createHttpError(404, 'Department was not found.')
  const [subcategories, users, complaints] = await Promise.all([
    Subcategory.countDocuments({ department: departmentId }),
    User.countDocuments({ department: departmentId }),
    Complaint.countDocuments({ department: departmentId }),
  ])
  if (subcategories || users || complaints) {
    throw createHttpError(
      409,
      'Department cannot be deleted because it has subcategories, users, or complaint history. Deactivate it instead.',
    )
  }
  await Department.deleteOne({ _id: departmentId })
  return { deleted: true }
}

async function deleteManagedAccount(accountId) {
  const account = await User.findById(accountId).select('+sessionVersion')
  if (!account) throw createHttpError(404, 'User account was not found.')
  if (account.role === 'Admin') throw createHttpError(403, 'Admin accounts cannot be deleted.')
  if (account.role === 'Supervisor') {
    await Department.updateOne({ supervisor: account._id }, { $unset: { supervisor: 1 } })
  }
  account.isActive = false
  account.sessionVersion = (account.sessionVersion || 0) + 1
  await account.save()
  return account
}

async function listSubcategories(query = {}) {
  const filter = {}
  if (query.departmentId) filter.department = query.departmentId
  if (query.status === 'active') filter.isActive = true
  if (query.status === 'inactive') filter.isActive = false
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.name = new RegExp(escaped, 'i')
  }
  const page = Math.max(Number(query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100)
  const skip = (page - 1) * limit
  const [subcategories, total] = await Promise.all([
    Subcategory.find(filter)
      .populate('department', 'name code isActive')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Subcategory.countDocuments(filter),
  ])
  return { subcategories, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

async function createSubcategory(input) {
  const department = await Department.findOne({ _id: input.departmentId, isActive: true })
  if (!department) throw createHttpError(404, 'Active department was not found.')
  const subcategory = new Subcategory({
    name: input.name,
    description: input.description || '',
    department: department._id,
  })
  try {
    await subcategory.save()
  } catch (error) {
    if (error.code === 11000) throw createHttpError(409, 'This subcategory already exists in the department.')
    throw error
  }
  return Subcategory.findById(subcategory._id).populate('department', 'name code isActive')
}

async function updateSubcategory(subcategoryId, input) {
  const subcategory = await Subcategory.findById(subcategoryId)
  if (!subcategory) throw createHttpError(404, 'Subcategory was not found.')
  if (input.name !== undefined) subcategory.name = input.name
  if (input.description !== undefined) subcategory.description = input.description
  if (input.isActive !== undefined) subcategory.isActive = input.isActive
  if (input.departmentId !== undefined) {
    const department = await Department.findOne({ _id: input.departmentId, isActive: true })
    if (!department) throw createHttpError(404, 'Active department was not found.')
    subcategory.department = department._id
  }
  try {
    await subcategory.save()
  } catch (error) {
    if (error.code === 11000) throw createHttpError(409, 'This subcategory already exists in the department.')
    throw error
  }
  return Subcategory.findById(subcategory._id).populate('department', 'name code isActive')
}

async function deleteSubcategory(subcategoryId) {
  const subcategory = await Subcategory.findById(subcategoryId)
  if (!subcategory) throw createHttpError(404, 'Subcategory was not found.')
  const complaintCount = await Complaint.countDocuments({ subcategory: subcategoryId })
  if (complaintCount) {
    subcategory.isActive = false
    await subcategory.save()
    return subcategory
  }
  await Subcategory.deleteOne({ _id: subcategoryId })
  return { deleted: true }
}

module.exports = {
  createDepartment,
  createManagedAccount,
  listDepartments,
  listManagedAccounts,
  setManagedAccountPassword,
  resetPasswordWithToken,
  updateDepartment,
  updateManagedAccount,
  deleteDepartment,
  deleteManagedAccount,
  listSubcategories,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
}
