import { BadgeCheck, BellRing, CheckCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import LoadingState from '../../components/LoadingState'
import useActionFeedback from '../../hooks/useActionFeedback'
import useNotifications from '../../hooks/useNotifications'

export default function AdminNotificationsPage() {
  const {
    error,
    isLoading,
    markAllAsRead,
    markAsRead,
    notifications,
    unreadCount,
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
    return <LoadingState label="Loading Admin notifications…" />
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-[#C62828]">Admin alerts</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">Notifications</h1>
          <p className="mt-3 text-sm text-[#6B7280]">Updates on new complaints and staff progress.</p>
        </div>
        <div className="sm:min-w-56">
          <button
            type="button"
            disabled={!unreadCount}
            onClick={markAll}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828] disabled:text-[#9CA3AF]"
          >
            <CheckCheck size={17} /> Mark all as read
          </button>
          <ActionFeedback feedback={feedbacks.all} />
        </div>
      </div>
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
              <BellRing size={19} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#1F2937]">Recent updates</h2>
              <p className="mt-1 text-sm text-[#6B7280]">Notifications for your Admin account.</p>
            </div>
          </div>
        </div>
        <div className="divide-y divide-[#E5E7EB]">
          {notifications.map((notification) => (
            <article key={notification.id} className={`flex items-start gap-4 p-5 ${notification.read ? '' : 'bg-[#FFF1F1]/50'}`}>
              <span className={`mt-1 grid size-8 place-items-center rounded-full ${notification.read ? 'bg-[#F3F4F6] text-[#6B7280]' : 'bg-[#FFF1F1] text-[#C62828]'}`}>
                <BadgeCheck size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-[#1F2937]">{notification.title}</p>
                  {!notification.read && (
                    <span className="rounded-full bg-[#C62828] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">New</span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-6 text-[#6B7280]">{notification.text}</p>
                <p className="mt-2 text-xs text-[#9CA3AF]">{notification.date}</p>
                <div className="mt-3 flex flex-wrap gap-4">
                  {!notification.read && (
                    <button
                      type="button"
                      onClick={() => markOne(notification.id)}
                      className="text-xs font-semibold text-[#C62828]"
                    >
                      Mark as read
                    </button>
                  )}
                  <ActionFeedback feedback={feedbacks[`notification-${notification.id}`]} />
                  {notification.relatedComplaint?._id && (
                    <Link to={`/admin/complaints/detail/${notification.relatedComplaint._id}`} className="text-xs font-semibold text-[#C62828]">
                      View complaint
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))}
          {!notifications.length && !error && (
            <div className="px-5 py-14 text-center text-sm text-[#6B7280]">No notifications yet.</div>
          )}
        </div>
      </section>
    </div>
  )
}
