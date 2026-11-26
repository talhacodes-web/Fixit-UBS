import {
  AlertTriangle,
  ArrowRight,
  BellOff,
  ClipboardCheck,
  FolderClock,
  ListFilter,
  MessageSquareText,
  ShieldAlert,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import LoadingState from '../../components/LoadingState'
import StatCard from '../../components/StatCard'
import StatusBadge from '../../components/StatusBadge'
import useAdminComplaints from '../../hooks/useAdminComplaints'
import useNotifications from '../../hooks/useNotifications'
import useAuth from '../../hooks/useAuth'

const statusSummaryLabels = ['Pending', 'In Progress', 'Resolved', 'Rejected']

export default function AdminDashboardPage() {
  const { complaints, dashboard, error, isLoading } = useAdminComplaints()
  const { notifications } = useNotifications()
  const { currentUser } = useAuth()

  const summary = statusSummaryLabels.map((status) => ({
    label: status,
    value: dashboard?.complaintsByStatus?.[status] || 0,
  }))

  const totalComplaints = dashboard?.totalComplaints || 0
  const totalPending = dashboard?.complaintsByStatus?.Pending || 0
  const totalInProgress = dashboard?.complaintsByStatus?.['In Progress'] || 0
  const totalResolved = dashboard?.complaintsByStatus?.Resolved || 0
  const totalRejected = dashboard?.complaintsByStatus?.Rejected || 0

  const statistics = [
    {
      label: 'Total Complaints',
      value: String(totalComplaints).padStart(2, '0'),
      description: 'All submitted complaints',
      tone: 'red',
      icon: MessageSquareText,
    },
    {
      label: 'Pending',
      value: String(totalPending).padStart(2, '0'),
      description: 'Awaiting review',
      tone: 'amber',
      icon: FolderClock,
    },
    {
      label: 'In Progress',
      value: String(totalInProgress).padStart(2, '0'),
      description: 'Under active review',
      tone: 'blue',
      icon: ClipboardCheck,
    },
    {
      label: 'Resolved',
      value: String(totalResolved).padStart(2, '0'),
      description: 'Closed successfully',
      tone: 'green',
      icon: ShieldAlert,
    },
    {
      label: 'Rejected',
      value: String(totalRejected).padStart(2, '0'),
      description: 'Closed without action',
      tone: 'slate',
      icon: AlertTriangle,
    },
  ]

  const maxValue = Math.max(...summary.map((item) => item.value), 1)

  if (isLoading) return <LoadingState label="Loading the Admin dashboard…" />

  return (
    <div className="space-y-8">
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <section className="rounded-2xl bg-[#FFF1F1] p-6 lg:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#C62828]">Admin dashboard</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
              Welcome back, {currentUser.name}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#6B7280]">
              Monitor complaints, review reported issues, and help improve the UBS department.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E7CFCF] bg-white/70 px-3 py-2 text-sm font-medium text-[#1F2937]">
            <span className="size-2 rounded-full bg-[#C62828]" />
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </div>
        </div>
      </section>

      <section aria-labelledby="statistics-heading">
        <div className="mb-4">
          <h2 id="statistics-heading" className="text-lg font-bold text-[#1F2937]">
            Overview snapshot
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Complaint volumes across the department.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {statistics.map((statistic) => (
            <StatCard
              key={statistic.label}
              label={statistic.label}
              value={statistic.value}
              description={statistic.description}
              tone={statistic.tone}
            />
          ))}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#1F2937]">Complaint status summary</h2>
              <p className="mt-1 text-sm text-[#6B7280]">Current distribution across all records.</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF1F1] px-2.5 py-1 text-xs font-semibold text-[#C62828]">
              <ListFilter size={14} />
              Live data
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {summary.map(({ label, value }) => (
              <div key={label}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium text-[#1F2937]">{label}</span>
                  <span className="text-[#6B7280]">{value}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#F3F4F6]">
                  <div
                    className={`h-full rounded-full ${
                      label === 'Pending'
                        ? 'bg-[#F59E0B]'
                        : label === 'In Progress'
                          ? 'bg-[#3B82F6]'
                          : label === 'Resolved'
                            ? 'bg-[#22C55E]'
                            : 'bg-[#9CA3AF]'
                    }`}
                    style={{ width: `${(value / maxValue) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
              <BellOff size={19} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#1F2937]">Recent activity</h2>
              <p className="mt-1 text-xs text-[#6B7280]">Latest complaint notifications</p>
            </div>
          </div>

          <ul className="mt-5 space-y-4">
            {notifications.slice(0, 4).map((notification) => (
              <li key={notification.id} className="flex gap-3 rounded-xl bg-[#FAFAFA] p-3">
                <span className="mt-0.5 size-2.5 rounded-full bg-[#C62828]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1F2937]">{notification.title}</p>
                  <p className="mt-1 text-xs leading-5 text-[#6B7280]">{notification.text}</p>
                  <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF]">
                    {notification.date}
                  </p>
                </div>
              </li>
            ))}
            {!notifications.length && (
              <li className="rounded-xl bg-[#FAFAFA] p-3 text-sm text-[#6B7280]">
                No recent notifications.
              </li>
            )}
          </ul>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1F2937]">Recent complaints</h2>
            <p className="mt-1 text-sm text-[#6B7280]">Latest reports submitted by students.</p>
          </div>
          <Link
            to="/admin/complaints"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828] hover:text-[#A61B1B]"
          >
            View all <ArrowRight size={16} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
              <tr>
                <th className="px-5 py-3 font-semibold">Complaint ID</th>
                <th className="px-5 py-3 font-semibold">Complaint</th>
                <th className="px-5 py-3 font-semibold">Student</th>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Priority</th>
                <th className="px-5 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {complaints.slice(0, 5).map((complaint) => (
                <tr key={complaint.id} className="align-middle">
                  <td className="px-5 py-4 font-semibold text-[#1F2937]">{complaint.reference}</td>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#1F2937]">{complaint.title}</p>
                  </td>
                  <td className="px-5 py-4 text-[#6B7280]">{complaint.studentName}</td>
                  <td className="px-5 py-4 text-[#6B7280]">{complaint.category}</td>
                  <td className="px-5 py-4 text-[#6B7280]">{complaint.date}</td>
                  <td className="px-5 py-4">
                    <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        complaint.priorityTone === 'red'
                          ? 'bg-[#FFF1F1] text-[#C62828]'
                          : complaint.priorityTone === 'amber'
                            ? 'bg-[#FFF7E6] text-[#9A6700]'
                            : complaint.priorityTone === 'gray'
                              ? 'bg-[#F3F4F6] text-[#4B5563]'
                              : 'bg-[#EFF6FF] text-[#1D4ED8]'
                      }`}
                    >
                      {complaint.priority}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <Link
                      to={`/admin/complaints/detail/${complaint.id}`}
                      className="font-semibold text-[#C62828] hover:text-[#A61B1B]"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
              {!complaints.length && (
                <tr>
                  <td colSpan="8" className="px-5 py-10 text-center text-sm text-[#6B7280]">
                    No complaints have been submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <Link
          to="/admin/complaints"
          className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-left transition-colors hover:border-[#C62828] hover:bg-[#FFF1F1]"
        >
          <p className="text-sm font-semibold text-[#C62828]">Quick action</p>
          <h3 className="mt-2 text-lg font-bold text-[#1F2937]">View All Complaints</h3>
          <p className="mt-2 text-sm text-[#6B7280]">Browse the complete list of reports in one view.</p>
        </Link>

        <Link
          to="/admin/complaints/pending"
          className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-left transition-colors hover:border-[#C62828] hover:bg-[#FFF1F1]"
        >
          <p className="text-sm font-semibold text-[#C62828]">Quick action</p>
          <h3 className="mt-2 text-lg font-bold text-[#1F2937]">Review Pending</h3>
          <p className="mt-2 text-sm text-[#6B7280]">Focus on complaints waiting for a response.</p>
        </Link>

        <Link
          to="/admin/notifications"
          className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-left transition-colors hover:border-[#C62828] hover:bg-[#FFF1F1]"
        >
          <p className="text-sm font-semibold text-[#C62828]">Quick action</p>
          <h3 className="mt-2 text-lg font-bold text-[#1F2937]">View Notifications</h3>
          <p className="mt-2 text-sm text-[#6B7280]">Check updates, alerts, and recent admin actions.</p>
        </Link>
        <Link
          to="/admin/staff"
          className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-left transition-colors hover:border-[#C62828] hover:bg-[#FFF1F1]"
        >
          <p className="text-sm font-semibold text-[#C62828]">Quick action</p>
          <h3 className="mt-2 text-lg font-bold text-[#1F2937]">Manage Staff Teams</h3>
          <p className="mt-2 text-sm text-[#6B7280]">Review team assignments and complaint progress.</p>
        </Link>
      </section>
    </div>
  )
}
