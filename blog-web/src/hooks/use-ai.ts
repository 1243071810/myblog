// 【Hook】AI 问答取数：useAiSuggest（文章尾「读完可以问」的预设问题）。
// 问题按文章内容生成（后端小模型出题），staleTime 给 Infinity——同一篇文章不用反复生成。
import { useQuery } from '@tanstack/react-query'
import { fetchAiSuggest } from '@/api/ai'

export function useAiSuggest(postId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['ai-suggest', postId],
    queryFn: () => fetchAiSuggest(postId),
    enabled: enabled && Number.isFinite(postId) && postId > 0,
    staleTime: Infinity,
    retry: false,
  })
}
