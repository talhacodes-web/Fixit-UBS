const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const mongoose = require('mongoose')
const app = require('../src/app')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const {
  createTeamAccount,
  getAdminComplaints,
  getAdminTeamComplaints,
  getAdminTeams,
  reassignComplaint,
  reassignTeamComplaint,
  updateComplaintStatus,
  updateTeamAccount,
  updateStaffAccount,
} = require('../src/services/admin.service')

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

function createComplaintRecord(status = 'Pending') {
  return {
    _id: new mongoose.Types.ObjectId(),
    title: 'Broken classroom power outlet',
    category: 'Electrical Problems',
    submittedBy: new mongoose.Types.ObjectId(),
    assignedStaff: new mongoose.Types.ObjectId(),
    assignedSupervisor: new mongoose.Types.ObjectId(),
    status,
    statusHistory: [],
    assignmentHistory: [],
    save: async function save() {},
  }
}

test('Admin APIs reject requests without an Admin session', async () => {
  const response = await fetch(`${baseUrl}/api/admin/complaints`)
  assert.equal(response.status, 401)
})

test('Admin complaint filters and team complaint assignment work', async (t) => {
  const originalFind = Complaint.find
  const originalCountDocuments = Complaint.countDocuments
  let capturedFilter
  let capturedSkip
  let capturedLimit
  const query = {
    sort() {
      return this
    },
    skip(value) {
      capturedSkip = value
      return this
    },
    limit(value) {
      capturedLimit = value
      return this
    },
    populate() {
      return this
    },
    then(resolve, reject) {
      return Promise.resolve([]).then(resolve, reject)
    },
  }

  Complaint.find = (filter) => {
    capturedFilter = filter
    return query
  }
  Complaint.countDocuments = async () => 0

  try {
    await getAdminComplaints({
      q: 'plug.*',
      page: 2,
      limit: 10,
      status: 'Pending',
      category: 'Electrical Problems',
    })

    await t.test('Admin can reassign a complaint within its category team', async () => {
      const adminId = new mongoose.Types.ObjectId()
      const supervisorId = new mongoose.Types.ObjectId()
      const previousSupervisorId = new mongoose.Types.ObjectId()
      const memberId = new mongoose.Types.ObjectId()
      const previousMemberId = new mongoose.Types.ObjectId()
      const complaint = {
        ...createComplaintRecord(),
        assignedSupervisor: previousSupervisorId,
        assignedStaffMember: previousMemberId,
      }
      const originalFindById = Complaint.findById
      const originalUserFindOne = User.findOne
      const originalUserFind = User.find
      const originalInsertMany = Notification.insertMany
      const originalDeleteMany = Notification.deleteMany
      let notifications = []
      let failFirstNotificationBatch = true
      Complaint.findById = () => ({
        populate() {
          return this
        },
        then(resolve, reject) {
          return Promise.resolve(complaint).then(resolve, reject)
        },
      })
      User.findOne = (filter) => ({
        select: async () =>
          filter.role === 'Supervisor'
            ? { _id: supervisorId, teamId: 'electrical' }
            : { _id: memberId, teamId: 'electrical' },
      })
      User.find = () => ({
        select() {
          return this
        },
        lean: async () => [],
      })
      Notification.insertMany = async (inputs) => {
        if (failFirstNotificationBatch) {
          failFirstNotificationBatch = false
          throw new Error('Admin reassignment notification failed.')
        }
        notifications = inputs
        return inputs
      }
      Notification.deleteMany = async () => ({ deletedCount: 0 })

      try {
        await assert.rejects(
          reassignTeamComplaint(adminId, complaint._id, {
            staffMemberId: memberId,
            note: 'Reassign for follow-up.',
          }),
          /Admin reassignment notification failed/,
        )
        assert.equal(
          String(complaint.assignedSupervisor),
          String(previousSupervisorId),
        )
        assert.equal(
          String(complaint.assignedStaffMember),
          String(previousMemberId),
        )
        assert.equal(complaint.assignmentHistory.length, 0)

        await reassignTeamComplaint(adminId, complaint._id, {
          staffMemberId: memberId,
          note: 'Reassign for follow-up.',
        })
        assert.equal(String(complaint.assignedSupervisor), String(supervisorId))
        assert.equal(String(complaint.assignedStaffMember), String(memberId))
        assert.equal(
          String(complaint.assignmentHistory[0].previousStaffMember),
          String(previousMemberId),
        )
        assert.ok(
          notifications.some(
            (notification) => String(notification.recipient) === String(memberId),
          ),
        )
        assert.ok(
          notifications.some(
            (notification) =>
              String(notification.recipient) === String(complaint.submittedBy),
          ),
        )
      } finally {
        Complaint.findById = originalFindById
        User.findOne = originalUserFindOne
        User.find = originalUserFind
        Notification.insertMany = originalInsertMany
        Notification.deleteMany = originalDeleteMany
      }
    })
    assert.equal(capturedSkip, 10)
    assert.equal(capturedLimit, 10)
    assert.equal(capturedFilter.status, 'Pending')
    assert.equal(capturedFilter.category, 'Electrical Problems')
    assert.equal(capturedFilter.$or[0].title.source, 'plug\\.\\*')
  } finally {
    Complaint.find = originalFind
    Complaint.countDocuments = originalCountDocuments
  }
})

