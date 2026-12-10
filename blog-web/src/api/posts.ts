// 【接口】文章接口：fetchPosts（列表分页）、fetchPost（详情）。业务层用 hooks/use-posts.ts 调它们。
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
