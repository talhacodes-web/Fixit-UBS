import { AlertCircle } from 'lucide-react'
import Button from '../components/Button'
import AuthLayout from '../layouts/AuthLayout'
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <AuthLayout>
      <div className="text-center">
        <AlertCircle className="mx-auto text-[#C62828]" size={42} />
        <h1 className="mt-5 text-2xl font-bold">Page not found</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          The page you are looking for does not exist.
        </p>
        <Link to="/" className="mt-7 inline-flex">
          <Button>Back to home</Button>
        </Link>
      </div>
    </AuthLayout>
  )
}
