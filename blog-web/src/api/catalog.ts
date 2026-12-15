// 【接口】系列 / 项目 / 标签 / 搜索 / 个人资料 只读接口（写操作见 updateProfile 等）。
import { api } from './client'
import type { Project, SearchResponse, Series, TagItem, UserProfile } from './types'

export function fetchProfile() {
  return api<UserProfile>('/profile')
}

export function updateProfile(input: Partial<UserProfile>) {
  return api<UserProfile>('/profile', { method: 'PUT', body: JSON.stringify(input) })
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
