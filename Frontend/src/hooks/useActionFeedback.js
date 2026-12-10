import { useCallback, useEffect, useRef, useState } from 'react'

const dismissDelay = 7000

export default function useActionFeedback() {
  const [feedbacks, setFeedbacks] = useState({})
  const timers = useRef(new Map())

  const clearFeedback = useCallback((key) => {
    const timer = timers.current.get(key)
    if (timer) {
      clearTimeout(timer.timeout)
      timers.current.delete(key)
    }
    setFeedbacks((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }, [])

  const showFeedback = useCallback((key, type, message) => {
    const currentTimer = timers.current.get(key)
    if (currentTimer) clearTimeout(currentTimer.timeout)

    const token = {}
    setFeedbacks((current) => ({
      ...current,
      [key]: { type, message, token },
    }))
    const timeout = setTimeout(() => {
      const timer = timers.current.get(key)
      if (timer?.token !== token) return
      timers.current.delete(key)
      setFeedbacks((current) => {
        if (current[key]?.token !== token) return current
        const next = { ...current }
        delete next[key]
        return next
      })
    }, dismissDelay)
    timers.current.set(key, { token, timeout })
  }, [])

  const showSuccess = useCallback(
    (key, message) => showFeedback(key, 'success', message),
    [showFeedback],
  )
  const showError = useCallback(
    (key, message) => showFeedback(key, 'error', message),
    [showFeedback],
  )

  useEffect(
    () => () => {
      for (const { timeout } of timers.current.values()) {
        clearTimeout(timeout)
      }
      timers.current.clear()
    },
    [],
  )

  return { clearFeedback, feedbacks, showError, showSuccess }
}
