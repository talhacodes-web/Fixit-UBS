const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const Subcategory = require('../src/models/subcategory.model')
const { createStudentComplaint } = require('../src/services/complaint.service')

test('submission routes to the category Supervisor and notifies that account', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const studentId = new mongoose.Types.ObjectId()
  const adminId = new mongoose.Types.ObjectId()
  const originalFindOne = User.findOne
  const originalFind = User.find
  const originalSave = Complaint.prototype.save
  const originalPopulate = Complaint.prototype.populate
  const originalInsertMany = Notification.insertMany
  let supervisorQuery
  let notifications

  User.findOne = (query) => {
    supervisorQuery = query
    return {
      select: async () => ({
        _id: supervisorId,
        name: 'Electrical Team Supervisor',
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
        priority: 'High',
        location: 'Room 14',
        assignedStaff: new mongoose.Types.ObjectId(),
        assignedSupervisor: new mongoose.Types.ObjectId(),
        status: 'Resolved',
      },
    )

    assert.deepEqual(supervisorQuery, {
      role: 'Supervisor',
      teamId: 'electrical',
      isActive: true,
    })
    assert.equal(String(complaint.assignedSupervisor), String(supervisorId))
    assert.equal(complaint.assignedStaff, undefined)
    assert.equal(complaint.status, 'Pending')
    assert.equal(String(complaint.submittedBy), String(studentId))
    assert.equal(complaint.priority, 'High')
    assert.equal(
      String(complaint.assignmentHistory[0].newSupervisor),
      String(supervisorId),
    )
    assert.equal(
      String(complaint.assignmentHistory[0].changedBy),
      String(studentId),
    )
    assert.equal(notifications.length, 2)
    assert.equal(String(notifications[0].recipient), String(supervisorId))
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

test('submission fails explicitly when no active team Supervisor exists', async () => {
  const originalFindOne = User.findOne
  User.findOne = () => ({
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
          priority: 'Low',
          location: 'North bathroom',
        },
      ),
      (error) => error.statusCode === 503,
    )
  } finally {
    User.findOne = originalFindOne
  }
})

test('submission removes the complaint if Supervisor notification creation fails', async () => {
  const supervisorId = new mongoose.Types.ObjectId()
  const studentId = new mongoose.Types.ObjectId()
  const originalFindOne = User.findOne
  const originalFind = User.find
  const originalSave = Complaint.prototype.save
  const originalDeleteOne = Complaint.deleteOne
  const originalInsertMany = Notification.insertMany
  const originalNotificationDeleteMany = Notification.deleteMany
  let removedComplaintId

  User.findOne = () => ({
    select: async () => ({
      _id: supervisorId,
      name: 'Electrical Team Supervisor',
      teamId: 'electrical',
    }),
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
          priority: 'Low',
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

test('submission routes by selected dynamic subcategory department', async () => {
  const departmentId = new mongoose.Types.ObjectId()
  const subcategoryId = new mongoose.Types.ObjectId()
  const supervisorId = new mongoose.Types.ObjectId()
  const studentId = new mongoose.Types.ObjectId()
  const originalSubcategoryFindOne = Subcategory.findOne
  const originalUserFindOne = User.findOne
  const originalUserFind = User.find
  const originalSave = Complaint.prototype.save
  const originalPopulate = Complaint.prototype.populate
  const originalInsertMany = Notification.insertMany
  let supervisorFilter
  let notifications

  Subcategory.findOne = () => ({
    populate: async () => ({
      _id: subcategoryId,
      name: 'Classroom Lighting',
      department: {
        _id: departmentId,
        name: 'Electrical Department',
        isActive: true,
        supervisor: supervisorId,
      },
    }),
  })
  User.findOne = (filter) => {
    supervisorFilter = filter
    return {
      select: async () => ({
        _id: supervisorId,
        name: 'Electrical Supervisor',
        department: departmentId,
        isActive: true,
      }),
    }
  }
  User.find = () => ({
    select() {
      return this
    },
    lean: async () => [],
  })
  Complaint.prototype.save = async function saveComplaint() {
    return this
  }
  Complaint.prototype.populate = async function populateAssignedSupervisor() {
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
        description: 'The light in this classroom is not working.',
        priority: 'Medium',
        subcategoryId,
        location: 'Room 14',
      },
    )
    assert.deepEqual(supervisorFilter, {
      _id: supervisorId,
      role: 'Supervisor',
      department: departmentId,
      isActive: true,
    })
    assert.equal(String(complaint.department), String(departmentId))
    assert.equal(String(complaint.subcategory), String(subcategoryId))
    assert.equal(complaint.title, 'Classroom Lighting')
    assert.equal(complaint.category, undefined)
    assert.equal(notifications[0].message.includes('Electrical Department'), true)
  } finally {
    Subcategory.findOne = originalSubcategoryFindOne
    User.findOne = originalUserFindOne
    User.find = originalUserFind
    Complaint.prototype.save = originalSave
    Complaint.prototype.populate = originalPopulate
    Notification.insertMany = originalInsertMany
  }
})
