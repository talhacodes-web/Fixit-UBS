import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import FormField from '../components/FormField'
import AuthLayout from '../layouts/AuthLayout'
import useAuth from '../hooks/useAuth'

export default function LoginPage() {
  const [form, setForm] = useState({ role: 'Student', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const { authError, currentUser, isLoading: checkingSession, login } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!checkingSession && currentUser) {
      navigate(
        currentUser.role === 'Admin'
          ? '/admin'
          : currentUser.role === 'Staff'
            ? '/staff'
            : '/student',
        { replace: true },
      )
    }
  }, [checkingSession, currentUser, navigate])

  async function submit(event) {
    event.preventDefault()
    const nextErrors = {}

    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!form.password) {
      nextErrors.password = 'Password is required.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) {
      return
    }

    setLoading(true)
    setMessage('')
    try {
      const user = await login(form.email.trim(), form.password, form.role)
      navigate(
        user.role === 'Admin'
          ? '/admin'
          : user.role === 'Staff'
            ? '/staff'
            : '/student',
      )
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
          <LogIn />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-[#1F2937]">Welcome Back</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Log in to access your FixIt-UBS account.
        </p>
      </div>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#1F2937]">Account role</span>
          <select
            value={form.role}
            onChange={(event) => {
              const role = event.target.value
              setForm({ ...form, role })
              setMessage('')
            }}
            className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm outline-none focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15"
          >
            <option>Student</option>
            <option>Staff</option>
            <option>Admin</option>
          </select>
        </label>
        <FormField
          id="login-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@university.edu"
          value={form.email}
          onChange={(event) =>
            setForm({ ...form, email: event.target.value })
          }
          error={errors.email}
        />
        <p className="-mt-2 text-xs leading-5 text-[#6B7280]">
          Student accounts can register publicly. Staff and Admin accounts are created by an administrator.
        </p>
        <div>
          <div className="relative">
            <FormField
              id="login-password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
              error={errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-9 p-2 text-[#6B7280]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-[#6B7280]">
              <input type="checkbox" className="accent-[#C62828]" />
              Remember me
            </label>
            <button
              type="button"
              className="font-semibold text-[#C62828]"
              onClick={() =>
                setMessage(
                  'Password recovery will be available in a future version.',
                )
              }
            >
              Forgot password?
            </button>
          </div>
        </div>
        <Button className="w-full" disabled={loading}>
          {loading ? 'Signing in…' : 'Log In'}
        </Button>
        {message && (
          <p
            className="rounded-lg bg-[#FFF1F1] p-3 text-xs leading-5 text-[#A61B1B]"
            role="status"
          >
            {message}
          </p>
        )}
        {!message && authError && (
          <p
            className="rounded-lg bg-[#FFF1F1] p-3 text-xs leading-5 text-[#A61B1B]"
            role="status"
          >
            {authError}
          </p>
        )}
      </form>
      {form.role === 'Student' && <p className="mt-7 text-center text-sm text-[#6B7280]">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="font-semibold text-[#C62828]">
          Sign up
        </Link>
      </p>}
    </AuthLayout>
  )
}
