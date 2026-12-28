// 【接口】fetch 封装：全站接口的最底层。业务代码都走这里，好处是三件事只写一遍——
//   1) 自动拼 `/api` 前缀（开发期由 Vite 代理转给 3000 的 Express）
//   2) 自动带 `Authorization: Bearer <token>`（登录后所有请求都"随身带票"）
//   3) 错误统一成 ApiError（含状态码 + 后端 message），调用方 catch 就能展示
import { clearOwnerFlag, clearToken, getToken } from '@/lib/auth'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      // 有 token 才带（登录/注册接口本身不需要）；调用方传的 headers 优先级更高
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  })

  // 502/空响应等情况下 res.json() 会抛，吞掉后统一走下面的错误分支
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    // 登录失效（401）：清掉本地登录态并广播，界面自动切回未登录——普通用户不需要知道"退出重登"。
    // 登录/注册接口自身的 401（密码错误等）不算失效，不触发。
    if (res.status === 401 && token && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      clearToken()
      clearOwnerFlag()
      window.dispatchEvent(new Event('auth:expired'))
    }
    // 后端错误响应格式是 { message: '...' }；取不到就拼状态码
    const message = (body as { message?: string } | null)?.message
    throw new ApiError(res.status, message ?? `请求失败（${res.status}）`)
  }
  return body as T
}
