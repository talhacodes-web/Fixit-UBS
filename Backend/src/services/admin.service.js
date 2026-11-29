const mongoose = require('mongoose')
const Complaint = require('../models/complaint.model')
const User = require('../models/user.model')
const {
  complaintCategories,
  getTeamForCategory,
  teamByCategory,
  teamIds,
} = require('../constants/complaintCategories')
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
  if (query.teamId) {
    filter.category = {
      $in: complaintCategories.filter(
        (category) => getTeamForCategory(category).id === query.teamId,
      ),
    }
  }
  if (query.priority) filter.priority = query.priority
  if (query.assignedStaff) filter.assignedStaff = query.assignedStaff
  if (query.assignedSupervisor) {
    filter.assignedSupervisor = query.assignedSupervisor
  }
  if (query.assignedStaffMember) {
    filter.assignedStaffMember = query.assignedStaffMember
  }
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
    .populate('assignedSupervisor', 'name email role teamId isActive')
    .populate('assignedStaffMember', 'name email role teamId supervisorId isActive')
    .populate('resolvedBy', 'name role')
    .populate('statusHistory.updatedBy', 'name role')
    .populate('resolutionNotesHistory.addedBy', 'name role')
    .populate('assignmentHistory.previousStaff', 'name role assignedCategories')
    .populate('assignmentHistory.newStaff', 'name role assignedCategories')
    .populate('assignmentHistory.previousSupervisor', 'name role teamId')
    .populate('assignmentHistory.newSupervisor', 'name role teamId')
    .populate('assignmentHistory.previousStaffMember', 'name role teamId')
    .populate('assignmentHistory.newStaffMember', 'name role teamId')
    .populate('assignmentHistory.changedBy', 'name role')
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

  const usersByRole = {
    Student: 0,
    Supervisor: 0,
    'Staff Member': 0,
    Staff: 0,
    Admin: 0,
  }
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
  return complaintPopulation(Complaint.findById(complaintId))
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
    const notifications = [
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
    ]
    if (complaint.assignedSupervisor) {
      notifications.push({
        recipient: complaint.assignedSupervisor,
        title: `Complaint status updated to ${complaint.status}`,
        message: `${complaint.title} was updated by an administrator.`,
        relatedComplaint: complaint._id,
      })
    }
    await insertNotificationBatch(notifications)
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
  if (complaint.assignedSupervisor) {
    notifications.push({
      recipient: complaint.assignedSupervisor,
      title: 'Complaint assignment updated by Admin',
      message: `${complaint.title} was reassigned by an administrator.`,
      relatedComplaint: complaint._id,
    })
  }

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

function emptyWorkload() {
  return { total: 0, pending: 0, inProgress: 0, resolved: 0, rejected: 0 }
}

function mapWorkloads(rows) {
  return new Map(
    rows.map(({ _id, ...workload }) => [String(_id), workload]),
  )
}

