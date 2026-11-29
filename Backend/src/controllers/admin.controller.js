const createHttpError = require('../utils/httpError.util')
const {
  createStaffAccount,
  createTeamAccount,
  getAdminComplaint,
  getAdminComplaints,
  getAdminDashboard,
  getAdminNotifications,
  getAdminStaff,
  getAdminStaffComplaints,
  getAdminStudents,
  getAdminTeamAccounts,
  getAdminTeamComplaints,
  getAdminTeams,
  markAllAdminNotificationsRead,
  markAdminNotificationRead,
  reassignComplaint,
  reassignTeamComplaint,
  updateComplaintStatus,
  updateStaffAccount,
  updateTeamAccount,
} = require('../services/admin.service')

async function getDashboard(req, res) {
  const dashboard = await getAdminDashboard(req.user._id)
  res.status(200).json({ success: true, data: dashboard })
}

async function listComplaints(req, res) {
  const result = await getAdminComplaints(req.query)
  res.status(200).json({ success: true, data: result })
}

async function getComplaintDetails(req, res) {
  const complaint = await getAdminComplaint(req.params.complaintId)
  if (!complaint) throw createHttpError(404, 'Complaint was not found.')
  res.status(200).json({ success: true, data: { complaint } })
}

async function changeComplaintStatus(req, res) {
  const complaint = await updateComplaintStatus(
    req.user._id,
    req.params.complaintId,
    req.body,
  )
  res.status(200).json({ success: true, data: { complaint } })
}

async function changeComplaintAssignment(req, res) {
  const complaint = await reassignComplaint(
    req.user._id,
    req.params.complaintId,
    req.body,
  )
  res.status(200).json({ success: true, data: { complaint } })
}

async function changeTeamComplaintAssignment(req, res) {
  const complaint = await reassignTeamComplaint(
    req.user._id,
    req.params.complaintId,
    req.body,
  )
  res.status(200).json({ success: true, data: { complaint } })
}

async function listTeams(req, res) {
  const teams = await getAdminTeams()
  res.status(200).json({ success: true, data: { teams } })
}

async function listTeamComplaints(req, res) {
  const result = await getAdminTeamComplaints(
    req.params.teamId,
    req.query,
  )
  res.status(200).json({ success: true, data: result })
}

async function listTeamAccounts(req, res) {
  const accounts = await getAdminTeamAccounts()
  res.status(200).json({ success: true, data: { accounts } })
}

async function addTeamAccount(req, res) {
  const account = await createTeamAccount(req.body)
  res.status(201).json({ success: true, data: { account } })
}

async function editTeamAccount(req, res) {
  const account = await updateTeamAccount(req.params.accountId, req.body)
  res.status(200).json({ success: true, data: { account } })
}

async function listStaff(req, res) {
  const staff = await getAdminStaff()
  res.status(200).json({ success: true, data: { staff } })
}

async function listStaffComplaints(req, res) {
  const result = await getAdminStaffComplaints(req.params.staffId, req.query)
  res.status(200).json({ success: true, data: result })
}

async function addStaff(req, res) {
  const staff = await createStaffAccount(req.body)
  res.status(201).json({ success: true, data: { staff } })
}

async function editStaff(req, res) {
  const staff = await updateStaffAccount(req.params.staffId, req.body)
  res.status(200).json({ success: true, data: { staff } })
}

async function listStudents(req, res) {
  const result = await getAdminStudents(req.query)
  res.status(200).json({ success: true, data: result })
}

async function listNotifications(req, res) {
  const notifications = await getAdminNotifications(req.user._id)
  res.status(200).json({ success: true, data: { notifications } })
}

async function markNotificationRead(req, res) {
  const notification = await markAdminNotificationRead(
    req.user._id,
    req.params.notificationId,
  )
  if (!notification) {
    throw createHttpError(404, 'Notification was not found.')
  }
  res.status(200).json({ success: true, data: { notification } })
}

async function markAllNotificationsRead(req, res) {
  const result = await markAllAdminNotificationsRead(req.user._id)
  res.status(200).json({
    success: true,
    data: { updatedCount: result.modifiedCount },
  })
}

module.exports = {
  addStaff,
  addTeamAccount,
  changeTeamComplaintAssignment,
  changeComplaintAssignment,
  changeComplaintStatus,
  editStaff,
  editTeamAccount,
  getComplaintDetails,
  getDashboard,
  listComplaints,
  listNotifications,
  listStaff,
  listStaffComplaints,
  listStudents,
  listTeamAccounts,
  listTeamComplaints,
  listTeams,
  markAllNotificationsRead,
  markNotificationRead,
}
