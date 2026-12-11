// 【接口】fetch 封装：自动拼 /api 前缀、自动带 Bearer token、统一错误对象 ApiError（状态码 + 后端 message）。全站接口的最底层。
import { getToken } from '@/lib/auth'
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
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  })

  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const message = (body as { message?: string } | null)?.message
    throw new ApiError(res.status, message ?? `请求失败（${res.status}）`)
  }
  return body as T
}