test('Admin team summaries include every team and member workload', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const memberId = new mongoose.Types.ObjectId()
  const originalUserFind = User.find
  const originalAggregate = Complaint.aggregate
  User.find = () => ({
    select() {
      return this
    },
    sort() {
      return this
    },
    lean: async () => [
      {
        _id: supervisorId,
        role: 'Supervisor',
        teamId: 'electrical',
        isActive: true,
      },
      {
        _id: memberId,
        role: 'Staff Member',
        teamId: 'electrical',
        supervisorId,
        isActive: true,
      },
    ],
  })
  Complaint.aggregate = (pipeline) => {
    if (pipeline[0].$match) {
      return Promise.resolve([
        {
          _id: memberId,
          total: 4,
          pending: 2,
          inProgress: 1,
          resolved: 1,
          rejected: 0,
        },
      ])
    }
    if (pipeline[0].$group._id.category) {
      return Promise.resolve([
        {
          _id: { category: 'Electrical Problems', status: 'Pending' },
          total: 3,
          unassigned: 1,
        },
        {
          _id: { category: 'Electrical Problems', status: 'Resolved' },
          total: 2,
          unassigned: 0,
        },
      ])
    }
    if (pipeline[0].$group._id === '$assignedSupervisor') {
      return Promise.resolve([
        {
          _id: supervisorId,
          total: 5,
          pending: 3,
          inProgress: 0,
          resolved: 2,
          rejected: 0,
        },
      ])
    }
    return Promise.resolve([])
  }

  try {
    const teams = await getAdminTeams()
    const electrical = teams.find((team) => team.teamId === 'electrical')
    assert.equal(teams.length, 5)
    assert.equal(electrical.totalComplaints, 5)
    assert.equal(electrical.unassignedComplaints, 1)
    assert.equal(electrical.assignedComplaints, 4)
    assert.equal(electrical.supervisor.workload.total, 5)
    assert.equal(electrical.members[0].workload.total, 4)
    assert.equal(teams.find((team) => team.teamId === 'sanitary').totalComplaints, 0)
  } finally {
    User.find = originalUserFind
    Complaint.aggregate = originalAggregate
  }
})

test('Admin team complaint route scopes results to the path team', async () => {
  const originalFind = Complaint.find
  const originalCountDocuments = Complaint.countDocuments
  let capturedFilter
  const query = {
    sort() {
      return this
    },
    skip() {
      return this
    },
    limit() {
      return this
    },
    populate() {
      return this
    },
    then(resolve, reject) {
      return Promise.resolve([]).then(resolve, reject)
    },
  }
  Complaint.find = (filter) => {
    capturedFilter = filter
    return query
  }
  Complaint.countDocuments = async () => 0

  try {
    await getAdminTeamComplaints('sanitary', {
      teamId: 'it',
      category: 'Internet / Computer Issues',
    })
    assert.deepEqual(capturedFilter.category, {
      $in: ['Bathroom / Cleanliness'],
    })
  } finally {
    Complaint.find = originalFind
    Complaint.countDocuments = originalCountDocuments
  }
})

