const mongoose = require('mongoose')

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 30,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    supervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    legacyTeamId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
      index: true,
    },
  },
  { timestamps: true },
)

departmentSchema.index({ name: 1 }, { unique: true })
departmentSchema.index({ isActive: 1, supervisor: 1 })
departmentSchema.index(
  { supervisor: 1 },
  {
    unique: true,
    partialFilterExpression: {
      supervisor: { $type: 'objectId' },
      isActive: true,
    },
  },
)

module.exports =
  mongoose.models.Department ||
  mongoose.model('Department', departmentSchema)
