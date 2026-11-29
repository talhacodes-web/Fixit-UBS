import { ArrowLeft, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useComplaints from '../../hooks/useComplaints'
import { formatDateTime } from '../../services/normalize'

function getAllowedStatuses(status) {
  if (status === 'Pending') return ['Pending', 'In Progress']
  if (status === 'In Progress') return ['In Progress', 'Resolved']
  return [status]
}

export default function StaffComplaintDetailsPage() {
  const { complaintId } = useParams()
  const { getComplaint, updateComplaintStatus } = useComplaints()
  const [complaint, setComplaint] = useState(null)
  const [status, setStatus] = useState('Pending')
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
        setStatus(result.status)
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

  const loading = loadedComplaintId !== complaintId
  if (loading) return <LoadingState label="Loading assigned complaint…" />

  if (!complaint) {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#1F2937]">Complaint not available</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          {error || 'This complaint is not assigned to your staff account.'}
        </p>
        <Link to="/staff/dashboard" className="mt-4 inline-flex font-semibold text-[#C62828]">Back to dashboard</Link>
      </div>
    )
  }

  async function saveUpdate(event) {
    event.preventDefault()
    if (status === complaint.status && !note.trim()) {
      setError('Change the status or add a resolution note.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')
    try {
      await updateComplaintStatus(complaint.id, status, note)
      setComplaint(await getComplaint(complaint.id))
      setStatus(status)
      setNote('')
      setMessage('Complaint update saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link to="/staff/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828]">
        <ArrowLeft size={16} /> Back to complaint history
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
              <span>{complaint.category}</span><span>{complaint.date}</span>
            </div>
          </div>
          <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#FAFAFA] p-4"><p className="text-xs font-semibold uppercase text-[#6B7280]">Priority</p><p className="mt-2 font-semibold text-[#1F2937]">{complaint.priority}</p></div>
          <div className="rounded-xl bg-[#FAFAFA] p-4"><p className="text-xs font-semibold uppercase text-[#6B7280]">Submitted</p><p className="mt-2 font-semibold text-[#1F2937]">{complaint.date}</p></div>
          <div className="rounded-xl bg-[#FAFAFA] p-4"><p className="text-xs font-semibold uppercase text-[#6B7280]">Location</p><p className="mt-2 flex items-center gap-1 font-semibold text-[#1F2937]"><MapPin size={15} />{complaint.location}</p></div>
        </div>
        <h2 className="mt-6 font-bold text-[#1F2937]">Complaint details</h2>
        <p className="mt-2 text-sm leading-7 text-[#4B5563]">{complaint.description}</p>
        {complaint.attachments?.length > 0 && (
          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <h2 className="font-bold text-[#1F2937]">Attachments</h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              {complaint.attachments.length} image attachment(s) are associated with this complaint.
            </p>
          </div>
        )}
        {complaint.resolutionNotesHistory.length > 0 && (
          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <h2 className="font-bold text-[#1F2937]">Previous resolution notes</h2>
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
      </section>
      <form onSubmit={saveUpdate} className="space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-6">
        <h2 className="text-lg font-bold text-[#1F2937]">Update complaint</h2>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            disabled={complaint.status === 'Rejected' || complaint.status === 'Resolved'}
            className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm outline-none focus:border-[#C62828] disabled:bg-[#F9FAFB]"
          >
            {getAllowedStatuses(complaint.status).map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Add a resolution note</span>
          <textarea
            rows="4"
            maxLength="2000"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add progress or resolution details for the student and admin."
            className="w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm outline-none focus:border-[#C62828]"
          />
        </label>
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save update'}</Button>
      </form>
    </div>
  )
}
