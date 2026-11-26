import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiRequest } from '../services/api'
import { normalizeNotification } from '../services/normalize'
import useAuth from '../hooks/useAuth'
import { NotificationContext } from './NotificationContextValue'

export function NotificationProvider({ children }) {
  const { currentUser, isLoading: authLoading } = useAuth()
  const userId = currentUser?.id
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [requestOwnerId, setRequestOwnerId] = useState(null)
  const [loadedUserId, setLoadedUserId] = useState(null)
  const requestId = useRef(0)

  const refreshNotifications = useCallback(async () => {
    if (!userId) return
    const requestVersion = ++requestId.current
    setRequestOwnerId(userId)
    setIsLoading(true)
    setError('')
    try {
      const data = await apiRequest('/notifications?limit=100')
      if (requestVersion !== requestId.current) return
      setNotifications((data.notifications || []).map(normalizeNotification))
      setUnreadCount(data.unreadCount || 0)
      setLoadedUserId(userId)
    } catch (requestError) {
      if (requestVersion === requestId.current) setError(requestError.message)
      throw requestError
    } finally {
      if (requestVersion === requestId.current) setIsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (authLoading || !userId) return

    Promise.resolve()
      .then(refreshNotifications)
      .catch(() => {})
    const onDataUpdated = () => refreshNotifications().catch(() => {})
    const onWindowFocus = () => refreshNotifications().catch(() => {})
    window.addEventListener('fixit:data-updated', onDataUpdated)
    window.addEventListener('focus', onWindowFocus)
    const intervalId = window.setInterval(
      () => refreshNotifications().catch(() => {}),
      30000,
    )

    return () => {
      window.removeEventListener('fixit:data-updated', onDataUpdated)
      window.removeEventListener('focus', onWindowFocus)
      window.clearInterval(intervalId)
      requestId.current += 1
    }
  }, [authLoading, userId, refreshNotifications])

  const visibleNotifications = useMemo(
    () => (userId && loadedUserId === userId ? notifications : []),
    [loadedUserId, notifications, userId],
  )
  const visibleUnreadCount =
    userId && loadedUserId === userId ? unreadCount : 0
  const visibleLoading =
    authLoading || Boolean(userId && (isLoading || requestOwnerId !== userId))
  const visibleError = userId && requestOwnerId === userId ? error : ''

  const markAsRead = useCallback(async (notificationId) => {
    try {
      const data = await apiRequest(`/notifications/${notificationId}/read`, {
        method: 'PATCH',
      })
      const notification = normalizeNotification(data.notification)
      const wasUnread = visibleNotifications.some(
        (item) => item.id === notificationId && !item.read,
      )
      setNotifications((items) =>
        items.map((item) => (item.id === notificationId ? notification : item)),
      )
      if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1))
      return notification
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }, [visibleNotifications])

  const markAllAsRead = useCallback(async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' })
      setNotifications((items) => items.map((item) => ({ ...item, read: true })))
      setUnreadCount(0)
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    }
  }, [])

  const value = useMemo(
    () => ({
      error: visibleError,
      isLoading: visibleLoading,
      markAllAsRead,
      markAsRead,
      notifications: visibleNotifications,
      refreshNotifications,
      unreadCount: visibleUnreadCount,
    }),
    [
      visibleError,
      visibleLoading,
      markAllAsRead,
      markAsRead,
      visibleNotifications,
      refreshNotifications,
      visibleUnreadCount,
    ],
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}
