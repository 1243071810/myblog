import { api } from './client'
import type { Post, PostListResponse } from './types'

//列表分页
export function fetchPosts(page = 1, size = 10) {
  return api<PostListResponse>(`/posts?page=${page}&size=${size}`)
}
//详情
export function fetchPost(id: number) {
  return api<Post>(`/posts/${id}`)
}
