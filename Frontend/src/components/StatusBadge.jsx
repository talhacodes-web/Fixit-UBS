const toneStyles = {
  amber: 'bg-[#FFF7E6] text-[#9A6700]',
  blue: 'bg-[#EFF6FF] text-[#1D4ED8]',
  green: 'bg-[#ECFDF3] text-[#147A4B]',
  red: 'bg-[#FFF1F1] text-[#A61B1B]',
  slate: 'bg-[#F3F4F6] text-[#4B5563]',
}

export default function StatusBadge({ children, tone = 'red' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${toneStyles[tone]}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  )
}
