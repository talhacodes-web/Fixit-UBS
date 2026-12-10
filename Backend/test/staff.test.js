const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const {
  getAssignedComplaints,
  toStaffComplaint,
  updateAssignedComplaint,
} = require('../src/services/staffComplaint.service')

function createComplaintRecord(status = 'Pending') {
  return {
    _id: new mongoose.Types.ObjectId(),
    title: 'Broken classroom power outlet',
    submittedBy: new mongoose.Types.ObjectId(),
    assignedStaffMember: new mongoose.Types.ObjectId(),
    assignedSupervisor: new mongoose.Types.ObjectId(),
    status,
    isClosed: false,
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
  let notifications = []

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
    notifications = inputs
    return inputs
  }

  try {
    const updated = await updateAssignedComplaint(staffId, complaint._id, {
      status: 'In Progress',
      resolutionNotes: 'Inspection started.',
      assignedStaffMember: new mongoose.Types.ObjectId(),
      category: 'Furniture Problems',
    })

    assert.deepEqual(query, {
      _id: complaint._id,
      assignedStaffMember: staffId,
    })

    assert.equal(updated.status, 'In Progress')
    assert.equal(updated.resolutionNotes, 'Inspection started.')
    assert.equal(updated.statusHistory[0].previousStatus, 'Pending')
    assert.equal(Object.hasOwn(updated.statusHistory[0], 'updatedBy'), false)
    assert.equal(
      Object.hasOwn(updated.resolutionNotesHistory[0], 'addedBy'),
      false,
    )
    assert.equal(complaint.statusHistory[0].updatedBy, staffId)
    assert.equal(complaint.resolutionNotesHistory[0].addedBy, staffId)
    assert.equal(notifications[0].recipient, complaint.submittedBy)
    assert.equal(notifications[0].relatedComplaint, complaint._id)
    assert.equal(notifications[1].recipient, complaint.assignedSupervisor)
  } finally {
    Complaint.findOne = originalFindOne
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
  }
})

test('Staff Member responses omit student identity fields and history actors', () => {
  const serialized = toStaffComplaint({
    _id: new mongoose.Types.ObjectId(),
    title: 'Broken classroom power outlet',
    description: 'The power outlet sparks when equipment is connected to it.',
    category: 'Electrical Problems',
    submittedBy: {
      name: 'Student Name',
      email: 'student@example.test',
      studentId: 'STD-001',
    },
    studentName: 'Student Name',
    studentEmail: 'student@example.test',
    studentId: 'STD-001',
    statusHistory: [
      {
        newStatus: 'Pending',
        updatedBy: { name: 'Student Name', role: 'Student' },
        changedAt: new Date(),
      },
    ],
    assignmentHistory: [
      {
        changedBy: { name: 'Student Name', role: 'Student' },
        newSupervisor: new mongoose.Types.ObjectId(),
        note: 'Routed to team.',
      },
    ],
    resolutionNotesHistory: [
      {
        note: 'Inspection started.',
        addedBy: { name: 'Staff Member', role: 'Staff Member' },
        addedAt: new Date(),
      },
    ],
    attachments: [
      {
        storageKey: 'private/student-file-key',
        originalName: 'student-name-and-id.jpg',
        mimeType: 'image/jpeg',
        size: 1024,
        url: 'https://ik.imagekit.io/test/complaint.jpg',
      },
    ],
  })

  assert.equal(Object.hasOwn(serialized, 'submittedBy'), false)
  assert.equal(Object.hasOwn(serialized, 'studentName'), false)
  assert.equal(Object.hasOwn(serialized, 'studentEmail'), false)
  assert.equal(Object.hasOwn(serialized, 'studentId'), false)
  assert.equal(Object.hasOwn(serialized.statusHistory[0], 'updatedBy'), false)
  assert.equal(Object.hasOwn(serialized.assignmentHistory[0], 'changedBy'), false)
  assert.equal(
    Object.hasOwn(serialized.resolutionNotesHistory[0], 'addedBy'),
    false,
  )
  assert.deepEqual(serialized.attachments, [
    {
      mimeType: 'image/jpeg',
      size: 1024,
      url: 'https://ik.imagekit.io/test/complaint.jpg',
    },
  ])
})

