import { ArrowRight, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import Button from './Button'
import Logo from './Logo'

const links = [
  ['Home', '/'],
  ['Features', '/#features'],
  ['How It Works', '/#how-it-works'],
  ['About', '/#about'],
]

export default function Navbar() {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex">
          {links.map(([label, to]) => (
            <NavLink
              key={label}
              to={to}
              className={({ isActive }) =>
                `text-sm font-medium ${
                  isActive && label === 'Home'
                    ? 'text-[#C62828]'
                    : 'text-[#6B7280] hover:text-[#C62828]'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className="px-3 py-2 text-sm font-semibold text-[#1F2937] hover:text-[#C62828]"
          >
            Log in
          </Link>
          <Link to="/login">
            <Button>
              Submit a Complaint <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
        <button
          className="rounded-lg p-2 text-[#1F2937] md:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-[#E5E7EB] px-5 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map(([label, to]) => (
              <Link
                key={label}
                to={to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-[#1F2937] hover:bg-[#FFF1F1]"
              >
                {label}
              </Link>
            ))}
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-3 text-sm font-medium text-[#1F2937] hover:bg-[#FFF1F1]"
            >
              Log in
            </Link>
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="mt-2"
            >
              <Button className="w-full">
                Submit a Complaint <ArrowRight size={16} />
              </Button>
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}
