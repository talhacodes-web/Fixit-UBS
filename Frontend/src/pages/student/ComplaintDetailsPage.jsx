import { ArrowLeft, CalendarDays, MapPin, Tag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import LoadingState from '../../components/LoadingState'
import ComplaintAttachments from '../../components/ComplaintAttachments'
import StatusBadge from '../../components/StatusBadge'
import useComplaints from '../../hooks/useComplaints'
import { formatDateTime } from '../../services/normalize'

export default function ComplaintDetailsPage() {
  const { complaintId } = useParams()
  const { getComplaint } = useComplaints()
  const [complaint, setComplaint] = useState(null)
  const [loadedComplaintId, setLoadedComplaintId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getComplaint(complaintId)
      .then((result) => {
        if (active) {
          setComplaint(result)
          setError('')
        }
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

  const loading = loadedComplaintId !== complaintId
  if (loading) return <LoadingState label="Loading complaint details…" />

  if (!complaint) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
        <h1 className="text-2xl font-bold text-[#1F2937]">Complaint not found</h1>
        <p className="mt-3 text-sm leading-6 text-[#6B7280]">
          {error || 'This complaint ID is invalid or is not available to your account.'}
        </p>
        <Link
          to="/student/complaints"
          className="mt-6 inline-flex font-semibold text-[#C62828]"
        >
          Return to My Complaints
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to="/student/complaints"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828] hover:text-[#A61B1B]"
      >
        <ArrowLeft size={16} /> Back to My Complaints
      </Link>
      <div className="mt-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div>
          <p className="text-sm font-semibold text-[#6B7280]">{complaint.reference}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
            {complaint.title}
          </h1>
        </div>
        <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-lg font-bold text-[#1F2937]">Complaint details</h2>
          <p className="mt-4 text-sm leading-7 text-[#6B7280]">
            {complaint.description ||
              'This demonstration complaint does not include a full description yet.'}
          </p>
          <div className="mt-6 grid gap-4 border-t border-[#E5E7EB] pt-5 sm:grid-cols-2">
            <div className="flex gap-2 text-sm text-[#6B7280]">
              <Tag size={17} className="shrink-0 text-[#C62828]" />
              <span>{complaint.department?.name || 'Department not available'}</span>
            </div>
            <div className="text-sm text-[#6B7280]">
              <span className="font-semibold text-[#1F2937]">Priority:</span>{' '}
              {complaint.priority}
            </div>
            <div className="flex gap-2 text-sm text-[#6B7280]">
              <CalendarDays size={17} className="shrink-0 text-[#C62828]" />
              <span>{complaint.date}</span>
            </div>
            <div className="flex gap-2 text-sm text-[#6B7280]">
              <MapPin size={17} className="shrink-0 text-[#C62828]" />
              <span>{complaint.location || 'Location not provided'}</span>
            </div>
            <div className="flex gap-2 text-sm text-[#6B7280] sm:col-span-2">
              <span className="font-semibold text-[#1F2937]">Assigned to:</span>
              <span>{complaint.assignedStaff}</span>
            </div>
          </div>
          <ComplaintAttachments attachments={complaint.attachments} />
        </section>

        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="text-lg font-bold text-[#1F2937]">Status timeline</h2>
          <div className="mt-6 space-y-6">
            {complaint.statusHistory.map((item, index) => (
              <div key={`${item.changedAt}-${index}`} className="relative flex gap-3">
                {index < complaint.statusHistory.length - 1 && (
                  <span className="absolute left-1.75 top-5 h-10 w-px bg-[#E5E7EB]" />
                )}
                <span className="relative mt-1 size-4 shrink-0 rounded-full border-4 border-white bg-[#C62828] ring-1 ring-[#C62828]" />
                <div>
                  <p className="text-sm font-semibold text-[#1F2937]">
                    {item.previousStatus ? `Status updated to ${item.newStatus}` : 'Complaint submitted'}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#6B7280]">
                    {item.note || `Complaint status: ${item.newStatus}.`}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#9CA3AF]">
                    {formatDateTime(item.changedAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {complaint.resolutionNotesHistory.length > 0 ? (
            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-semibold text-[#1F2937]">Resolution notes</h3>
              {complaint.resolutionNotesHistory.map((item, index) => (
                <p key={`${item.addedAt}-${index}`} className="rounded-xl bg-[#FAFAFA] p-3 text-xs leading-5 text-[#6B7280]">
                  {item.note}
                  <span className="mt-2 block text-[11px] text-[#9CA3AF]">
                    {formatDateTime(item.addedAt)}
                  </span>
                </p>
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-[#FAFAFA] p-3 text-xs leading-5 text-[#6B7280]">
              {complaint.resolutionNotes || 'Resolution notes from the assigned staff team will appear here.'}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
