// 【Hook】目录类取数：useSeries（系列）/ useProjects（项目）/ useTags（标签）/ useSearch（搜索）。
// 这些数据变动都不频繁，统一给 5 分钟缓存（staleTime），切页面来回不会反复打接口。
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchProjects, fetchSearch, fetchSeries, fetchTags } from '@/api/catalog'

const FIVE_MIN = 5 * 60 * 1000

export function useSeries() {
  return useQuery({ queryKey: ['series'], queryFn: fetchSeries, staleTime: FIVE_MIN })
}

export function useProjects() {
  return useQuery({ queryKey: ['projects'], queryFn: fetchProjects, staleTime: FIVE_MIN })
}

export function useTags() {
  return useQuery({ queryKey: ['tags'], queryFn: fetchTags, staleTime: FIVE_MIN })
}

// 搜索：q 为空不发请求；输入变化时保留上一次结果（placeholderData=keepPreviousData），
// 避免每次敲键都闪一下骨架屏。
export function useSearch(q: string, type?: 'post' | 'til') {
  return useQuery({
    queryKey: ['search', { q, type: type ?? null }],
    queryFn: () => fetchSearch(q, type),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
    staleTime: FIVE_MIN,
  })
}
