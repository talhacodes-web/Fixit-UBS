import { Eye, EyeOff, GraduationCap } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import FormField from '../components/FormField'
import AuthLayout from '../layouts/AuthLayout'
import useAuth from '../hooks/useAuth'

export default function SignupPage() {
  const { registerStudent } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    terms: false,
  })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event) {
    event.preventDefault()
    const nextErrors = {}

    if (!form.name.trim()) nextErrors.name = 'Full name is required.'
    if (!form.email) {
      nextErrors.email = 'Email is required.'
    } else if (
      !/^20\d{2}-(?:cs|cse|bba|bbae)(?:-\d+)?@uvas\.edu\.pk$/i.test(
        form.email.trim(),
      )
    ) {
      nextErrors.email =
        'Use your UVAS student email, such as 2024-cs-123@uvas.edu.pk.'
    }
    if (form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.'
    }
    if (form.confirm !== form.password) {
      nextErrors.confirm = 'Passwords do not match.'
    }
    if (!form.terms) nextErrors.terms = 'Please agree to continue.'

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) {
      return
    }

    setLoading(true)
    setMessage('')
    try {
      await registerStudent(form)
      navigate('/student', { replace: true })
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <div className="mb-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#FFF1F1] text-[#C62828]">
          <GraduationCap />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-[#1F2937]">
          Create Your Student Account
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#6B7280]">
          Join FixIt-UBS to report departmental concerns and track their
          progress.
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormField
          id="signup-name"
          label="Full name"
          autoComplete="name"
          placeholder="Your full name"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          error={errors.name}
        />
        <FormField
          id="signup-email"
          label="UVAS student email"
          type="email"
          autoComplete="email"
          placeholder="2024-cs-123@uvas.edu.pk"
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          error={errors.email}
        />
        <FormField
          id="signup-password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={form.password}
          onChange={(event) =>
            setForm({ ...form, password: event.target.value })
          }
          error={errors.password}
        />
        <div className="relative">
          <FormField
            id="signup-confirm"
            label="Confirm password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repeat your password"
            value={form.confirm}
            onChange={(event) =>
              setForm({ ...form, confirm: event.target.value })
            }
            error={errors.confirm}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-9 p-2 text-[#6B7280]"
            aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <label className="flex items-start gap-2 text-xs leading-5 text-[#6B7280]">
          <input
            type="checkbox"
            className="mt-1 accent-[#C62828]"
            checked={form.terms}
            onChange={(event) =>
              setForm({ ...form, terms: event.target.checked })
            }
          />
          I agree to the Terms and Conditions.
        </label>
        {errors.terms && (
          <p className="-mt-2 text-xs text-red-600" role="alert">
            {errors.terms}
          </p>
        )}
        <Button className="w-full" disabled={loading}>
          {loading ? 'Creating account…' : 'Create Account'}
        </Button>
        {message && (
          <p
            className="rounded-lg bg-[#FFF1F1] p-3 text-xs leading-5 text-[#A61B1B]"
            role="status"
          >
            {message}
          </p>
        )}
      </form>
      <p className="mt-7 text-center text-sm text-[#6B7280]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#C62828]">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
