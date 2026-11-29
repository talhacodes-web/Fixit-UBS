import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api'
import { normalizeStaff, normalizeUser } from '../services/normalize'
import { AuthContext } from './AuthContextValue'

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [teamAccounts, setTeamAccounts] = useState([])
  const [teamAccountsOwnerId, setTeamAccountsOwnerId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [teamAccountsError, setTeamAccountsError] = useState('')

  const refreshTeamAccounts = useCallback(async () => {
    setTeamAccountsError('')
    const data = await apiRequest('/admin/team-accounts')
    setTeamAccounts((data.accounts || []).map(normalizeStaff))
    setTeamAccountsOwnerId(currentUser?.id || null)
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
      .then(refreshTeamAccounts)
      .catch((error) => {
        if (active) setTeamAccountsError(error.message)
      })
    return () => {
      active = false
    }
  }, [currentUser?.id, currentUser?.role, refreshTeamAccounts])

  const visibleTeamAccounts = useMemo(
    () =>
      currentUser?.role === 'Admin' && teamAccountsOwnerId === currentUser.id
        ? teamAccounts
        : [],
    [currentUser, teamAccounts, teamAccountsOwnerId],
  )
  const visibleTeamAccountsError =
    currentUser?.role === 'Admin' ? teamAccountsError : ''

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
      setTeamAccounts([])
      setTeamAccountsOwnerId(null)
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

  const updateTeamAccount = useCallback(async (accountId, updates) => {
    const data = await apiRequest(`/admin/team-accounts/${accountId}`, {
      method: 'PATCH',
      body: updates,
    })
    const updatedAccount = normalizeStaff(data.account)
    setTeamAccounts((accounts) =>
      accounts.map((account) =>
        account.id === accountId ? { ...account, ...updatedAccount } : account,
      ),
    )
    return updatedAccount
  }, [])

  const createTeamAccount = useCallback(async (account) => {
    const data = await apiRequest('/admin/team-accounts', {
      method: 'POST',
      body: account,
    })
    const createdAccount = normalizeStaff(data.account)
    await refreshTeamAccounts()
    return createdAccount
  }, [refreshTeamAccounts])

  const value = useMemo(
    () => ({
      authError,
      currentUser,
      createTeamAccount,
      isLoading,
      login,
      logout,
      registerStudent,
      refreshTeamAccounts,
      teamAccounts: visibleTeamAccounts,
      teamAccountsError: visibleTeamAccountsError,
      updateCurrentUser,
      updateTeamAccount,
    }),
    [
      authError,
      currentUser,
      createTeamAccount,
      isLoading,
      login,
      logout,
      registerStudent,
      refreshTeamAccounts,
      visibleTeamAccounts,
      visibleTeamAccountsError,
      updateCurrentUser,
      updateTeamAccount,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
