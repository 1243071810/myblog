// 【接口】文章接口（小程序端）：列表分页 + 分类筛选、详情。
import { api } from './client'
import type { Post, PostListResponse } from './types'

export function fetchPosts(page = 1, size = 10, category?: string) {
  const q = new URLSearchParams({ page: String(page), size: String(size) })
  if (category) q.set('category', category)
  return api<PostListResponse>(`/posts?${q}`)
}

export function fetchPost(id: number) {
  return api<Post>(`/posts/${id}`)
}

export function createPost(input: {
  title: string
  content: string
  category?: string | null
  tags?: string[]
  status?: 'draft' | 'published'
}) {
  return api<{ id: number }>('/posts', { method: 'POST', data: input })
}
