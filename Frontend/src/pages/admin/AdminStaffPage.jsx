import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import LoadingState from '../../components/LoadingState'
import { complaintCategories } from '../../data/staff'
import useAuth from '../../hooks/useAuth'
import useAdminComplaints from '../../hooks/useAdminComplaints'

const initialForm = { name: '', email: '', password: '', category: '' }

export default function AdminStaffPage() {
  const {
    createStaffAccount,
    staffAccounts,
    staffError,
    updateStaffAccount,
  } = useAuth()
  const { complaints, error, isLoading } = useAdminComplaints()
  const [form, setForm] = useState(initialForm)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')

  async function addStaff(event) {
    event.preventDefault()
    setMessage('')
    setActionError('')
    if (!form.category) {
      setActionError('Select the complaint category for this Staff account.')
      return
    }
    if (form.password.length < 12) {
      setActionError('Staff passwords must be at least 12 characters.')
      return
    }
    setSaving(true)
    try {
      await createStaffAccount({
        name: form.name,
        email: form.email,
        password: form.password,
        assignedCategories: [form.category],
      })
      setForm(initialForm)
      setMessage('Staff account created.')
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function updateAccount(staff, updates) {
    setActionError('')
    setMessage('')
    try {
      await updateStaffAccount(staff.id, updates)
      setMessage('Staff account updated.')
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  if (isLoading) return <LoadingState label="Loading staff and complaint data…" />

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#C62828]">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">Staff teams</h1>
        <p className="mt-2 text-sm text-[#6B7280]">Manage Staff accounts and monitor category assignments.</p>
      </div>
      {(actionError || error || staffError || message) && (
        <p className={`rounded-xl px-4 py-3 text-sm ${(actionError || error || staffError) ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`} role={(actionError || error || staffError) ? 'alert' : 'status'}>
          {actionError || error || staffError || message}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1F2937]">Create Staff account</h2>
        <p className="mt-1 text-sm text-[#6B7280]">Staff accounts use the common Staff role and must be assigned a complaint category.</p>
        <form onSubmit={addStaff} className="mt-5 grid gap-4 sm:grid-cols-2">
          <FormField
            id="staff-name"
            label="Staff name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
            minLength={2}
            maxLength={100}
          />
          <FormField
            id="staff-email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
          <FormField
            id="staff-password"
            label="Temporary password (12+ characters)"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
            minLength={12}
          />
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Assigned category</span>
            <select
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              required
              className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
            >
              <option value="">Select a category</option>
              {complaintCategories.map(({ category }) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving}>{saving ? 'Creating account…' : 'Create Staff account'}</Button>
          </div>
        </form>
      </section>

      {!staffAccounts.length ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white px-5 py-14 text-center">
          <h2 className="font-bold text-[#1F2937]">No Staff accounts found</h2>
          <p className="mt-2 text-sm text-[#6B7280]">Create a Staff account and assign it to a complaint category.</p>
        </section>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {staffAccounts.map((staff) => {
            const assigned = complaints.filter(
              (complaint) => complaint.assignedStaffId === staff.id,
            )
            const selectedCategory = staff.assignedCategories?.[0] || ''
            return (
              <section key={staff.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <h2 className="font-bold text-[#1F2937]">{staff.name}</h2>
                    <p className="mt-1 text-sm text-[#6B7280]">{staff.email}</p>
                    <p className="mt-1 text-xs text-[#9CA3AF]">Role: {staff.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateAccount(staff, { isActive: !staff.active })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${staff.active ? 'border-[#E5E7EB] text-[#4B5563] hover:border-[#C62828] hover:text-[#C62828]' : 'border-green-200 bg-green-50 text-green-700'}`}
                  >
                    {staff.active ? 'Deactivate account' : 'Activate account'}
                  </button>
                </div>
                <label className="mt-4 block max-w-lg">
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Assigned category</span>
                  <select
                    value={selectedCategory}
                    onChange={(event) => updateAccount(staff, { assignedCategories: [event.target.value] })}
                    className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#C62828]"
                  >
                    {complaintCategories.map(({ category }) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </label>
                <div className="mt-5 grid grid-cols-3 gap-3">
                  {[
                    ['Assigned', staff.workload?.total ?? assigned.length],
                    ['In progress', staff.workload?.inProgress ?? assigned.filter((item) => item.status === 'In Progress').length],
                    ['Resolved', staff.workload?.resolved ?? assigned.filter((item) => item.status === 'Resolved').length],
                  ].map(([label, count]) => (
                    <div key={label} className="rounded-xl bg-[#FAFAFA] p-3">
                      <p className="text-xs text-[#6B7280]">{label}</p>
                      <p className="mt-1 text-lg font-bold text-[#1F2937]">{count}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                  <h3 className="text-sm font-semibold text-[#1F2937]">Assigned complaints</h3>
                  {assigned.length ? (
                    <ul className="mt-3 space-y-2">
                      {assigned.map((complaint) => (
                        <li key={complaint.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="text-[#4B5563]">{complaint.reference} · {complaint.title}</span>
                          <Link to={`/admin/complaints/detail/${complaint.id}`} className="font-semibold text-[#C62828]">Review</Link>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-[#9CA3AF]">No complaints assigned.</p>}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
