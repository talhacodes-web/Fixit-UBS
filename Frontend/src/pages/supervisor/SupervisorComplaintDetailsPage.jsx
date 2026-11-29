import { ArrowLeft, MapPin, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useComplaints from '../../hooks/useComplaints'
import { formatDateTime } from '../../services/normalize'

export default function SupervisorComplaintDetailsPage() {
  const { complaintId } = useParams()
  const {
    assignTeamComplaint,
    dashboard,
    getComplaint,
  } = useComplaints()
  const [complaint, setComplaint] = useState(null)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [note, setNote] = useState('')
  const [loadedComplaintId, setLoadedComplaintId] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getComplaint(complaintId)
      .then((result) => {
        if (!active) return
        setComplaint(result)
        setSelectedMemberId(result.assignedStaffMemberId || '')
        setError('')
      })
      .catch((requestError) => {
        if (active) {
          setComplaint(null)
          setError(requestError.message)
        }
      })
      .finally(() => {
        if (active) setLoadedComplaintId(complaintId)
      })
    return () => {
      active = false
    }
  }, [complaintId, getComplaint])

  const teamMembers = useMemo(
    () => (dashboard?.teamMembers || []).filter((member) => member.isActive),
    [dashboard?.teamMembers],
  )
  const loading = loadedComplaintId !== complaintId

  if (loading) return <LoadingState label="Loading team complaint…" />

  if (!complaint) {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#1F2937]">Complaint not available</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          {error || 'This complaint is not assigned to your team.'}
        </p>
        <Link to="/supervisor/dashboard" className="mt-4 inline-flex font-semibold text-[#C62828]">
          Back to team dashboard
        </Link>
      </div>
    )
  }

  const isClosed = complaint.isClosed || ['Resolved', 'Rejected'].includes(complaint.status)

  async function saveAssignment(event) {
    event.preventDefault()
    if (!selectedMemberId) {
      setError('Select an active member of your team.')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await assignTeamComplaint(complaint.id, selectedMemberId, note)
      setComplaint(await getComplaint(complaint.id))
      setNote('')
      setMessage('Complaint assignment updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link to="/supervisor/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828]">
        <ArrowLeft size={16} /> Back to team dashboard
      </Link>
      {(error || message) && (
        <p className={`rounded-xl px-4 py-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`} role={error ? 'alert' : 'status'}>
          {error || message}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm font-semibold text-[#C62828]">{complaint.reference}</p>
            <h1 className="mt-2 text-2xl font-bold text-[#1F2937]">{complaint.title}</h1>
            <div className="mt-3 flex flex-wrap gap-3 text-sm text-[#6B7280]">
              <span>{complaint.category}</span>
              <span>{complaint.date}</span>
            </div>
          </div>
          <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold uppercase text-[#6B7280]">Priority</p>
            <p className="mt-2 font-semibold text-[#1F2937]">{complaint.priority}</p>
          </div>
          <div className="rounded-xl bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold uppercase text-[#6B7280]">Assigned member</p>
            <p className="mt-2 font-semibold text-[#1F2937]">
              {complaint.assignedStaffMemberAccount?.name || 'Awaiting assignment'}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold uppercase text-[#6B7280]">Location</p>
            <p className="mt-2 flex items-center gap-1 font-semibold text-[#1F2937]">
              <MapPin size={15} /> {complaint.location}
            </p>
          </div>
        </div>

        <h2 className="mt-6 font-bold text-[#1F2937]">Complaint details</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#4B5563]">{complaint.description}</p>

        <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-[#FFF1F1] text-[#C62828]">
              <UserRound size={18} />
            </span>
            <div>
              <h2 className="font-bold text-[#1F2937]">Student details</h2>
              <p className="mt-1 text-sm text-[#4B5563]">{complaint.studentName}</p>
            </div>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase text-[#6B7280]">Student ID</dt>
              <dd className="mt-1 text-[#1F2937]">{complaint.studentId || 'Not provided'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[#6B7280]">Email</dt>
              <dd className="mt-1 break-all text-[#1F2937]">{complaint.studentEmail || 'Not provided'}</dd>
            </div>
          </dl>
        </div>

        {complaint.resolutionNotesHistory?.length > 0 && (
          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <h2 className="font-bold text-[#1F2937]">Resolution history</h2>
            <ul className="mt-3 space-y-3">
              {complaint.resolutionNotesHistory.map((entry, index) => (
                <li key={`${entry.addedAt}-${index}`} className="rounded-xl bg-[#FAFAFA] p-4 text-sm text-[#4B5563]">
                  <p>{entry.note}</p>
                  <p className="mt-2 text-xs text-[#9CA3AF]">{formatDateTime(entry.addedAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {complaint.attachments?.length > 0 && (
          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <h2 className="font-bold text-[#1F2937]">Attachments</h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              {complaint.attachments.length} image attachment(s) are associated with this complaint.
            </p>
          </div>
        )}

        {complaint.assignmentHistory?.length > 0 && (
          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <h2 className="font-bold text-[#1F2937]">Assignment history</h2>
            <ul className="mt-3 space-y-3">
              {complaint.assignmentHistory.map((entry, index) => (
                <li key={`${entry.changedAt}-${index}`} className="rounded-xl bg-[#FAFAFA] p-4 text-sm text-[#4B5563]">
                  <p>
                    {entry.previousStaffMember?.name || 'Supervisor queue'}
                    {' → '}
                    {entry.newStaffMember?.name || 'Supervisor queue'}
                  </p>
                  <p className="mt-1 text-xs text-[#9CA3AF]">{formatDateTime(entry.changedAt)}</p>
                  {entry.note && <p className="mt-2 text-xs text-[#6B7280]">{entry.note}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <form onSubmit={saveAssignment} className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Assign to a team member</h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Only active members assigned to your team can receive this complaint.
          </p>
        </div>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Staff Member</span>
          <select
            value={selectedMemberId}
            onChange={(event) => setSelectedMemberId(event.target.value)}
            disabled={isClosed || !teamMembers.length}
            required
            className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm outline-none focus:border-[#C62828] disabled:bg-[#F9FAFB]"
          >
            <option value="">Select a member</option>
            {teamMembers.map((member) => (
              <option key={member._id} value={member._id}>
                {member.name} · {member.email}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Assignment note (optional)</span>
          <textarea
            rows="3"
            maxLength="1000"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={isClosed}
            className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm outline-none focus:border-[#C62828] disabled:bg-[#F9FAFB]"
          />
        </label>
        <Button type="submit" disabled={saving || isClosed || !teamMembers.length}>
          {saving ? 'Saving assignment…' : 'Save assignment'}
        </Button>
        {isClosed && (
          <p className="text-xs text-[#6B7280]">Closed complaints cannot be reassigned.</p>
        )}
      </form>
    </div>
  )
}
