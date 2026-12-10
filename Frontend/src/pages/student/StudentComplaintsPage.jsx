import { ArrowDownUp, Search, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useComplaints from '../../hooks/useComplaints'

const filters = ['All statuses', 'Pending', 'In Progress', 'Resolved', 'Rejected']

export default function StudentComplaintsPage() {
  const { complaints, error, isLoading } = useComplaints()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [sortOrder, setSortOrder] = useState('newest')

  const filteredComplaints = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const matchingComplaints = complaints.filter((complaint) => {
      const matchesQuery =
        !normalizedQuery ||
        [
          complaint.reference,
          complaint.id,
          complaint.title,
          complaint.department?.name,
        ].some((value) =>
          String(value || '').toLowerCase().includes(normalizedQuery),
        )
      const matchesStatus =
        statusFilter === 'All statuses' || complaint.status === statusFilter

      return matchesQuery && matchesStatus
    })

    return [...matchingComplaints].sort((first, second) =>
      sortOrder === 'newest'
        ? new Date(second.submittedAt) - new Date(first.submittedAt)
        : new Date(first.submittedAt) - new Date(second.submittedAt),
    )
  }, [complaints, query, sortOrder, statusFilter])

  if (isLoading) return <LoadingState label="Loading your complaints…" />

  return (
    <div>
      <div className="mb-8">
        <p className="text-sm font-semibold text-[#C62828]">Student portal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
          My Complaints
        </h1>
        <p className="mt-3 text-sm text-[#6B7280]">
          Search and review the concerns you have submitted.
        </p>
      </div>

      {error && (
        <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-5 lg:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search complaints</span>
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            />
            <input
              type="search"
              placeholder="Search by title, department, or complaint ID"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] pl-10 pr-4 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
            />
          </label>
          <label className="relative">
            <span className="sr-only">Filter by status</span>
            <SlidersHorizontal
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-11 w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-8 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 lg:w-44"
            >
              {filters.map((filter) => (
                <option key={filter}>{filter}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() =>
              setSortOrder((current) =>
                current === 'newest' ? 'oldest' : 'newest',
              )
            }
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] px-4 text-sm font-semibold text-[#1F2937] hover:border-[#C62828] hover:text-[#C62828]"
          >
            <ArrowDownUp size={16} />
            {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
          </button>
        </div>

        {filteredComplaints.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-190 text-left">
              <thead className="bg-[#FAFAFA] text-xs uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Complaint</th>
                  <th className="px-5 py-3 font-semibold">Department</th>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredComplaints.map((complaint) => (
                  <tr key={complaint.id} className="text-sm">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#1F2937]">{complaint.title}</p>
                      <p className="mt-1 text-xs text-[#6B7280]">{complaint.reference}</p>
                    </td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.department?.name || '—'}</td>
                    <td className="px-5 py-4 text-[#6B7280]">{complaint.date}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={complaint.statusTone}>
                        {complaint.status}
                      </StatusBadge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/student/complaints/${complaint.id}`}
                        className="font-semibold text-[#C62828] hover:text-[#A61B1B]"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <Search className="mx-auto text-[#C62828]" size={28} />
            <h2 className="mt-4 font-bold text-[#1F2937]">No complaints found</h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              Try a different search term or status filter.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
