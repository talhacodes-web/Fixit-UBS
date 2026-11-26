const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const { createStudentComplaint } = require('../src/services/complaint.service')

test('submission assigns the active category team and notifies that staff account', async () => {
  const staffId = new mongoose.Types.ObjectId()
  const studentId = new mongoose.Types.ObjectId()
  const adminId = new mongoose.Types.ObjectId()
  const originalFindOne = User.findOne
  const originalFind = User.find
  const originalSave = Complaint.prototype.save
  const originalPopulate = Complaint.prototype.populate
  const originalInsertMany = Notification.insertMany
  let assignedStaffQuery
  let notifications

  User.findOne = (query) => {
    assignedStaffQuery = query
    return {
      sort() {
        return this
      },
      select: async () => ({ _id: staffId }),
    }
  }
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [{ _id: adminId }],
  })
  Complaint.prototype.save = async function saveComplaint() {
    return this
  }
  Complaint.prototype.populate = async function populateStaff() {
    return this
  }
  Notification.insertMany = async (inputs) => {
    notifications = inputs
    return inputs
  }

  try {
    const complaint = await createStudentComplaint(
      { _id: studentId },
      {
        title: 'Broken classroom power outlet',
        description: 'The power outlet sparks when equipment is connected to it.',
        category: 'Electrical Problems',
        location: 'Room 14',
        assignedStaff: new mongoose.Types.ObjectId(),
        status: 'Resolved',
      },
    )

    assert.deepEqual(assignedStaffQuery, {
      role: 'Staff',
      assignedCategories: 'Electrical Problems',
      isActive: true,
    })
    assert.equal(String(complaint.assignedStaff), String(staffId))
    assert.equal(String(complaint.submittedBy), String(studentId))
    assert.equal(complaint.status, 'Pending')
    assert.equal(complaint.priority, 'Medium')
    assert.equal(notifications.length, 2)
    assert.equal(String(notifications[0].recipient), String(staffId))
    assert.equal(String(notifications[0].relatedComplaint), String(complaint._id))
    assert.equal(String(notifications[1].recipient), String(adminId))
  } finally {
    User.findOne = originalFindOne
    User.find = originalFind
    Complaint.prototype.save = originalSave
    Complaint.prototype.populate = originalPopulate
    Notification.insertMany = originalInsertMany
  }
})

test('submission fails explicitly when no active team account matches the category', async () => {
  const originalFindOne = User.findOne
  User.findOne = () => ({
    sort() {
      return this
    },
    select: async () => null,
  })

  try {
    await assert.rejects(
      createStudentComplaint(
        { _id: new mongoose.Types.ObjectId() },
        {
          title: 'Bathroom sink is blocked',
          description: 'The sink in the north bathroom is blocked and overflowing.',
          category: 'Bathroom / Cleanliness',
          location: 'North bathroom',
        },
      ),
      (error) => error.statusCode === 503,
    )
  } finally {
    User.findOne = originalFindOne
  }
})

test('submission removes the complaint if assigned-staff notification creation fails', async () => {
  const staffId = new mongoose.Types.ObjectId()
  const studentId = new mongoose.Types.ObjectId()
  const originalFindOne = User.findOne
  const originalFind = User.find
  const originalSave = Complaint.prototype.save
  const originalDeleteOne = Complaint.deleteOne
  const originalInsertMany = Notification.insertMany
  const originalNotificationDeleteMany = Notification.deleteMany
  let removedComplaintId

  User.findOne = () => ({
    sort() {
      return this
    },
    select: async () => ({ _id: staffId }),
  })
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [],
  })
  Complaint.prototype.save = async function saveComplaint() {
    return this
  }
  Complaint.deleteOne = async (filter) => {
    removedComplaintId = filter._id
  }
  Notification.insertMany = async () => {
    throw new Error('Notification store unavailable')
  }
  Notification.deleteMany = async () => ({ deletedCount: 0 })

  try {
    await assert.rejects(
      createStudentComplaint(
        { _id: studentId },
        {
          title: 'Broken classroom power outlet',
          description: 'The power outlet sparks when equipment is connected to it.',
          category: 'Electrical Problems',
          location: 'Room 14',
        },
      ),
      /Notification store unavailable/,
    )
    assert.ok(removedComplaintId)
  } finally {
    User.findOne = originalFindOne
    User.find = originalFind
    Complaint.prototype.save = originalSave
    Complaint.deleteOne = originalDeleteOne
    Notification.insertMany = originalInsertMany
    Notification.deleteMany = originalNotificationDeleteMany
  }
})
