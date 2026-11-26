const mongoose = require('mongoose')
const Complaint = require('../models/complaint.model')
const User = require('../models/user.model')
const { complaintCategories } = require('../constants/complaintCategories')
const { hashPassword } = require('../utils/password.util')
const createHttpError = require('../utils/httpError.util')
const {
  getActiveAdminIds,
  getRecipientNotificationSummary,
  getRecipientNotifications,
  insertNotificationBatch,
  markAllRecipientNotificationsRead,
  markRecipientNotificationRead,
} = require('./notification.service')

const complaintStatuses = Object.freeze([
  'Pending',
  'In Progress',
  'Resolved',
  'Rejected',
])
const complaintPriorities = Object.freeze(['Low', 'Medium', 'High'])
const defaultPageSize = 25
const maximumPageSize = 100

function getPagination(query) {
  const page = Number(query.page || 1)
  const limit = Math.min(Number(query.limit || defaultPageSize), maximumPageSize)
  return { page, limit, skip: (page - 1) * limit }
}

function getComplaintFilter(query) {
  const filter = {}
  if (query.status) filter.status = query.status
  if (query.category) filter.category = query.category
  if (query.priority) filter.priority = query.priority
  if (query.assignedStaff) filter.assignedStaff = query.assignedStaff
  if (query.student) filter.submittedBy = query.student
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const search = new RegExp(escaped, 'i')
    filter.$or = [
      { title: search },
      { description: search },
      { location: search },
    ]
    if (mongoose.isValidObjectId(query.q)) {
      filter.$or.push({ _id: new mongoose.Types.ObjectId(query.q) })
    }
  }
  return filter
}

function complaintPopulation(query) {
  return query
    .populate('submittedBy', 'name email studentId')
    .populate('assignedStaff', 'name email role assignedCategories isActive')
}

async function getAdminDashboard(adminId) {
  const [
    statusCounts,
    roleCounts,
    staffAccounts,
    workloadRows,
    recentComplaints,
    notificationSummary,
  ] =
    await Promise.all([
      Complaint.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      User.find({ role: 'Staff' })
        .select('name email assignedCategories isActive')
        .sort({ name: 1 })
        .lean(),
      Complaint.aggregate([
        {
          $group: {
            _id: '$assignedStaff',
            total: { $sum: 1 },
            pending: {
              $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
            },
            inProgress: {
              $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
            },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
            },
            rejected: {
              $sum: { $cond: [{ $eq: ['$status', 'Rejected'] }, 1, 0] },
            },
          },
        },
      ]),
      complaintPopulation(
        Complaint.find()
          .sort({ createdAt: -1 })
          .limit(10),
      ),
      getRecipientNotificationSummary(adminId),
    ])

  const complaintsByStatus = Object.fromEntries(
    complaintStatuses.map((status) => [status, 0]),
  )
  for (const row of statusCounts) complaintsByStatus[row._id] = row.count

  const usersByRole = { Student: 0, Staff: 0, Admin: 0 }
  for (const row of roleCounts) usersByRole[row._id] = row.count
  const workloadMap = new Map(
    workloadRows.map(({ _id, ...workload }) => [String(_id), workload]),
  )

  return {
    complaintsByStatus,
    totalComplaints: Object.values(complaintsByStatus).reduce(
      (total, count) => total + count,
      0,
    ),
    usersByRole,
    unreadNotifications: notificationSummary.unreadCount,
    staffWorkload: staffAccounts.map((account) => ({
      ...account,
      workload: workloadMap.get(String(account._id)) || {
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
        rejected: 0,
      },
    })),
    recentComplaints,
  }
}

