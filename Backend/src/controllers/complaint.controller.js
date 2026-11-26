const createHttpError = require('../utils/httpError.util')
const {
  createStudentComplaint,
  getStudentDashboard,
  getStudentComplaint,
  getStudentComplaints,
} = require('../services/complaint.service')

async function submitStudentComplaint(req, res) {
  const complaint = await createStudentComplaint(req.user, req.body)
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

module.exports = {
  getStudentComplaintDetails,
  getDashboard,
  listStudentComplaints,
  submitStudentComplaint,
}
