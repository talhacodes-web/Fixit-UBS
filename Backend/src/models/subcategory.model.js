const mongoose = require('mongoose')

const subcategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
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

subcategorySchema.index({ department: 1, name: 1 }, { unique: true })

module.exports =
  mongoose.models.Subcategory ||
  mongoose.model('Subcategory', subcategorySchema)
