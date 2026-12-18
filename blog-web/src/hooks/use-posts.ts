// 【Hook】TanStack Query 封装：usePosts（列表分页）/ usePost（详情）/ useMyPosts（我的）。
//
// 为什么用 useQuery 而不是手写 useEffect + fetch：
//   一行拿到 { data, isPending, isError, error } 四种状态，缓存/竞态/重试它全管。
//
// 两个核心参数：
//   queryKey —— 缓存的"钥匙"（数组）。相同 key 的请求共用一份缓存：
//                ['posts', {page:1,size:5}] 和 ['posts', {page:2,size:5}] 是两份独立缓存，
//                翻页回来时旧页直接命中缓存（秒开，不重新请求）。
//   queryFn  —— 真正取数的函数，必须返回 Promise（我们的 api() 就是）。
//
// 组件里怎么用（以首页为例）：
//   const { data, isPending, isError, error } = usePosts(page, 5)
//   isPending → 显示骨架屏；isError → 显示 error.message；data → 渲染列表。
//   注意：这三个状态互斥地描述"同一个请求"的生命周期，不用自己写 if-else 维护。
import { useQuery } from '@tanstack/react-query'
import { fetchMyPosts, fetchMyFavorites, fetchMyLikes, fetchPost, fetchPosts } from '@/api/posts'

// 文章列表（分页 + 可选分类/标签/「我的」筛选）。任一参数变 → queryKey 变 → 自动发新请求 + 各自缓存
export function usePosts(page = 1, size = 10, category?: string, tag?: string, mine = false) {
  return useQuery({
    queryKey: ['posts', { page, size, category: category ?? null, tag: tag ?? null, mine }],
    queryFn: () => fetchPosts(page, size, category, tag, mine),
    // 文章会从小程序发布 / 后台改，别缓存太久
    staleTime: 10 * 1000,
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',
  })
}

// 文章详情。enabled 是"要不要执行请求"的开关：
//   编辑页没带 id 时传 0，id > 0 为假 → 不发请求（而不是发出去等 404）
export function usePost(id: number) {
  return useQuery({
    queryKey: ['post', id],
    queryFn: () => fetchPost(id),
    enabled: Number.isFinite(id) && id > 0,
  })
}

// 我的文章（含草稿）。需要登录：client.ts 会自动带上 Bearer token
export function useMyPosts() {
  return useQuery({
    queryKey: ['my-posts'],
    queryFn: fetchMyPosts,
    staleTime: 10 * 1000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  })
}

// 我的收藏（登录后）
export function useMyFavorites() {
  return useQuery({
    queryKey: ['my-favorites'],
    queryFn: fetchMyFavorites,
  })
}

// 我的点赞（登录后，和收藏对称）
export function useMyLikes() {
  return useQuery({
    queryKey: ['my-likes'],
    queryFn: fetchMyLikes,
  })
}
