const Complaint = require('../models/complaint.model')
const User = require('../models/user.model')
const Department = require('../models/department.model')
const {
  getActiveAdminIds,
  getRecipientNotificationSummary,
  insertNotificationBatch,
} = require('./notification.service')
const {
  complaintCategories,
  getTeamForCategory,
} = require('../constants/complaintCategories')
const createHttpError = require('../utils/httpError.util')

const complaintStatuses = Object.freeze([
  'Pending',
  'In Progress',
  'Resolved',
  'Rejected',
])

function getCategoriesForTeam(teamId) {
  return complaintCategories.filter(
    (category) => getTeamForCategory(category).id === teamId,
  )
}

function getSupervisorComplaintFilter(supervisor) {
  if (supervisor.role !== 'Supervisor') {
    throw createHttpError(403, 'Supervisor team assignment is unavailable.')
  }

  const categories = getCategoriesForTeam(supervisor.teamId)
  const departmentFilters = []
  if (supervisor.department) {
    departmentFilters.push({ department: supervisor.department })
  }
  if (categories.length) {
    departmentFilters.push({ category: { $in: categories } })
  }
  if (!departmentFilters.length) {
    throw createHttpError(403, 'Supervisor team assignment is unavailable.')
  }
  return {
    assignedSupervisor: supervisor._id,
    ...(departmentFilters.length === 1
      ? departmentFilters[0]
      : { $or: departmentFilters }),
  }
}

function populateComplaint(query) {
  return query
    .populate('submittedBy', 'name email studentId')
    .populate('assignedSupervisor', 'name email teamId')
    .populate('assignedStaffMember', 'name email teamId isActive')
    .populate('department', 'name code')
    .populate('subcategory', 'name')
    .populate('resolvedBy', 'name role')
    .populate('statusHistory.updatedBy', 'name role')
    .populate('resolutionNotesHistory.addedBy', 'name role')
    .populate('assignmentHistory.previousSupervisor', 'name role teamId')
    .populate('assignmentHistory.newSupervisor', 'name role teamId')
    .populate('assignmentHistory.previousStaffMember', 'name role teamId')
    .populate('assignmentHistory.newStaffMember', 'name role teamId')
}

function getSupervisorComplaints(supervisor) {
  return populateComplaint(
    Complaint.find(getSupervisorComplaintFilter(supervisor)).sort({
      createdAt: -1,
    }),
  )
}

function getSupervisorComplaint(supervisor, complaintId) {
  return populateComplaint(
    Complaint.findOne({
      ...getSupervisorComplaintFilter(supervisor),
      _id: complaintId,
    }),
  )
}

