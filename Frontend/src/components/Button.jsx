export default function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}) {
  const styles =
    variant === 'primary'
      ? 'bg-[#C62828] text-white shadow-sm hover:bg-[#A61B1B]'
      : 'border border-[#E5E7EB] bg-white text-[#1F2937] hover:border-[#C62828] hover:text-[#C62828]'

  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C62828] disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
