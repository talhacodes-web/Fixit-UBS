export function formatDate(value, options = {}) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options,
  })
}

export function formatDateTime(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function normalizeUser(user) {
  if (!user) return null
  const assignedCategories = user.assignedCategories || []
  return {
    ...user,
    id: user._id || user.id,
    active: user.isActive ?? user.active ?? true,
    category: assignedCategories.join(', '),
  }
}

export function normalizeStaff(staff) {
  const user = normalizeUser(staff)
  if (!user) return null
  return {
    ...user,
    workload: staff.workload || {
      total: 0,
      pending: 0,
      inProgress: 0,
      resolved: 0,
      rejected: 0,
    },
  }
}

export function normalizeComplaint(complaint) {
  if (!complaint) return null
  const submittedBy =
    complaint.submittedBy && typeof complaint.submittedBy === 'object'
      ? complaint.submittedBy
      : null
  const assignedStaff =
    complaint.assignedStaff && typeof complaint.assignedStaff === 'object'
      ? complaint.assignedStaff
      : null
  const submittedAt = complaint.createdAt || complaint.submittedAt
  const id = complaint._id || complaint.id

  return {
    ...complaint,
    id,
    reference: complaint.reference || (id ? `CMP-${String(id).slice(-6).toUpperCase()}` : ''),
    submittedAt,
    date: formatDate(submittedAt),
    studentName: submittedBy?.name || complaint.studentName || 'Student',
    studentId:
      submittedBy?.studentId || submittedBy?._id || complaint.studentId || '',
    studentEmail: submittedBy?.email || complaint.studentEmail || '',
    assignedStaff: assignedStaff?.name || complaint.assignedStaffName || 'Unassigned',
    assignedStaffId: assignedStaff?._id || complaint.assignedStaffId || '',
    assignedStaffEmail: assignedStaff?.email || complaint.assignedStaffEmail || '',
    assignedStaffAccount: assignedStaff,
    statusTone:
      {
        Pending: 'amber',
        'In Progress': 'blue',
        Resolved: 'green',
        Rejected: 'slate',
      }[complaint.status] || 'slate',
    priorityTone:
      { High: 'red', Medium: 'amber', Low: 'gray' }[complaint.priority] || 'slate',
    resolutionNotes: complaint.resolutionNotes || '',
    resolutionNotesHistory: complaint.resolutionNotesHistory || [],
    statusHistory: complaint.statusHistory || [],
    assignmentHistory: complaint.assignmentHistory || [],
  }
}

export function normalizeNotification(notification) {
  return {
    ...notification,
    id: notification._id || notification.id,
    read: notification.isRead ?? notification.read ?? false,
    text: notification.message || notification.text || '',
    date: formatDateTime(notification.createdAt || notification.date),
  }
}
