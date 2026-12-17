// 【接口】文章接口（小程序端）：列表分页 + 分类筛选、详情。
import { api } from './client'
import type { Post, PostListItem, PostListResponse } from './types'

export function fetchPosts(page = 1, size = 10, category?: string, mine = false, tag?: string) {
  const q = new URLSearchParams({ page: String(page), size: String(size) })
  if (category) q.set('category', category)
  if (mine) q.set('mine', '1')
  if (tag) q.set('tag', tag)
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

// 我的文章（含草稿，需登录）：管理页列表用
export interface MyPostItem {
  id: number
  title: string
  summary: string | null
  status: string
  reading_minutes: number | null
  created_at: string
  updated_at: string
  /** Agent 产稿带的 run_id（阶段⑥幂等键） */
  agent_run_id: string | null
}

export function fetchMyPosts() {
  return api<{ list: MyPostItem[] }>('/posts/mine')
}

/** 发布草稿（本人）；已发布的会 400 */
export function publishPost(id: number) {
  return api<{ message: string; id: number; title: string; status: string }>(`/posts/${id}/publish`, {
    method: 'POST',
    data: {},
  })
}

// 改文章：字段没传就沿用旧值（后端语义），只传要改的即可
export function updatePost(id: number, input: Partial<Parameters<typeof createPost>[0]>) {
  return api<{ message: string }>(`/posts/${id}`, { method: 'PUT', data: input })
}

export function deletePost(id: number) {
  return api<{ message: string }>(`/posts/${id}`, { method: 'DELETE' })
}

// 点赞/收藏开关（已赞则取消）；我的收藏列表
export function toggleLike(id: number) {
  return api<{ liked: boolean; likes: number }>(`/posts/${id}/like`, { method: 'POST' })
}

export function toggleFavorite(id: number) {
  return api<{ favorited: boolean; favorites: number }>(`/posts/${id}/favorite`, { method: 'POST' })
}

export function fetchMyFavorites() {
  return api<{ list: PostListItem[] }>('/posts/favorites/mine')
}

// 我的点赞（登录后，和收藏对称）
export function fetchMyLikes() {
  return api<{ list: PostListItem[] }>('/posts/likes/mine')
}
