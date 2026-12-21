// 【工具】token 存取 + JWT 解码。
//
// JWT 是三段 Base64 用点拼起来的：header.payload.signature。
// 第二段 payload 只是 Base64 编码（不是加密！），前端就能解出 {id, username, exp}。
// 签名防篡改，所以不用担心用户改 payload——验签时后端会发现。
export interface AuthUser {
  id: number
  username: string
}

const TOKEN_KEY = 'token'
const OWNER_KEY = 'is_owner'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

// 站主标记：登录/fetchMe 时由后端响应写入（白名单 OWNER_USERNAMES）。
// 标记可能过期（服务端名单变更），AuthProvider 启动时会 fetchMe 对账刷新。
export function getOwnerFlag(): boolean {
  return localStorage.getItem(OWNER_KEY) === '1'
}

export function setOwnerFlag(v: boolean) {
  localStorage.setItem(OWNER_KEY, v ? '1' : '0')
}

export function clearOwnerFlag() {
  localStorage.removeItem(OWNER_KEY)
}

// 解出 payload 里的用户信息；token 坏了/格式不对返回 null（调用方按未登录处理）
export function decodeToken(token: string): AuthUser | null {
  try {
    const payload = token.split('.')[1]
    // base64url → base64（JWT 用的是 URL 安全的 Base64 变体，要先还原）
    const bin = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    // atob 只还原出字节（Latin-1 字符串），payload 是 UTF-8——直接 parse 中文用户名会变乱码，先按 UTF-8 解码
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const data = JSON.parse(new TextDecoder('utf-8').decode(bytes)) as { id?: number; username?: string; exp?: number }
    if (typeof data.id === 'number' && typeof data.username === 'string') {
      // 过期 token 当没登录——否则游客态会残留用户信息（「我的」筛选之类的入口穿帮）
      if (data.exp && data.exp * 1000 < Date.now()) return null
      return { id: data.id, username: data.username }
    }
    return null
  } catch {
    return null
  }
}
