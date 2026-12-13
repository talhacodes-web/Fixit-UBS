import { Bell, ClipboardList, LayoutDashboard, LogOut, Menu, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import LogoutConfirmationDialog from '../components/LogoutConfirmationDialog'
import LoadingState from '../components/LoadingState'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'

function NavigationLinks({ onNavigate, supervisor }) {
  const root = supervisor ? '/supervisor' : '/staff'
  const { hash } = useLocation()
  const navigation = [
    { label: supervisor ? 'Team dashboard' : 'Dashboard', to: `${root}/dashboard`, icon: LayoutDashboard },
    { label: 'Complaint history', to: `${root}/dashboard#history`, icon: ClipboardList },
    { label: 'Notifications', to: `${root}/notifications`, icon: Bell },
    { label: 'Profile', to: `${root}/profile`, icon: UserRound },
  ]

  return (
    <nav className="space-y-1" aria-label={supervisor ? 'Supervisor navigation' : 'Staff navigation'}>
      {navigation.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) => {
            const isHistoryLink = to.endsWith('#history')
            const isSelected =
              isActive && (isHistoryLink ? hash === '#history' : hash !== '#history')

            return `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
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

function Sidebar({ mobile = false, onClose, supervisor }) {
  const { currentUser } = useAuth()

  return (
    <aside className={`flex min-h-screen w-72 flex-col border-r border-white/20 bg-[#C62828] px-5 py-6 ${mobile ? '' : 'hidden lg:flex'}`}>
      <div className="flex items-center justify-between">
        <Logo light />
        {mobile && (
          <button type="button" className="rounded-lg p-2 text-white hover:bg-white hover:text-[#C62828]" onClick={onClose} aria-label="Close navigation menu">
            <X size={20} />
          </button>
        )}
      </div>
      <p className="mb-3 mt-10 px-3 text-xs font-bold uppercase tracking-[0.16em] text-white/75">
        {supervisor ? 'Supervisor workspace' : 'Staff workspace'}
      </p>
      <NavigationLinks onNavigate={onClose} supervisor={supervisor} />
      <div className="mt-auto rounded-2xl bg-white/15 p-4">
        <p className="text-sm font-semibold text-white">{currentUser?.teamName || currentUser?.category}</p>
        <p className="mt-1 text-xs leading-5 text-white/80">
          {supervisor
            ? 'Manage complaints and Staff Members for your team.'
            : 'Only complaints assigned to your account are shown.'}
        </p>
      </div>
    </aside>
  )
}

function TopBar({ onOpenMenu, onLogoutRequest }) {
  const { currentUser } = useAuth()
  const { unreadCount } = useNotifications()

  return (
    <header className="sticky top-0 z-20 border-b border-white/20 bg-[#C62828] text-white">
      <div className="flex h-20 items-center justify-between px-5 lg:px-8">
        <button type="button" className="rounded-lg p-2 text-white hover:bg-white hover:text-[#C62828] lg:hidden" onClick={onOpenMenu} aria-label="Open navigation menu">
          <Menu size={21} />
        </button>
        <div className="hidden lg:block">
          <p className="text-sm font-semibold text-white">Staff portal</p>
          <p className="text-xs text-white/80">{currentUser?.teamName || currentUser?.category}</p>
        </div>
        <Link to={`${currentUser?.role === 'Supervisor' ? '/supervisor' : '/staff'}/notifications`} className="relative ml-auto rounded-xl p-2.5 text-white hover:bg-white hover:text-[#C62828]">
          <Bell size={19} />
          {unreadCount > 0 && <span className="absolute right-1 top-1 rounded-full bg-white px-1 text-[10px] font-bold text-[#C62828]">{unreadCount}</span>}
        </Link>
        <div className="ml-3 flex items-center gap-3 border-l border-white/30 pl-3">
          <span className="grid size-9 place-items-center rounded-full bg-white text-sm font-bold text-[#C62828]">ST</span>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-white">{currentUser?.name}</p>
            <p className="text-xs text-white/80">{currentUser?.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogoutRequest}
          className="ml-3 rounded-xl p-2 text-white hover:bg-white hover:text-[#C62828]"
          aria-label="Log out"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  )
}

function TeamLayout({ supervisor = false }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const { currentUser, isLoading, logout } = useAuth()
  const navigate = useNavigate()

  if (isLoading) return <LoadingState />
  const requiredRole = supervisor ? 'Supervisor' : 'Staff Member'
  if (currentUser?.role !== requiredRole) return <Navigate to="/login" replace />

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="flex min-h-screen">
        <Sidebar supervisor={supervisor} />
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button type="button" className="absolute inset-0 bg-[#1F2937]/40" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation menu" />
            <div className="relative h-full">
              <Sidebar
                mobile
                supervisor={supervisor}
                onClose={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            onOpenMenu={() => setMobileMenuOpen(true)}
            onLogoutRequest={() => setLogoutDialogOpen(true)}
          />
          <main className="flex-1 p-5 lg:p-8">
            <div className="mx-auto max-w-7xl"><Outlet /></div>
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

export default function StaffLayout() {
  return <TeamLayout />
}

export function SupervisorLayout() {
  return <TeamLayout supervisor />
}
