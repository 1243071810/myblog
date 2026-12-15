// 【接口】AI 问答：askStream 是 BYOK 两段式——
//   ① GET /api/ai/context 向本站要 RAG 资料（公开内容，不碰 key）
//   ② 用**用户自己的 key** 直连模型服务商流式取回答（key 只存本机，不经过本站）
// 另有 fetchAiSuggest：「读完可以问」的出题（服务端按篇缓存，不需要模型 key）。
import { api } from './client'
import { getLlmConfig, llmStream, type LlmMessage } from './llm'
import type { AiSource } from './types'

export type { AiSource }
export type { LlmMessage }

export interface AskHandlers {
  onSources: (sources: AiSource[]) => void
  onToken: (text: string) => void
  onDone: () => void
  onError: (message: string) => void
}

// 文章尾「读完可以问」：按文章内容出 3 个预设问题（后端按篇缓存，force=1 换一批）。
// cachedOnly=true 只读缓存绝不生成（零 token）——没配 key 的用户只给看烧过的题。
export function fetchAiSuggest(postId: number, force = false, cachedOnly = false) {
  return api<{ questions: string[]; error?: string }>(
    `/ai/suggest?post_id=${postId}${force ? '&force=1' : ''}${cachedOnly ? '&cached=1' : ''}`,
  )
}

// 流式问答。返回中断函数（页面卸载/用户点停止时调用）。
export function askStream(question: string, postId: number | undefined, handlers: AskHandlers): () => void {
  const cfg = getLlmConfig()
  if (!cfg) {
    handlers.onError('请先配置 API Key')
    return () => {}
  }

  let abortF: null | (() => void) = null
  let cancelled = false

  // ① 检索资料（本站，快）
  api<{ sources: AiSource[]; messages: LlmMessage[] }>(
    `/ai/context?q=${encodeURIComponent(question)}${postId ? `&post_id=${postId}` : ''}`,
  )
    .then((ctx) => {
      if (cancelled) return
      handlers.onSources(ctx.sources)
      // ② 直连模型流式（用户自己的 key，全程不过本站）
      abortF = llmStream(cfg, ctx.messages, handlers)
    })
    .catch((e) => {
      if (!cancelled) handlers.onError((e as Error)?.message || '检索失败')
    })

  return () => {
    cancelled = true
    abortF?.()
  }
}
