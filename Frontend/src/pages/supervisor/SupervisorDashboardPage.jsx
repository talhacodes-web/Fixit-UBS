import { ArrowRight, UsersRound } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useAuth from '../../hooks/useAuth'
import useComplaints from '../../hooks/useComplaints'

const summaryStatuses = ['Pending', 'In Progress', 'Resolved', 'Rejected']

export default function SupervisorDashboardPage() {
  const { currentUser } = useAuth()
  const { complaints, dashboard, error, isLoading } = useComplaints()
  const location = useLocation()

  useEffect(() => {
    if (location.hash !== '#history') return
    document.getElementById('history')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }, [location.hash, location.key])

  if (isLoading) return <LoadingState label="Loading your team dashboard…" />

  const summary = [
    ['Team complaints', dashboard?.totalComplaints || 0],
    ['Awaiting assignment', dashboard?.unassignedComplaints || 0],
    ['Assigned to members', dashboard?.assignedComplaints || 0],
    ...summaryStatuses.map((status) => [
      status,
      dashboard?.complaintsByStatus?.[status] || 0,
    ]),
  ]

  return (
    <div className="space-y-7">
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <section className="rounded-2xl bg-[#FFF1F1] p-6 lg:p-8">
        <p className="text-sm font-semibold text-[#C62828]">Supervisor dashboard</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
          Welcome, {currentUser.name}
        </h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Managing {dashboard?.teamName || currentUser.teamName || 'your team'}
          {dashboard?.category ? ` · ${dashboard.category}` : ''}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summary.map(([label, count]) => (
            <div key={label} className="rounded-xl border border-[#E7CFCF] bg-white/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">{label}</p>
              <p className="mt-2 text-2xl font-bold text-[#1F2937]">{count}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex items-center gap-3 border-b border-[#E5E7EB] p-5">
          <span className="grid size-10 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]">
            <UsersRound size={19} />
          </span>
          <div>
            <h2 className="font-bold text-[#1F2937]">Team Members</h2>
            <p className="mt-1 text-xs text-[#6B7280]">Workload for the members assigned to your team.</p>
          </div>
        </div>
        {dashboard?.teamMembers?.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-4">
            {dashboard.teamMembers.map((member) => (
              <article key={member._id} className="rounded-xl border border-[#E5E7EB] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-[#1F2937]">{member.name}</h3>
                    <p className="mt-1 break-all text-xs text-[#6B7280]">{member.email}</p>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${member.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                    {member.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {[
                    ['Total', member.workload?.total || 0],
                    ['Pending', member.workload?.pending || 0],
                    ['In progress', member.workload?.inProgress || 0],
                    ['Resolved', member.workload?.resolved || 0],
                  ].map(([label, count]) => (
                    <div key={label} className="rounded-lg bg-[#FAFAFA] p-2">
                      <p className="text-[10px] text-[#6B7280]">{label}</p>
                      <p className="mt-1 font-bold text-[#1F2937]">{count}</p>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-[#6B7280]">
            No Staff Members are assigned to your team.
          </p>
        )}
      </section>

      <section id="history" className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] p-5">
          <h2 className="text-lg font-bold text-[#1F2937]">Team complaints</h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Review student details, monitor progress, and assign complaints to your members.
          </p>
        </div>
        {complaints.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left">
              <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Complaint</th>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Priority</th>
                  <th className="px-5 py-3 font-semibold">Submitted</th>
                  <th className="px-5 py-3 font-semibold">Assigned member</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {complaints.map((complaint) => (
                  <tr key={complaint.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#1F2937]">{complaint.title}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">
                        {complaint.reference} · {complaint.subcategory?.name || complaint.department?.name || complaint.category || 'Complaint'}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1F2937]">{complaint.studentName}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">{complaint.studentEmail}</p>
                    </td>
                    <td className="px-5 py-4 text-[#4B5563]">{complaint.priority}</td>
                    <td className="px-5 py-4 text-[#4B5563]">{complaint.date}</td>
                    <td className="px-5 py-4 text-[#4B5563]">
                      {complaint.assignedStaffMemberAccount?.name || 'Awaiting assignment'}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        to={`/supervisor/complaints/${complaint.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#C62828]"
                      >
                        Review <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-14 text-center">
            <h3 className="font-bold text-[#1F2937]">No complaints for this team yet</h3>
            <p className="mt-1 text-sm text-[#6B7280]">New complaints will appear here after submission.</p>
          </div>
        )}
      </section>
    </div>
  )
}