async function getAdminComplaints(query) {
  const { page, limit, skip } = getPagination(query)
  const filter = getComplaintFilter(query)
  const [complaints, total] = await Promise.all([
    complaintPopulation(
      Complaint.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ),
    Complaint.countDocuments(filter),
  ])
  return {
    complaints,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

function getAdminComplaint(complaintId) {
  return complaintPopulation(
    Complaint.findById(complaintId)
      .populate('statusHistory.updatedBy', 'name role')
      .populate('resolutionNotesHistory.addedBy', 'name role')
      .populate('assignmentHistory.previousStaff', 'name role assignedCategories')
      .populate('assignmentHistory.newStaff', 'name role assignedCategories')
      .populate('assignmentHistory.changedBy', 'name role'),
  )
}

async function updateComplaintStatus(adminId, complaintId, input) {
  const complaint = await Complaint.findById(complaintId)
  if (!complaint) throw createHttpError(404, 'Complaint was not found.')
  if (complaint.status === input.status) {
    throw createHttpError(409, 'Complaint already has that status.')
  }

  const previousStatus = complaint.status
  const previousHistoryLength = complaint.statusHistory.length
  complaint.status = input.status
  complaint.statusHistory.push({
    previousStatus,
    newStatus: input.status,
    updatedBy: adminId,
    note: input.note,
  })

  await complaint.save()
  try {
    const otherAdminIds = await getActiveAdminIds(adminId)
    await insertNotificationBatch([
      {
        recipient: complaint.submittedBy,
        title: `Complaint status updated to ${complaint.status}`,
        message: `An administrator updated ${complaint.title} to ${complaint.status}.`,
        relatedComplaint: complaint._id,
      },
      ...otherAdminIds.map((recipient) => ({
        recipient,
        title: `Complaint status updated to ${complaint.status}`,
        message: `${complaint.title} was updated by an administrator.`,
        relatedComplaint: complaint._id,
      })),
    ])
  } catch (error) {
    complaint.status = previousStatus
    complaint.statusHistory.splice(previousHistoryLength)
    try {
      await complaint.save()
    } catch (rollbackError) {
      error.rollbackError = rollbackError
    }
    throw error
  }

  return complaint
}

async function reassignComplaint(adminId, complaintId, input) {
  const complaint = await Complaint.findById(complaintId)
  if (!complaint) throw createHttpError(404, 'Complaint was not found.')

  const newStaff = await User.findOne({
    _id: input.staffId,
    role: 'Staff',
    isActive: true,
  }).select('name assignedCategories isActive')
  if (!newStaff) {
    throw createHttpError(404, 'Active Staff account was not found.')
  }
  if (String(complaint.assignedStaff) === String(newStaff._id)) {
    throw createHttpError(409, 'Complaint is already assigned to this Staff account.')
  }

  const categoryMatches = newStaff.assignedCategories.includes(complaint.category)
  if (!categoryMatches && !input.overrideCategory) {
    throw createHttpError(
      409,
      'Staff account is not assigned to this complaint category. Confirm an Admin override to continue.',
    )
  }

  const previousStaff = complaint.assignedStaff
  const previousHistoryLength = complaint.assignmentHistory.length
  complaint.assignedStaff = newStaff._id
  complaint.assignmentHistory.push({
    previousStaff,
    newStaff: newStaff._id,
    changedBy: adminId,
    note: input.note || (categoryMatches ? undefined : 'Admin category override.'),
  })

  const notifications = [
    {
      recipient: newStaff._id,
      title: 'Complaint assigned to your team',
      message: `${complaint.title} has been assigned to you.`,
      relatedComplaint: complaint._id,
    },
    ...(previousStaff
      ? [
          {
            recipient: previousStaff,
            title: 'Complaint reassigned',
            message: `${complaint.title} has been reassigned to another Staff account.`,
            relatedComplaint: complaint._id,
          },
        ]
      : []),
  ]

  let complaintSaved = false
  try {
    await complaint.save()
    complaintSaved = true
    await insertNotificationBatch(notifications)
  } catch (error) {
    if (complaintSaved) {
      complaint.assignedStaff = previousStaff
      complaint.assignmentHistory.splice(previousHistoryLength)
      try {
        await complaint.save()
      } catch (rollbackError) {
        error.rollbackError = rollbackError
      }
    }

    throw error
  }

  return complaint
}

async function assertCategoriesAvailable(categories, excludedStaffId) {
  const filter = {
    role: 'Staff',
    isActive: true,
    assignedCategories: { $in: categories },
  }
  if (excludedStaffId) filter._id = { $ne: excludedStaffId }

  const conflict = await User.findOne(filter).select('name assignedCategories')
  if (conflict) {
    throw createHttpError(
      409,
      `An active Staff account already owns one or more selected categories (${conflict.name}).`,
    )
  }
}

function normalizeCategories(categories) {
  const uniqueCategories = [...new Set(categories)]
  if (
    uniqueCategories.length !== categories.length ||
    uniqueCategories.some((category) => !complaintCategories.includes(category))
  ) {
    throw createHttpError(400, 'Assigned categories must be unique supported categories.')
  }
  return uniqueCategories
}

async function getAdminStaff() {
  const [staff, workloadRows] = await Promise.all([
    User.find({ role: 'Staff' })
      .select('name email assignedCategories isActive createdAt updatedAt')
      .sort({ name: 1 })
      .lean(),
    Complaint.aggregate([
      {
        $group: {
          _id: '$assignedStaff',
          total: { $sum: 1 },
          pending: {
            $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
          },
          inProgress: {
            $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
          },
          resolved: {
            $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
          },
          rejected: {
            $sum: { $cond: [{ $eq: ['$status', 'Rejected'] }, 1, 0] },
          },
        },
      },
    ]),
  ])
  const workloads = new Map(
    workloadRows.map(({ _id, ...workload }) => [String(_id), workload]),
  )
  return staff.map((account) => ({
    ...account,
    workload: workloads.get(String(account._id)) || {
      total: 0,
      pending: 0,
      inProgress: 0,
      resolved: 0,
      rejected: 0,
    },
  }))
}

async function getAdminStaffComplaints(staffId, query) {
  const staff = await User.findOne({ _id: staffId, role: 'Staff' }).select('_id')
  if (!staff) throw createHttpError(404, 'Staff account was not found.')
  return getAdminComplaints({ ...query, assignedStaff: staffId })
}

async function createStaffAccount(input) {
  const assignedCategories = normalizeCategories(input.assignedCategories)
  await assertCategoriesAvailable(assignedCategories)
  const user = new User({
    name: input.name,
    email: input.email,
    password: await hashPassword(input.password),
    role: 'Staff',
    assignedCategories,
  })
  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(409, 'An account already uses this email or student ID.')
    }
    throw error
  }
  return user
}

