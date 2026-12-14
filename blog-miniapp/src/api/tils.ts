// 【接口】TIL（短笔记）：列表（拿总数）、详情（弹层全文用）、发布。
import { api } from './client'
import type { Til, TilListResponse } from './types'

export function fetchTils(page = 1, size = 1) {
  return api<TilListResponse>(`/til?page=${page}&size=${size}`)
}

export function fetchTil(id: number) {
  return api<Til>(`/til/${id}`)
}

export function createTil(input: { title: string; content: string; tags?: string[]; source_url?: string }) {
  return api<{ id: number }>('/til', { method: 'POST', data: input })
}
