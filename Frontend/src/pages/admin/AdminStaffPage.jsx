import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import LoadingState from '../../components/LoadingState'
import StatusBadge from '../../components/StatusBadge'
import useAuth from '../../hooks/useAuth'
import useAdminComplaints from '../../hooks/useAdminComplaints'
import { apiRequest } from '../../services/api'
import { normalizeStaff } from '../../services/normalize'

const initialForm = {
  name: '',
  email: '',
  password: '',
  role: 'Staff Member',
  teamId: '',
}

function normalizeTeam(team) {
  return {
    ...team,
    supervisor: team.supervisor ? normalizeStaff(team.supervisor) : null,
    supervisors: (team.supervisors || []).map(normalizeStaff),
    members: (team.members || []).map(normalizeStaff),
  }
}

function getAccountId(account) {
  return account.id || account._id
}

export default function AdminStaffPage() {
  const {
    createTeamAccount,
    teamAccountsError,
    updateTeamAccount,
  } = useAuth()
  const { complaints, error: complaintsError, isLoading: complaintsLoading } =
    useAdminComplaints()
  const [teams, setTeams] = useState([])
  const [teamsLoading, setTeamsLoading] = useState(true)
  const [teamsError, setTeamsError] = useState('')
  const [form, setForm] = useState(initialForm)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')

  const refreshTeams = useCallback(async () => {
    setTeamsError('')
    const data = await apiRequest('/admin/teams')
    setTeams((data.teams || []).map(normalizeTeam))
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(refreshTeams)
      .catch((requestError) => {
        if (active) setTeamsError(requestError.message)
      })
      .finally(() => {
        if (active) setTeamsLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshTeams])

  async function addTeamAccount(event) {
    event.preventDefault()
    setMessage('')
    setActionError('')
    if (!form.teamId) {
      setActionError('Select a team for this account.')
      return
    }
    if (form.password.length < 12) {
      setActionError('Temporary passwords must be at least 12 characters.')
      return
    }

    setSaving(true)
    try {
      await createTeamAccount(form)
      await refreshTeams()
      setForm(initialForm)
      setMessage(`${form.role} account created.`)
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function updateAccount(account, updates) {
    setActionError('')
    setMessage('')
    try {
      await updateTeamAccount(getAccountId(account), updates)
      await refreshTeams()
      setMessage('Team account updated.')
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  if (teamsLoading || complaintsLoading) {
    return <LoadingState label="Loading team accounts and complaint data…" />
  }

  const pageError = actionError || teamsError || teamAccountsError || complaintsError

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#C62828]">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
          Team &amp; staff management
        </h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Manage Supervisors and Staff Members, monitor team workloads, and review team complaints.
        </p>
      </div>
      {(pageError || message) && (
        <p
          className={`rounded-xl px-4 py-3 text-sm ${pageError ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}
          role={pageError ? 'alert' : 'status'}
        >
          {pageError || message}
        </p>
      )}

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1F2937]">Create team account</h2>
        <p className="mt-1 text-sm text-[#6B7280]">
          Public registration is restricted to Students. Staff Members are linked to their team&apos;s active Supervisor.
        </p>
        <form onSubmit={addTeamAccount} className="mt-5 grid gap-4 sm:grid-cols-2">
          <FormField
            id="team-account-name"
            label="Full name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
            minLength={2}
            maxLength={100}
          />
          <FormField
            id="team-account-email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
          <FormField
            id="team-account-password"
            label="Temporary password (12+ characters)"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
            minLength={12}
          />
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Account role</span>
            <select
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value })}
              className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm outline-none focus:border-[#C62828]"
            >
              <option>Supervisor</option>
              <option>Staff Member</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Assigned team</span>
            <select
              value={form.teamId}
              onChange={(event) => setForm({ ...form, teamId: event.target.value })}
              required
              className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm outline-none focus:border-[#C62828]"
            >
              <option value="">Select a team</option>
              {teams.map(({ teamId, teamName }) => (
                <option key={teamId} value={teamId}>{teamName}</option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Creating account…' : 'Create account'}
            </Button>
          </div>
        </form>
      </section>

      {!teams.length ? (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white px-5 py-14 text-center">
          <h2 className="font-bold text-[#1F2937]">No teams are available</h2>
          <p className="mt-2 text-sm text-[#6B7280]">Refresh the page or check the Admin API connection.</p>
        </section>
      ) : (
        <div className="space-y-5">
          {teams.map((team) => {
            const teamComplaints = complaints
              .filter((complaint) => complaint.category === team.category)
              .slice(0, 4)
            const supervisors = team.supervisors.length
              ? team.supervisors
              : team.supervisor
                ? [team.supervisor]
                : []
            const accounts = [...supervisors, ...team.members]

            return (
              <section key={team.teamId} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 sm:flex-row sm:items-start">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#C62828]">{team.category}</p>
                    <h2 className="mt-1 text-xl font-bold text-[#1F2937]">{team.teamName}</h2>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      ['Complaints', team.totalComplaints],
                      ['Awaiting assignment', team.unassignedComplaints],
                      ['Assigned', team.assignedComplaints],
                    ].map(([label, count]) => (
                      <div key={label} className="rounded-xl bg-[#FAFAFA] px-3 py-2">
                        <p className="text-[11px] text-[#6B7280]">{label}</p>
                        <p className="mt-1 font-bold text-[#1F2937]">{count}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  {accounts.map((account) => (
                    <article key={getAccountId(account)} className="rounded-xl border border-[#E5E7EB] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-[#1F2937]">{account.name}</h3>
                          <p className="mt-1 text-xs text-[#6B7280]">{account.email}</p>
                          <p className="mt-1 text-xs text-[#9CA3AF]">
                            {account.role}{account.role === 'Staff Member' ? ' · reports to team Supervisor' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateAccount(account, { isActive: !account.active })}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${account.active ? 'border-[#E5E7EB] text-[#4B5563] hover:border-[#C62828] hover:text-[#C62828]' : 'border-green-200 bg-green-50 text-green-700'}`}
                        >
                          {account.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                      <label className="mt-4 block">
                        <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Team assignment</span>
                        <select
                          value={account.teamId}
                          onChange={(event) => updateAccount(account, { teamId: event.target.value })}
                          className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#C62828]"
                        >
                          {teams.map(({ teamId, teamName }) => (
                            <option key={teamId} value={teamId}>{teamName}</option>
                          ))}
                        </select>
                      </label>
                      <div className="mt-4 grid grid-cols-4 gap-2">
                        {[
                          ['Total', account.workload?.total || 0],
                          ['Pending', account.workload?.pending || 0],
                          ['In progress', account.workload?.inProgress || 0],
                          ['Resolved', account.workload?.resolved || 0],
                        ].map(([label, count]) => (
                          <div key={label} className="rounded-lg bg-[#FAFAFA] p-2">
                            <p className="text-[10px] text-[#6B7280]">{label}</p>
                            <p className="mt-1 text-sm font-bold text-[#1F2937]">{count}</p>
                          </div>
                        ))}
                      </div>
                    </article>
                  ))}
                  {!accounts.length && (
                    <p className="rounded-xl bg-[#FAFAFA] p-4 text-sm text-[#6B7280]">
                      No Supervisor or Staff Member accounts are assigned to this team.
                    </p>
                  )}
                </div>

                <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-[#1F2937]">Recent team complaints</h3>
                    <Link
                      to={`/admin/complaints?category=${encodeURIComponent(team.category)}`}
                      className="text-xs font-semibold text-[#C62828]"
                    >
                      View all
                    </Link>
                  </div>
                  {teamComplaints.length ? (
                    <ul className="mt-3 divide-y divide-[#E5E7EB]">
                      {teamComplaints.map((complaint) => (
                        <li key={complaint.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                          <div>
                            <p className="font-medium text-[#1F2937]">{complaint.reference} · {complaint.title}</p>
                            <p className="mt-1 text-xs text-[#6B7280]">
                              {complaint.assignedStaffMemberAccount?.name || complaint.assignedStaff}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <StatusBadge tone={complaint.statusTone}>{complaint.status}</StatusBadge>
                            <Link to={`/admin/complaints/detail/${complaint.id}`} className="font-semibold text-[#C62828]">Review</Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#9CA3AF]">No complaints have been submitted for this category.</p>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
