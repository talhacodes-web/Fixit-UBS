const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const { updateAssignedComplaint } = require('../src/services/staffComplaint.service')

function createComplaintRecord(status = 'Pending') {
  return {
    _id: new mongoose.Types.ObjectId(),
    title: 'Broken classroom power outlet',
    submittedBy: new mongoose.Types.ObjectId(),
    assignedStaff: new mongoose.Types.ObjectId(),
    status,
    resolutionNotes: '',
    statusHistory: [],
    resolutionNotesHistory: [],
    save: async function save() {},
  }
}

test('staff updates follow strict progression and append notes with student notification', async () => {
  const staffId = new mongoose.Types.ObjectId()
  const complaint = createComplaintRecord()
  const originalFindOne = Complaint.findOne
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  let query
  let notification

  Complaint.findOne = (filter) => {
    query = filter
    return Promise.resolve(complaint)
  }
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
    const updated = await updateAssignedComplaint(staffId, complaint._id, {
      status: 'In Progress',
      resolutionNotes: 'Inspection started.',
      assignedStaff: new mongoose.Types.ObjectId(),
      category: 'Furniture Problems',
    })

    assert.deepEqual(query, {
      _id: complaint._id,
      assignedStaff: staffId,
    })
    assert.equal(updated.status, 'In Progress')
    assert.equal(updated.resolutionNotes, 'Inspection started.')
    assert.equal(updated.statusHistory[0].previousStatus, 'Pending')
    assert.equal(updated.statusHistory[0].updatedBy, staffId)
    assert.equal(updated.resolutionNotesHistory[0].addedBy, staffId)
    assert.equal(notification.recipient, complaint.submittedBy)
    assert.equal(notification.relatedComplaint, complaint._id)
  } finally {
    Complaint.findOne = originalFindOne
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
  }
})

test('staff cannot skip the strict status flow', async () => {
  const complaint = createComplaintRecord('Pending')
  const originalFindOne = Complaint.findOne
  const originalNotificationInsertMany = Notification.insertMany
  let notificationCreated = false

  Complaint.findOne = () => Promise.resolve(complaint)
  Notification.insertMany = async () => {
    notificationCreated = true
  }

  try {
    await assert.rejects(
      updateAssignedComplaint(new mongoose.Types.ObjectId(), complaint._id, {
        status: 'Resolved',
      }),
      (error) => error.statusCode === 409,
    )
    assert.equal(notificationCreated, false)
    assert.equal(complaint.status, 'Pending')
  } finally {
    Complaint.findOne = originalFindOne
    Notification.insertMany = originalNotificationInsertMany
  }
})

test('staff cannot update complaints assigned to another account', async () => {
  const originalFindOne = Complaint.findOne
  Complaint.findOne = () => Promise.resolve(null)

  try {
    await assert.rejects(
      updateAssignedComplaint(
        new mongoose.Types.ObjectId(),
        new mongoose.Types.ObjectId(),
        { status: 'In Progress' },
      ),
      (error) => error.statusCode === 404,
    )
  } finally {
    Complaint.findOne = originalFindOne
  }
})
