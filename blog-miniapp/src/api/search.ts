// 【接口】全文搜索（FTS5 + 短词 LIKE 兜底）：GET /api/search?q=&type=
import { api } from './client'
import type { SearchResponse } from './types'

export function search(q: string, type?: 'post' | 'til') {
  const qs = new URLSearchParams({ q })
  if (type) qs.set('type', type)
  return api<SearchResponse>(`/search?${qs}`)
}