test('Staff Member complaint lists query only their assignments', async () => {
  const memberId = new mongoose.Types.ObjectId()
  const originalFind = Complaint.find
  let filter
  let projection
  Complaint.find = (query) => {
    filter = query
    return {
      select(value) {
        projection = value
        return this
      },
      sort() {
        return Promise.resolve([
          {
            _id: new mongoose.Types.ObjectId(),
            title: 'Broken classroom power outlet',
            submittedBy: {
              name: 'Student Name',
              email: 'student@example.test',
              studentId: 'STD-001',
            },
          },
        ])
      },
    }
  }

  try {
    const complaints = await getAssignedComplaints(memberId)
    assert.deepEqual(filter, { assignedStaffMember: memberId })
    assert.match(projection, /-submittedBy/)
    assert.equal(Object.hasOwn(complaints[0], 'submittedBy'), false)
  } finally {
    Complaint.find = originalFind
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
        resolutionNotes: 'The issue was resolved.',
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

test('Staff Member resolution closes the complaint and notifies Student, Supervisor, and Admin', async () => {
  const memberId = new mongoose.Types.ObjectId()
  const adminId = new mongoose.Types.ObjectId()
  const complaint = createComplaintRecord('In Progress')
  const originalFindOne = Complaint.findOne
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  let notifications = []

  Complaint.findOne = () => Promise.resolve(complaint)
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [{ _id: adminId }],
  })
  Notification.insertMany = async (inputs) => {
    notifications = inputs
    return inputs
  }

  try {
    const updated = await updateAssignedComplaint(memberId, complaint._id, {
      status: 'Resolved',
      resolutionNotes: 'The outlet was replaced and tested.',
    })
    assert.equal(complaint.status, 'Resolved')
    assert.equal(complaint.isClosed, true)
    assert.equal(String(complaint.resolvedBy), String(memberId))
    assert.ok(complaint.resolvedAt instanceof Date)
    assert.equal(complaint.statusHistory[0].newStatus, 'Resolved')
    assert.equal(complaint.resolutionNotesHistory[0].note, 'The outlet was replaced and tested.')
    assert.equal(updated.isClosed, true)
    assert.equal(updated.resolvedAt.getTime(), complaint.resolvedAt.getTime())
    assert.deepEqual(
      new Set(notifications.map((notification) => String(notification.recipient))),
      new Set([
        String(complaint.submittedBy),
        String(complaint.assignedSupervisor),
        String(adminId),
      ]),
    )
    assert.equal(
      notifications.find(
        (notification) =>
          String(notification.recipient) === String(complaint.assignedSupervisor),
      ).title,
      'Team complaint resolved',
    )
  } finally {
    Complaint.findOne = originalFindOne
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
  }
})

test('Staff Member must provide resolution notes to close a complaint', async () => {
  const complaint = createComplaintRecord('In Progress')
  const originalFindOne = Complaint.findOne
  let saved = false
  complaint.save = async () => { saved = true }
  Complaint.findOne = () => Promise.resolve(complaint)

  try {
    await assert.rejects(
      updateAssignedComplaint(new mongoose.Types.ObjectId(), complaint._id, {
        status: 'Resolved',
      }),
      (error) => error.statusCode === 400,
    )
    assert.equal(complaint.status, 'In Progress')
    assert.equal(saved, false)
  } finally {
    Complaint.findOne = originalFindOne
  }
})

test('resolution fields and closure roll back when notifications fail', async () => {
  const memberId = new mongoose.Types.ObjectId()
  const complaint = createComplaintRecord('In Progress')
  const originalFindOne = Complaint.findOne
  const originalUserFind = User.find
  const originalNotificationInsertMany = Notification.insertMany
  const originalNotificationDeleteMany = Notification.deleteMany
  let saveCalls = 0

  complaint.save = async () => { saveCalls += 1 }
  Complaint.findOne = () => Promise.resolve(complaint)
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
      updateAssignedComplaint(memberId, complaint._id, {
        status: 'Resolved',
        resolutionNotes: 'Repair completed.',
      }),
      /Notification store unavailable/,
    )
    assert.equal(complaint.status, 'In Progress')
    assert.equal(complaint.isClosed, false)
    assert.equal(complaint.resolvedBy, undefined)
    assert.equal(complaint.resolvedAt, undefined)
    assert.equal(complaint.statusHistory.length, 0)
    assert.equal(complaint.resolutionNotesHistory.length, 0)
    assert.equal(saveCalls, 2)
  } finally {
    Complaint.findOne = originalFindOne
    User.find = originalUserFind
    Notification.insertMany = originalNotificationInsertMany
    Notification.deleteMany = originalNotificationDeleteMany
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
