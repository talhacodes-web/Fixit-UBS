const mongoose = require('mongoose')
const { complaintCategories } = require('../constants/complaintCategories')
const { complaintPriorities } = require('../constants/complaintPriorities')

const complaintStatuses = Object.freeze([
  'Pending',
  'In Progress',
  'Resolved',
  'Rejected',
])
const attachmentSchema = new mongoose.Schema(
  {
    storageKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    url: {
      type: String,
      trim: true,
      maxlength: 2048,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      enum: ['image/png', 'image/jpeg'],
      required: true,
    },
    size: {
      type: Number,
      min: 1,
      max: 5 * 1024 * 1024,
      required: true,
    },
  },
  { _id: false },
)

const statusHistorySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      enum: complaintStatuses,
    },
    newStatus: {
      type: String,
      enum: complaintStatuses,
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
)

const assignmentHistorySchema = new mongoose.Schema(
  {
    previousStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    newStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    previousSupervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    newSupervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    previousStaffMember: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    newStaffMember: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
)

const resolutionNoteSchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
)

const complaintSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 5000,
    },
    category: {
      type: String,
      enum: complaintCategories,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: function departmentRequiredForNewComplaints() {
        return this.isNew && Boolean(this.subcategory)
      },
      index: true,
    },
    subcategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subcategory',
      required: function subcategoryRequiredForNewComplaints() {
        return this.isNew && !this.category
      },
      index: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    assignedSupervisor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    assignedStaffMember: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    status: {
      type: String,
      enum: complaintStatuses,
      default: 'Pending',
      required: true,
    },
    priority: {
      type: String,
      enum: complaintPriorities,
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },
    resolutionNotesHistory: {
      type: [resolutionNoteSchema],
      default: [],
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    resolvedAt: {
      type: Date,
      default: undefined,
    },
    isClosed: {
      type: Boolean,
      default: false,
      required: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    assignmentHistory: {
      type: [assignmentHistorySchema],
      default: [],
    },
  },
  { timestamps: true },
)

complaintSchema.pre('validate', function syncClosedState() {
  if (this.isNew || this.isModified('status')) {
    this.isClosed = this.status === 'Resolved'
  }
})

complaintSchema.index({ submittedBy: 1, createdAt: -1 })
complaintSchema.index({ assignedStaff: 1, status: 1, createdAt: -1 })
complaintSchema.index({ assignedSupervisor: 1, status: 1, createdAt: -1 })
complaintSchema.index({ assignedStaffMember: 1, status: 1, createdAt: -1 })
complaintSchema.index({ category: 1, createdAt: -1 })
complaintSchema.index({ department: 1, status: 1, createdAt: -1 })

module.exports =
  mongoose.models.Complaint ||
  mongoose.model('Complaint', complaintSchema)