test('Admin can create a Staff Member linked to an active team Supervisor', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const originalFindOne = User.findOne
  const originalSave = User.prototype.save
  let supervisorFilter
  User.findOne = (filter) => {
    supervisorFilter = filter
    return { select: async () => ({ _id: supervisorId, teamId: 'electrical' }) }
  }
  User.prototype.save = async function save() {
    return this
  }

  try {
    const account = await createTeamAccount({
      name: 'Electrical Member',
      email: 'electrical-member@example.test',
      password: 'Secure-password-123!',
      role: 'Staff Member',
      teamId: 'electrical',
    })
    assert.equal(account.role, 'Staff Member')
    assert.equal(account.teamId, 'electrical')
    assert.equal(String(account.supervisorId), String(supervisorId))
    assert.notEqual(account.password, 'Secure-password-123!')
    assert.deepEqual(supervisorFilter, {
      role: 'Supervisor',
      teamId: 'electrical',
      isActive: true,
    })
  } finally {
    User.findOne = originalFindOne
    User.prototype.save = originalSave
  }
})

test('Admin cannot deactivate a Staff Member with open assignments', async () => {
  const memberId = new mongoose.Types.ObjectId()
  const account = {
    _id: memberId,
    role: 'Staff Member',
    teamId: 'electrical',
    supervisorId: new mongoose.Types.ObjectId(),
    isActive: true,
  }
  const originalFindOne = User.findOne
  const originalComplaintCount = Complaint.countDocuments
  User.findOne = () => Promise.resolve(account)
  Complaint.countDocuments = async (filter) =>
    filter.assignedStaffMember === memberId ? 1 : 0

  try {
    await assert.rejects(
      updateTeamAccount(memberId, { isActive: false }),
      (error) => error.statusCode === 409,
    )
    assert.equal(account.isActive, true)
  } finally {
    User.findOne = originalFindOne
    Complaint.countDocuments = originalComplaintCount
  }
})

test('Admin status changes append history and notify the student', async () => {
  const adminId = new mongoose.Types.ObjectId()
  const complaint = createComplaintRecord()
  const originalFindById = Complaint.findById
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  let notifications = []
  Complaint.findById = () => Promise.resolve(complaint)
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [],
  })
  Notification.insertMany = async (inputs) => {
    notifications = inputs
    return inputs
  }

  try {
    const updated = await updateComplaintStatus(adminId, complaint._id, {
      status: 'Rejected',
      note: 'Duplicate request.',
    })
    assert.equal(updated.status, 'Rejected')
    assert.equal(updated.statusHistory[0].previousStatus, 'Pending')
    assert.equal(updated.statusHistory[0].updatedBy, adminId)
    assert.equal(notifications[0].recipient, complaint.submittedBy)
    assert.equal(notifications[0].relatedComplaint, complaint._id)
    assert.ok(
      notifications.some(
        (notification) =>
          notification.recipient === complaint.assignedSupervisor,
      ),
    )
  } finally {
    Complaint.findById = originalFindById
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
  }
})

test('Admin status changes roll back when student notification creation fails', async () => {
  const complaint = createComplaintRecord()
  const originalFindById = Complaint.findById
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  const originalNotificationDeleteMany = Notification.deleteMany
  let saveCount = 0
  complaint.save = async function save() {
    saveCount += 1
  }
  Complaint.findById = () => Promise.resolve(complaint)
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [],
  })
  Notification.insertMany = async () => {
    throw new Error('Notification unavailable.')
  }
  Notification.deleteMany = async () => ({ deletedCount: 0 })

  try {
    await assert.rejects(
      updateComplaintStatus(new mongoose.Types.ObjectId(), complaint._id, {
        status: 'Resolved',
      }),
      /Notification unavailable/,
    )
    assert.equal(complaint.status, 'Pending')
    assert.equal(complaint.statusHistory.length, 0)
    assert.equal(saveCount, 2)
  } finally {
    Complaint.findById = originalFindById
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
    Notification.deleteMany = originalNotificationDeleteMany
  }
})

