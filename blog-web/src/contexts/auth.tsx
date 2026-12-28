// 【Context】登录态全局管理：user / login / register / logout。
//
// 为什么用 Context：登录态谁都要用（顶栏显示用户名、路由守卫判断、详情页判断是不是自己的文章），
//   不用 Context 就得从 App 一路把 user 层层传 props（"prop 穿透"）。
//   用法：App 外层包 <AuthProvider>；任何后代组件里 const { user } = useAuth() 直接拿。
//
// 几个 React 知识点：
//   useState(() => {...})  —— 参数是函数时只在首次渲染执行一次（"惰性初始化"），
//                              这里用来从 localStorage 恢复上次的登录状态（刷新不掉线）。
//   useMemo(() => {...}, [user]) —— 缓存 value 对象，只有 user 变了才重建；
//                              否则每次渲染都生成新对象，会让所有消费组件跟着白渲染。
//   useContext —— useAuth() 底层就是它，取上面 Provider 塞进来的 value。
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as authApi from '@/api/auth'
import {
  clearToken,
  decodeToken,
  getToken,
  setToken,
  getOwnerFlag,
  setOwnerFlag,
  clearOwnerFlag,
  type AuthUser,
} from '@/lib/auth'

interface AuthContextValue {
  user: AuthUser | null
  /** 是否站主（OWNER_USERNAMES 白名单）——非站主前端直接藏发文/工作台入口 */
  owner: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  // 首次渲染时读 localStorage：有 token 就解出用户，等于"上次没退出，继续保持登录"
  const [user, setUser] = useState<AuthUser | null>(() => {
    const token = getToken()
    return token ? decodeToken(token) : null
  })
  const [owner, setOwner] = useState<boolean>(() => getOwnerFlag())

  // token 失效自动登出：client.ts 遇到 401 清 token 后广播 auth:expired，这里把界面状态切回未登录
  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      setOwner(false)
    }
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [])

  // 启动对账：本地 owner 标记可能过期（服务端白名单变更），登录态存在时向服务端刷新一次
  useEffect(() => {
    if (!user) return
    authApi
      .fetchMe()
      .then((d) => {
        setOwnerFlag(!!d.is_owner)
        setOwner(!!d.is_owner)
      })
      .catch(() => {})
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      owner,
      // 登录成功 → 存 token → 解出用户信息放进 state（界面立刻变"已登录"）
      async login(username, password) {
        const d = await authApi.login(username, password)
        setToken(d.token)
        setUser(decodeToken(d.token))
        setOwnerFlag(!!d.is_owner)
        setOwner(!!d.is_owner)
      },
      // 注册成功后顺手登录一次，免得用户再填一遍
      async register(username, password) {
        await authApi.register(username, password)
        const d = await authApi.login(username, password)
        setToken(d.token)
        setUser(decodeToken(d.token))
        setOwnerFlag(!!d.is_owner)
        setOwner(!!d.is_owner)
      },
      // 退出 = 删本地 token + 清空 user（JWT 无状态，服务端没有会话要删）
      logout() {
        clearToken()
        clearOwnerFlag()
        setUser(null)
        setOwner(false)
      },
    }),
    [user, owner],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// 自定义 Hook：把"取这个 Context"包成函数，顺带做报错兜底（没在 Provider 内用会提醒）
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
