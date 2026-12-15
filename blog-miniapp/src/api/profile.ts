// 【接口】个人资料（按用户隔离）：登录后读写自己的（GET/PUT /profile），互不覆盖；名字=用户名。
import { api } from './client'
import type { UserProfile } from './types'

export function fetchProfile() {
  return api<UserProfile>('/profile')
}

export function updateProfile(input: Partial<UserProfile>) {
  return api<UserProfile>('/profile', { method: 'PUT', data: input })
}
