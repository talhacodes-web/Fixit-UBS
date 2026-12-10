const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Complaint = require('../src/models/complaint.model')
const Department = require('../src/models/department.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const {
  assignTeamComplaint,
  getSupervisorComplaints,
  getSupervisorDashboard,
} = require('../src/services/supervisor.service')

function createQuery(result) {
  return {
    populate() {
      return this
    },
    sort() {
      return this
    },
    limit() {
      return this
    },
    select() {
      return this
    },
    lean() {
      return Promise.resolve(result)
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject)
    },
  }
}

function makeComplaint(supervisorId) {
  return {
    _id: new mongoose.Types.ObjectId(),
    title: 'Broken classroom power outlet',
    category: 'Electrical Problems',
    assignedSupervisor: supervisorId,
    assignedStaffMember: undefined,
    status: 'Pending',
    isClosed: false,
    assignmentHistory: [],
    async save() {},
  }
}

test('Supervisor complaint list is scoped to the logged-in Supervisor and team', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const originalFind = Complaint.find
  let filter
  Complaint.find = (query) => {
    filter = query
    return createQuery([])
  }

  try {
    await getSupervisorComplaints({
      _id: supervisorId,
      role: 'Supervisor',
      teamId: 'electrical',
    })
    assert.deepEqual(filter, {
      assignedSupervisor: supervisorId,
      category: { $in: ['Electrical Problems'] },
    })
  } finally {
    Complaint.find = originalFind
  }
})

test('Supervisor complaint list supports department-routed complaints', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const departmentId = new mongoose.Types.ObjectId()
  const originalFind = Complaint.find
  let filter
  Complaint.find = (query) => {
    filter = query
    return createQuery([])
  }

  try {
    await getSupervisorComplaints({
      _id: supervisorId,
      role: 'Supervisor',
      department: departmentId,
    })
    assert.deepEqual(filter, {
      assignedSupervisor: supervisorId,
      department: departmentId,
    })
  } finally {
    Complaint.find = originalFind
  }
})

test('Supervisor dashboard reports team counts and only its four members', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const memberIds = Array.from(
    { length: 4 },
    () => new mongoose.Types.ObjectId(),
  )
  const originalAggregate = Complaint.aggregate
  const originalCountDocuments = Complaint.countDocuments
  const originalFind = Complaint.find
  const originalUserFind = User.find
  const originalNotificationCount = Notification.countDocuments
  let memberFilter
  let complaintMatches = 0

  Complaint.aggregate = async (pipeline) => {
    complaintMatches += 1
    assert.deepEqual(pipeline[0].$match, {
      assignedSupervisor: supervisorId,
      category: { $in: ['Electrical Problems'] },
      ...(complaintMatches === 2
        ? { assignedStaffMember: { $exists: true, $ne: null } }
        : {}),
    })
    return complaintMatches === 1
      ? [{ _id: 'Pending', count: 1 }, { _id: 'In Progress', count: 1 }]
      : [{ _id: memberIds[0], total: 1, pending: 0, inProgress: 0, resolved: 1 }]
  }
  Complaint.countDocuments = async (filter) =>
    filter.assignedStaffMember === null ? 1 : 1
  Complaint.find = () => createQuery([])
  User.find = (filter) => {
    memberFilter = filter
    return createQuery(
      memberIds.map((_id, index) => ({
        _id,
        name: `Member ${index + 1}`,
        teamId: 'electrical',
        supervisorId,
        isActive: true,
      })),
    )
  }
  Notification.countDocuments = async (filter) => {
    assert.deepEqual(filter, { recipient: supervisorId, isRead: false })
    return 2
  }

  try {
    const dashboard = await getSupervisorDashboard({
      _id: supervisorId,
      role: 'Supervisor',
      teamId: 'electrical',
    })
    assert.deepEqual(memberFilter, {
      role: 'Staff Member',
      supervisorId,
    })
    assert.equal(dashboard.teamName, 'Electrical Team')
    assert.equal(dashboard.totalComplaints, 2)
    assert.equal(dashboard.unassignedComplaints, 1)
    assert.equal(dashboard.assignedComplaints, 1)
    assert.equal(dashboard.teamMembers.length, 4)
    assert.equal(dashboard.teamMembers[0].workload.total, 1)
    assert.equal(dashboard.unreadNotifications, 2)
  } finally {
    Complaint.aggregate = originalAggregate
    Complaint.countDocuments = originalCountDocuments
    Complaint.find = originalFind
    User.find = originalUserFind
    Notification.countDocuments = originalNotificationCount
  }
})

