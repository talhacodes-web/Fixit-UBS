import { AlertCircle, CheckCircle2, Clock3, FileText } from 'lucide-react'

const icons = {
  amber: Clock3,
  blue: AlertCircle,
  green: CheckCircle2,
  red: FileText,
  slate: Clock3,
}

const toneStyles = {
  amber: 'bg-[#FFF7E6] text-[#9A6700]',
  blue: 'bg-[#EFF6FF] text-[#1D4ED8]',
  green: 'bg-[#ECFDF3] text-[#147A4B]',
  red: 'bg-[#FFF1F1] text-[#C62828]',
  slate: 'bg-[#F3F4F6] text-[#4B5563]',
}

export default function StatCard({ label, value, description, tone }) {
  const Icon = icons[tone]

  return (
    <article className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-[#6B7280]">{label}</p>
        <span className={`grid size-10 place-items-center rounded-xl ${toneStyles[tone]}`}>
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-5 text-3xl font-bold tracking-tight text-[#1F2937]">
        {value}
      </p>
      <p className="mt-1 text-xs text-[#6B7280]">{description}</p>
    </article>
  )
}
