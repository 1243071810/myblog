// 【Hook】TanStack Query 封装：usePosts（列表分页）/ usePost（详情）——加载态、缓存、错误态全自动。
import { useQuery } from '@tanstack/react-query'
import { fetchPost, fetchPosts } from '@/api/posts'

export function usePosts(page = 1, size = 10) {
  return useQuery({
    queryKey: ['posts', { page, size }],
    queryFn: () => fetchPosts(page, size),
  })
}

export function usePost(id: number) {
  return useQuery({
    queryKey: ['post', id],
    queryFn: () => fetchPost(id),
  })
}
