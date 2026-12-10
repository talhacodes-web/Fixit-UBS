import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useActionFeedback from '../../hooks/useActionFeedback'
import { apiRequest } from '../../services/api'

const initialForm = {
  name: '',
  code: '',
  description: '',
  isActive: true,
}

export default function AdminDepartmentsPage() {
  const navigate = useNavigate()
  const [departments, setDepartments] = useState([])
  const [supervisors, setSupervisors] = useState([])
  const [form, setForm] = useState(initialForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()
  const [status, setStatus] = useState('')
  const [supervisorFilter, setSupervisorFilter] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })

  async function refresh() {
    setLoadError('')
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (query) params.set('q', query)
    if (status) params.set('status', status)
    if (supervisorFilter) params.set('supervisor', supervisorFilter)
    const [departmentData, accountData] = await Promise.all([
      apiRequest(`/admin/departments?${params}`),
      apiRequest('/admin/accounts?role=Supervisor&limit=100'),
    ])
    setDepartments(departmentData.departments || [])
    setPagination(departmentData.pagination || { page, pages: 1, total: 0 })
    setSupervisors(accountData.accounts || [])
  }

  useEffect(() => {
    let active = true
    refresh()
      .catch((requestError) => active && setLoadError(requestError.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  async function submitDepartment(event) {
    event.preventDefault()
    clearFeedback('create')
    setSaving(true)
    try {
      await apiRequest('/admin/departments', {
        method: 'POST',
        body: form,
      })
      setForm(initialForm)
      await refresh()
      showSuccess('create', 'Department created successfully.')
    } catch (requestError) {
      showError('create', requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function searchDepartments() {
    clearFeedback('search')
    try {
      await refresh()
      showSuccess('search', 'Department list updated.')
    } catch (requestError) {
      showError('search', requestError.message)
    }
  }

  async function replaceSupervisor(department, supervisorId) {
    if (!window.confirm('Replace this department’s current supervisor?')) return
    const feedbackKey = `supervisor-${department._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/departments/${department._id}`, {
        method: 'PATCH',
        body: { supervisorId },
      })
      await refresh()
      showSuccess(feedbackKey, 'Department supervisor replaced successfully.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function toggleDepartment(department) {
    if (!window.confirm(`${department.isActive ? 'Deactivate' : 'Activate'} this department?`)) return
    const feedbackKey = `department-${department._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/departments/${department._id}`, {
        method: 'PATCH',
        body: { isActive: !department.isActive },
      })
      await refresh()
      showSuccess(feedbackKey, 'Department status updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function deleteDepartment(department) {
    if (!window.confirm(`Delete ${department.name}? Departments with users or history will be retained safely.`)) return
    const feedbackKey = `department-${department._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/departments/${department._id}`, { method: 'DELETE' })
      await refresh()
      showSuccess(feedbackKey, 'Department deleted when no records depended on it.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function editDepartment(department) {
    const name = window.prompt('Department name', department.name)
    if (!name) return
    const code = window.prompt('Department code', department.code)
    if (!code) return
    const promptedDescription = window.prompt(
      'Department description',
      department.description || '',
    )
    const description =
      promptedDescription === null
        ? (department.description || '')
        : promptedDescription
    const feedbackKey = `department-${department._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/departments/${department._id}`, {
        method: 'PATCH',
        body: { name, code, description },
      })
      await refresh()
      showSuccess(feedbackKey, 'Department updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  function clearFilters() {
    setQuery('')
    setStatus('')
    setSupervisorFilter('')
    setPage(1)
  }

  if (loading) return <LoadingState label="Loading departments…" />

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#C62828]">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">Department management</h1>
        <p className="mt-2 text-sm text-[#6B7280]">Create and manage departments, then create or assign their Supervisors.</p>
      </div>

      {loadError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && searchDepartments()} placeholder="Search departments" className="h-11 min-w-0 flex-1 rounded-xl border border-[#E5E7EB] px-4 text-sm" />
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select value={supervisorFilter} onChange={(event) => setSupervisorFilter(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
            <option value="">All supervisor statuses</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">No supervisor</option>
          </select>
          <div className="min-w-48">
            <Button onClick={searchDepartments} variant="secondary">Search</Button>
            <ActionFeedback feedback={feedbacks.search} />
          </div>
          <Button onClick={clearFilters} variant="secondary">Clear</Button>
        </div>
        <p className="mt-3 text-xs text-[#6B7280]">{pagination.total} department{pagination.total === 1 ? '' : 's'} found</p>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1F2937]">Create department</h2>
        <form onSubmit={submitDepartment} className="mt-5 grid gap-4 md:grid-cols-2">
          <FormField id="department-name" label="Department name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} maxLength={100} />
          <FormField id="department-code" label="Department code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required minLength={2} maxLength={30} />
          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-semibold text-[#1F2937]" htmlFor="department-description">Description</label>
            <textarea id="department-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={2000} className="min-h-24 w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm outline-none focus:border-[#C62828]" />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create department'}</Button>
            <ActionFeedback feedback={feedbacks.create} />
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
              <tr>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Supervisor</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {departments.map((department) => (
                <tr key={department._id}>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#1F2937]">{department.name}</p>
                    <p className="mt-1 text-xs text-[#9CA3AF]">{department.code}</p>
                  </td>
                  <td className="px-5 py-4">
                    {department.supervisor ? (
                      <div>
                        <select defaultValue={department.supervisor._id} onChange={(event) => replaceSupervisor(department, event.target.value)} className="h-10 max-w-56 rounded-lg border border-[#E5E7EB] px-3 text-sm">
                          {supervisors.filter((account) => account.isActive).map((account) => (
                            <option key={account._id} value={account._id}>{account.name}</option>
                          ))}
                        </select>
                        <ActionFeedback feedback={feedbacks[`supervisor-${department._id}`]} />
                      </div>
                    ) : (
                      <button type="button" onClick={() => navigate(`/admin/supervisors?departmentId=${department._id}&create=1&role=Supervisor`)} className="rounded-lg border border-[#C62828] px-3 py-2 text-xs font-semibold text-[#C62828]">
                        Create Supervisor
                      </button>
                    )}
                  </td>
                  <td className="max-w-xs px-5 py-4 text-[#6B7280]">{department.description || '—'}</td>
                  <td className="px-5 py-4"><StatusBadge tone={department.isActive ? 'green' : 'slate'}>{department.isActive ? 'Active' : 'Inactive'}</StatusBadge></td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-3">
                      <button type="button" onClick={() => editDepartment(department)} className="text-sm font-semibold text-[#1F2937]">Edit</button>
                      <button type="button" onClick={() => toggleDepartment(department)} className="text-sm font-semibold text-[#C62828]">{department.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button type="button" onClick={() => deleteDepartment(department)} className="text-sm font-semibold text-[#6B7280]">Delete</button>
                    </div>
                    <ActionFeedback feedback={feedbacks[`department-${department._id}`]} />
                  </td>
                </tr>
              ))}
              {!departments.length && (
                <tr><td colSpan="5" className="px-5 py-10 text-center text-sm text-[#6B7280]">No departments have been created.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {pagination.pages > 1 && (
        <section className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-white px-5 py-4">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
            Previous
          </Button>
          <span className="text-sm text-[#6B7280]">Page {pagination.page} of {pagination.pages}</span>
          <Button variant="secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>
            Next
          </Button>
        </section>
      )}
    </div>
  )
}
