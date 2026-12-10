import { ArrowLeft, MapPin, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import ComplaintAttachments from '../../components/ComplaintAttachments'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useActionFeedback from '../../hooks/useActionFeedback'
import useAdminComplaints from '../../hooks/useAdminComplaints'
import { formatDateTime } from '../../services/normalize'

const statusOptions = ['Pending', 'In Progress', 'Resolved', 'Rejected']

export default function AdminComplaintDetailsPage() {
  const { complaintId } = useParams()
  const {
    getComplaint,
    updateComplaintStatus,
  } = useAdminComplaints()
  const [complaint, setComplaint] = useState(null)
  const [loadedComplaintId, setLoadedComplaintId] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)
  const [loadError, setLoadError] = useState('')
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()

  useEffect(() => {
    let active = true
    getComplaint(complaintId)
      .then((result) => {
        if (!active) return
        setComplaint(result)
        setLoadError('')
      })
      .catch((requestError) => {
        if (active) {
          setComplaint(null)
          setLoadError(requestError.message)
        }
      })
      .finally(() => {
        if (active) setLoadedComplaintId(complaintId)
      })
    return () => {
      active = false
    }
  }, [complaintId, getComplaint])

  const loading = loadedComplaintId !== complaintId
  async function saveStatus(nextStatus) {
    clearFeedback('status')
    setSavingStatus(true)
    try {
      await updateComplaintStatus(complaint.id, nextStatus)
      setComplaint(await getComplaint(complaint.id))
      showSuccess('status', 'Complaint status updated.')
    } catch (requestError) {
      showError('status', requestError.message)
    } finally {
      setSavingStatus(false)
    }
  }

  if (loading) return <LoadingState label="Loading complaint details…" />

  if (!complaint) {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
        <h1 className="text-2xl font-bold text-[#1F2937]">Complaint not found</h1>
        <p className="mt-2 text-sm text-[#6B7280]">{loadError || 'The selected complaint is not available.'}</p>
        <Link to="/admin/complaints" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#C62828]">
          <ArrowLeft size={16} /> Back to complaints
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/complaints" className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828] hover:text-[#A61B1B]">
        <ArrowLeft size={16} /> Back to complaints
      </Link>
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#C62828]">Complaint details · {complaint.reference}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">{complaint.title}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
              <span className="text-sm text-[#6B7280]">{complaint.date}</span>
            </div>
          </div>
          <div className="min-w-52">
            <label className="block">
              <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#6B7280]">Update status</span>
              <select
                value={complaint.status}
                disabled={savingStatus}
                onChange={(event) => saveStatus(event.target.value)}
                className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
              >
                {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <ActionFeedback feedback={feedbacks.status} />
          </div>
        </div>

      </section>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.8fr]">
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-lg font-bold text-[#1F2937]">Complaint summary</h2>
          <p className="mt-4 text-sm leading-7 text-[#4B5563]">{complaint.description}</p>
          <ComplaintAttachments attachments={complaint.attachments} />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              ['Priority', complaint.priority],
              ['Date submitted', complaint.date],
              ['Location', complaint.location],
              ['Assigned member', complaint.assignedStaffMemberAccount?.name || complaint.assignedStaffAccount?.name || 'Not assigned'],
              ['Assigned Supervisor', complaint.assignedSupervisorAccount?.name || 'Not assigned'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#FAFAFA] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">{label}</p>
                <p className="mt-2 text-sm font-semibold text-[#1F2937]">{value}</p>
              </div>
            ))}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FFF1F1] p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#C62828]">Resolution notes</p>
              {complaint.resolutionNotesHistory.length ? (
                <ul className="mt-2 space-y-3">
                  {complaint.resolutionNotesHistory.map((entry, index) => (
                    <li key={`${entry.addedAt}-${index}`} className="text-sm leading-6 text-[#4B5563]">
                      <p>{entry.note}</p>
                      <p className="mt-1 text-xs text-[#9CA3AF]">{formatDateTime(entry.addedAt)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm leading-6 text-[#4B5563]">{complaint.resolutionNotes || 'No resolution notes have been added.'}</p>
              )}
            </div>
          </div>
          {complaint.assignmentHistory.length > 0 && (
            <div className="mt-6 border-t border-[#E5E7EB] pt-5">
              <h3 className="font-bold text-[#1F2937]">Assignment history</h3>
              <ul className="mt-3 space-y-3">
                {complaint.assignmentHistory.map((entry, index) => (
                  <li key={`${entry.changedAt}-${index}`} className="text-sm text-[#4B5563]">
                    Reassigned to {entry.newStaffMember?.name || entry.newStaff?.name || entry.newSupervisor?.name || 'Supervisor queue'} · {formatDateTime(entry.changedAt)}
                    {entry.note && <p className="mt-1 text-xs text-[#6B7280]">{entry.note}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <aside className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-lg font-bold text-[#1F2937]">Student details</h2>
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-[#FFF1F1] text-[#C62828]"><UserRound size={18} /></span>
              <div>
                <p className="font-semibold text-[#1F2937]">{complaint.studentName}</p>
                <p className="text-xs text-[#6B7280]">{complaint.studentId}</p>
              </div>
            </div>
            <p className="text-sm text-[#6B7280]">{complaint.studentEmail}</p>
            <div className="flex items-start gap-3 rounded-xl bg-[#FAFAFA] p-3">
              <MapPin size={16} className="mt-0.5 text-[#C62828]" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Location</p>
                <p className="mt-1 text-sm font-medium text-[#1F2937]">{complaint.location}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
