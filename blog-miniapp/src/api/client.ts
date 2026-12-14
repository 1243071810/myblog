// 【接口】Taro 版 fetch 封装：和 blog-web/src/api/client.ts 同一套约定——
//   1) 自动拼 /api 前缀  2) 自动带 Authorization: Bearer <token>  3) 错误统一成 ApiError。
// 差异只有底层：小程序没有 fetch，用 Taro.request。
import Taro from '@tarojs/taro'

// 开发期指向本机后端（微信开发者工具勾选「不校验合法域名」即可）；
// 正式发布前换成 HTTPS + 备案域名（见 ROADMAP 部署清单）
const BASE_URL = 'http://localhost:3000/api'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export async function api<T>(path: string, init?: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; data?: unknown }): Promise<T> {
  const token = Taro.getStorageSync('token')
  const res = await Taro.request({
    url: `${BASE_URL}${path}`,
    method: init?.method ?? 'GET',
    data: init?.data,
    header: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })

  const body = res.data as { message?: string } | T
  if (res.statusCode < 200 || res.statusCode >= 300) {
    const message = (body as { message?: string })?.message ?? `请求失败（${res.statusCode}）`
    throw new ApiError(res.statusCode, message)
  }
  return body as T
}
