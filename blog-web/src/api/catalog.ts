// 【接口】系列 / 项目 / 标签 / 搜索 / 站主资料 只读接口（写操作在后台管理，暂不开放前端入口）。
import { api } from './client'
import type { Project, SearchResponse, Series, SiteInfo, TagItem } from './types'

export function fetchSite() {
  return api<SiteInfo>('/site')
}

export function updateSite(input: Partial<SiteInfo>) {
  return api<SiteInfo>('/site', { method: 'PUT', body: JSON.stringify(input) })
}

export function fetchSeries() {
  return api<{ list: Series[] }>('/series')
}

export function fetchSeriesOne(id: number) {
  return api<Series>(`/series/${id}`)
}

export function fetchProjects() {
  return api<{ list: Project[] }>('/projects')
}

export function fetchTags() {
  return api<{ list: TagItem[] }>('/tags')
}

// 全文搜索。type: 'post' | 'til' | undefined（undefined = 全部类型）
export function fetchSearch(q: string, type?: 'post' | 'til') {
  const params = new URLSearchParams({ q })
  if (type) params.set('type', type)
  return api<SearchResponse>(`/search?${params}`)
}
