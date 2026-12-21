// 【接口】Taro 版 fetch 封装：和 blog-web/src/api/client.ts 同一套约定——
//   1) 自动拼 /api 前缀  2) 自动带 Authorization: Bearer <token>  3) 错误统一成 ApiError。
// 差异只有底层：小程序没有 fetch，用 Taro.request。
import Taro from '@tarojs/taro'

// 接口地址：构建时由 API_BASE 环境变量注入（config/index.ts defineConstants）——
// 开发/体验版默认局域网 IP；正式发布构建传 API_BASE=https://备案域名/api（见 docs/LAUNCH.md B5）
const BASE_URL = process.env.API_BASE || 'http://192.168.250.113:3000/api'

// 首页自检行显示用
export function apiHost(): string {
  return BASE_URL.replace(/^http:\/\//, '').replace(/\/api$/, '')
}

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
  let res
  try {
    res = await Taro.request({
      url: `${BASE_URL}${path}`,
      method: init?.method ?? 'GET',
      data: init?.data,
      header: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
  } catch (err) {
    // 网络层失败（连不通等）——errMsg 是微信给的原因，透传出去让页面能显示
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
