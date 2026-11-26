import { Building2 } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Logo({ light = false }) {
  return (
    <Link
      to="/"
      className="flex items-center gap-2.5 text-lg font-bold tracking-tight"
      aria-label="FixIt-UBS home"
    >
      <span
        className={`grid size-9 place-items-center rounded-xl ${
          light
            ? 'bg-white/15 text-white'
            : 'bg-[#FFF1F1] text-[#C62828]'
        }`}
      >
        <Building2 size={20} />
      </span>
      <span className={light ? 'text-white' : 'text-[#1F2937]'}>
        FixIt<span className="text-[#C62828]">-UBS</span>
      </span>
    </Link>
  )
}
