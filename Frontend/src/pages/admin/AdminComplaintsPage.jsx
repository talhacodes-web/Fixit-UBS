import {
  ArrowDownUp,
  ChevronDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../../services/api'
import { Link, useParams } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useActionFeedback from '../../hooks/useActionFeedback'
import useAdminComplaints from '../../hooks/useAdminComplaints'

const statusOptions = ['All statuses', 'Pending', 'In Progress', 'Resolved', 'Rejected']
const priorityOptions = ['All priorities', 'High', 'Medium', 'Low']
const routeStatusMap = {
  pending: 'Pending',
  'in-progress': 'In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
}

export default function AdminComplaintsPage({ statusOverride = null }) {
  const { complaints, error, isLoading, updateComplaintStatus } = useAdminComplaints()
  const { status } = useParams()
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
  const [priorityFilter, setPriorityFilter] = useState('All priorities')
  const [departmentFilter, setDepartmentFilter] = useState('All departments')
  const [subcategoryFilter, setSubcategoryFilter] = useState('All subcategories')
  const [dateFilter, setDateFilter] = useState('')
  const [departments, setDepartments] = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [sortOrder, setSortOrder] = useState('newest')
  const [loadError, setLoadError] = useState('')
  const { clearFeedback, feedbacks, showError, showSuccess } =
    useActionFeedback()

  useEffect(() => {
    Promise.all([
      apiRequest('/admin/departments?limit=100'),
      apiRequest('/admin/subcategories?limit=100'),
    ]).then(([departmentData, subcategoryData]) => {
      setDepartments(departmentData.departments || [])
      setSubcategories(subcategoryData.subcategories || [])
    }).catch((requestError) => setLoadError(requestError.message))
  }, [])

  const visibleComplaints = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const dateStart = dateFilter
      ? new Date(`${dateFilter}T00:00:00`)
      : null
    const dateEnd = dateStart ? new Date(dateStart) : null

    if (dateEnd) dateEnd.setDate(dateEnd.getDate() + 1)

    return [...complaints]
      .filter((complaint) => {
        const matchesQuery =
          !normalizedQuery ||
          [complaint.reference, complaint.id, complaint.title, complaint.studentName, complaint.studentId].some((value) =>
            String(value || '').toLowerCase().includes(normalizedQuery),
          )

        const matchesStatus =
          statusFilter === 'All statuses' || complaint.status === statusFilter

        const matchesPriority =
          priorityFilter === 'All priorities' || complaint.priority === priorityFilter

        const complaintDepartment =
          complaint.department && typeof complaint.department === 'object'
            ? complaint.department._id || complaint.department.id
            : complaint.department
        const complaintSubcategory =
          complaint.subcategory && typeof complaint.subcategory === 'object'
            ? complaint.subcategory._id || complaint.subcategory.id
            : complaint.subcategory
        const matchesDepartment =
          departmentFilter === 'All departments' ||
          String(complaintDepartment) === departmentFilter
        const matchesSubcategory =
          subcategoryFilter === 'All subcategories' ||
          String(complaintSubcategory) === subcategoryFilter
        const submittedTime = new Date(complaint.submittedAt).getTime()
        const matchesDate =
          !dateStart ||
          (!Number.isNaN(submittedTime) &&
            submittedTime >= dateStart.getTime() &&
            submittedTime < dateEnd.getTime())

        return (
          matchesQuery &&
          matchesStatus &&
          matchesPriority &&
          matchesDepartment &&
          matchesSubcategory &&
          matchesDate
        )
      })
      .sort((first, second) => {
        const firstDate = new Date(first.submittedAt).getTime()
        const secondDate = new Date(second.submittedAt).getTime()

        return sortOrder === 'newest' ? secondDate - firstDate : firstDate - secondDate
      })
  }, [
    complaints,
    dateFilter,
    departmentFilter,
    priorityFilter,
    query,
    sortOrder,
    statusFilter,
    subcategoryFilter,
  ])

  const clearFilters = () => {
    setQuery('')
    setPriorityFilter('All priorities')
    setDepartmentFilter('All departments')
    setSubcategoryFilter('All subcategories')
    setDateFilter('')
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
      {(error || loadError) && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error || loadError}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex min-w-0 flex-col gap-3 border-b border-[#E5E7EB] p-5 xl:flex-row xl:items-center">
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

          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative min-w-0">
              <span className="sr-only">Filter by status</span>
              <SlidersHorizontal
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-11 min-w-0 w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-8 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
              >
                {statusOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="relative min-w-0">
              <span className="sr-only">Filter by priority</span>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
              />
              <select
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value)}
                className="h-11 min-w-0 w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
              >
                {priorityOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="min-w-0">
              <span className="sr-only">Filter by department</span>
              <select
                value={departmentFilter}
                onChange={(event) => {
                  setDepartmentFilter(event.target.value)
                  setSubcategoryFilter('All subcategories')
                }}
                className="h-11 min-w-0 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="All departments">All departments</option>
                {departments.map((department) => (
                  <option key={department._id} value={department._id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0">
              <span className="sr-only">Filter by subcategory</span>
              <select
                value={subcategoryFilter}
                onChange={(event) => setSubcategoryFilter(event.target.value)}
                className="h-11 min-w-0 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="All subcategories">All subcategories</option>
                {subcategories
                  .filter((subcategory) =>
                    departmentFilter === 'All departments' ||
                    String(subcategory.department?._id || subcategory.department) === departmentFilter,
                  )
                  .map((subcategory) => (
                    <option key={subcategory._id} value={subcategory._id}>
                      {subcategory.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className="min-w-0">
              <span className="sr-only">Filter by date</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
                className="h-11 min-w-0 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
              />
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

        {(query || statusFilter !== 'All statuses' || departmentFilter !== 'All departments' || subcategoryFilter !== 'All subcategories' || priorityFilter !== 'All priorities' || dateFilter) && (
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
                    <th className="px-5 py-3 font-semibold">Complaint ID</th>
                    <th className="px-5 py-3 font-semibold">Complaint</th>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Assigned member</th>
                    <th className="px-5 py-3 font-semibold">Department</th>
                    <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Priority</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {visibleComplaints.map((complaint) => (
                  <tr key={complaint.id} className="align-middle">
                    <td className="px-5 py-4 font-semibold text-[#1F2937]">{complaint.reference}</td>
                    <td className="px-5 py-4 font-semibold text-[#1F2937]">{complaint.title}</td>
                    <td className="px-5 py-4 text-[#6B7280]">
                      <p className="font-medium text-[#1F2937]">{complaint.studentName}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">{complaint.studentId}</p>
                    </td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.assignedStaffMemberAccount?.name || complaint.assignedStaffAccount?.name || 'Not assigned'}</td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.department?.name || complaint.departmentName || '—'}</td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.date}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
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
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <Link
                          to={`/admin/complaints/detail/${complaint.id}`}
                          className="font-semibold text-[#C62828] hover:text-[#A61B1B]"
                        >
                          View details
                        </Link>

                        <div>
                          <label className="relative">
                            <span className="sr-only">Update complaint status</span>
                            <select
                              value={complaint.status}
                              onChange={async (event) => {
                                const feedbackKey = `status-${complaint.id}`
                                clearFeedback(feedbackKey)
                                try {
                                  await updateComplaintStatus(complaint.id, event.target.value)
                                  showSuccess(feedbackKey, 'Complaint status updated.')
                                } catch (requestError) {
                                  showError(feedbackKey, requestError.message)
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
                          <ActionFeedback feedback={feedbacks[`status-${complaint.id}`]} />
                        </div>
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
