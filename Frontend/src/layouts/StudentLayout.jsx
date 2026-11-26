import {
  Bell,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import LoadingState from '../components/LoadingState'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'

const navigation = [
  { label: 'Overview', to: '/student/dashboard', icon: LayoutDashboard },
  { label: 'My Complaints', to: '/student/complaints', icon: ClipboardList },
  { label: 'Submit Complaint', to: '/student/complaints/new', icon: FilePlus2 },
  { label: 'Notifications', to: '/student/notifications', icon: Bell },
  { label: 'Profile', to: '/student/profile', icon: UserRound },
]

function NavigationLinks({ onNavigate }) {
  return (
    <nav className="space-y-1" aria-label="Student navigation">
      {navigation.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/student/dashboard'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-[#FFF1F1] text-[#C62828]'
                : 'text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#1F2937]'
            }`
          }
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function Sidebar({ mobile = false, onClose }) {
  return (
    <aside
      className={`flex h-full w-72 flex-col border-r border-[#E5E7EB] bg-white px-5 py-6 ${
        mobile ? '' : 'hidden lg:flex'
      }`}
    >
      <div className="flex items-center justify-between">
        <Logo />
        {mobile && (
          <button
            type="button"
            className="rounded-lg p-2 text-[#6B7280] hover:bg-[#FAFAFA]"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        )}
      </div>
      <p className="mb-3 mt-10 px-3 text-xs font-bold uppercase tracking-[0.16em] text-[#9CA3AF]">
        Student portal
      </p>
      <NavigationLinks onNavigate={onClose} />
      <div className="mt-auto rounded-2xl bg-[#FFF1F1] p-4">
        <p className="text-sm font-semibold text-[#1F2937]">Need help?</p>
        <p className="mt-1 text-xs leading-5 text-[#6B7280]">
          Visit the help section for guidance on using FixIt-UBS.
        </p>
      </div>
    </aside>
  )
}

function TopBar({ onOpenMenu }) {
  const { unreadCount } = useNotifications()
  const { currentUser, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
      <div className="flex h-20 items-center justify-between px-5 lg:px-8">
        <button
          type="button"
          className="rounded-lg p-2 text-[#1F2937] hover:bg-[#FAFAFA] lg:hidden"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={21} />
        </button>
        <div className="hidden lg:block">
          <p className="text-sm font-semibold text-[#1F2937]">Student portal</p>
          <p className="text-xs text-[#6B7280]">
            Manage your department concerns
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <Link
            to="/student/notifications"
            className="relative rounded-xl p-2.5 text-[#6B7280] hover:bg-[#FFF1F1] hover:text-[#C62828]"
            aria-label={
              unreadCount
                ? `View notifications, ${unreadCount} unread`
                : 'View notifications'
            }
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-[#C62828]" />
            )}
          </Link>
          <div className="flex items-center gap-3 border-l border-[#E5E7EB] pl-3">
            <span className="grid size-9 place-items-center rounded-full bg-[#FFF1F1] text-sm font-bold text-[#C62828]">
              S
            </span>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-[#1F2937]">
                {currentUser?.name || 'Student account'}
              </p>
              <p className="text-xs text-[#6B7280]">Student</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              logout()
              navigate('/login')
            }}
            className="rounded-xl p-2 text-[#6B7280] hover:bg-[#FFF1F1] hover:text-[#C62828]"
            aria-label="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}

export default function StudentLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { currentUser, isLoading } = useAuth()

  if (isLoading) return <LoadingState />
  if (currentUser?.role !== 'Student') {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="flex min-h-screen">
        <Sidebar />
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-[#1F2937]/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
            />
            <div className="relative h-full">
              <Sidebar
                mobile
                onClose={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar onOpenMenu={() => setMobileMenuOpen(true)} />
          <main className="flex-1 p-5 lg:p-8">
            <div className="mx-auto max-w-7xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
