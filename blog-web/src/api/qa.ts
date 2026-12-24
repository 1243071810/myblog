// 【接口】题库：fetchQaSets（题集列表）、fetchQaSet（题集详情，含面试卡列表）。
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
