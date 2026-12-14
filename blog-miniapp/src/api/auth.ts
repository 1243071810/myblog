// 【接口】登录态：登录拿 token 存本地（client.ts 会自动带 Bearer）；JWT payload 解出当前用户。
import Taro from '@tarojs/taro'
import { api } from './client'
import { base64Decode } from '../lib/codec'

export interface CurrentUser {
  id: number
  username: string
}

export async function login(username: string, password: string) {
  const d = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    data: { username, password },
  })
  Taro.setStorageSync('token', d.token)
  return d
}

export function logout() {
  Taro.removeStorageSync('token')
}

// 从 token 里解出当前用户（登录后各页面直接读，不用再查接口）
export function currentUser(): CurrentUser | null {
  const token = Taro.getStorageSync('token')
  if (!token) return null
  try {
    const payload = JSON.parse(base64Decode(token.split('.')[1]))
    return { id: payload.id, username: payload.username }
  } catch {
    return null
  }
}
