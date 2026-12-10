const createHttpError = require('../utils/httpError.util')
const Department = require('../models/department.model')
const Subcategory = require('../models/subcategory.model')
const {
  deleteComplaintImage,
  uploadComplaintImage,
} = require('../services/complaintImage.service')
const {
  createStudentComplaint,
  getStudentDashboard,
  getStudentComplaint,
  getStudentComplaints,
} = require('../services/complaint.service')

async function submitStudentComplaint(req, res) {
  const attachment = req.file ? await uploadComplaintImage(req.file) : null
  let complaint
  try {
    complaint = await createStudentComplaint(req.user, {
      ...req.body,
      attachments: attachment ? [attachment] : [],
    })
  } catch (error) {
    if (attachment) {
      try {
        await deleteComplaintImage(attachment.storageKey)
      } catch (cleanupError) {
        error.rollbackError = cleanupError
      }
    }
    throw error
  }
  res.status(201).json({
    success: true,
    data: { complaint },
  })
}

async function listStudentComplaints(req, res) {
  const complaints = await getStudentComplaints(req.user._id)
  res.status(200).json({
    success: true,
    data: { complaints },
  })
}

async function getDashboard(req, res) {
  const dashboard = await getStudentDashboard(req.user._id)
  res.status(200).json({ success: true, data: dashboard })
}

async function getStudentComplaintDetails(req, res) {
  const complaint = await getStudentComplaint(req.user._id, req.params.complaintId)
  if (!complaint) {
    throw createHttpError(404, 'Complaint was not found.')
  }
  res.status(200).json({
    success: true,
    data: { complaint },
  })
}

async function listRoutingOptions(req, res) {
  const [departments, subcategories] = await Promise.all([
    Department.find({ isActive: true })
      .select('name code')
      .sort({ name: 1 })
      .lean(),
    Subcategory.find({ isActive: true })
      .select('name department')
      .populate('department', 'name code isActive')
      .sort({ name: 1 })
      .lean(),
  ])
  res.status(200).json({
    success: true,
    data: {
      departments,
      subcategories: subcategories.filter((item) => item.department?.isActive),
    },
  })
}

module.exports = {
  getStudentComplaintDetails,
  getDashboard,
  listStudentComplaints,
  submitStudentComplaint,
  listRoutingOptions,
}
