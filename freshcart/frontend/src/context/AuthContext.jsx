import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  changePassword as changePasswordRequest,
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  tokenStore,
  updateMe,
} from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // 'loading' only while we check a saved login; guests are ready immediately.
  const [state, setState] = useState(() => ({
    status: tokenStore.get()?.access ? 'loading' : 'ready',
    user: null,
  }))

  useEffect(() => {
    if (state.status !== 'loading') return undefined
    let cancelled = false
    getMe().then(
      (user) => !cancelled && setState({ status: 'ready', user }),
      () => {
        tokenStore.clear()
        if (!cancelled) setState({ status: 'ready', user: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [state.status])

  // The API client fires this when a refresh token is rejected.
  useEffect(() => {
    const onExpired = () => setState({ status: 'ready', user: null })
    window.addEventListener('freshcart:session-expired', onExpired)
    return () => window.removeEventListener('freshcart:session-expired', onExpired)
  }, [])

  const startSession = useCallback((data) => {
    tokenStore.set({ access: data.access, refresh: data.refresh })
    setState({ status: 'ready', user: data.user })
    return data.user
  }, [])

  const login = useCallback(
    async (email, password) => startSession(await loginUser({ email, password })),
    [startSession],
  )

  const register = useCallback(
    async (fields) => startSession(await registerUser(fields)),
    [startSession],
  )

  const logout = useCallback(async () => {
    const tokens = tokenStore.get()
    tokenStore.clear()
    setState({ status: 'ready', user: null })
    if (tokens?.refresh) {
      try {
        await logoutUser(tokens.refresh)
      } catch {
        /* already signed out locally; the token expires on its own */
      }
    }
  }, [])

  const updateProfile = useCallback(async (fields) => {
    const user = await updateMe(fields)
    setState((prev) => ({ ...prev, user }))
    return user
  }, [])

  const value = useMemo(
    () => ({
      user: state.user,
      loading: state.status === 'loading',
      login,
      register,
      logout,
      updateProfile,
      changePassword: changePasswordRequest,
    }),
    [state, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
