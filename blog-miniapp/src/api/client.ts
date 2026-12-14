// 【接口】Taro 版 fetch 封装：和 blog-web/src/api/client.ts 同一套约定——
//   1) 自动拼 /api 前缀  2) 自动带 Authorization: Bearer <token>  3) 错误统一成 ApiError。
// 差异只有底层：小程序没有 fetch，用 Taro.request。
import Taro from '@tarojs/taro'

// 接口地址候选（按优先级）：手机预览必须用电脑的局域网 IP（手机的 localhost 是手机自己），
// **且手机和电脑必须在同一个局域网**——不在同一网络是"手机永远空白"的头号原因。
// 本机主网卡是 250.113；其余候选作保险（换网络/多网卡时自动切换，通哪个用哪个并记住）。
// 正式发布前换成 HTTPS + 备案域名（见 ROADMAP 部署清单）。
const BASE_CANDIDATES = [
  'http://192.168.250.113:3000/api',
  'http://192.168.91.153:3000/api',
  'http://localhost:3000/api',
]

// 上次连通的地址缓存在本地；没有就从第一个候选开始
let activeBase: string = Taro.getStorageSync('apiBase') || BASE_CANDIDATES[0]

export function apiHost(): string {
  return activeBase.replace(/^http:\/\//, '').replace(/\/api$/, '')
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

// 用指定地址发一次请求；网络层失败抛错（HTTP 状态码错误不抛，由外面处理）
async function requestOnce<T>(base: string, path: string, init?: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; data?: unknown }): Promise<T> {
  const token = Taro.getStorageSync('token')
  let res
  try {
    res = await Taro.request({
      url: `${base}${path}`,
      method: init?.method ?? 'GET',
      data: init?.data,
      header: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
  } catch (err) {
    const errMsg = (err as { errMsg?: string })?.errMsg ?? '网络异常'
    throw new ApiError(-1, errMsg)
  }

  const body = res.data as { message?: string } | T
  if (res.statusCode < 200 || res.statusCode >= 300) {
    const message = (body as { message?: string })?.message ?? `请求失败（${res.statusCode}）`
    throw new ApiError(res.statusCode, message)
  }
  return body as T
}

export async function api<T>(path: string, init?: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; data?: unknown }): Promise<T> {
  // 先用当前地址；连不通（网络层错误 status=-1）就逐个换候选，通哪个用哪个并记住
  const order = [activeBase, ...BASE_CANDIDATES.filter((b) => b !== activeBase)]
  let lastErr: unknown
  for (const base of order) {
    try {
      const data = await requestOnce<T>(base, path, init)
      if (base !== activeBase) {
        activeBase = base
        Taro.setStorageSync('apiBase', base)
      }
      return data
    } catch (err) {
      lastErr = err
      if (err instanceof ApiError && err.status !== -1) throw err // 服务端报错（401/404…）：换地址没意义
    }
  }
  throw lastErr
}