test('Department-based Supervisor dashboard includes its complaints and members', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const departmentId = new mongoose.Types.ObjectId()
  const originalAggregate = Complaint.aggregate
  const originalCountDocuments = Complaint.countDocuments
  const originalComplaintFind = Complaint.find
  const originalUserFind = User.find
  const originalNotificationCount = Notification.countDocuments
  const originalDepartmentFindById = Department.findById
  let memberFilter

  Complaint.aggregate = async (pipeline) => {
    const filter = pipeline[0].$match
    assert.equal(String(filter.assignedSupervisor), String(supervisorId))
    assert.equal(String(filter.department), String(departmentId))
    return []
  }
  Complaint.countDocuments = async () => 0
  Complaint.find = () => createQuery([])
  User.find = (filter) => {
    memberFilter = filter
    return createQuery([])
  }
  Notification.countDocuments = async () => 0
  Department.findById = () => ({
    select() {
      return this
    },
    lean: async () => ({ name: 'Student Affairs' }),
  })

  try {
    const dashboard = await getSupervisorDashboard({
      _id: supervisorId,
      role: 'Supervisor',
      department: departmentId,
    })
    assert.equal(dashboard.teamName, 'Student Affairs')
    assert.deepEqual(memberFilter, {
      role: 'Staff Member',
      supervisorId,
    })
  } finally {
    Complaint.aggregate = originalAggregate
    Complaint.countDocuments = originalCountDocuments
    Complaint.find = originalComplaintFind
    User.find = originalUserFind
    Notification.countDocuments = originalNotificationCount
    Department.findById = originalDepartmentFindById
  }
})

test('Supervisor assigns and reassigns only to an active member of their team', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const staffMemberId = new mongoose.Types.ObjectId()
  const adminId = new mongoose.Types.ObjectId()
  const complaint = makeComplaint(supervisorId)
  const originalComplaintFindOne = Complaint.findOne
  const originalUserFindOne = User.findOne
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  const originalNotificationDeleteMany = Notification.deleteMany
  let complaintFilter
  let staffFilter
  let notificationInputs

  Complaint.findOne = (filter) => {
    complaintFilter = filter
    return complaintFilter._id
      ? createQuery(complaint)
      : Promise.resolve(complaint)
  }
  User.findOne = (filter) => {
    staffFilter = filter
    return {
      select: async () => ({
        _id: staffMemberId,
        name: 'Electrical Staff Member 1',
        email: 'member@example.test',
        teamId: 'electrical',
      }),
    }
  }
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [{ _id: adminId }],
  })
  Notification.insertMany = async (inputs) => {
    notificationInputs = inputs
    return inputs
  }
  Notification.deleteMany = async () => ({ deletedCount: 0 })

  try {
    const updated = await assignTeamComplaint(
      { _id: supervisorId, role: 'Supervisor', teamId: 'electrical' },
      complaint._id,
      { staffMemberId: String(staffMemberId), note: 'Assign for repair.' },
    )
    assert.deepEqual(complaintFilter, {
      assignedSupervisor: supervisorId,
      category: { $in: ['Electrical Problems'] },
      _id: complaint._id,
    })
    assert.deepEqual(staffFilter, {
      _id: String(staffMemberId),
      role: 'Staff Member',
      supervisorId,
      isActive: true,
    })
    assert.equal(String(updated.assignedStaffMember), String(staffMemberId))
    assert.equal(String(updated.assignmentHistory[0].changedBy), String(supervisorId))
    assert.equal(notificationInputs.length, 2)
    assert.equal(String(notificationInputs[0].recipient), String(staffMemberId))
    assert.ok(
      notificationInputs.some(
        (notification) => String(notification.recipient) === String(adminId),
      ),
    )
  } finally {
    Complaint.findOne = originalComplaintFindOne
    User.findOne = originalUserFindOne
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
    Notification.deleteMany = originalNotificationDeleteMany
  }
})

test('Supervisor cannot assign a complaint outside their team', async () => {
  const originalFindOne = Complaint.findOne
  Complaint.findOne = () => Promise.resolve(null)

  try {
    await assert.rejects(
      assignTeamComplaint(
        {
          _id: new mongoose.Types.ObjectId(),
          role: 'Supervisor',
          teamId: 'sanitary',
        },
        new mongoose.Types.ObjectId(),
        { staffMemberId: new mongoose.Types.ObjectId() },
      ),
      (error) => error.statusCode === 404,
    )
  } finally {
    Complaint.findOne = originalFindOne
  }
})

test('Supervisor assignment rolls back if member notification delivery fails', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const previousMemberId = new mongoose.Types.ObjectId()
  const staffMemberId = new mongoose.Types.ObjectId()
  const complaint = {
    ...makeComplaint(supervisorId),
    assignedStaffMember: previousMemberId,
  }
  const originalComplaintFindOne = Complaint.findOne
  const originalUserFindOne = User.findOne
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  const originalNotificationDeleteMany = Notification.deleteMany
  let saveCalls = 0

  complaint.save = async () => { saveCalls += 1 }
  Complaint.findOne = () => Promise.resolve(complaint)
  User.findOne = () => ({
    select: async () => ({ _id: staffMemberId }),
  })
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [],
  })
  Notification.insertMany = async () => {
    throw new Error('Notification store unavailable')
  }
  Notification.deleteMany = async () => ({ deletedCount: 0 })

  try {
    await assert.rejects(
      assignTeamComplaint(
        { _id: supervisorId, role: 'Supervisor', teamId: 'electrical' },
        complaint._id,
        { staffMemberId },
      ),
      /Notification store unavailable/,
    )
    assert.equal(String(complaint.assignedStaffMember), String(previousMemberId))
    assert.equal(complaint.assignmentHistory.length, 0)
    assert.equal(saveCalls, 2)
  } finally {
    Complaint.findOne = originalComplaintFindOne
    User.findOne = originalUserFindOne
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
    Notification.deleteMany = originalNotificationDeleteMany
  }
})
