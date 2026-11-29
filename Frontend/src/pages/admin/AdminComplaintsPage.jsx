import {
  ArrowDownUp,
  ChevronDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useAdminComplaints from '../../hooks/useAdminComplaints'

const statusOptions = ['All statuses', 'Pending', 'In Progress', 'Resolved', 'Rejected']
const priorityOptions = ['All priorities', 'High', 'Medium', 'Low']
const routeStatusMap = {
  pending: 'Pending',
  'in-progress': 'In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
}

const categoryOptions = [
  'All categories',
  'Bathroom / Cleanliness',
  'Electrical Problems',
  'Furniture Problems',
  'Internet / Computer Issues',
  'Classroom Infrastructure',
]

export default function AdminComplaintsPage({ statusOverride = null }) {
  const { complaints, error, isLoading, updateComplaintStatus } = useAdminComplaints()
  const { status } = useParams()
  const [searchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category')
  const initialStatus = statusOverride || status || 'All statuses'

  const [query, setQuery] = useState('')
  const [statusSelection, setStatusSelection] = useState(() => ({
    route: initialStatus,
    value: routeStatusMap[initialStatus] || 'All statuses',
  }))
  const statusFilter =
    statusSelection.route === initialStatus
      ? statusSelection.value
      : routeStatusMap[initialStatus] || 'All statuses'
  const setStatusFilter = (value) =>
    setStatusSelection({ route: initialStatus, value })
  const [categorySelection, setCategorySelection] = useState(() => ({
    route: requestedCategory,
    value: categoryOptions.includes(requestedCategory)
      ? requestedCategory
      : 'All categories',
  }))
  const categoryFilter =
    categorySelection.route === requestedCategory
      ? categorySelection.value
      : categoryOptions.includes(requestedCategory)
        ? requestedCategory
        : 'All categories'
  const setCategoryFilter = (value) =>
    setCategorySelection({ route: requestedCategory, value })
  const [priorityFilter, setPriorityFilter] = useState('All priorities')
  const [sortOrder, setSortOrder] = useState('newest')
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')

  const visibleComplaints = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return [...complaints]
      .filter((complaint) => {
        const matchesQuery =
          !normalizedQuery ||
          [complaint.reference, complaint.id, complaint.title, complaint.studentName, complaint.studentId].some((value) =>
            String(value || '').toLowerCase().includes(normalizedQuery),
          )

        const matchesStatus =
          statusFilter === 'All statuses' || complaint.status === statusFilter

        const matchesCategory =
          categoryFilter === 'All categories' || complaint.category === categoryFilter

        const matchesPriority =
          priorityFilter === 'All priorities' || complaint.priority === priorityFilter

        return matchesQuery && matchesStatus && matchesCategory && matchesPriority
      })
      .sort((first, second) => {
        const firstDate = new Date(first.submittedAt).getTime()
        const secondDate = new Date(second.submittedAt).getTime()

        return sortOrder === 'newest' ? secondDate - firstDate : firstDate - secondDate
      })
  }, [categoryFilter, complaints, priorityFilter, query, sortOrder, statusFilter])

  const clearFilters = () => {
    setQuery('')
    setCategoryFilter('All categories')
    setPriorityFilter('All priorities')
    setSortOrder('newest')
    setStatusFilter(routeStatusMap[initialStatus] || 'All statuses')
  }

  const headingTitle =
    statusFilter === 'Pending'
      ? 'Pending Complaints'
      : statusFilter === 'In Progress'
        ? 'In Progress Complaints'
        : statusFilter === 'Resolved'
          ? 'Resolved Complaints'
          : statusFilter === 'Rejected'
            ? 'Rejected Complaints'
          : 'All Complaints'

  if (isLoading) return <LoadingState label="Loading complaints…" />

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#C62828]">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
          {headingTitle}
        </h1>
        <p className="mt-3 text-sm text-[#6B7280]">
          Search, filter, and manage complaints submitted through the UBS portal.
        </p>
      </div>
      {(error || actionError || actionMessage) && (
        <p className={`rounded-xl px-4 py-3 text-sm ${(actionError || error) ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`} role={(actionError || error) ? 'alert' : 'status'}>
          {actionError || error || actionMessage}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-5 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search complaints</span>
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search complaint ID, title, or student"
              className="h-11 w-full rounded-xl border border-[#E5E7EB] pl-10 pr-4 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative">
              <span className="sr-only">Filter by status</span>
              <SlidersHorizontal
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-8 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
              >
                {statusOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="relative">
              <span className="sr-only">Filter by category</span>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
              />
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
              >
                {categoryOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="relative">
              <span className="sr-only">Filter by priority</span>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
              />
              <select
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
              >
                {priorityOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setSortOrder((current) => (current === 'newest' ? 'oldest' : 'newest'))}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] px-4 text-sm font-semibold text-[#1F2937] hover:border-[#C62828] hover:text-[#C62828]"
            >
              <ArrowDownUp size={16} />
              {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
            </button>
          </div>
        </div>

        {(query || statusFilter !== 'All statuses' || categoryFilter !== 'All categories' || priorityFilter !== 'All priorities') && (
          <div className="flex justify-end border-b border-[#E5E7EB] px-5 py-3">
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-semibold text-[#C62828] hover:text-[#A61B1B]"
            >
              Clear filters
            </button>
          </div>
        )}

        {visibleComplaints.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-230 text-left">
              <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Complaint</th>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Assigned staff</th>
                  <th className="px-5 py-3 font-semibold">Submitted</th>
                  <th className="px-5 py-3 font-semibold">Priority</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {visibleComplaints.map((complaint) => (
                  <tr key={complaint.id} className="align-middle">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#1F2937]">{complaint.title}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">{complaint.reference}</p>
                    </td>
                    <td className="px-5 py-4 text-[#6B7280]">
                      <p className="font-medium text-[#1F2937]">{complaint.studentName}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">{complaint.studentId}</p>
                    </td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.category}</td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.assignedStaff}</td>
                    <td className="px-5 py-4 text-[#6B7280]">
                      {new Date(complaint.submittedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          complaint.priorityTone === 'red'
                            ? 'bg-[#FFF1F1] text-[#C62828]'
                            : complaint.priorityTone === 'amber'
                              ? 'bg-[#FFF7E6] text-[#9A6700]'
                              : complaint.priorityTone === 'gray'
                                ? 'bg-[#F3F4F6] text-[#4B5563]'
                                : 'bg-[#EFF6FF] text-[#1D4ED8]'
                        }`}
                      >
                        {complaint.priority}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <Link
                          to={`/admin/complaints/detail/${complaint.id}`}
                          className="font-semibold text-[#C62828] hover:text-[#A61B1B]"
                        >
                          View details
                        </Link>

                        <label className="relative">
                          <span className="sr-only">Update complaint status</span>
                          <select
                            value={complaint.status}
                            onChange={async (event) => {
                              setActionError('')
                              setActionMessage('')
                              try {
                                await updateComplaintStatus(complaint.id, event.target.value)
                                setActionMessage('Complaint status updated.')
                              } catch (requestError) {
                                setActionError(requestError.message)
                              }
                            }}
                            className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 pr-7 text-xs font-medium text-[#1F2937] outline-none focus:border-[#C62828]"
                          >
                            {statusOptions
                              .filter((option) => option !== 'All statuses')
                              .map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                          </select>
                        </label>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <Search className="mx-auto text-[#C62828]" size={28} />
            <h2 className="mt-4 font-bold text-[#1F2937]">No complaints match the current filters</h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              Try changing the search terms, category, or status to see more records.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
