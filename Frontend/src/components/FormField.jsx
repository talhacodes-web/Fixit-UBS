export default function FormField({ label, error, ...props }) {
  return (
    <div>
      <label
        className="mb-2 block text-sm font-semibold text-[#1F2937]"
        htmlFor={props.id}
      >
        {label}
      </label>
      <input
        {...props}
        className={`h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#1F2937] outline-none transition focus:border-[#C62828] focus:ring-2 focus:ring-[#C62828]/15 ${
          error ? 'border-red-500' : 'border-[#E5E7EB]'
        }`}
      />
      {error && (
        <p className="mt-1.5 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
