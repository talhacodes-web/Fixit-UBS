const mongoose = require('mongoose')
const {
  complaintCategories,
  teamIds,
} = require('../constants/complaintCategories')

const userRoles = Object.freeze([
  'Student',
  'Supervisor',
  'Staff Member',
  'Admin',
  'Staff',
])

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: userRoles,
      default: 'Student',
      required: true,
    },
    studentId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    assignedCategories: {
      type: [
        {
          type: String,
          enum: complaintCategories,
        },
      ],
      default: [],
    },
    teamId: {
      type: String,
      enum: teamIds,
      default: undefined,
      index: true,
    },
    supervisorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
)

userSchema.pre('validate', function validateRoleAssignments() {
  const assignedCategories = this.assignedCategories || []

  if (this.role === 'Staff' && !assignedCategories.length) {
    this.invalidate(
      'assignedCategories',
      'Staff users must have at least one assigned complaint category.',
    )
  }

  if (this.role !== 'Staff' && assignedCategories.length) {
    this.invalidate(
      'assignedCategories',
      'Only Staff users can have assigned complaint categories.',
    )
  }

  if (this.role === 'Supervisor' && !this.teamId) {
    this.invalidate('teamId', 'Supervisor users must belong to a team.')
  }

  if (this.role === 'Supervisor' && this.supervisorId) {
    this.invalidate(
      'supervisorId',
      'A Supervisor cannot report to another team Supervisor.',
    )
  }

  if (this.role === 'Staff Member') {
    if (!this.teamId) {
      this.invalidate('teamId', 'Staff Members must belong to a team.')
    }

    if (!this.supervisorId) {
      this.invalidate(
        'supervisorId',
        'Staff Members must be associated with their team Supervisor.',
      )
    }
  }

  if (
    ['Student', 'Admin'].includes(this.role) &&
    (this.teamId || this.supervisorId)
  ) {
    this.invalidate(
      'teamId',
      'Only Supervisors and Staff Members can have team assignments.',
    )
  }

  if (
    ['Supervisor', 'Staff Member'].includes(this.role) &&
    assignedCategories.length
  ) {
    this.invalidate(
      'assignedCategories',
      'Use teamId instead of assigned categories for team accounts.',
    )
  }
})

userSchema.index(
  { role: 1, teamId: 1 },
  {
    unique: true,
    partialFilterExpression: { role: 'Supervisor', isActive: true },
  },
)
userSchema.index({ teamId: 1, role: 1, isActive: 1 })

userSchema.set('toJSON', {
  transform(document, result) {
    delete result.password
    delete result.__v
    return result
  },
})

module.exports =
  mongoose.models.User || mongoose.model('User', userSchema)
module.exports.userRoles = userRoles
