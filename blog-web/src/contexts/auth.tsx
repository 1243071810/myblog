// 【Context】登录态全局管理：user / login / register / logout，token 存 localStorage。用在：App 外层 + useAuth()。
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import * as authApi from '@/api/auth'
import { clearToken, decodeToken, getToken, setToken, type AuthUser } from '@/lib/auth'

interface AuthContextValue {
  user: AuthUser | null
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const token = getToken()
    return token ? decodeToken(token) : null
  })

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      async login(username, password) {
        const { token } = await authApi.login(username, password)
        setToken(token)
        setUser(decodeToken(token))
      },
      async register(username, password) {
        await authApi.register(username, password)
        const { token } = await authApi.login(username, password)
        setToken(token)
        setUser(decodeToken(token))
      },
      logout() {
        clearToken()
        setUser(null)
      },
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
