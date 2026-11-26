import {
  Bell,
  BriefcaseBusiness,
  CircleHelp,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import LoadingState from '../components/LoadingState'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'

const navigation = [
  { label: 'Overview', to: '/admin/overview', icon: LayoutDashboard },
  { label: 'All Complaints', to: '/admin/complaints', icon: ClipboardList },
  { label: 'Pending Complaints', to: '/admin/complaints/pending', icon: ShieldCheck },
  { label: 'In Progress', to: '/admin/complaints/in-progress', icon: BriefcaseBusiness },
  { label: 'Resolved Complaints', to: '/admin/complaints/resolved', icon: ShieldCheck },
  { label: 'Notifications', to: '/admin/notifications', icon: Bell },
  { label: 'Staff teams', to: '/admin/staff', icon: BriefcaseBusiness },
]

function NavigationLinks({ onNavigate }) {
  return (
    <nav className="space-y-1" aria-label="Admin navigation">
      {navigation.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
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
  const { unreadCount } = useNotifications()
  const { logout } = useAuth()
  const navigate = useNavigate()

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

      <p className="mb-3 mt-8 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9CA3AF]">
        Administration
      </p>
      <NavigationLinks onNavigate={onClose} />

      <div className="mt-auto space-y-3">
        <Link
          to="/admin/notifications"
          className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2.5 text-sm font-medium text-[#1F2937] hover:border-[#C62828] hover:text-[#C62828]"
        >
          <span className="inline-flex items-center gap-2">
            <Bell size={16} />
            Alerts
          </span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#C62828] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </Link>

        <div className="rounded-2xl bg-[#FFF1F1] p-4">
          <div className="flex items-center gap-2 text-[#C62828]">
            <CircleHelp size={17} />
            <p className="text-sm font-semibold text-[#1F2937]">Help &amp; Support</p>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#6B7280]">
            Need assistance with complaint handling or portal guidance?
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logout()
            navigate('/login')
          }}
          className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-left text-sm font-medium text-[#1F2937] transition-colors hover:border-[#C62828] hover:text-[#C62828]"
        >
          <span className="inline-flex items-center gap-2">
            <LogOut size={16} />
            Logout
          </span>
        </button>
      </div>
    </aside>
  )
}

function TopBar({ onOpenMenu }) {
  const { unreadCount } = useNotifications()
  const { currentUser } = useAuth()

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
          <p className="text-sm font-semibold text-[#1F2937]">UBS Complaint Portal</p>
          <p className="text-xs text-[#6B7280]">Admin dashboard</p>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <label className="hidden rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 md:flex md:items-center md:gap-2">
            <span className="text-[#9CA3AF]">
              <Bell size={15} />
            </span>
            <input
              type="search"
              placeholder="Search complaints"
              className="w-40 border-0 bg-transparent text-sm text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none"
            />
          </label>

          <Link
            to="/admin/notifications"
            className="relative rounded-xl p-2.5 text-[#6B7280] hover:bg-[#FFF1F1] hover:text-[#C62828]"
            aria-label={unreadCount ? `View notifications, ${unreadCount} unread` : 'View notifications'}
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-[#C62828]" />
            )}
          </Link>

          <div className="flex items-center gap-3 border-l border-[#E5E7EB] pl-3">
            <span className="grid size-9 place-items-center rounded-full bg-[#FFF1F1] text-sm font-bold text-[#C62828]">
              AD
            </span>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-[#1F2937]">{currentUser?.name || 'Administrator'}</p>
              <p className="text-xs text-[#6B7280]">Admin</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

export default function AdminLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { currentUser, isLoading } = useAuth()

  if (isLoading) return <LoadingState />
  if (currentUser?.role !== 'Admin') {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB]">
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
              <Sidebar mobile onClose={() => setMobileMenuOpen(false)} />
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
