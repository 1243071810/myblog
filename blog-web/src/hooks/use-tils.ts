// 【Hook】TIL 取数：useTils（列表 + 标签筛选）、useTilHeatmap（热力图）、useMyTils（我的）/ useTil（详情）。
// 用法和 use-posts.ts 一致：queryKey 里放筛选条件，条件一变就重新取数、各自缓存。
import { useQuery } from '@tanstack/react-query'
import { fetchMyTils, fetchMyTilLikes, fetchTil, fetchTilHeatmap, fetchTils } from '@/api/tils'

export function useTils(page = 1, size = 20, tag?: string, mine = false) {
  return useQuery({
    queryKey: ['tils', { page, size, tag: tag ?? null, mine }],
    queryFn: () => fetchTils(page, size, tag, mine),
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

// 我的 TIL（管理页用）。需要登录：client.ts 自动带 Bearer
export function useMyTils() {
  return useQuery({
    queryKey: ['my-tils'],
    queryFn: fetchMyTils,
  })
}

// 我赞过的 TIL（登录后）
export function useMyTilLikes() {
  return useQuery({
    queryKey: ['my-til-likes'],
    queryFn: fetchMyTilLikes,
  })
}

// TIL 详情（编辑回填用）。id ≤ 0 不发请求
export function useTil(id: number) {
  return useQuery({
    queryKey: ['til', id],
    queryFn: () => fetchTil(id),
    enabled: Number.isFinite(id) && id > 0,
  })
}
