const assert = require('node:assert/strict')
const test = require('node:test')
const mongoose = require('mongoose')
const {
  assignedStaffByCategory,
  complaintCategories,
  getAssignedStaffName,
  getTeamForCategory,
} = require('../src/constants/complaintCategories')
const Complaint = require('../src/models/complaint.model')
const Notification = require('../src/models/notification.model')
const User = require('../src/models/user.model')
const Department = require('../src/models/department.model')
const Subcategory = require('../src/models/subcategory.model')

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
  assert.equal(getTeamForCategory('Electrical Problems').id, 'electrical')
  assert.equal(getTeamForCategory('Electrical Problems').name, 'Electrical Team')
  assert.equal(getTeamForCategory('Other'), null)
  assert.deepEqual(
    Object.fromEntries(
      complaintCategories.map((category) => [
        category,
        getTeamForCategory(category).id,
      ]),
    ),
    {
      'Bathroom / Cleanliness': 'sanitary',
      'Electrical Problems': 'electrical',
      'Furniture Problems': 'furniture-maintenance',
      'Internet / Computer Issues': 'it',
      'Classroom Infrastructure': 'infrastructure',
    },
  )
})

test('user model validates team roles and protects serialized passwords', async () => {
  const supervisorIndex = User.schema
    .indexes()
    .find(([keys]) => keys.role === 1 && keys.teamId === 1)
  assert.deepEqual(supervisorIndex[1].partialFilterExpression, {
    role: 'Supervisor',
    isActive: true,
  })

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

  const supervisorId = new mongoose.Types.ObjectId()
  const staffMember = new User({
    name: 'Electrical Member 1',
    email: 'member1@example.test',
    password: 'hashed-password',
    role: 'Staff Member',
    teamId: 'electrical',
    supervisorId,
  })
  await staffMember.validate()
  assert.equal(String(staffMember.supervisorId), String(supervisorId))

  const staffMemberWithoutSupervisor = new User({
    name: 'Electrical Member 2',
    email: 'member2@example.test',
    password: 'hashed-password',
    role: 'Staff Member',
    teamId: 'electrical',
  })
  await assert.rejects(staffMemberWithoutSupervisor.validate(), (error) =>
    Boolean(error.errors.supervisorId),
  )

  const supervisor = new User({
    name: 'Electrical Supervisor',
    email: 'supervisor@example.test',
    password: 'hashed-password',
    role: 'Supervisor',
    teamId: 'electrical',
  })
  await supervisor.validate()
})

test('complaint model validates category, ownership, assignment, and status values', async () => {
  const validComplaint = new Complaint({
    title: 'Broken classroom power outlet',
    description: 'The power outlet sparks when equipment is connected to it.',
    category: 'Electrical Problems',
    priority: 'Medium',
    submittedBy: new mongoose.Types.ObjectId(),
    assignedStaff: new mongoose.Types.ObjectId(),
    location: 'Room 14',
  })

  test('dynamic complaints require a department and subcategory without legacy category values', async () => {
    const departmentId = new mongoose.Types.ObjectId()
    const subcategoryId = new mongoose.Types.ObjectId()
    const department = new Department({
      name: 'Electrical Department',
      code: 'ELECTRICAL',
      description: 'Electrical services',
    })
    await department.validate()
    assert.equal(Object.hasOwn(department.toObject(), 'categories'), false)

    const subcategory = new Subcategory({
      name: 'Lights & Bulbs',
      department: departmentId,
    })
    await subcategory.validate()

    const complaint = new Complaint({
      title: 'Light is not working',
      description: 'The light in this classroom is not working.',
      priority: 'High',
      submittedBy: new mongoose.Types.ObjectId(),
      department: departmentId,
      subcategory: subcategoryId,
      location: 'Room 14',
    })
    await complaint.validate()
    assert.equal(complaint.category, undefined)

    const complaintWithoutDepartment = new Complaint({
      title: 'Light is not working',
      description: 'The light in this classroom is not working.',
      priority: 'High',
      submittedBy: new mongoose.Types.ObjectId(),
      subcategory: subcategoryId,
      location: 'Room 14',
    })
    await assert.rejects(complaintWithoutDepartment.validate(), (error) =>
      Boolean(error.errors.department),
    )
  })
  await validComplaint.validate()
  assert.equal(validComplaint.status, 'Pending')
  assert.equal(validComplaint.isClosed, false)

  const routedComplaint = new Complaint({
    title: 'Broken classroom power outlet',
    description: 'The power outlet sparks when equipment is connected to it.',
    category: 'Electrical Problems',
    priority: 'Low',
    submittedBy: new mongoose.Types.ObjectId(),
    assignedSupervisor: new mongoose.Types.ObjectId(),
    location: 'Room 14',
  })
  await routedComplaint.validate()
  assert.ok(routedComplaint.assignedSupervisor)
  assert.equal(routedComplaint.assignedStaffMember, undefined)

  routedComplaint.status = 'Resolved'
  await routedComplaint.validate()
  assert.equal(routedComplaint.isClosed, true)

  const invalidComplaint = new Complaint({
    title: 'Other problem',
    description: 'This report uses a category not supported by the portal.',
    category: 'Other',
    priority: 'Medium',
    location: 'Room 14',
  })
  await assert.rejects(invalidComplaint.validate(), (error) => {
    assert.ok(error.errors.category)
    assert.ok(error.errors.submittedBy)
    return true
  })

  const complaintWithoutPriority = new Complaint({
    title: 'Broken classroom power outlet',
    description: 'The power outlet sparks when equipment is connected to it.',
    category: 'Electrical Problems',
    submittedBy: new mongoose.Types.ObjectId(),
    location: 'Room 14',
  })
  await assert.rejects(complaintWithoutPriority.validate(), (error) =>
    Boolean(error.errors.priority),
  )

  const complaintWithInvalidPriority = new Complaint({
    title: 'Broken classroom power outlet',
    description: 'The power outlet sparks when equipment is connected to it.',
    category: 'Electrical Problems',
    priority: 'Urgent',
    submittedBy: new mongoose.Types.ObjectId(),
    location: 'Room 14',
  })
  await assert.rejects(complaintWithInvalidPriority.validate(), (error) =>
    Boolean(error.errors.priority),
  )
})

test('notification model requires a recipient and message', async () => {
  const notification = new Notification({ title: 'Assignment update' })
  await assert.rejects(notification.validate(), (error) => {
    assert.ok(error.errors.recipient)
    assert.ok(error.errors.message)
    return true
  })
})
