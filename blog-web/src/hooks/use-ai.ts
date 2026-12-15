// 【Hook】AI 问答取数：useAiSuggest（文章尾「读完可以问」的预设问题）。
// 这个 hook **只读缓存**（cached=1，零 token）：打开页面免费拉已生成过的题来显示。
// 生成新题是显式动作（点按钮 + 配了 key 才允许），走 fetchAiSuggest 直调，不经过这里。
import { useQuery } from '@tanstack/react-query'
import { fetchAiSuggest } from '@/api/ai'

export function useAiSuggest(postId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['ai-suggest', postId],
    queryFn: () => fetchAiSuggest(postId, false, true),
    enabled: enabled && Number.isFinite(postId) && postId > 0,
    staleTime: Infinity,
    retry: false,
  })
}
