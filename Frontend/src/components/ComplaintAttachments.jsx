export default function ComplaintAttachments({ attachments = [] }) {
  if (!attachments.length) return null

  return (
    <section className="mt-6 border-t border-[#E5E7EB] pt-5">
      <h2 className="font-bold text-[#1F2937]">Attachments</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {attachments.map((attachment, index) => (
          attachment.url ? (
            <a
              key={attachment.storageKey || `${attachment.url}-${index}`}
              href={attachment.url}
              target="_blank"
              rel="noreferrer"
              className="block overflow-hidden rounded-xl border border-[#E5E7EB]"
            >
              <img
                src={attachment.url}
                alt={`Complaint attachment ${index + 1}`}
                className="max-h-80 w-full object-contain"
                loading="lazy"
              />
            </a>
          ) : (
            <p
              key={`unavailable-${index}`}
              className="rounded-xl bg-[#FAFAFA] p-4 text-sm text-[#6B7280]"
            >
              Attachment image is unavailable.
            </p>
          )
        ))}
      </div>
    </section>
  )
}
