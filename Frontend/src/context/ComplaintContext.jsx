import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiRequest } from '../services/api'
import { normalizeComplaint } from '../services/normalize'
import { ComplaintContext } from './ComplaintContextValue'
import useAuth from '../hooks/useAuth'

function getComplaintEndpoints(role) {
  if (role === 'Student') {
    return { complaints: '/complaints', dashboard: '/complaints/dashboard' }
  }
  if (role === 'Staff') {
    return { complaints: '/staff/complaints', dashboard: '/staff/dashboard' }
  }
  return { complaints: '/admin/complaints?limit=100', dashboard: '/admin/dashboard' }
}

export function ComplaintProvider({ children }) {
  const { currentUser, isLoading: authLoading } = useAuth()
  const userId = currentUser?.id
  const userRole = currentUser?.role
  const [complaints, setComplaints] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [requestOwnerId, setRequestOwnerId] = useState(null)
  const [loadedUserId, setLoadedUserId] = useState(null)
  const requestId = useRef(0)

  const refreshComplaints = useCallback(async () => {
    if (!userId || !userRole) return
    const requestVersion = ++requestId.current
    const endpoints = getComplaintEndpoints(userRole)
    setRequestOwnerId(userId)
    setIsLoading(true)
    setError('')
    try {
      const [complaintData, dashboardData] = await Promise.all([
        apiRequest(endpoints.complaints),
        apiRequest(endpoints.dashboard),
      ])
      if (requestVersion !== requestId.current) return
      const rows = complaintData.complaints || []
      setComplaints(rows.map(normalizeComplaint))
      setDashboard(dashboardData)
      setLoadedUserId(userId)
    } catch (requestError) {
      if (requestVersion === requestId.current) setError(requestError.message)
      throw requestError
    } finally {
      if (requestVersion === requestId.current) setIsLoading(false)
    }
  }, [userId, userRole])

  useEffect(() => {
    if (authLoading || !userId || !userRole) return
    Promise.resolve()
      .then(refreshComplaints)
      .catch(() => {})
    return () => {
      requestId.current += 1
    }
  }, [authLoading, userId, userRole, refreshComplaints])

  const visibleComplaints = useMemo(
    () => (userId && loadedUserId === userId ? complaints : []),
    [complaints, loadedUserId, userId],
  )
  const visibleDashboard = useMemo(
    () => (userId && loadedUserId === userId ? dashboard : null),
    [dashboard, loadedUserId, userId],
  )
  const visibleLoading =
    authLoading || Boolean(userId && (isLoading || requestOwnerId !== userId))
  const visibleError = userId && requestOwnerId === userId ? error : ''

  const getComplaint = useCallback(async (complaintId) => {
    if (!userRole) return null
    const endpoint =
      userRole === 'Student'
        ? `/complaints/${complaintId}`
        : userRole === 'Staff'
          ? `/staff/complaints/${complaintId}`
          : `/admin/complaints/${complaintId}`
    try {
      const data = await apiRequest(endpoint)
      return normalizeComplaint(data.complaint)
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }, [userRole])

  const addComplaint = useCallback(async (form) => {
    try {
      const data = await apiRequest('/complaints', {
        method: 'POST',
        body: {
          title: form.title,
          category: form.category,
          description: form.description,
          location: form.location,
        },
      })
      const complaint = normalizeComplaint(data.complaint)
      setComplaints((currentComplaints) => [complaint, ...currentComplaints])
      await refreshComplaints()
      window.dispatchEvent(new Event('fixit:data-updated'))
      return complaint
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }, [refreshComplaints])

  const updateComplaintStatus = useCallback(async (
    complaintId,
    nextStatus,
    resolutionNote,
  ) => {
    const complaint = visibleComplaints.find((item) => item.id === complaintId)
    const isStaff = userRole === 'Staff'
    const body = isStaff
      ? {
          ...(!complaint || nextStatus !== complaint.status
            ? { status: nextStatus }
            : {}),
          ...(resolutionNote?.trim()
            ? { resolutionNotes: resolutionNote.trim() }
            : {}),
        }
      : { status: nextStatus }

    try {
      const data = await apiRequest(
        isStaff
          ? `/staff/complaints/${complaintId}`
          : `/admin/complaints/${complaintId}/status`,
        { method: 'PATCH', body },
      )
      const updated = normalizeComplaint({
        ...(complaint || {}),
        ...data.complaint,
        submittedBy: complaint?.submittedBy,
        assignedStaff:
          complaint?.assignedStaffAccount ||
          complaint?.assignedStaff ||
          data.complaint.assignedStaff,
      })
      if (complaint) {
        setComplaints((currentComplaints) =>
          currentComplaints.map((item) =>
            item.id === complaintId ? updated : item,
          ),
        )
      }
      await refreshComplaints()
      window.dispatchEvent(new Event('fixit:data-updated'))
      return updated
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }, [refreshComplaints, userRole, visibleComplaints])

  const reassignComplaint = useCallback(async (
    complaintId,
    staffAccount,
    overrideCategory = false,
  ) => {
    try {
      const data = await apiRequest(
        `/admin/complaints/${complaintId}/reassign`,
        {
          method: 'PATCH',
          body: {
            staffId: staffAccount.id,
            overrideCategory,
          },
        },
      )
      const currentComplaint = visibleComplaints.find((item) => item.id === complaintId)
      if (currentComplaint) {
        const updated = normalizeComplaint({
          ...currentComplaint,
          ...data.complaint,
          submittedBy: currentComplaint.submittedBy,
          assignedStaff: {
            _id: staffAccount.id,
            name: staffAccount.name,
            email: staffAccount.email,
            assignedCategories: staffAccount.assignedCategories,
          },
        })
        setComplaints((currentComplaints) =>
          currentComplaints.map((item) =>
            item.id === complaintId ? updated : item,
          ),
        )
      }
      await refreshComplaints()
      window.dispatchEvent(new Event('fixit:data-updated'))
      return data.complaint
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }, [refreshComplaints, visibleComplaints])

  const value = useMemo(
    () => ({
      addComplaint,
      complaints: visibleComplaints,
      dashboard: visibleDashboard,
      error: visibleError,
      getComplaint,
      isLoading: visibleLoading,
      reassignComplaint,
      refreshComplaints,
      updateComplaintStatus,
    }),
    [
      addComplaint,
      visibleComplaints,
      visibleDashboard,
      visibleError,
      getComplaint,
      visibleLoading,
      reassignComplaint,
      refreshComplaints,
      updateComplaintStatus,
    ],
  )

  return (
    <ComplaintContext.Provider value={value}>
      {children}
    </ComplaintContext.Provider>
  )
}
