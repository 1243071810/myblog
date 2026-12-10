// 【接口】fetch 封装：自动拼 /api 前缀、统一错误对象 ApiError（状态码 + 后端 message）。全站接口的最底层。
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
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
