const mongoose = require('mongoose')
const { complaintCategories } = require('../constants/complaintCategories')

const userRoles = Object.freeze(['Student', 'Staff', 'Admin'])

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
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
)

userSchema.pre('validate', function validateRoleAssignments() {
  if (this.role === 'Staff' && !this.assignedCategories.length) {
    this.invalidate(
      'assignedCategories',
      'Staff users must have at least one assigned complaint category.',
    )
  }

  if (this.role !== 'Staff' && this.assignedCategories.length) {
    this.invalidate(
      'assignedCategories',
      'Only Staff users can have assigned complaint categories.',
    )
  }
})

userSchema.set('toJSON', {
  transform(document, result) {
    delete result.password
    delete result.__v
    return result
  },
})

module.exports =
  mongoose.models.User || mongoose.model('User', userSchema)
