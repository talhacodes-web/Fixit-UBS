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
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: undefined,
    },
    supervisorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    sessionVersion: {
      type: Number,
      default: 0,
      select: false,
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

  if (this.role === 'Supervisor' && !this.teamId && !this.department) {
    this.invalidate(
      'department',
      'Supervisor users must belong to a department or legacy team.',
    )
  }

  if (this.role === 'Supervisor' && this.supervisorId) {
    this.invalidate(
      'supervisorId',
      'A Supervisor cannot report to another team Supervisor.',
    )
  }

  if (this.role === 'Staff Member') {
    if (!this.teamId && !this.department) {
      this.invalidate(
        'department',
        'Staff Members must belong to a department or legacy team.',
      )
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
    (this.teamId || this.department || this.supervisorId)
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
userSchema.index(
  { department: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: 'Supervisor',
      department: { $type: 'objectId' },
      isActive: true,
    },
  },
)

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
