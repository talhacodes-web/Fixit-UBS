import { Paperclip, Send, UploadCloud } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import { complaintCategories } from '../../data/staff'
import useComplaints from '../../hooks/useComplaints'

const initialForm = {
  title: '',
  category: '',
  assignedStaff: '',
  description: '',
  location: '',
  attachment: null,
}

export default function SubmitComplaintPage() {
  const navigate = useNavigate()
  const { addComplaint } = useComplaints()
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function updateField(field, value) {
    setForm((currentForm) => {
      if (field === 'category') {
        return {
          ...currentForm,
          category: value,
          assignedStaff:
            complaintCategories.find((item) => item.category === value)?.assignedStaff || '',
        }
      }
      return { ...currentForm, [field]: value }
    })
    setErrors((currentErrors) => ({ ...currentErrors, [field]: '' }))
    setError('')
  }

  function validate() {
    const nextErrors = {}

    if (!form.title.trim()) nextErrors.title = 'A complaint title is required.'
    if (!form.category) nextErrors.category = 'Select a complaint category.'
    if (form.description.trim().length < 20) {
      nextErrors.description = 'Please provide at least 20 characters.'
    }
    if (!form.location.trim()) nextErrors.location = 'Add the relevant location.'

    return nextErrors
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    setMessage('')
    setError('')
    try {
      await addComplaint(form)
      setSubmitting(false)
      setMessage('Complaint submitted and assigned to the relevant staff team. It is now available in your complaint list.')
      setForm(initialForm)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8">
        <p className="text-sm font-semibold text-[#C62828]">Student portal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2937]">
          Submit a Complaint
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#6B7280]">
          Share the details of a department-related concern so it can be
          reviewed and organized.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-6 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-8"
        noValidate
      >
        <FormField
          id="complaint-title"
          label="Complaint title"
          placeholder="For example: Classroom projector not working"
          value={form.title}
          onChange={(event) => updateField('title', event.target.value)}
          error={errors.title}
        />
        <div>
          <label
            htmlFor="complaint-category"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Category
          </label>
          <select
            id="complaint-category"
            value={form.category}
            onChange={(event) => updateField('category', event.target.value)}
            className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#1F2937] outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 ${
              errors.category ? 'border-red-500' : 'border-[#E5E7EB]'
            }`}
          >
            <option value="">Select a category</option>
            {complaintCategories.map(({ category }) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {errors.category}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor="complaint-assigned-staff"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Assigned Staff
          </label>
          <input
            id="complaint-assigned-staff"
            value={form.assignedStaff}
            readOnly
            placeholder="Select a category to assign the relevant team"
            className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 text-sm text-[#4B5563]"
          />
          <p className="mt-1.5 text-xs text-[#6B7280]">
            Your complaint will automatically be assigned to the relevant staff member.
          </p>
        </div>
        <div>
          <label
            htmlFor="complaint-description"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Description
          </label>
          <textarea
            id="complaint-description"
            rows="6"
            maxLength="1000"
            placeholder="Describe what happened and how it affects you."
            value={form.description}
            onChange={(event) => updateField('description', event.target.value)}
            className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#1F2937] outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 ${
              errors.description ? 'border-red-500' : 'border-[#E5E7EB]'
            }`}
          />
          <div className="mt-1.5 flex justify-between gap-3">
            {errors.description ? (
              <p className="text-xs text-red-600" role="alert">
                {errors.description}
              </p>
            ) : (
              <span />
            )}
            <span className="text-xs text-[#9CA3AF]">
              {form.description.length}/1000
            </span>
          </div>
        </div>
        <FormField
          id="complaint-location"
          label="Location"
          placeholder="For example: Room 204, Main Building"
          value={form.location}
          onChange={(event) => updateField('location', event.target.value)}
          error={errors.location}
        />
        <div>
          <label
            htmlFor="complaint-attachment"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Attachment <span className="font-normal text-[#9CA3AF]">(optional)</span>
          </label>
          <label
            htmlFor="complaint-attachment"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] px-5 py-7 text-center hover:border-[#C62828] hover:bg-[#FFF1F1]"
          >
            <UploadCloud className="text-[#C62828]" size={24} />
            <span className="mt-2 text-sm font-semibold text-[#1F2937]">
              Choose an image
            </span>
            <span className="mt-1 text-xs text-[#6B7280]">
              Image uploads are unavailable until secure storage is configured.
            </span>
            <input
              id="complaint-attachment"
              type="file"
              accept="image/png,image/jpeg"
              disabled
              className="sr-only"
            />
          </label>
          {form.attachment && (
            <p className="mt-2 flex items-center gap-2 text-xs text-[#6B7280]">
              <Paperclip size={14} /> {form.attachment.name}
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-[#E5E7EB] pt-6 sm:flex-row sm:justify-end">
          <Link to="/student/dashboard">
            <Button type="button" variant="secondary" className="w-full sm:w-auto">
              Cancel
            </Button>
          </Link>
          <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>
            <Send size={16} />
            {submitting ? 'Submitting complaint…' : 'Submit Complaint'}
          </Button>
        </div>
        {error && (
          <p className="rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-700" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p
            className="rounded-xl bg-[#FFF1F1] p-4 text-sm leading-6 text-[#A61B1B]"
            role="status"
          >
            {message}
          </p>
        )}
      </form>

      <button
        type="button"
        className="mt-5 text-sm font-semibold text-[#C62828] hover:text-[#A61B1B]"
        onClick={() => navigate('/student/dashboard')}
      >
        Return to dashboard
      </button>
    </div>
  )
}
