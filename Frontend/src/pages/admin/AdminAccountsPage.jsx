import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useActionFeedback from '../../hooks/useActionFeedback'
import { apiRequest } from '../../services/api'

export default function AdminAccountsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const role = searchParams.get('role') || ''
  const isRoleLocked = ['Student', 'Supervisor', 'Staff Member'].includes(role)
  const initialDepartmentId = searchParams.get('departmentId') || ''
  const initialForm = {
    name: '',
    email: '',
    role: ['Student', 'Supervisor'].includes(role) ? role : 'Staff Member',
    departmentId: initialDepartmentId,
    studentId: '',
    password: '',
    confirmPassword: '',
  }
  const [accounts, setAccounts] = useState([])
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(initialForm)
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [departmentId, setDepartmentId] = useState(initialDepartmentId)
  const [supervisorId, setSupervisorId] = useState(searchParams.get('supervisorId') || '')
  const [page, setPage] = useState(Number(searchParams.get('page') || 1))
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()
  const [resetTarget, setResetTarget] = useState(null)
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' })
  const [resetSaving, setResetSaving] = useState(false)
  const resetFormRef = useRef(null)
  async function refresh() {
    setLoadError('')
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (role) params.set('role', role)
    if (status) params.set('status', status)
    if (departmentId) params.set('departmentId', departmentId)
    if (supervisorId) params.set('supervisorId', supervisorId)
    params.set('page', String(page))
    params.set('limit', '100')
    setSearchParams(params, { replace: true })
    const [accountData, departmentData] = await Promise.all([
      apiRequest(`/admin/accounts?${params.toString()}`),
      apiRequest('/admin/departments'),
    ])
    setAccounts(accountData.accounts || [])
    setPagination(accountData.pagination || { page: 1, pages: 1, total: 0 })
    setDepartments(departmentData.departments || [])
  }

  useEffect(() => {
    let active = true
    refresh()
      .catch((requestError) => active && setLoadError(requestError.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [role, status, departmentId, supervisorId, page])

  useEffect(() => {
    if (resetTarget) {
      resetFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [resetTarget])

  async function createAccount(event) {
    event.preventDefault()
    clearFeedback('create')
    if (form.password !== form.confirmPassword) {
      showError('create', 'Passwords do not match.')
      return
    }
    setSaving(true)
    try {
      const accountInput = {
        name: form.name,
        email: form.email,
        role: form.role,
        ...(form.role === 'Student' ? { studentId: form.studentId } : {}),
        ...(form.role !== 'Student' ? { departmentId: form.departmentId } : {}),
        password: form.password,
      }
      await apiRequest('/admin/accounts', { method: 'POST', body: accountInput })
      setForm(initialForm)
      await refresh()
      showSuccess('create', 'Account created successfully.')
    } catch (requestError) {
      showError('create', requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleAccount(account) {
    if (!window.confirm(`${account.isActive ? 'Deactivate' : 'Activate'} ${account.name}?`)) return
    const feedbackKey = `account-${account._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/accounts/${account._id}`, {
        method: 'PATCH',
        body: { isActive: !account.isActive },
      })
      await refresh()
      showSuccess(feedbackKey, 'Account status updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  function resetPassword(account) {
    clearFeedback('reset')
    setResetTarget(account)
    setResetForm({ newPassword: '', confirmPassword: '' })
  }

  async function submitPasswordReset(event) {
    event.preventDefault()
    clearFeedback('reset')
    if (resetForm.newPassword !== resetForm.confirmPassword) {
      showError('reset', 'Passwords do not match.')
      return
    }
    setResetSaving(true)
    try {
      await apiRequest(`/admin/accounts/${resetTarget._id}/reset-password`, {
        method: 'POST',
        body: { newPassword: resetForm.newPassword },
      })
      showSuccess('reset', `Password reset for ${resetTarget.name}.`)
      setResetForm({ newPassword: '', confirmPassword: '' })
    } catch (requestError) {
      showError('reset', requestError.message)
    } finally {
      setResetSaving(false)
    }
  }

  async function transferAccount(account, nextDepartmentId) {
    const feedbackKey = `transfer-${account._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/accounts/${account._id}`, {
        method: 'PATCH',
        body: { departmentId: nextDepartmentId },
      })
      await refresh()
      showSuccess(feedbackKey, 'Account department updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function editAccount(account) {
    const name = window.prompt('Account name', account.name)
    if (!name) return
    const email = window.prompt('Email', account.email)
    if (!email) return
    const studentId =
      account.role === 'Student'
        ? window.prompt('Registration number', account.studentId || '')
        : undefined
    const feedbackKey = `account-${account._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/accounts/${account._id}`, {
        method: 'PATCH',
        body: {
          name,
          email,
          ...(studentId !== undefined ? { studentId: studentId || undefined } : {}),
        },
      })
      await refresh()
      showSuccess(feedbackKey, 'Account updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function deleteAccount(account) {
    if (!window.confirm(`Deactivate and safely retain ${account.name}?`)) return
    const feedbackKey = `account-${account._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/accounts/${account._id}`, { method: 'DELETE' })
      await refresh()
      showSuccess(feedbackKey, 'Account deactivated and retained for history.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function searchAccounts() {
    clearFeedback('search')
    try {
      await refresh()
      showSuccess('search', 'Account search updated.')
    } catch (requestError) {
      showError('search', requestError.message)
    }
  }

  function clearFilters() {
    setQuery('')
    setStatus('')
    setDepartmentId('')
    setSupervisorId('')
    setPage(1)
  }

  if (loading) return <LoadingState label="Loading accounts…" />

  const title = role === 'Supervisor' ? 'Supervisor management' : role === 'Staff Member' ? 'Staff management' : role === 'Student' ? 'Student management' : 'User account management'

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#C62828]">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">{title}</h1>
        <p className="mt-2 text-sm text-[#6B7280]">Search, transfer, activate, deactivate, and reset accounts.</p>
      </div>

      {loadError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      )}
      {resetTarget && (
        <section ref={resetFormRef} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#1F2937]">Reset password for {resetTarget.name}</h2>
          <form onSubmit={submitPasswordReset} className="mt-5 grid gap-4 md:grid-cols-2">
            <FormField id="reset-new-password" label="Assign new password" type="password" autoComplete="new-password" value={resetForm.newPassword} onChange={(event) => setResetForm({ ...resetForm, newPassword: event.target.value })} required minLength={8} maxLength={72} />
            <FormField id="reset-confirm-password" label="Confirm new password" type="password" autoComplete="new-password" value={resetForm.confirmPassword} onChange={(event) => setResetForm({ ...resetForm, confirmPassword: event.target.value })} required minLength={8} maxLength={72} />
            <div className="flex gap-3 md:col-span-2">
              <Button type="submit" disabled={resetSaving}>{resetSaving ? 'Updating…' : 'Set new password'}</Button>
              <Button type="button" variant="secondary" disabled={resetSaving} onClick={() => setResetTarget(null)}>Cancel</Button>
            </div>
            <div className="md:col-span-2">
              <ActionFeedback feedback={feedbacks.reset} />
            </div>
          </form>
        </section>
      )}

      {pagination.pages > 1 && (
        <section className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-white px-5 py-4">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
          <span className="text-sm text-[#6B7280]">Page {pagination.page} of {pagination.pages}</span>
          <Button variant="secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</Button>
        </section>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1F2937]">Create account</h2>
        <form onSubmit={createAccount} className="mt-5 grid gap-4 md:grid-cols-2">
          <FormField id="account-name" label="Full name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} maxLength={100} />
          <FormField id="account-email" label="Email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Role</span>
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} disabled={isRoleLocked} className="h-12 w-full rounded-xl border border-[#E5E7EB] px-4 text-sm disabled:cursor-not-allowed disabled:bg-[#F9FAFB] disabled:text-[#6B7280]">
              <option>Student</option>
              <option>Supervisor</option>
              <option>Staff Member</option>
            </select>
          </label>
          {form.role === 'Student' && (
            <FormField id="account-student-id" label="Registration number" value={form.studentId} onChange={(event) => setForm({ ...form, studentId: event.target.value })} required maxLength={50} />
          )}
          {form.role !== 'Student' && (
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Department</span>
              <select value={form.departmentId} onChange={(event) => setForm({ ...form, departmentId: event.target.value })} required className="h-12 w-full rounded-xl border border-[#E5E7EB] px-4 text-sm">
                <option value="">Select department</option>
                {departments.filter((department) => department.isActive && (form.role !== 'Supervisor' || !department.supervisor?.isActive)).map((department) => (
                  <option key={department._id} value={department._id}>{department.name}</option>
                ))}
              </select>
            </label>
          )}
          <FormField id="account-password" label="Password" type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required minLength={8} maxLength={72} />
          <FormField id="account-confirm-password" label="Confirm password" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} required minLength={8} maxLength={72} />
          <div className="md:col-span-2">
            <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create account'}</Button>
            <ActionFeedback feedback={feedbacks.create} />
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && searchAccounts()} placeholder="Search name, email, or student ID" className="h-11 min-w-0 flex-1 rounded-xl border border-[#E5E7EB] px-4 text-sm" />
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {role !== 'Student' && (
            <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
              <option value="">All departments</option>
              {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
            </select>
          )}
          {role === 'Staff Member' && (
            <select value={supervisorId} onChange={(event) => setSupervisorId(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
              <option value="">All supervisors</option>
              {accounts.filter((account) => account.role === 'Supervisor').map((supervisor) => (
                <option key={supervisor._id} value={supervisor._id}>{supervisor.name}</option>
              ))}
            </select>
          )}
          <div className="min-w-24">
            <Button onClick={searchAccounts} variant="secondary">Search</Button>
            <ActionFeedback feedback={feedbacks.search} />
          </div>
          <Button onClick={clearFilters} variant="secondary">Clear</Button>
        </div>
        <p className="mt-3 text-xs text-[#6B7280]">{pagination.total} account{pagination.total === 1 ? '' : 's'} found</p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
              <tr>
                <th className="px-5 py-3">Account</th>
                <th className="px-5 py-3">Role</th>
                {role !== 'Student' && <th className="px-5 py-3">Department</th>}
                {role === 'Staff Member' && <th className="px-5 py-3">Supervisor</th>}
                {role === 'Student' && <th className="px-5 py-3">Registration number</th>}
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {accounts.map((account) => (
                <tr key={account._id}>
                  <td className="px-5 py-4"><p className="font-semibold text-[#1F2937]">{account.name}</p><p className="mt-1 text-xs text-[#6B7280]">{account.email}</p>{account.studentId && <p className="mt-1 text-xs text-[#9CA3AF]">{account.studentId}</p>}</td>
                  <td className="px-5 py-4 text-[#6B7280]">{account.role}</td>
                  {role !== 'Student' && (
                  <td className="px-5 py-4">
                    {['Supervisor', 'Staff Member'].includes(account.role) ? (
                      <div>
                        <select value={account.department?._id || account.department || ''} onChange={(event) => transferAccount(account, event.target.value)} className="h-10 max-w-48 rounded-lg border border-[#E5E7EB] px-3 text-sm">
                          <option value="" disabled>Select department</option>
                          {departments.filter((department) => department.isActive).map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
                        </select>
                        <ActionFeedback feedback={feedbacks[`transfer-${account._id}`]} />
                      </div>
                    ) : <span className="text-[#9CA3AF]">Not applicable</span>}
                  </td>
                  )}
                  {role === 'Staff Member' && (
                    <td className="px-5 py-4 text-[#6B7280]">{account.supervisorId?.name || 'Not assigned'}</td>
                  )}
                  {role === 'Student' && (
                    <td className="px-5 py-4 text-[#6B7280]">{account.studentId || 'Not provided'}</td>
                  )}
                  <td className="px-5 py-4"><StatusBadge tone={account.isActive ? 'green' : 'slate'}>{account.isActive ? 'Active' : 'Inactive'}</StatusBadge></td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-3">
                      {account.role !== 'Admin' && <button type="button" onClick={() => editAccount(account)} className="font-semibold text-[#1F2937]">Edit</button>}
                      {account.role !== 'Admin' && <button type="button" onClick={() => resetPassword(account)} className="font-semibold text-[#C62828]">Reset password</button>}
                      {account.role !== 'Admin' && <button type="button" onClick={() => toggleAccount(account)} className="font-semibold text-[#4B5563]">{account.isActive ? 'Deactivate' : 'Activate'}</button>}
                      {account.role !== 'Admin' && <button type="button" onClick={() => deleteAccount(account)} className="font-semibold text-[#6B7280]">Delete</button>}
                    </div>
                    <ActionFeedback feedback={feedbacks[`account-${account._id}`]} />
                  </td>
                </tr>
              ))}
              {!accounts.length && <tr><td colSpan="5" className="px-5 py-10 text-center text-sm text-[#6B7280]">No accounts match the filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
