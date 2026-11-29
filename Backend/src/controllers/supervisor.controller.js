const createHttpError = require('../utils/httpError.util')
const {
  assignTeamComplaint,
  getSupervisorComplaint,
  getSupervisorComplaints,
  getSupervisorDashboard,
} = require('../services/supervisor.service')

async function getDashboard(req, res) {
  const dashboard = await getSupervisorDashboard(req.user)
  res.status(200).json({ success: true, data: dashboard })
}

async function listComplaints(req, res) {
  const complaints = await getSupervisorComplaints(req.user)
  res.status(200).json({ success: true, data: { complaints } })
}

async function getComplaintDetails(req, res) {
  const complaint = await getSupervisorComplaint(
    req.user,
    req.params.complaintId,
  )
  if (!complaint) {
    throw createHttpError(404, 'Complaint was not found.')
  }
  res.status(200).json({ success: true, data: { complaint } })
}

async function assignComplaint(req, res) {
  const complaint = await assignTeamComplaint(
    req.user,
    req.params.complaintId,
    req.body,
  )
  res.status(200).json({ success: true, data: { complaint } })
}

module.exports = {
  assignComplaint,
  getComplaintDetails,
  getDashboard,
  listComplaints,
}
