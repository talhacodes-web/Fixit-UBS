import { ClipboardList, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import StatusBadge from '../../components/StatusBadge'
import LoadingState from '../../components/LoadingState'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import useActionFeedback from '../../hooks/useActionFeedback'
import useAuth from '../../hooks/useAuth'
import useComplaints from '../../hooks/useComplaints'

export default function StaffDashboardPage() {
  const { currentUser, updateCurrentUser } = useAuth()
  const { complaints, dashboard, error, isLoading } = useComplaints()
  const [name, setName] = useState(currentUser.name)
  const [savingProfile, setSavingProfile] = useState(false)
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()
  const assignedComplaints = complaints

  async function saveProfile(event) {
    event.preventDefault()
    clearFeedback('profile')
    if (!name.trim()) {
      showError('profile', 'Please enter your name before saving.')
      return
    }
    setSavingProfile(true)
    try {
      await updateCurrentUser({ name: name.trim() })
      showSuccess('profile', 'Profile updated.')
    } catch (requestError) {
      showError('profile', requestError.message)
    } finally {
      setSavingProfile(false)
    }
  }

  if (isLoading) return <LoadingState label="Loading your assigned complaints…" />

  return (
    <div className="space-y-7">
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <section className="rounded-2xl bg-[#FFF1F1] p-6 lg:p-8">
        <p className="text-sm font-semibold text-[#C62828]">Staff Member dashboard</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">Welcome, {currentUser.name}</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Assigned team: {currentUser.teamName || currentUser.category || 'No team assigned'}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {['Pending', 'In Progress', 'Resolved'].map((status) => (
            <div key={status} className="rounded-xl border border-[#E7CFCF] bg-white/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">{status}</p>
              <p className="mt-2 text-2xl font-bold text-[#1F2937]">
                {dashboard?.complaintsByStatus?.[status] || 0}
              </p>
            </div>
          ))}
          <div className="rounded-xl border border-[#E7CFCF] bg-white/80 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Total assigned</p>
            <p className="mt-2 text-2xl font-bold text-[#1F2937]">{dashboard?.totalComplaints || 0}</p>
          </div>
        </div>
      </section>

      <section id="history" className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] p-5">
          <h2 className="text-lg font-bold text-[#1F2937]">Assigned complaints &amp; history</h2>
          <p className="mt-1 text-sm text-[#6B7280]">Only complaints assigned to your staff account are listed here.</p>
        </div>
        {assignedComplaints.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Complaint</th>
                  <th className="px-5 py-3 font-semibold">Priority</th>
                  <th className="px-5 py-3 font-semibold">Submitted</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {assignedComplaints.map((complaint) => (
                  <tr key={complaint.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#1F2937]">{complaint.title}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">{complaint.reference} · {complaint.category}</p>
                    </td>
                    <td className="px-5 py-4 text-[#4B5563]">{complaint.priority}</td>
                    <td className="px-5 py-4 text-[#4B5563]">{complaint.date}</td>
                    <td className="px-5 py-4"><StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge></td>
                    <td className="px-5 py-4">
                      <Link to={`/staff/complaints/${complaint.id}`} className="font-semibold text-[#C62828] hover:text-[#A61B1B]">View / update</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-14 text-center">
            <ClipboardList className="mx-auto text-[#C62828]" size={28} />
            <h3 className="mt-3 font-bold text-[#1F2937]">No complaints assigned yet</h3>
            <p className="mt-1 text-sm text-[#6B7280]">New complaints for your category will appear here.</p>
          </div>
        )}
      </section>

      <section className="max-w-2xl rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#FFF1F1] text-[#C62828]"><UserRound size={19} /></span>
          <div>
            <h2 className="font-bold text-[#1F2937]">Staff Member profile</h2>
            <p className="text-xs text-[#6B7280]">Update your display name.</p>
          </div>
        </div>
        <form onSubmit={saveProfile} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormField id="staff-name" label="Name" value={name} onChange={(event) => { setName(event.target.value); clearFeedback('profile') }} />
          </div>
          <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</Button>
        </form>
        <ActionFeedback feedback={feedbacks.profile} />
      </section>
    </div>
  )
}
