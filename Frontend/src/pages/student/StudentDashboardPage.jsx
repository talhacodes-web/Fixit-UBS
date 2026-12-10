import {
  ArrowRight,
  ClipboardPlus,
  FileQuestion,
  LifeBuoy,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import LoadingState from '../../components/LoadingState'
import Button from '../../components/Button'
import StatCard from '../../components/StatCard'
import StatusBadge from '../../components/StatusBadge'
import useComplaints from '../../hooks/useComplaints'
import useAuth from '../../hooks/useAuth'

export default function StudentDashboardPage() {
  const { complaints, dashboard, error, isLoading } = useComplaints()
  const { currentUser } = useAuth()
  const location = useLocation()
  const myComplaints = complaints
  const [actionMessage, setActionMessage] = useState('')

  useEffect(() => {
    if (isLoading || location.hash !== '#recent-complaints') return
    document.getElementById('recent-complaints')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }, [isLoading, location.hash, location.key])

  const statistics = [
    { label: 'Total complaints', value: dashboard?.totalComplaints || 0, description: 'All submitted concerns', tone: 'red' },
    { label: 'Under review', value: dashboard?.complaintsByStatus?.Pending || 0, description: 'Awaiting a response', tone: 'amber' },
    { label: 'In progress', value: dashboard?.complaintsByStatus?.['In Progress'] || 0, description: 'Currently being addressed', tone: 'blue' },
    { label: 'Resolved', value: dashboard?.complaintsByStatus?.Resolved || 0, description: 'Marked as resolved', tone: 'green' },
  ].map((statistic) => ({
    ...statistic,
    value: String(statistic.value).padStart(2, '0'),
  }))

  if (isLoading) return <LoadingState label="Loading your complaints…" />

  function showDemoMessage(message) {
    setActionMessage(message)
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-5 rounded-2xl bg-[#FFF1F1] p-6 sm:flex-row sm:items-center lg:p-8">
        <div>
          <p className="text-sm font-semibold text-[#C62828]">Student dashboard</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
            Welcome back, {currentUser.name}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#6B7280]">
            Keep track of your department concerns and stay informed about
            their progress.
          </p>
        </div>
        <Link to="/student/complaints/new">
        <Button>
          <ClipboardPlus size={17} />
          Submit a Complaint
        </Button>
        </Link>
      </section>

      {actionMessage && (
        <p
          className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-sm text-[#6B7280]"
          role="status"
        >
          {actionMessage}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <section aria-labelledby="statistics-heading">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="statistics-heading" className="text-lg font-bold text-[#1F2937]">
              Complaint overview
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              A quick look at your submitted concerns.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statistics.map((statistic) => (
            <StatCard key={statistic.label} {...statistic} />
          ))}
        </div>
      </section>

      <section
        id="recent-complaints"
        className="scroll-mt-24 rounded-2xl border border-[#E5E7EB] bg-white"
        aria-labelledby="recent-complaints-heading"
      >
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="recent-complaints-heading" className="text-lg font-bold text-[#1F2937]">
              Recent complaints
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              Your latest department-related concerns.
            </p>
          </div>
          <Link
            to="/student/complaints"
            className="inline-flex items-center gap-1 text-left text-sm font-semibold text-[#C62828] hover:text-[#A61B1B]"
          >
            View all complaints <ArrowRight size={16} />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left">
            <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
              <tr>
                <th className="px-5 py-3 font-semibold">Complaint</th>
                <th className="px-5 py-3 font-semibold">Department</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Priority</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {myComplaints.slice(0, 3).map((complaint) => (
                <tr key={complaint.id} className="text-sm">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#1F2937]">{complaint.title}</p>
                    <p className="mt-1 text-xs text-[#6B7280]">{complaint.reference}</p>
                  </td>
                  <td className="px-5 py-4 text-[#6B7280]">{complaint.department?.name || '—'}</td>
                  <td className="px-5 py-4 text-[#6B7280]">{complaint.date}</td>
                  <td className="px-5 py-4 text-[#6B7280]">{complaint.priority}</td>
                  <td className="px-5 py-4">
                    <StatusBadge tone={complaint.statusTone}>
                      {complaint.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
              {!myComplaints.length && (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-sm text-[#6B7280]">
                    You have not submitted any complaints yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1fr_1.5fr]">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
              <FileQuestion size={19} />
            </span>
            <div>
              <h2 className="font-bold text-[#1F2937]">Quick actions</h2>
              <p className="mt-1 text-xs text-[#6B7280]">Common things you can do.</p>
            </div>
          </div>
          <div className="mt-5 space-y-2">
            <Link
              to="/student/complaints/new"
              className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] px-4 py-3 text-left text-sm font-semibold text-[#1F2937] hover:border-[#C62828] hover:text-[#C62828]"
            >
              Submit a new complaint <ArrowRight size={16} />
            </Link>
            <Link
              to="/student/dashboard#recent-complaints"
              className="flex items-center justify-between rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm font-semibold text-[#1F2937] hover:border-[#C62828] hover:text-[#C62828]"
            >
              Review recent complaints <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="rounded-2xl bg-[#1F2937] p-6 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#FCA5A5]">Need assistance?</p>
              <h2 className="mt-2 text-xl font-bold">We are here to help.</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-slate-300">
                Make sure your complaint includes a clear description, the
                relevant location, and any useful details.
              </p>
            </div>
            <LifeBuoy className="shrink-0 text-[#FCA5A5]" size={28} />
          </div>
          <button
            type="button"
            onClick={() => showDemoMessage('Help resources will be connected in a future version.')}
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#FCA5A5]"
          >
            View help resources <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  )
}
