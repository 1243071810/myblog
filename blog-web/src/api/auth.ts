// 【接口】账号接口：login（返回 token）、register。用户信息从 JWT 解出，不单独存。
import { api } from './client'

export function login(username: string, password: string) {
  return api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function register(username: string, password: string) {
  return api<{ id: number; username: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}
