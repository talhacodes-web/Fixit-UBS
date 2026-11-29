import { Check, Pencil, UserRound } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import useAuth from '../../hooks/useAuth'

export default function ProfilePage() {
  const { currentUser, updateCurrentUser } = useAuth()
  const isStudent = currentUser.role === 'Student'
  const profileDetails = [
    ['Email address', currentUser.email],
    ...(isStudent
      ? [['Student ID', currentUser.studentId || 'Not provided']]
      : [[
          currentUser.role === 'Supervisor' ? 'Team category' : 'Assigned category',
          currentUser.category || 'Not assigned',
        ]]),
    ['Account role', currentUser.role],
    ['Account status', currentUser.active ? 'Active' : 'Inactive'],
  ]
  const [draftName, setDraftName] = useState(currentUser.name)
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function saveProfile(event) {
    event.preventDefault()

    if (!draftName.trim()) {
      setError('Please enter your name before saving.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const updatedUser = await updateCurrentUser({ name: draftName.trim() })
      setDraftName(updatedUser.name)
      setEditing(false)
      setMessage('Profile updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  function cancelEdit() {
    setDraftName(currentUser.name)
    setEditing(false)
    setMessage('')
    setError('')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8">
        <p className="text-sm font-semibold text-[#C62828]">{currentUser.role} portal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
          My Profile
        </h1>
        <p className="mt-3 text-sm text-[#6B7280]">
          Review and update your account information.
        </p>
      </div>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-5 border-b border-[#E5E7EB] pb-6 sm:flex-row sm:items-center">
          <span className="grid size-16 place-items-center rounded-2xl bg-[#FFF1F1] text-[#C62828]">
            <UserRound size={28} />
          </span>
          <div>
            <h2 className="text-xl font-bold text-[#1F2937]">{currentUser.name}</h2>
            <p className="mt-1 text-sm text-[#6B7280]">{currentUser.role}</p>
          </div>
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#C62828] sm:ml-auto"
            >
              <Pencil size={16} /> Edit profile
            </button>
          )}
        </div>

        {editing ? (
          <form onSubmit={saveProfile} className="mt-6 space-y-5">
            <FormField
              id="profile-name"
              label="Full name"
              value={draftName}
              onChange={(event) => {
              setDraftName(event.target.value)
              setMessage('')
              setError('')
              }}
              error={!draftName.trim() ? error : ''}
            />
            {error && draftName.trim() && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={cancelEdit}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                <Check size={16} /> Save changes
              </Button>
            </div>
          </form>
        ) : (
          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            {profileDetails.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#9CA3AF]">
                  {label}
                </dt>
                <dd className="mt-2 text-sm font-medium text-[#1F2937]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {!editing && message && (
          <p className="mt-6 rounded-xl bg-[#ECFDF3] p-3 text-sm text-[#147A4B]" role="status">
            {message}
          </p>
        )}
        {!editing && error && (
          <p className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  )
}
