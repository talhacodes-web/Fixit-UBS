export default function LoadingState({ label = 'Loading your workspace…' }) {
  return (
    <div className="grid min-h-60 place-items-center rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
      <div>
        <span
          className="mx-auto block size-8 animate-spin rounded-full border-4 border-[#FECACA] border-t-[#C62828]"
          aria-hidden="true"
        />
        <p className="mt-4 text-sm font-medium text-[#6B7280]" role="status">
          {label}
        </p>
      </div>
    </div>
  )
}