async function getSupervisorDashboard(supervisor) {
  const complaintFilter = getSupervisorComplaintFilter(supervisor)
  const unassignedFilter = {
    ...complaintFilter,
    assignedStaffMember: null,
    status: { $nin: ['Resolved', 'Rejected'] },
  }
  const assignedFilter = {
    ...complaintFilter,
    assignedStaffMember: { $exists: true, $ne: null },
  }
  const [
    statusRows,
    unassignedCount,
    assignedCount,
    members,
    workloadRows,
    recentComplaints,
    notificationSummary,
    department,
  ] = await Promise.all([
    Complaint.aggregate([
      { $match: complaintFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Complaint.countDocuments(unassignedFilter),
    Complaint.countDocuments(assignedFilter),
    User.find({
      role: 'Staff Member',
      supervisorId: supervisor._id,
    })
      .select('name email teamId supervisorId isActive')
      .sort({ name: 1 })
      .lean(),
    Complaint.aggregate([
      { $match: assignedFilter },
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
        },
      },
    ]),
    populateComplaint(
      Complaint.find(complaintFilter).sort({ createdAt: -1 }).limit(10),
    ),
    getRecipientNotificationSummary(supervisor._id),
    supervisor.department
      ? Department.findById(supervisor.department).select('name').lean()
      : Promise.resolve(null),
  ])
  const complaintsByStatus = Object.fromEntries(
    complaintStatuses.map((status) => [status, 0]),
  )
  for (const row of statusRows) complaintsByStatus[row._id] = row.count

  const workloadByMember = new Map(
    workloadRows.map(({ _id, ...workload }) => [String(_id), workload]),
  )
  const legacyCategories = getCategoriesForTeam(supervisor.teamId)
  const legacyTeam = legacyCategories.length
    ? getTeamForCategory(legacyCategories[0])
    : null

  return {
    teamId: supervisor.teamId,
    teamName: department?.name || legacyTeam?.name || 'Team',
    totalComplaints: Object.values(complaintsByStatus).reduce(
      (total, count) => total + count,
      0,
    ),
    unassignedComplaints: unassignedCount,
    assignedComplaints: assignedCount,
    complaintsByStatus,
    unreadNotifications: notificationSummary.unreadCount,
    teamMembers: members.map((member) => ({
      ...member,
      workload: workloadByMember.get(String(member._id)) || {
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
      },
    })),
    recentComplaints,
  }
}

async function assignTeamComplaint(supervisor, complaintId, input) {
  const complaint = await Complaint.findOne({
    ...getSupervisorComplaintFilter(supervisor),
    _id: complaintId,
  })
  if (!complaint) {
    throw createHttpError(404, 'Complaint was not found.')
  }
  if (
    complaint.isClosed ||
    ['Resolved', 'Rejected'].includes(complaint.status)
  ) {
    throw createHttpError(409, 'Closed or rejected complaints cannot be assigned.')
  }

  const staffMember = await User.findOne({
    _id: input.staffMemberId,
    role: 'Staff Member',
    supervisorId: supervisor._id,
    isActive: true,
  }).select('_id name email teamId')
  if (!staffMember) {
    throw createHttpError(
      404,
      'Active Staff Member was not found in your team.',
    )
  }
  if (String(complaint.assignedStaffMember) === String(staffMember._id)) {
    throw createHttpError(409, 'Complaint is already assigned to this member.')
  }

  const previousStaffMember = complaint.assignedStaffMember
  const previousHistoryLength = complaint.assignmentHistory.length
  complaint.assignedStaffMember = staffMember._id
  complaint.assignmentHistory.push({
    previousStaffMember,
    newStaffMember: staffMember._id,
    changedBy: supervisor._id,
    note: input.note || undefined,
  })
  await complaint.save()

  const notifications = [
    {
      recipient: staffMember._id,
      title: previousStaffMember ? 'Complaint reassigned to you' : 'Complaint assigned to you',
      message: `${complaint.title} was assigned to you by your Supervisor.`,
      relatedComplaint: complaint._id,
    },
  ]
  if (previousStaffMember) {
    notifications.push({
      recipient: previousStaffMember,
      title: 'Complaint reassigned',
      message: `${complaint.title} was reassigned to another team member.`,
      relatedComplaint: complaint._id,
    })
  }

  try {
    const adminIds = await getActiveAdminIds()
    notifications.push(
      ...adminIds.map((adminId) => ({
        recipient: adminId,
        title: previousStaffMember
          ? 'Team complaint reassigned'
          : 'Team complaint assigned',
        message: `${complaint.title} was assigned within your team.`,
        relatedComplaint: complaint._id,
      })),
    )
    await insertNotificationBatch(notifications)
  } catch (error) {
    complaint.assignedStaffMember = previousStaffMember
    complaint.assignmentHistory.splice(previousHistoryLength)
    try {
      await complaint.save()
    } catch (rollbackError) {
      error.complaintRollbackError = rollbackError
    }
    throw error
  }

  return getSupervisorComplaint(supervisor, complaint._id)
}

module.exports = {
  assignTeamComplaint,
  getSupervisorComplaint,
  getSupervisorComplaints,
  getSupervisorDashboard,
}