test('Admin reassignment requires category confirmation for an override', async () => {
  const adminId = new mongoose.Types.ObjectId()
  const complaint = createComplaintRecord()
  const previousStaff = complaint.assignedStaff
  const newStaff = {
    _id: new mongoose.Types.ObjectId(),
    assignedCategories: ['Furniture Problems'],
  }
  const originalFindById = Complaint.findById
  const originalUserFindOne = User.findOne
  const originalInsertMany = Notification.insertMany
  let notifications = []
  Complaint.findById = () => Promise.resolve(complaint)
  User.findOne = () => ({
    select: async () => newStaff,
  })
  Notification.insertMany = async (documents) => {
    notifications = documents
    return documents
  }

  try {
    await assert.rejects(
      reassignComplaint(adminId, complaint._id, {
        staffId: newStaff._id,
        overrideCategory: false,
      }),
      (error) => error.statusCode === 409,
    )
    assert.equal(complaint.assignedStaff, previousStaff)
    assert.equal(notifications.length, 0)

    await reassignComplaint(adminId, complaint._id, {
      staffId: newStaff._id,
      overrideCategory: true,
    })
    assert.equal(String(complaint.assignedStaff), String(newStaff._id))
    assert.equal(complaint.assignmentHistory[0].changedBy, adminId)
    assert.equal(complaint.assignmentHistory[0].note, 'Admin category override.')
    assert.equal(notifications.length, 3)
    assert.ok(notifications.some((item) => String(item.recipient) === String(newStaff._id)))
    assert.ok(notifications.some((item) => String(item.recipient) === String(previousStaff)))
    assert.ok(
      notifications.some(
        (item) => String(item.recipient) === String(complaint.assignedSupervisor),
      ),
    )
  } finally {
    Complaint.findById = originalFindById
    User.findOne = originalUserFindOne
    Notification.insertMany = originalInsertMany
  }
})

test('category removal is blocked until existing complaints are reassigned', async () => {
  const staff = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Electrical Staff',
    assignedCategories: ['Electrical Problems', 'Furniture Problems'],
    isActive: true,
    save: async function save() {},
  }
  const originalUserFindOne = User.findOne
  const originalCountDocuments = Complaint.countDocuments
  User.findOne = () => Promise.resolve(staff)
  Complaint.countDocuments = async () => 1

  try {
    await assert.rejects(
      updateStaffAccount(staff._id, {
        assignedCategories: ['Electrical Problems'],
      }),
      (error) => error.statusCode === 409,
    )
    assert.deepEqual(staff.assignedCategories, [
      'Electrical Problems',
      'Furniture Problems',
    ])
  } finally {
    User.findOne = originalUserFindOne
    Complaint.countDocuments = originalCountDocuments
  }
})

test('active Staff cannot acquire a category already owned by another active account', async () => {
  const staff = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Electrical Staff',
    assignedCategories: ['Electrical Problems'],
    isActive: true,
    save: async function save() {},
  }
  const originalUserFindOne = User.findOne
  let ownershipFilter
  User.findOne = (filter) => {
    if (filter.assignedCategories) {
      ownershipFilter = filter
      return { select: async () => ({ name: 'Another Staff' }) }
    }
    return Promise.resolve(staff)
  }

  try {
    await assert.rejects(
      updateStaffAccount(staff._id, {
        assignedCategories: ['Electrical Problems'],
      }),
      (error) => error.statusCode === 409,
    )
    assert.deepEqual(ownershipFilter.assignedCategories, {
      $in: ['Electrical Problems'],
    })
    assert.deepEqual(ownershipFilter._id, { $ne: staff._id })
  } finally {
    User.findOne = originalUserFindOne
  }
})
