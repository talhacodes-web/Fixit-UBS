export default function SectionHeading({ eyebrow, title, children }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#C62828]">
        {eyebrow}
      </p>
      <h2 className="text-3xl font-bold tracking-tight text-[#1F2937] sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-[#6B7280]">{children}</p>
    </div>
  )
}
