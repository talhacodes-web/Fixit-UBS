import { Bell, CheckCheck, Circle } from 'lucide-react'
import { Link } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import LoadingState from '../../components/LoadingState'
import useActionFeedback from '../../hooks/useActionFeedback'
import useNotifications from '../../hooks/useNotifications'

export default function NotificationsPage() {
  const {
    error,
    isLoading,
    notifications,
    unreadCount,
    markAllAsRead,
    markAsRead,
  } = useNotifications()
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()

  async function markAll() {
    clearFeedback('all')
    try {
      await markAllAsRead()
      showSuccess('all', 'All notifications marked as read.')
    } catch (requestError) {
      showError('all', requestError.message)
    }
  }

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
    return <LoadingState label="Loading notifications…" />
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-[#C62828]">Student portal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
            Notifications
          </h1>
          <p className="mt-3 text-sm text-[#6B7280]">
            Stay up to date with your complaint activity.
          </p>
        </div>
        <div className="sm:min-w-56">
          <button
            type="button"
            onClick={markAll}
            disabled={!unreadCount}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828] disabled:cursor-not-allowed disabled:text-[#9CA3AF]"
          >
            <CheckCheck size={17} /> Mark all as read
          </button>
          <ActionFeedback feedback={feedbacks.all} />
        </div>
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
            className={`flex gap-4 border-b border-[#E5E7EB] p-5 last:border-b-0 ${
              notification.read ? '' : 'bg-[#FFF1F1]/60'
            }`}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
              <Bell size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-semibold text-[#1F2937]">
                  {notification.title}
                  {!notification.read && (
                    <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#C62828]">
                      <Circle size={7} fill="currentColor" /> New
                    </span>
                  )}
                </h2>
                <time className="text-xs text-[#9CA3AF]">{notification.date}</time>
              </div>
              <p className="mt-2 text-sm leading-6 text-[#6B7280]">
                {notification.text}
              </p>
              {!notification.read && (
                <button
                  type="button"
                  onClick={() => markOne(notification.id)}
                  className="mt-3 text-xs font-semibold text-[#C62828] hover:text-[#A61B1B]"
                >
                  Mark as read
                </button>
              )}
              <ActionFeedback feedback={feedbacks[`notification-${notification.id}`]} />
              {notification.relatedComplaint?._id && (
                <Link
                  to={`/student/complaints/${notification.relatedComplaint._id}`}
                  className="ml-4 mt-3 inline-flex text-xs font-semibold text-[#C62828] hover:text-[#A61B1B]"
                >
                  View complaint
                </Link>
              )}
            </div>
          </article>
        ))}
        {!notifications.length && !error && (
          <div className="px-5 py-14 text-center text-sm text-[#6B7280]">
            You do not have any notifications yet.
          </div>
        )}
      </section>
    </div>
  )
}
