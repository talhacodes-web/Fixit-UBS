const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const mongoose = require('mongoose')
const app = require('../src/app')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const {
  getAdminComplaints,
  reassignComplaint,
  updateComplaintStatus,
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

test('Admin complaint filters are escaped and paginated', async () => {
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

test('Admin status changes append history and notify the student', async () => {
  const adminId = new mongoose.Types.ObjectId()
  const complaint = createComplaintRecord()
  const originalFindById = Complaint.findById
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  let notification
  Complaint.findById = () => Promise.resolve(complaint)
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [],
  })
  Notification.insertMany = async (inputs) => {
    notification = inputs[0]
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
    assert.equal(notification.recipient, complaint.submittedBy)
    assert.equal(notification.relatedComplaint, complaint._id)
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
    assert.equal(notifications.length, 2)
    assert.ok(notifications.some((item) => String(item.recipient) === String(newStaff._id)))
    assert.ok(notifications.some((item) => String(item.recipient) === String(previousStaff)))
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
