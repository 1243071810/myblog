// 【接口】题库（面试卡速查）：题集列表 + 题集详情。和 web 端 /qa 共用 /api/qa。
import { api } from './client'

export interface QaSet {
  id: number
  title: string
  intro: string | null
  category: string | null
  sort: number
  created_at: string
  item_count?: number
}

export interface QaItem {
  id: number
  question: string
  answer: string | null
  example: string | null
  followups: string[]
  sort: number
}

export interface QaSetDetail extends QaSet {
  items: QaItem[]
}

export function fetchQaSets() {
  return api<{ list: QaSet[] }>('/qa')
}

export function fetchQaSet(id: number) {
  return api<QaSetDetail>(`/qa/${id}`)
}
