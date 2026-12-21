// 【接口】账号接口：login（返回 token + is_owner）、register、fetchMe（读当前账号）。
import { api } from './client'

export function login(username: string, password: string) {
  return api<{ token: string; is_owner?: boolean }>('/auth/login', {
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

export function fetchMe() {
  return api<{ id: number; username: string; has_password: boolean; is_owner?: boolean }>('/auth/me')
}
