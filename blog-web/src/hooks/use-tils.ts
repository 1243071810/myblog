// 【Hook】TIL 取数：useTils（列表 + 标签筛选）、useTilHeatmap（热力图）。
// 用法和 use-posts.ts 一致：queryKey 里放筛选条件，条件一变就重新取数、各自缓存。
import { useQuery } from '@tanstack/react-query'
import { fetchTilHeatmap, fetchTils } from '@/api/tils'

export function useTils(page = 1, size = 20, tag?: string) {
  return useQuery({
    queryKey: ['tils', { page, size, tag: tag ?? null }],
    queryFn: () => fetchTils(page, size, tag),
  })
}

// 热力图变化慢，staleTime 给 5 分钟——期间切页面回来直接用缓存，不重新请求
export function useTilHeatmap() {
  return useQuery({
    queryKey: ['til-heatmap'],
    queryFn: fetchTilHeatmap,
    staleTime: 5 * 60 * 1000,
  })
}