async function getAdminTeams() {
  const [accounts, complaintStats, supervisorWorkloads, memberWorkloads] =
    await Promise.all([
      User.find({ role: { $in: ['Supervisor', 'Staff Member'] } })
        .select(
          'name email role teamId supervisorId isActive createdAt updatedAt',
        )
        .sort({ name: 1 })
        .lean(),
      Complaint.aggregate([
        {
          $group: {
            _id: { category: '$category', status: '$status' },
            total: { $sum: 1 },
            unassigned: {
              $sum: {
                $cond: [
                  {
                    $eq: [
                      {
                        $ifNull: [
                          '$assignedStaffMember',
                          { $ifNull: ['$assignedStaff', null] },
                        ],
                      },
                      null,
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Complaint.aggregate([
        {
          $group: {
            _id: '$assignedSupervisor',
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
      Complaint.aggregate([
        {
          $match: {
            assignedStaffMember: { $exists: true, $ne: null },
          },
        },
        {
          $group: {
            _id: '$assignedStaffMember',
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
  const supervisorWorkloadMap = mapWorkloads(supervisorWorkloads)
  const memberWorkloadMap = mapWorkloads(memberWorkloads)

  return Object.entries(teamByCategory).map(([category, team]) => {
    const teamAccounts = accounts.filter(
      (account) => account.teamId === team.id,
    )
    const supervisors = teamAccounts
      .filter((account) => account.role === 'Supervisor')
      .map((account) => ({
        ...account,
        workload:
          supervisorWorkloadMap.get(String(account._id)) || emptyWorkload(),
      }))
    const supervisor =
      supervisors.find((account) => account.isActive) || supervisors[0] || null
    const statusCounts = Object.fromEntries(
      complaintStatuses.map((status) => [status, 0]),
    )
    let totalComplaints = 0
    let unassignedComplaints = 0
    for (const row of complaintStats) {
      if (row._id.category !== category) continue
      statusCounts[row._id.status] = row.total
      totalComplaints += row.total
      unassignedComplaints += row.unassigned
    }

    return {
      teamId: team.id,
      teamName: team.name,
      category,
      supervisor,
      supervisors,
      members: teamAccounts
        .filter((account) => account.role === 'Staff Member')
        .map((member) => ({
          ...member,
          workload: memberWorkloadMap.get(String(member._id)) || emptyWorkload(),
        })),
      totalComplaints,
      unassignedComplaints,
      assignedComplaints: totalComplaints - unassignedComplaints,
      complaintsByStatus: statusCounts,
    }
  })
}

async function getAdminTeamAccounts() {
  const teams = await getAdminTeams()
  return teams.flatMap((team) => [
    ...team.supervisors,
    ...team.members,
  ])
}

async function getAdminTeamComplaints(teamId, query) {
  if (!teamIds.includes(teamId)) {
    throw createHttpError(404, 'Team was not found.')
  }
  const category = complaintCategories.find(
    (item) => getTeamForCategory(item).id === teamId,
  )
  return getAdminComplaints({ ...query, teamId, category })
}

async function findActiveSupervisor(teamId, supervisorId) {
  const filter = { role: 'Supervisor', teamId, isActive: true }
  if (supervisorId) filter._id = supervisorId
  const supervisor = await User.findOne(filter).select('_id teamId name email')
  if (!supervisor) {
    throw createHttpError(409, 'An active Supervisor is required for this team.')
  }
  return supervisor
}

async function createTeamAccount(input) {
  if (!['Supervisor', 'Staff Member'].includes(input.role)) {
    throw createHttpError(400, 'Only Supervisor and Staff Member accounts are supported.')
  }
  if (!teamIds.includes(input.teamId)) {
    throw createHttpError(400, 'Select a supported team.')
  }
  if (input.role === 'Supervisor' && input.supervisorId) {
    throw createHttpError(400, 'A Supervisor cannot be assigned to another Supervisor.')
  }

  const accountData = {
    name: input.name,
    email: input.email,
    password: await hashPassword(input.password),
    role: input.role,
    teamId: input.teamId,
  }
  if (input.role === 'Staff Member') {
    const supervisor = await findActiveSupervisor(
      input.teamId,
      input.supervisorId,
    )
    accountData.supervisorId = supervisor._id
  }

  const account = new User(accountData)
  try {
    await account.save()
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(
        409,
        'An account already uses this email or an active Supervisor already owns this team.',
      )
    }
    throw error
  }
  return account
}

async function updateTeamAccount(accountId, input) {
  const account = await User.findOne({
    _id: accountId,
    role: { $in: ['Supervisor', 'Staff Member'] },
  })
  if (!account) throw createHttpError(404, 'Team account was not found.')

  const nextTeamId = input.teamId || account.teamId
  if (!teamIds.includes(nextTeamId)) {
    throw createHttpError(400, 'Select a supported team.')
  }
  const nextIsActive =
    input.isActive === undefined ? account.isActive : input.isActive

  if (account.role === 'Supervisor') {
    if (input.supervisorId) {
      throw createHttpError(400, 'A Supervisor cannot report to another Supervisor.')
    }
    const teamChanged = nextTeamId !== account.teamId
    const deactivated = account.isActive && !nextIsActive
    if (teamChanged || deactivated) {
      const [memberCount, assignedComplaintCount] = await Promise.all([
        User.countDocuments({
          role: 'Staff Member',
          supervisorId: account._id,
        }),
        Complaint.countDocuments({
          assignedSupervisor: account._id,
          status: { $nin: ['Resolved', 'Rejected'] },
        }),
      ])
      if (memberCount || assignedComplaintCount) {
        throw createHttpError(
          409,
          "Move or deactivate this Supervisor's team members and reassign their open complaints first.",
        )
      }
    }
    if (nextIsActive && (teamChanged || !account.isActive)) {
      const conflict = await User.findOne({
        role: 'Supervisor',
        teamId: nextTeamId,
        isActive: true,
        _id: { $ne: account._id },
      }).select('_id')
      if (conflict) {
        throw createHttpError(409, 'An active Supervisor already owns this team.')
      }
    }
    account.teamId = nextTeamId
  } else {
    const teamChanged = nextTeamId !== account.teamId
    if (teamChanged && (await Complaint.countDocuments({
      assignedStaffMember: account._id,
    }))) {
      throw createHttpError(
        409,
        "Reassign this Staff Member's complaint history before changing teams.",
      )
    }
    if (
      account.isActive &&
      !nextIsActive &&
      (await Complaint.countDocuments({
        assignedStaffMember: account._id,
        status: { $nin: ['Resolved', 'Rejected'] },
      }))
    ) {
      throw createHttpError(
        409,
        "Reassign this Staff Member's open complaints before deactivation.",
      )
    }
    account.teamId = nextTeamId
    if (
      teamChanged ||
      input.supervisorId !== undefined ||
      (!account.isActive && nextIsActive)
    ) {
      const supervisorId =
        input.supervisorId || (teamChanged ? undefined : account.supervisorId)
      const supervisor = await findActiveSupervisor(nextTeamId, supervisorId)
      account.supervisorId = supervisor._id
    }
  }

  if (input.name !== undefined) account.name = input.name
  account.isActive = nextIsActive
  try {
    await account.save()
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(409, 'An active Supervisor already owns this team.')
    }
    throw error
  }
  return account
}

async function reassignTeamComplaint(adminId, complaintId, input) {
  if (!Object.hasOwn(input, 'staffMemberId')) {
    throw createHttpError(400, 'Provide a Staff Member ID or null to unassign.')
  }
  const complaint = await Complaint.findById(complaintId)
  if (!complaint) throw createHttpError(404, 'Complaint was not found.')

  const team = getTeamForCategory(complaint.category)
  const supervisor = await findActiveSupervisor(team.id)
  let staffMember = null
  if (input.staffMemberId !== null) {
    staffMember = await User.findOne({
      _id: input.staffMemberId,
      role: 'Staff Member',
      teamId: team.id,
      supervisorId: supervisor._id,
      isActive: true,
    }).select('_id name email')
    if (!staffMember) {
      throw createHttpError(
        404,
        'Active Staff Member was not found in the complaint team.',
      )
    }
  }
  if (
    String(complaint.assignedSupervisor) === String(supervisor._id) &&
    String(complaint.assignedStaffMember || '') ===
      String(staffMember?._id || '')
  ) {
    throw createHttpError(409, 'Complaint already has this assignment.')
  }

  const previousSupervisor = complaint.assignedSupervisor
  const previousStaffMember = complaint.assignedStaffMember
  const previousHistoryLength = complaint.assignmentHistory.length
  complaint.assignedSupervisor = supervisor._id
  complaint.assignedStaffMember = staffMember?._id
  complaint.assignmentHistory.push({
    previousSupervisor,
    newSupervisor: supervisor._id,
    previousStaffMember,
    newStaffMember: staffMember?._id,
    changedBy: adminId,
    note: input.note,
  })

  const notifications = [
    {
      recipient: complaint.submittedBy,
      title: 'Complaint assignment updated',
      message: `${complaint.title} was reassigned by an administrator.`,
      relatedComplaint: complaint._id,
    },
    {
      recipient: supervisor._id,
      title: 'Team complaint assignment updated',
      message: `${complaint.title} is assigned to the ${team.name}.`,
      relatedComplaint: complaint._id,
    },
  ]
  if (
    previousSupervisor &&
    String(previousSupervisor) !== String(supervisor._id)
  ) {
    notifications.push({
      recipient: previousSupervisor,
      title: 'Complaint reassigned to another Supervisor',
      message: `${complaint.title} was reassigned by an administrator.`,
      relatedComplaint: complaint._id,
    })
  }
  if (staffMember) {
    notifications.push({
      recipient: staffMember._id,
      title: 'Complaint assigned to you',
      message: `${complaint.title} was assigned to you by an administrator.`,
      relatedComplaint: complaint._id,
    })
  }
  if (
    previousStaffMember &&
    String(previousStaffMember) !== String(staffMember?._id || '')
  ) {
    notifications.push({
      recipient: previousStaffMember,
      title: 'Complaint reassigned',
      message: `${complaint.title} was reassigned by an administrator.`,
      relatedComplaint: complaint._id,
    })
  }

  let complaintSaved = false
  try {
    await complaint.save()
    complaintSaved = true
    const otherAdminIds = await getActiveAdminIds(adminId)
    notifications.push(
      ...otherAdminIds.map((recipient) => ({
        recipient,
        title: 'Team complaint assignment updated',
        message: `${complaint.title} was reassigned by an administrator.`,
        relatedComplaint: complaint._id,
      })),
    )
    await insertNotificationBatch(notifications)
  } catch (error) {
    if (complaintSaved) {
      complaint.assignedSupervisor = previousSupervisor
      complaint.assignedStaffMember = previousStaffMember
      complaint.assignmentHistory.splice(previousHistoryLength)
      try {
        await complaint.save()
      } catch (rollbackError) {
        error.rollbackError = rollbackError
      }
    }
    throw error
  }
  return getAdminComplaint(complaint._id)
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
  createTeamAccount,
  getAdminComplaint,
  getAdminComplaints,
  getAdminDashboard,
  getAdminNotifications,
  getAdminStaff,
  getAdminStaffComplaints,
  getAdminStudents,
  getAdminTeamAccounts,
  getAdminTeamComplaints,
  getAdminTeams,
  markAllAdminNotificationsRead,
  markAdminNotificationRead,
  reassignComplaint,
  reassignTeamComplaint,
  updateComplaintStatus,
  updateStaffAccount,
  updateTeamAccount,
}
