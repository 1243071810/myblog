// 【接口】站主资料：公开读 GET /site，登录后改 PUT /site（小程序设置页编辑，web 端渲染同源）。
import { api } from './client'
import type { SiteInfo } from './types'

export function fetchSite() {
  return api<SiteInfo>('/site')
}

export function updateSite(input: Partial<SiteInfo>) {
  return api<SiteInfo>('/site', { method: 'PUT', data: input })
}
