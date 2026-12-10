import { Link } from 'react-router-dom'

export default function Logo({ light = false }) {
  return (
    <Link
      to="/"
      className="flex items-center gap-2.5 text-lg font-bold tracking-tight"
      aria-label="FixIt-UBS home"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white p-0.5">
        <img
          src="/red-shield-academy-logo.png"
          alt=""
          className="size-full object-contain"
        />
      </span>
      <span className={light ? 'text-white' : 'text-[#1F2937]'}>
        FixIt
        <span className={light ? 'text-white' : 'text-[#C62828]'}>-UBS</span>
      </span>
    </Link>
  )
}
