// 【工具】token 存取 + JWT 解码：localStorage 持久化，供 client.ts 带 Bearer、AuthContext 恢复登录态。
export interface AuthUser {
  id: number
  username: string
}

const TOKEN_KEY = 'token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function decodeToken(token: string): AuthUser | null {
  try {
    const payload = token.split('.')[1]
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const data = JSON.parse(json) as { id?: number; username?: string }
    if (typeof data.id === 'number' && typeof data.username === 'string') {
      return { id: data.id, username: data.username }
    }
    return null
  } catch {
    return null
  }
}
