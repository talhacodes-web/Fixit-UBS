export default function ActionFeedback({ feedback }) {
  if (!feedback) return null

  const isError = feedback.type === 'error'
  return (
    <p
      className={`mt-3 w-full break-words rounded-xl border px-4 py-3 text-sm leading-5 ${
        isError
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-green-200 bg-green-50 text-green-700'
      }`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      {feedback.message}
    </p>
  )
}
