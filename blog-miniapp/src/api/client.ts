// 【接口】Taro 版 fetch 封装：和 blog-web/src/api/client.ts 同一套约定——
//   1) 自动拼 /api 前缀  2) 自动带 Authorization: Bearer <token>  3) 错误统一成 ApiError。
// 差异只有底层：小程序没有 fetch，用 Taro.request。
import Taro from '@tarojs/taro'

// 接口地址：
//   电脑模拟器 → localhost 就行；**手机预览必须用电脑的局域网 IP**（手机的 localhost 是手机自己）。
//   实测：手机在 192.168.91.x 网段，走 192.168.91.153 通；192.168.250.113 那块网卡手机够不着。
//   换网络后用 ipconfig 重新看，改这里（哪个 IP 手机浏览器能打开 /api/posts 就填哪个）。
//   正式发布前换成 HTTPS + 备案域名（见 ROADMAP 部署清单）
const BASE_URL = 'http://192.168.91.153:3000/api'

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
    // 网络层失败（域名白名单/连不通等）——errMsg 是微信给的原因，透传出去让页面能显示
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
