import { Paperclip, Send, UploadCloud } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ActionFeedback from '../../components/ActionFeedback'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import useActionFeedback from '../../hooks/useActionFeedback'
import useComplaints from '../../hooks/useComplaints'
import { apiRequest } from '../../services/api'

const initialForm = {
  departmentId: '',
  subcategoryId: '',
  priority: '',
  description: '',
  location: '',
  attachment: null,
}

export default function SubmitComplaintPage() {
  const navigate = useNavigate()
  const { addComplaint } = useComplaints()
  const { clearFeedback, feedbacks, showError, showSuccess } = useActionFeedback()
  const attachmentInput = useRef(null)
  const attachmentPreviewUrl = useRef('')
  const [form, setForm] = useState(initialForm)
  const [previewUrl, setPreviewUrl] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [subcategories, setSubcategories] = useState([])
  const [departments, setDepartments] = useState([])

  useEffect(() => {
    apiRequest('/complaints/routing-options').then((routingData) => {
      setSubcategories(routingData.subcategories || [])
      setDepartments(routingData.departments || [])
    }).catch((requestError) => setError(requestError.message))
  }, [])

  useEffect(() => () => {
    if (attachmentPreviewUrl.current) {
      URL.revokeObjectURL(attachmentPreviewUrl.current)
    }
  }, [])

  function updateField(field, value) {
    setForm((currentForm) => {
      if (field === 'departmentId') {
        return { ...currentForm, departmentId: value, subcategoryId: '' }
      }
      return { ...currentForm, [field]: value }
    })
    setErrors((currentErrors) => ({ ...currentErrors, [field]: '' }))
    setError('')
  }

  function updateAttachment(file) {
    if (attachmentPreviewUrl.current) {
      URL.revokeObjectURL(attachmentPreviewUrl.current)
    }
    attachmentPreviewUrl.current = file ? URL.createObjectURL(file) : ''
    setPreviewUrl(attachmentPreviewUrl.current)
    updateField('attachment', file)
  }

  function validate() {
    const nextErrors = {}

    if (!form.departmentId) nextErrors.departmentId = 'Select a department.'
    if (!form.subcategoryId) nextErrors.subcategoryId = 'Select a subcategory.'
    if (!form.priority) nextErrors.priority = 'Select a priority.'
    if (form.description.trim().length < 20) {
      nextErrors.description = 'Please provide at least 20 characters.'
    }
    if (!form.location.trim()) nextErrors.location = 'Add the relevant location.'
    if (form.attachment && form.attachment.size > 5 * 1024 * 1024) {
      nextErrors.attachment = 'Choose an image that is 5 MB or smaller.'
    }

    return nextErrors
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    clearFeedback('submit')
    setError('')
    try {
      await addComplaint(form)
      setSubmitting(false)
      showSuccess(
        'submit',
        'Complaint submitted and routed to the selected department Supervisor.',
      )
      updateAttachment(null)
      setForm(initialForm)
      if (attachmentInput.current) attachmentInput.current.value = ''
    } catch (requestError) {
      showError('submit', requestError.message)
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
        <div>
          <label
            htmlFor="complaint-department"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Department
          </label>
          <select
            id="complaint-department"
            value={form.departmentId}
            onChange={(event) => updateField('departmentId', event.target.value)}
            className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#1F2937] outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 ${
              errors.departmentId ? 'border-red-500' : 'border-[#E5E7EB]'
            }`}
          >
            <option value="">Select a department</option>
            {departments.map((department) => (
              <option key={department._id} value={department._id}>{department.name}</option>
            ))}
          </select>
          {errors.departmentId && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">{errors.departmentId}</p>
          )}
        </div>
        <div>
          <label
            htmlFor="complaint-subcategory"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Subcategory
          </label>
          <select
            id="complaint-subcategory"
            value={form.subcategoryId}
            onChange={(event) => updateField('subcategoryId', event.target.value)}
            disabled={!form.departmentId}
            className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#1F2937] outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 ${
              errors.subcategoryId ? 'border-red-500' : 'border-[#E5E7EB]'
            }`}
          >
            <option value="">Select a subcategory</option>
            {subcategories.filter((subcategory) => String(subcategory.department?._id) === form.departmentId).map((subcategory) => (
              <option key={subcategory._id} value={subcategory._id}>
                {subcategory.name}
              </option>
            ))}
          </select>
          {errors.subcategoryId && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {errors.subcategoryId}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor="complaint-priority"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Priority
          </label>
          <select
            id="complaint-priority"
            required
            value={form.priority}
            onChange={(event) => updateField('priority', event.target.value)}
            className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#1F2937] outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 ${
              errors.priority ? 'border-red-500' : 'border-[#E5E7EB]'
            }`}
          >
            <option value="">Select a priority</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
          {errors.priority && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {errors.priority}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor="complaint-assignment"
            className="mb-2 block text-sm font-semibold text-[#1F2937]"
          >
            Initial assignment
          </label>
          <input
            id="complaint-assignment"
            value={form.subcategoryId ? `Assigned automatically to ${departments.find((department) => department._id === form.departmentId)?.name || 'the department'} Supervisor` : ''}
            readOnly
            placeholder="Select a department and subcategory to route your complaint"
            className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 text-sm text-[#4B5563]"
          />
          <p className="mt-1.5 text-xs text-[#6B7280]">
            The department Supervisor receives your complaint and assigns a Staff Member.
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
          {form.attachment && previewUrl && (
            <img
              src={previewUrl}
              alt="Selected complaint attachment preview"
              className="mb-3 max-h-40 max-w-48 rounded-xl border border-[#E5E7EB] object-contain"
            />
          )}
          <label
            htmlFor="complaint-attachment"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] px-5 py-7 text-center hover:border-[#C62828] hover:bg-[#FFF1F1]"
          >
            <UploadCloud className="text-[#C62828]" size={24} />
            <span className="mt-2 text-sm font-semibold text-[#1F2937]">
              Choose an image
            </span>
            <span className="mt-1 text-xs text-[#6B7280]">
              PNG or JPEG, up to 5 MB.
            </span>
            <input
              id="complaint-attachment"
              type="file"
              accept="image/png,image/jpeg"
              disabled={submitting}
              ref={attachmentInput}
              onChange={(event) => {
                const file = event.target.files?.[0] || null
                if (file && !['image/png', 'image/jpeg'].includes(file.type)) {
                  updateAttachment(null)
                  setErrors((currentErrors) => ({
                    ...currentErrors,
                    attachment: 'Choose a PNG or JPEG image.',
                  }))
                  event.target.value = ''
                  return
                }
                updateAttachment(file)
              }}
              className="sr-only"
            />
          </label>
          {errors.attachment && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {errors.attachment}
            </p>
          )}
          {form.attachment && (
            <>
              <p className="mt-2 flex items-center gap-2 text-xs text-[#6B7280]">
                <Paperclip size={14} /> {form.attachment.name}
                <button
                  type="button"
                  disabled={submitting}
                  className="font-semibold text-[#C62828] hover:text-[#A61B1B] disabled:opacity-50"
                  onClick={() => {
                    updateAttachment(null)
                    if (attachmentInput.current) attachmentInput.current.value = ''
                  }}
                >
                  Remove
                </button>
              </p>
            </>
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
        <ActionFeedback feedback={feedbacks.submit} />
        {error && (
          <p className="rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-700" role="alert">
            {error}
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
