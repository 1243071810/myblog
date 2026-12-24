// 【接口】文章接口：fetchPosts（列表分页）、fetchPost（详情）。业务层用 hooks/use-posts.ts 调它们。
import { api } from './client'
import type { Post, PostListItem, PostListResponse } from './types'

//列表分页（category/tag/mine 可选：按分类、标签或「我的」筛选）
export function fetchPosts(page = 1, size = 10, category?: string, tag?: string, mine = false) {
  const q = new URLSearchParams({ page: String(page), size: String(size) })
  if (category) q.set('category', category)
  if (tag) q.set('tag', tag)
  if (mine) q.set('mine', '1')
  return api<PostListResponse>(`/posts?${q}`)
}
//详情
export function fetchPost(id: number) {
  return api<Post>(`/posts/${id}`)
}

export interface CreatePostInput {
  title: string
  content: string
  summary?: string
  status?: 'draft' | 'published'
  category?: string | null
  tags?: string[]
  series_id?: number | null
  series_order?: number | null
  series_role?: 'main' | 'extra' | null
}

export function createPost(input: CreatePostInput) {
  return api<{ id: number }>('/posts', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updatePost(id: number, input: CreatePostInput) {
  return api<{ message: string }>(`/posts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deletePost(id: number) {
  return api<{ message: string }>(`/posts/${id}`, { method: 'DELETE' })
}

// 一键发布草稿（后端站主白名单校验，非站主 403）
export function publishPost(id: number) {
  return api<{ message: string; id: number; title: string }>(`/posts/${id}/publish`, { method: 'POST' })
}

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
