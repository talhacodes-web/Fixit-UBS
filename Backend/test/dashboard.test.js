const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const { getAdminDashboard } = require('../src/services/admin.service')
const { getStudentDashboard } = require('../src/services/complaint.service')
const { getStaffDashboard } = require('../src/services/staffComplaint.service')

function createListQuery(results) {
  return {
    sort() {
      return this
    },
    limit() {
      return this
    },
    populate() {
      return this
    },
    select() {
      return this
    },
    lean() {
      return Promise.resolve(results)
    },
    then(resolve, reject) {
      return Promise.resolve(results).then(resolve, reject)
    },
  }
}

test('Student dashboard summarizes only the signed-in student complaints', async () => {
  const studentId = new mongoose.Types.ObjectId()
  const originalAggregate = Complaint.aggregate
  const originalFind = Complaint.find
  const originalCountDocuments = Notification.countDocuments
  let aggregateMatch
  let complaintFilter
  Complaint.aggregate = async (pipeline) => {
    aggregateMatch = pipeline[0].$match
    return [
      { _id: 'Pending', count: 2 },
      { _id: 'Resolved', count: 1 },
    ]
  }
  Complaint.find = (filter) => {
    complaintFilter = filter
    return createListQuery([{ _id: 'recent' }])
  }
  Notification.countDocuments = async (filter) => {
    assert.deepEqual(filter, { recipient: studentId, isRead: false })
    return 3
  }

  try {
    const dashboard = await getStudentDashboard(studentId)
    assert.deepEqual(aggregateMatch, { submittedBy: studentId })
    assert.deepEqual(complaintFilter, { submittedBy: studentId })
    assert.equal(dashboard.totalComplaints, 3)
    assert.equal(dashboard.complaintsByStatus.Pending, 2)
    assert.equal(dashboard.complaintsByStatus.Resolved, 1)
    assert.equal(dashboard.unreadNotifications, 3)
  } finally {
    Complaint.aggregate = originalAggregate
    Complaint.find = originalFind
    Notification.countDocuments = originalCountDocuments
  }
})

test('Staff Member dashboard summarizes only complaints assigned to that account', async () => {
  const staffId = new mongoose.Types.ObjectId()
  const originalAggregate = Complaint.aggregate
  const originalFind = Complaint.find
  const originalCountDocuments = Notification.countDocuments
  let aggregateMatch
  let complaintFilter
  Complaint.aggregate = async (pipeline) => {
    aggregateMatch = pipeline[0].$match
    return [{ _id: 'In Progress', count: 2 }]
  }
  Complaint.find = (filter) => {
    complaintFilter = filter
    return createListQuery([{ _id: 'recent' }])
  }
  Notification.countDocuments = async () => 1

  try {
    const dashboard = await getStaffDashboard(staffId)
    assert.deepEqual(aggregateMatch, { assignedStaffMember: staffId })
    assert.deepEqual(complaintFilter, { assignedStaffMember: staffId })
    assert.equal(dashboard.totalComplaints, 2)
    assert.equal(dashboard.complaintsByStatus['In Progress'], 2)
    assert.equal(dashboard.unreadNotifications, 1)
  } finally {
    Complaint.aggregate = originalAggregate
    Complaint.find = originalFind
    Notification.countDocuments = originalCountDocuments
  }
})

test('Admin dashboard includes all Staff accounts and the current Admin unread count', async () => {
  const adminId = new mongoose.Types.ObjectId()
  const staffId = new mongoose.Types.ObjectId()
  const originalComplaintAggregate = Complaint.aggregate
  const originalComplaintFind = Complaint.find
  const originalUserAggregate = User.aggregate
  const originalUserFind = User.find
  const originalNotificationCount = Notification.countDocuments
  Complaint.aggregate = async (pipeline) => {
    if (pipeline[0].$group._id === '$status') {
      return [{ _id: 'Pending', count: 2 }]
    }
    return [
      {
        _id: staffId,
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
        rejected: 0,
      },
    ]
  }
  Complaint.find = () => createListQuery([])
  User.aggregate = async () => [
    { _id: 'Student', count: 8 },
    { _id: 'Staff', count: 1 },
    { _id: 'Admin', count: 1 },
  ]
  User.find = (filter) => {
    assert.deepEqual(filter, { role: 'Staff' })
    return createListQuery([
      {
        _id: staffId,
        name: 'Electrical Staff',
        assignedCategories: ['Electrical Problems'],
      },
    ])
  }
  Notification.countDocuments = async (filter) => {
    assert.deepEqual(filter, { recipient: adminId, isRead: false })
    return 5
  }

  try {
    const dashboard = await getAdminDashboard(adminId)
    assert.equal(dashboard.totalComplaints, 2)
    assert.equal(dashboard.usersByRole.Student, 8)
    assert.equal(dashboard.staffWorkload.length, 1)
    assert.equal(dashboard.staffWorkload[0].workload.total, 0)
    assert.equal(dashboard.unreadNotifications, 5)
  } finally {
    Complaint.aggregate = originalComplaintAggregate
    Complaint.find = originalComplaintFind
    User.aggregate = originalUserAggregate
    User.find = originalUserFind
    Notification.countDocuments = originalNotificationCount
  }
})
