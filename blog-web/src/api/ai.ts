// 【接口】AI 问答：askAI 是 BYOK 两段式——
//   ① GET /api/ai/context 向本站要 RAG 资料（公开内容，不碰 key）
//   ② 用**用户自己的 key** 直连模型服务商流式取回答（key 只存本机，不经过本站）
// 另有 fetchAiSuggest：「读完可以问」的出题（服务端按篇缓存，不需要模型 key）。
import { api } from './client'
import { getLlmConfig, llmChatStream, type LlmMessage } from './llm'
import type { AiSource } from './types'

export type { AiSource }
export type { LlmMessage }

// 文章尾「读完可以问」：按文章内容生成 3 个预设问题（需登录）。
// 后端按篇缓存（posts.ai_questions）：出过一次的文章再来秒回；force=true（换一批）强制重新生成。
// cachedOnly=true 只读缓存绝不生成（零 token）——没配 key 的用户只给看烧过的题。
// 失败时 questions 为空数组 + error 文案（前端按钮可重试，不兜底废话问题）
export function fetchAiSuggest(postId: number, force = false, cachedOnly = false) {
  return api<{ questions: string[]; error?: string }>(
    `/ai/suggest?post_id=${postId}${force ? '&force=1' : ''}${cachedOnly ? '&cached=1' : ''}`,
  )
}

export interface AskHandlers {
  /** 检索到的引用来源（先到，立刻渲染来源卡片） */
  onSources: (sources: AiSource[]) => void
  /** 回答增量文本（每到一小段调一次，拼起来就是全文） */
  onToken: (text: string) => void
  onDone: () => void
  onError: (message: string) => void
}

export async function askAI(
  question: string,
  postId: number | undefined,
  handlers: AskHandlers,
  signal: AbortSignal,
): Promise<void> {
  const cfg = getLlmConfig()
  if (!cfg) {
    handlers.onError('请先配置 API Key')
    return
  }

  // ① 检索资料（本站，快）
  const ctx = await api<{ sources: AiSource[]; messages: LlmMessage[] }>(
    `/ai/context?q=${encodeURIComponent(question)}${postId ? `&post_id=${postId}` : ''}`,
  )
  handlers.onSources(ctx.sources)

  // ② 直连模型流式（用户自己的 key，全程不过本站）
  for await (const text of llmChatStream(ctx.messages, cfg, signal)) {
    handlers.onToken(text)
  }
  handlers.onDone()
}
