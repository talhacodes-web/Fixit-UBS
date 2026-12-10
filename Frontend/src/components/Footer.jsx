import { Link } from 'react-router-dom'
import Logo from './Logo'

export default function Footer() {
  return (
    <footer className="bg-[#C62828] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] lg:px-8">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-300">
            A department-level complaint portal that helps UBS students raise
            concerns and follow their progress.
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Explore</h3>
          <div className="mt-4 flex flex-col gap-3 text-sm text-slate-300">
            <Link className="hover:text-white" to="/#features">Features</Link>
            <Link className="hover:text-white" to="/#how-it-works">How It Works</Link>
            <Link className="hover:text-white" to="/#about">About</Link>
          </div>
        </div>
        <div>
          <h3 className="font-semibold">Account</h3>
          <div className="mt-4 flex flex-col gap-3 text-sm text-slate-300">
            <Link className="hover:text-white" to="/login">Log in</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 px-5 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} FixIt-UBS. Frontend demonstration.
      </div>
    </footer>
  )
}
