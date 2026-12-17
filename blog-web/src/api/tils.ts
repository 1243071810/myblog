// 【接口】TIL（短笔记）接口：列表（可按标签筛）、热力图、我的、详情、增改删。
import { api } from './client'
import type { Til, TilHeatmap, TilListResponse } from './types'

// 列表分页 + 标签筛选（tag 不传 = 全部）
export function fetchTils(page = 1, size = 20, tag?: string, mine = false) {
  const q = new URLSearchParams({ page: String(page), size: String(size) })
  if (tag) q.set('tag', tag)
  if (mine) q.set('mine', '1')
  return api<TilListResponse>(`/til?${q}`)
}

// 连续记录热力图：{ days: { '2026-12-08': 2, ... } }
export function fetchTilHeatmap() {
  return api<TilHeatmap>('/til/heatmap')
}

export interface MyTilItem {
  id: number
  title: string
  content: string
  source_url: string | null
  created_at: string
  tags: string[]
}

// 我的 TIL（登录后，管理页用）
export function fetchMyTils() {
  return api<{ list: MyTilItem[] }>('/til/mine')
}

export function fetchTil(id: number) {
  return api<Til>(`/til/${id}`)
}

export interface CreateTilInput {
  title: string
  content: string
  source_url?: string
  tags?: string[]
}

export function createTil(input: CreateTilInput) {
  return api<{ id: number }>('/til', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateTil(id: number, input: CreateTilInput) {
  return api<{ message: string }>(`/til/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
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