async function updateStaffAccount(staffId, input) {
  const staff = await User.findOne({ _id: staffId, role: 'Staff' })
  if (!staff) throw createHttpError(404, 'Staff account was not found.')

  const assignedCategories =
    input.assignedCategories === undefined
      ? staff.assignedCategories
      : normalizeCategories(input.assignedCategories)
  const isActive = input.isActive === undefined ? staff.isActive : input.isActive
  const removedCategories = staff.assignedCategories.filter(
    (category) => !assignedCategories.includes(category),
  )
  if (
    removedCategories.length &&
    (await Complaint.countDocuments({
      assignedStaff: staff._id,
      category: { $in: removedCategories },
    }))
  ) {
    throw createHttpError(
      409,
      "Reassign this Staff account's complaints before removing their category.",
    )
  }
  if (isActive) await assertCategoriesAvailable(assignedCategories, staff._id)

  if (input.name !== undefined) staff.name = input.name
  staff.assignedCategories = assignedCategories
  staff.isActive = isActive
  await staff.save()
  return staff
}

async function getAdminStudents(query) {
  const { page, limit, skip } = getPagination(query)
  const filter = { role: 'Student' }
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const search = new RegExp(escaped, 'i')
    filter.$or = [{ name: search }, { email: search }, { studentId: search }]
  }
  const [students, total] = await Promise.all([
    User.find(filter)
      .select('name email studentId isActive createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ])
  return {
    students,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

function getAdminNotifications(adminId) {
  return getRecipientNotifications(adminId)
}

function markAdminNotificationRead(adminId, notificationId) {
  return markRecipientNotificationRead(adminId, notificationId)
}

function markAllAdminNotificationsRead(adminId) {
  return markAllRecipientNotificationsRead(adminId)
}

module.exports = {
  complaintPriorities,
  complaintStatuses,
  createStaffAccount,
  getAdminComplaint,
  getAdminComplaints,
  getAdminDashboard,
  getAdminNotifications,
  getAdminStaff,
  getAdminStaffComplaints,
  getAdminStudents,
  markAllAdminNotificationsRead,
  markAdminNotificationRead,
  reassignComplaint,
  updateComplaintStatus,
  updateStaffAccount,
}
