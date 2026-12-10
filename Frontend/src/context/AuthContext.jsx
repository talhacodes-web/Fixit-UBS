import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api'
import { normalizeUser } from '../services/normalize'
import { AuthContext } from './AuthContextValue'

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    const clearExpiredSession = () => setCurrentUser(null)
    window.addEventListener('fixit:session-expired', clearExpiredSession)

    let active = true
    apiRequest('/auth/me')
      .then(({ user }) => {
        if (active) setCurrentUser(normalizeUser(user))
      })
      .catch((error) => {
        if (active && error.status !== 401) setAuthError(error.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
      window.removeEventListener('fixit:session-expired', clearExpiredSession)
    }
  }, [])

  const login = useCallback(async (email, password, role) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password, role },
    })
    const user = normalizeUser(data.user)
    setCurrentUser(user)
    setAuthError('')
    return user
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
    } catch (error) {
      setAuthError(`Logged out locally, but the server could not clear the session: ${error.message}`)
    } finally {
      setCurrentUser(null)
    }
  }, [])

  const updateCurrentUser = useCallback(async (updates) => {
    const data = await apiRequest('/auth/profile', {
      method: 'PATCH',
      body: updates,
    })
    const user = normalizeUser(data.user)
    setCurrentUser(user)
    return user
  }, [])

  const value = useMemo(
    () => ({
      authError,
      currentUser,
      isLoading,
      login,
      logout,
      updateCurrentUser,
    }),
    [
      authError,
      currentUser,
      isLoading,
      login,
      logout,
      updateCurrentUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
