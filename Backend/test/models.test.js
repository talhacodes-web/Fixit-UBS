const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const {
  assignedStaffByCategory,
  complaintCategories,
  getAssignedStaffName,
} = require('../src/constants/complaintCategories')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')

test('category assignment contains exactly the five supported teams', () => {
  assert.equal(complaintCategories.length, 5)
  assert.equal(
    getAssignedStaffName('Bathroom / Cleanliness'),
    'Sanitary Staff',
  )
  assert.equal(getAssignedStaffName('Electrical Problems'), 'Electrical Staff')
  assert.equal(
    getAssignedStaffName('Furniture Problems'),
    'Furniture / Maintenance Staff',
  )
  assert.equal(
    getAssignedStaffName('Internet / Computer Issues'),
    'IT Staff',
  )
  assert.equal(
    getAssignedStaffName('Classroom Infrastructure'),
    'Infrastructure Staff',
  )
  assert.equal(getAssignedStaffName('Other'), null)
  assert.equal(Object.keys(assignedStaffByCategory).length, 5)
})

test('user model enforces staff categories and protects serialized passwords', async () => {
  const missingCategory = new User({
    name: 'Electrical Staff',
    email: 'electrical@example.test',
    password: 'hashed-password',
    role: 'Staff',
  })
  await assert.rejects(missingCategory.validate(), (error) =>
    Boolean(error.errors.assignedCategories),
  )

  const studentWithCategory = new User({
    name: 'Test Student',
    email: 'student@example.test',
    password: 'hashed-password',
    role: 'Student',
    assignedCategories: ['Electrical Problems'],
  })
  await assert.rejects(studentWithCategory.validate(), (error) =>
    Boolean(error.errors.assignedCategories),
  )

  const staff = new User({
    name: 'Electrical Staff',
    email: 'electrical@example.test',
    password: 'hashed-password',
    role: 'Staff',
    assignedCategories: ['Electrical Problems'],
  })
  await staff.validate()
  assert.equal(Object.hasOwn(staff.toJSON(), 'password'), false)
})

test('complaint model validates category, ownership, assignment, and status values', async () => {
  const validComplaint = new Complaint({
    title: 'Broken classroom power outlet',
    description: 'The power outlet sparks when equipment is connected to it.',
    category: 'Electrical Problems',
    submittedBy: new mongoose.Types.ObjectId(),
    assignedStaff: new mongoose.Types.ObjectId(),
    location: 'Room 14',
  })
  await validComplaint.validate()
  assert.equal(validComplaint.status, 'Pending')

  const invalidComplaint = new Complaint({
    title: 'Other problem',
    description: 'This report uses a category not supported by the portal.',
    category: 'Other',
    location: 'Room 14',
  })
  await assert.rejects(invalidComplaint.validate(), (error) => {
    assert.ok(error.errors.category)
    assert.ok(error.errors.submittedBy)
    assert.ok(error.errors.assignedStaff)
    return true
  })
})

test('notification model requires a recipient and message', async () => {
  const notification = new Notification({ title: 'Assignment update' })
  await assert.rejects(notification.validate(), (error) => {
    assert.ok(error.errors.recipient)
    assert.ok(error.errors.message)
    return true
  })
})
