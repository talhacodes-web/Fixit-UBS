import {
  Bell,
  Building2,
  ChevronRight,
  Sparkles,
} from 'lucide-react'

export default function DashboardPreview() {
  return (
    <div className="relative mx-auto max-w-125">
      <div className="absolute -left-8 top-12 hidden size-16 rounded-2xl bg-[#FFF1F1] sm:block" />
      <div className="absolute -right-4 bottom-10 size-20 rounded-full border-14 border-[#FFF1F1]" />
      <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_24px_70px_rgba(31,41,55,0.12)]">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-[#C62828] text-white">
              <Building2 size={16} />
            </span>
            <span className="text-sm font-bold">Complaint workflow</span>
          </div>
          <Bell size={17} className="text-[#6B7280]" />
        </div>
        <div className="bg-[#FAFAFA] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#6B7280]">Category-based routing</p>
              <p className="font-bold text-[#1F2937]">From report to resolution</p>
            </div>
            <span className="rounded-lg bg-[#FFF1F1] p-2 text-[#C62828]">
              <Sparkles size={16} />
            </span>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold">Bathroom / Cleanliness</p>
              <span className="rounded-full bg-[#FFF1F1] px-2 py-1 text-[10px] font-semibold text-[#C62828]">
                Sanitary Team
              </span>
            </div>
            <p className="text-sm font-semibold">Automatically routed to the team Supervisor</p>
            <div className="mt-4 flex items-center gap-2 text-xs text-[#6B7280]">
              <span className="size-2 rounded-full bg-[#C62828]" />
              The Supervisor assigns a Staff Member
              <ChevronRight size={14} className="ml-auto" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
