// 【Hook】AI 问答取数：useAiSuggest（文章尾「读完可以问」的预设问题）。
// 双层缓存：前端 TanStack（会话内秒显）+ 后端 posts.ai_questions（跨会话/跨端秒回）。
// 显示只读缓存；请求永远只在用户点击时发生（enabled 绑开关）。
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAiSuggest } from '@/api/ai'

export function useAiSuggest(postId: number, enabled: boolean) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: ['ai-suggest', postId],
    queryFn: () => {
      // 本地已有结果还来发请求 = 用户点了「换一批」→ 让后端强制重新生成；
      // 否则让后端先查库缓存（有就秒回零 token，没有才现场生成）
      const cached = queryClient.getQueryData(['ai-suggest', postId])
      return fetchAiSuggest(postId, !!cached)
    },
    enabled: enabled && Number.isFinite(postId) && postId > 0,
    staleTime: Infinity,
    retry: false,
  })
}
