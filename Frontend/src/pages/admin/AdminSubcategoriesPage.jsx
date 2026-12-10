import { useEffect, useState } from 'react'
import ActionFeedback from '../../components/ActionFeedback'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useActionFeedback from '../../hooks/useActionFeedback'
import { apiRequest } from '../../services/api'

const initialForm = { name: '', description: '', departmentId: '' }

export default function AdminSubcategoriesPage() {
  const [subcategories, setSubcategories] = useState([])
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(initialForm)
  const [query, setQuery] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()

  async function refresh() {
    setLoadError('')
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (query) params.set('q', query)
    if (departmentId) params.set('departmentId', departmentId)
    if (status) params.set('status', status)
    const [subcategoryData, departmentData] = await Promise.all([
      apiRequest(`/admin/subcategories?${params}`),
      apiRequest('/admin/departments?limit=100'),
    ])
    setSubcategories(subcategoryData.subcategories || [])
    setPagination(subcategoryData.pagination || { page: 1, pages: 1, total: 0 })
    setDepartments(departmentData.departments || [])
  }

  useEffect(() => {
    let active = true
    refresh()
      .catch((requestError) => active && setLoadError(requestError.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [page])

  async function submit(event) {
    event.preventDefault()
    clearFeedback('create')
    setSaving(true)
    try {
      await apiRequest('/admin/subcategories', { method: 'POST', body: form })
      setForm(initialForm)
      await refresh()
      showSuccess('create', 'Subcategory created.')
    } catch (requestError) {
      showError('create', requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function searchSubcategories() {
    clearFeedback('search')
    try {
      await refresh()
      showSuccess('search', 'Subcategory list updated.')
    } catch (requestError) {
      showError('search', requestError.message)
    }
  }

  async function editSubcategory(subcategory) {
    const name = window.prompt('Subcategory name', subcategory.name)
    if (!name) return
    const promptedDescription = window.prompt(
      'Description',
      subcategory.description || '',
    )
    const description =
      promptedDescription === null
        ? (subcategory.description || '')
        : promptedDescription
    const feedbackKey = `subcategory-${subcategory._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/subcategories/${subcategory._id}`, {
        method: 'PATCH',
        body: { name, description },
      })
      await refresh()
      showSuccess(feedbackKey, 'Subcategory updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function toggleSubcategory(subcategory) {
    const feedbackKey = `subcategory-${subcategory._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/subcategories/${subcategory._id}`, {
        method: 'PATCH',
        body: { isActive: !subcategory.isActive },
      })
      await refresh()
      showSuccess(feedbackKey, 'Subcategory status updated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  async function deleteSubcategory(subcategory) {
    if (!window.confirm(`Delete ${subcategory.name}?`)) return
    const feedbackKey = `subcategory-${subcategory._id}`
    clearFeedback(feedbackKey)
    try {
      await apiRequest(`/admin/subcategories/${subcategory._id}`, { method: 'DELETE' })
      await refresh()
      showSuccess(feedbackKey, 'Subcategory deleted or safely deactivated.')
    } catch (requestError) {
      showError(feedbackKey, requestError.message)
    }
  }

  function clearFilters() {
    setQuery('')
    setDepartmentId('')
    setStatus('')
    setPage(1)
  }

  if (loading) return <LoadingState label="Loading subcategories…" />

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#C62828]">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">Subcategory management</h1>
        <p className="mt-2 text-sm text-[#6B7280]">Organize complaint types within each department.</p>
      </div>

      {loadError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1F2937]">Create subcategory</h2>
        <form onSubmit={submit} className="mt-5 grid gap-4 md:grid-cols-2">
          <FormField id="subcategory-name" label="Subcategory name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} maxLength={100} />
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Department</span>
            <select value={form.departmentId} onChange={(event) => setForm({ ...form, departmentId: event.target.value })} required className="h-12 w-full rounded-xl border border-[#E5E7EB] px-4 text-sm">
              <option value="">Select department</option>
              {departments.filter((department) => department.isActive).map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
            </select>
          </label>
          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-semibold text-[#1F2937]" htmlFor="subcategory-description">Description</label>
            <textarea id="subcategory-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={1000} className="min-h-24 w-full rounded-xl border border-[#E5E7EB] px-4 py-3 text-sm outline-none focus:border-[#C62828]" />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create subcategory'}</Button>
            <ActionFeedback feedback={feedbacks.create} />
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && searchSubcategories()} placeholder="Search subcategories" className="h-11 min-w-0 flex-1 rounded-xl border border-[#E5E7EB] px-4 text-sm" />
          <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
            <option value="">All departments</option>
            {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
          </select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-[#E5E7EB] px-3 text-sm">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <div className="min-w-48">
            <Button onClick={searchSubcategories} variant="secondary">Search</Button>
            <ActionFeedback feedback={feedbacks.search} />
          </div>
          <Button onClick={clearFilters} variant="secondary">Clear</Button>
        </div>
        <p className="mt-3 text-xs text-[#6B7280]">{pagination.total} subcategor{pagination.total === 1 ? 'y' : 'ies'} found</p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
              <tr><th className="px-5 py-3">Subcategory</th><th className="px-5 py-3">Department</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {subcategories.map((subcategory) => (
                <tr key={subcategory._id}>
                  <td className="px-5 py-4"><p className="font-semibold text-[#1F2937]">{subcategory.name}</p><p className="mt-1 max-w-md text-xs text-[#6B7280]">{subcategory.description || 'No description'}</p></td>
                  <td className="px-5 py-4 text-[#6B7280]">{subcategory.department?.name || 'Unknown department'}</td>
                  <td className="px-5 py-4"><StatusBadge tone={subcategory.isActive ? 'green' : 'slate'}>{subcategory.isActive ? 'Active' : 'Inactive'}</StatusBadge></td>
                  <td className="px-5 py-4">
                    <div className="flex gap-3">
                      <button type="button" onClick={() => editSubcategory(subcategory)} className="font-semibold text-[#1F2937]">Edit</button>
                      <button type="button" onClick={() => toggleSubcategory(subcategory)} className="font-semibold text-[#C62828]">{subcategory.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button type="button" onClick={() => deleteSubcategory(subcategory)} className="font-semibold text-[#6B7280]">Delete</button>
                    </div>
                    <ActionFeedback feedback={feedbacks[`subcategory-${subcategory._id}`]} />
                  </td>
                </tr>
              ))}
              {!subcategories.length && <tr><td colSpan="4" className="px-5 py-10 text-center text-sm text-[#6B7280]">No subcategories found.</td></tr>}
            </tbody>
          </table>
        </div>
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E5E7EB] px-5 py-4">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
            <span className="text-sm text-[#6B7280]">Page {pagination.page} of {pagination.pages}</span>
            <Button variant="secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        )}
      </section>
    </div>
  )
}
