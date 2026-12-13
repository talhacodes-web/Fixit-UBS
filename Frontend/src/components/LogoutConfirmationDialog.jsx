import { useEffect, useRef } from 'react'

export default function LogoutConfirmationDialog({ onCancel, onConfirm }) {
  const cancelButtonRef = useRef(null)
  const confirmButtonRef = useRef(null)

  useEffect(() => {
    const previousActiveElement = document.activeElement
    cancelButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previousActiveElement instanceof HTMLElement) {
        previousActiveElement.focus()
      }
    }
  }, [onCancel])

  function trapFocus(event) {
    if (event.key !== 'Tab') return

    if (event.shiftKey && document.activeElement === cancelButtonRef.current) {
      event.preventDefault()
      confirmButtonRef.current?.focus()
    } else if (
      !event.shiftKey &&
      document.activeElement === confirmButtonRef.current
    ) {
      event.preventDefault()
      cancelButtonRef.current?.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/50 p-4">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-confirmation-title"
        aria-describedby="logout-confirmation-message"
        onKeyDown={trapFocus}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="logout-confirmation-title" className="text-xl font-bold text-[#1F2937]">
          Log out?
        </h2>
        <p id="logout-confirmation-message" className="mt-2 text-sm text-[#6B7280]">
          Are you sure you want to log out?
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-xl border border-[#E5E7EB] px-5 text-sm font-semibold text-[#1F2937] transition-colors hover:border-[#C62828] hover:text-[#C62828] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C62828]"
          >
            Cancel
          </button>
          <button
            ref={confirmButtonRef}
            type="button"
            onClick={onConfirm}
            className="min-h-11 rounded-xl bg-[#C62828] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#A61B1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C62828]"
          >
            Log out
          </button>
        </div>
      </section>
    </div>
  )
}
