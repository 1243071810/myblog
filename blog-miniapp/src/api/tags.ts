// 【接口】标签：全部标签（发布页点选用）。
import { api } from './client'
import type { TagItem } from './types'

export function fetchTags() {
  return api<{ list: TagItem[] }>('/tags')
}
