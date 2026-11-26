import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api'
import { normalizeStaff, normalizeUser } from '../services/normalize'
import { AuthContext } from './AuthContextValue'

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [staffAccounts, setStaffAccounts] = useState([])
  const [staffAccountsOwnerId, setStaffAccountsOwnerId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [staffError, setStaffError] = useState('')

  const refreshStaffAccounts = useCallback(async () => {
    setStaffError('')
    const data = await apiRequest('/admin/staff')
    setStaffAccounts((data.staff || []).map(normalizeStaff))
    setStaffAccountsOwnerId(currentUser?.id || null)
  }, [currentUser?.id])

  useEffect(() => {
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
    }
  }, [])

  useEffect(() => {
    if (currentUser?.role !== 'Admin') return

    let active = true
    Promise.resolve()
      .then(refreshStaffAccounts)
      .catch((error) => {
        if (active) setStaffError(error.message)
      })
    return () => {
      active = false
    }
  }, [currentUser?.id, currentUser?.role, refreshStaffAccounts])

  const visibleStaffAccounts = useMemo(
    () =>
      currentUser?.role === 'Admin' && staffAccountsOwnerId === currentUser.id
        ? staffAccounts
        : [],
    [currentUser, staffAccounts, staffAccountsOwnerId],
  )
  const visibleStaffError = currentUser?.role === 'Admin' ? staffError : ''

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

  const registerStudent = useCallback(async (student) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: student.name,
        email: student.email,
        password: student.password,
      },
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
      setStaffAccounts([])
      setStaffAccountsOwnerId(null)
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

  const updateStaffAccount = useCallback(async (staffId, updates) => {
    const data = await apiRequest(`/admin/staff/${staffId}`, {
      method: 'PATCH',
      body: updates,
    })
    const updatedAccount = normalizeStaff(data.staff)
    setStaffAccounts((accounts) =>
      accounts.map((account) =>
        account.id === staffId ? { ...account, ...updatedAccount } : account,
      ),
    )
    return updatedAccount
  }, [])

  const createStaffAccount = useCallback(async (staff) => {
    const data = await apiRequest('/admin/staff', {
      method: 'POST',
      body: staff,
    })
    const account = normalizeStaff(data.staff)
    await refreshStaffAccounts()
    return account
  }, [refreshStaffAccounts])

  const value = useMemo(
    () => ({
      authError,
      currentUser,
      createStaffAccount,
      isLoading,
      login,
      logout,
      registerStudent,
      refreshStaffAccounts,
      visibleStaffAccounts,
      visibleStaffError,
      updateCurrentUser,
      updateStaffAccount,
    }),
    [
      authError,
      currentUser,
      createStaffAccount,
      isLoading,
      login,
      logout,
      registerStudent,
      refreshStaffAccounts,
      visibleStaffAccounts,
      visibleStaffError,
      updateCurrentUser,
      updateStaffAccount,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
