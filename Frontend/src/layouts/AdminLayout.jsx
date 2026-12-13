import {
  Bell,
  BriefcaseBusiness,
  CircleHelp,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Building2,
  Users,
  GraduationCap,
  Layers3,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import LogoutConfirmationDialog from '../components/LogoutConfirmationDialog'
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
  { label: 'Departments', to: '/admin/departments', icon: Building2 },
  { label: 'Subcategories', to: '/admin/subcategories', icon: Layers3 },
  { label: 'Supervisors', to: '/admin/supervisors?role=Supervisor', icon: ShieldCheck },
  { label: 'Staff Members', to: '/admin/accounts?role=Staff%20Member', icon: Users },
  { label: 'Students', to: '/admin/students?role=Student', icon: GraduationCap },
  { label: 'All Accounts', to: '/admin/accounts', icon: Users },
]

function NavigationLinks({ onNavigate }) {
  const { pathname, search } = useLocation()
  const selectedRole = new URLSearchParams(search).get('role')

  return (
    <nav className="space-y-1" aria-label="Admin navigation">
      {navigation.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) => {
            let isSelected = isActive

            if (to === '/admin/complaints') {
              isSelected =
                pathname === to || pathname.startsWith('/admin/complaints/detail/')
            } else if (to === '/admin/accounts') {
              isSelected = isActive && !selectedRole
            } else if (to === '/admin/accounts?role=Staff%20Member') {
              isSelected = isActive && selectedRole === 'Staff Member'
            }

            return `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
              isSelected
                ? 'bg-white text-[#C62828]'
                : 'text-white hover:bg-white hover:text-[#C62828]'
            }`
          }}
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function Sidebar({ mobile = false, onClose, onLogoutRequest }) {
  const { unreadCount } = useNotifications()

  return (
    <aside
      className={`flex min-h-screen w-72 flex-col border-r border-white/20 bg-[#C62828] px-5 py-6 ${
        mobile ? '' : 'hidden lg:flex'
      }`}
    >
      <div className="flex items-center justify-between">
        <Logo light />
        {mobile && (
          <button
            type="button"
            className="rounded-lg p-2 text-white hover:bg-white hover:text-[#C62828]"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <p className="mb-3 mt-8 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white/75">
        Administration
      </p>
      <NavigationLinks onNavigate={onClose} />

      <div className="mt-auto space-y-3">
        <Link
          to="/admin/notifications"
          className="flex items-center justify-between rounded-xl border border-white/30 px-3 py-2.5 text-sm font-medium text-white hover:bg-white hover:text-[#C62828]"
        >
          <span className="inline-flex items-center gap-2">
            <Bell size={16} />
            Alerts
          </span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#C62828]">
              {unreadCount}
            </span>
          )}
        </Link>

        <div className="rounded-2xl bg-white/15 p-4">
          <div className="flex items-center gap-2 text-white">
            <CircleHelp size={17} />
            <p className="text-sm font-semibold text-white">Help &amp; Support</p>
          </div>
          <p className="mt-2 text-xs leading-5 text-white/80">
            Need assistance with complaint handling or portal guidance?
          </p>
        </div>

        <button
          type="button"
          onClick={onLogoutRequest}
          className="flex w-full items-center justify-between rounded-xl border border-white/30 px-3 py-2.5 text-left text-sm font-medium text-white transition-colors hover:bg-white hover:text-[#C62828]"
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
    <header className="sticky top-0 z-20 border-b border-white/20 bg-[#C62828] text-white">
      <div className="flex h-20 items-center justify-between px-5 lg:px-8">
        <button
          type="button"
          className="rounded-lg p-2 text-white hover:bg-white hover:text-[#C62828] lg:hidden"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={21} />
        </button>

        <div className="hidden lg:block">
          <p className="text-sm font-semibold text-white">UBS Complaint Portal</p>
          <p className="text-xs text-white/80">Admin dashboard</p>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <Link
            to="/admin/notifications"
            className="relative rounded-xl p-2.5 text-white hover:bg-white hover:text-[#C62828]"
            aria-label={unreadCount ? `View notifications, ${unreadCount} unread` : 'View notifications'}
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-white" />
            )}
          </Link>

          <div className="flex items-center gap-3 border-l border-white/30 pl-3">
            <span className="grid size-9 place-items-center rounded-full bg-white text-sm font-bold text-[#C62828]">
              AD
            </span>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-white">{currentUser?.name || 'Administrator'}</p>
              <p className="text-xs text-white/80">Admin</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

export default function AdminLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const { currentUser, isLoading, logout } = useAuth()
  const navigate = useNavigate()

  if (isLoading) return <LoadingState />
  if (currentUser?.role !== 'Admin') {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB]">
      <div className="flex min-h-screen">
        <Sidebar onLogoutRequest={() => setLogoutDialogOpen(true)} />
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
                onLogoutRequest={() => setLogoutDialogOpen(true)}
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
      {logoutDialogOpen && (
        <LogoutConfirmationDialog
          onCancel={() => setLogoutDialogOpen(false)}
          onConfirm={() => {
            logout()
            navigate('/login')
          }}
        />
      )}
    </div>
  )
}
