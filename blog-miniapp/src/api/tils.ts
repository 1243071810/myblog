// 【接口】TIL（短笔记）：列表（拿总数）、详情（弹层全文用）、发布。
import { api } from './client'
import type { Til, TilListResponse } from './types'

export function fetchTils(page = 1, size = 1, tag?: string, mine = false) {
  const q = new URLSearchParams({ page: String(page), size: String(size) })
  if (tag) q.set('tag', tag)
  if (mine) q.set('mine', '1')
  return api<TilListResponse>(`/til?${q}`)
}

export function fetchTil(id: number) {
  return api<Til>(`/til/${id}`)
}

export function createTil(input: { title: string; content: string; tags?: string[]; source_url?: string }) {
  return api<{ id: number }>('/til', { method: 'POST', data: input })
}

// 我的 TIL（需登录）：管理页列表用（含 content，改的时候直接能填）
export function fetchMyTils() {
  return api<{ list: Til[] }>('/til/mine')
}

export function updateTil(id: number, input: Partial<Parameters<typeof createTil>[0]>) {
  return api<{ message: string }>(`/til/${id}`, { method: 'PUT', data: input })
}

export function deleteTil(id: number) {
  return api<{ message: string }>(`/til/${id}`, { method: 'DELETE' })
}

// 点赞开关（已赞则取消）。TIL 只赞不藏
export function toggleTilLike(id: number) {
  return api<{ liked: boolean; likes: number }>(`/til/${id}/like`, { method: 'POST' })
}

// 我赞过的 TIL（登录后）
export function fetchMyTilLikes() {
  return api<{ list: Til[] }>('/til/likes/mine')
}
