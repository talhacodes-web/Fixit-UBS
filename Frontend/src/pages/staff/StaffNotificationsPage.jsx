import { Bell, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import LoadingState from '../../components/LoadingState'
import useActionFeedback from '../../hooks/useActionFeedback'
import useAuth from '../../hooks/useAuth'
import useNotifications from '../../hooks/useNotifications'

export default function StaffNotificationsPage() {
  const { currentUser } = useAuth()
  const roleRoot = currentUser.role === 'Supervisor' ? '/supervisor' : '/staff'
  const teamLabel = currentUser.teamName || currentUser.category || 'your team'
  const {
    error,
    isLoading,
    markAsRead,
    notifications,
  } = useNotifications()
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()

  async function markOne(notificationId) {
    const feedbackKey = `notification-${notificationId}`
    clearFeedback(feedbackKey)
    try {
      await markAsRead(notificationId)
      showSuccess(feedbackKey, 'Notification marked as read.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  if (isLoading && !notifications.length) {
    return <LoadingState label="Loading staff notifications…" />
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-7">
        <p className="text-sm font-semibold text-[#C62828]">{currentUser.role} workspace</p>
        <h1 className="mt-2 text-3xl font-bold text-[#1F2937]">Notifications</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Updates about complaints for {teamLabel}.
        </p>
      </div>
      {error && (
        <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        {notifications.map((notification) => (
          <article
            key={notification.id}
            className={`flex gap-4 border-b border-[#E5E7EB] p-5 last:border-0 ${notification.read ? '' : 'bg-[#FFF1F1]/60'}`}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
              <Bell size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#1F2937]">{notification.title}</p>
              <p className="mt-1 text-sm leading-6 text-[#6B7280]">{notification.text}</p>
              <p className="mt-2 text-xs text-[#9CA3AF]">{notification.date}</p>
              <div className="mt-3 flex flex-wrap gap-4">
                {!notification.read && (
                  <button
                    type="button"
                    onClick={() => markOne(notification.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C62828]"
                  >
                    <Check size={14} /> Mark as read
                  </button>
                )}
                <ActionFeedback feedback={feedbacks[`notification-${notification.id}`]} />
                {notification.relatedComplaint?._id && (
                  <Link
                    to={`${roleRoot}/complaints/${notification.relatedComplaint._id}`}
                    className="text-xs font-semibold text-[#C62828]"
                  >
                    Review complaint
                  </Link>
                )}
              </div>
            </div>
          </article>
        ))}
        {!notifications.length && !error && (
          <div className="px-5 py-14 text-center">
            <Bell className="mx-auto text-[#C62828]" size={28} />
            <h2 className="mt-3 font-bold text-[#1F2937]">No notifications yet</h2>
            <p className="mt-1 text-sm text-[#6B7280]">New assignments and updates will appear here.</p>
          </div>
        )}
      </section>
    </div>
  )
}
