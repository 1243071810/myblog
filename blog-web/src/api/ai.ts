// 【接口】AI 问答：askAI 调 POST /api/ai/ask 流式接口（SSE）。
//
// 为什么不走 client.ts 的 api()：那个把响应当一次性 JSON 读；SSE 是"一段段到货"的
// ReadableStream，要自己拆 data: 事件行，每到一拍就回调 onToken，前端才能做打字机效果。
// （设计稿原话：EventSource 只支持 GET，带不了 Authorization 头，所以用 fetch + ReadableStream）
import { getToken } from '@/lib/auth'
import { api } from './client'

export interface AiSource {
  n: number
  kind: 'post' | 'til'
  id: number
  title: string
  excerpt: string
}

export interface AskHandlers {
  /** 检索到的引用来源（先到，立刻渲染来源卡片） */
  onSources: (sources: AiSource[], meta: { mock: boolean }) => void
  /** 回答增量文本（每到一小段调一次，拼起来就是全文） */
  onToken: (text: string) => void
  onDone: () => void
  onError: (message: string) => void
}

// 文章尾「读完可以问」：按文章内容生成 3 个预设问题（需登录）。
// 后端按篇缓存（posts.ai_questions）：出过一次的文章再来秒回；force=true（换一批）强制重新生成。
// 失败时 questions 为空数组 + error 文案（前端按钮可重试，不兜底废话问题）
export function fetchAiSuggest(postId: number, force = false) {
  return api<{ questions: string[]; error?: string }>(
    `/ai/suggest?post_id=${postId}${force ? '&force=1' : ''}`,
  )
}

export async function askAI(
  question: string,
  postId: number | undefined,
  handlers: AskHandlers,
  signal: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/ai/ask', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // 需要登录：client.ts 同款 Bearer 头
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: JSON.stringify({ question, post_id: postId }),
    signal,
  })

  // 401（未登录）/ 400（问题为空）等：后端返回的是普通 JSON，不是流
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    handlers.onError((body as { message?: string } | null)?.message ?? `请求失败（${res.status}）`)
    return
  }

  // 手动解析 SSE：一行行 "data: {...}"，事件之间空行分隔
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let sep
    while ((sep = buffer.indexOf('\n\n')) >= 0) {
      const event = buffer.slice(0, sep).trim()
      buffer = buffer.slice(sep + 2)
      if (!event.startsWith('data: ')) continue
      try {
        const msg = JSON.parse(event.slice(6)) as
          | { type: 'sources'; sources: AiSource[]; mock: boolean }
          | { type: 'token'; text: string }
          | { type: 'done' }
          | { type: 'error'; message: string }
        if (msg.type === 'sources') handlers.onSources(msg.sources, { mock: msg.mock })
        else if (msg.type === 'token') handlers.onToken(msg.text)
        else if (msg.type === 'done') handlers.onDone()
        else if (msg.type === 'error') handlers.onError(msg.message)
      } catch {
        // 半包 JSON 跳过
      }
    }
  }
}
