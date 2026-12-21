// 【接口】登录态：登录拿 token 存本地（client.ts 会自动带 Bearer）；JWT payload 解出当前用户。
import Taro from '@tarojs/taro'
import { api } from './client'
import { base64Decode } from '../lib/codec'

export interface CurrentUser {
  id: number
  username: string
}

export async function login(username: string, password: string) {
  const d = await api<{ token: string; is_owner?: boolean }>('/auth/login', {
    method: 'POST',
    data: { username, password },
  })
  Taro.setStorageSync('token', d.token)
  Taro.setStorageSync('is_owner', !!d.is_owner)
  return d
}

// 微信一键登录（静默）：wx.login 拿临时 code → 服务端换 openid 并签发本站 JWT。
// 首次登录自动建号（随机中文名），返回 created=true。
export async function wechatLogin() {
  const { code } = await Taro.login()
  const d = await api<{ token: string; id: number; username: string; created: boolean; is_owner?: boolean }>('/auth/wechat', {
    method: 'POST',
    data: { code },
  })
  Taro.setStorageSync('token', d.token) // 新 token（首次登录带新用户名）
  Taro.setStorageSync('is_owner', !!d.is_owner)
  return d
}

// 改名：返回新 token（JWT 里带用户名），存回本地
export async function rename(username: string) {
  const d = await api<{ token: string; username: string; is_owner?: boolean }>('/auth/me', {
    method: 'PUT',
    data: { username },
  })
  Taro.setStorageSync('token', d.token)
  Taro.setStorageSync('is_owner', !!d.is_owner)
  return d
}

// 读当前账号（has_password 用来区分「首次设密」和「改密要验旧」；is_owner 顺带刷新本地标记）
export async function fetchMe() {
  const d = await api<{ id: number; username: string; has_password: boolean; is_owner?: boolean }>('/auth/me')
  Taro.setStorageSync('is_owner', !!d.is_owner)
  return d
}

// 设置/重置密码：微信登录的号设完密码，网页端就能用「用户名 + 密码」登录。
// 已有密码的号改密需带旧密码（后端按 has_password 校验）。
export async function setPassword(password: string, oldPassword?: string) {
  return api<{ message: string; has_password: boolean }>('/auth/password', {
    method: 'PUT',
    data: oldPassword ? { password, oldPassword } : { password },
  })
}

export function logout() {
  Taro.removeStorageSync('token')
  Taro.removeStorageSync('is_owner')
}

// 是否站主（本地标记，登录/改名/fetchMe 时由后端响应写入）。
// 旧版本登录态没有这个标记 → 见 hasOwnerFlag()，主壳启动时会补拉一次。
export function isOwnerSync(): boolean {
  return Taro.getStorageSync('is_owner') === true
}

// 本地有没有写过 is_owner（storage 缺键返回 ''；写过 false 返回 false）
export function hasOwnerFlag(): boolean {
  return Taro.getStorageSync('is_owner') !== ''
}

// 从 token 里解出当前用户（登录后各页面直接读，不用再查接口）
export function currentUser(): CurrentUser | null {
  const token = Taro.getStorageSync('token')
  if (!token) return null
  try {
    const payload = JSON.parse(base64Decode(token.split('.')[1]))
    // 过期 token 当没登录——否则游客态会残留用户信息（「我的」筛选之类的入口穿帮）
    if (payload.exp && payload.exp * 1000 < Date.now()) return null
    return { id: payload.id, username: payload.username }
  } catch {
    return null
  }
}
