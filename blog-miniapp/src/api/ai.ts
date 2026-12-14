// 【接口】AI 问答（流式）：POST /api/ai/ask 是 SSE，小程序用 enableChunked 按字节收流，
// 自己拼 \n\n 事件边界再解析（中文多字节可能被拆开，必须按字节找边界、整事件再解码）。
// 事件流和 web 端一致：sources → token×N → done / error。
import Taro from '@tarojs/taro'
import { api, apiHost } from './client'
import { utf8Decode } from '../lib/codec'
import type { AiSource } from './types'

// 从 shared 引类型（web 同款）
export type { AiSource }

export interface AskHandlers {
  onSources: (sources: AiSource[], meta: { mock: boolean }) => void
  onToken: (text: string) => void
  onDone: () => void
  onError: (message: string) => void
}

export function askStream(question: string, postId: number | undefined, handlers: AskHandlers): () => void {
  const token = Taro.getStorageSync('token')
  let finished = false

  const task = Taro.request({
    url: `http://${apiHost()}/api/ai/ask`,
    method: 'POST',
    data: { question, post_id: postId },
    enableChunked: true,
    header: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    success: () => {
      if (!finished) {
        finished = true
        handlers.onDone()
      }
    },
    fail: (err) => {
      if (!finished) {
        finished = true
        handlers.onError(err.errMsg || '网络异常')
      }
    },
  })

  // —— 字节缓冲：攒到 \n\n（事件分隔符）才切出来解码解析 ——
  let buf: number[] = []
  const flushEvent = (bytes: number[]) => {
    const text = utf8Decode(new Uint8Array(bytes))
    const line = text.trim()
    if (!line.startsWith('data: ')) return
    try {
      const msg = JSON.parse(line.slice(6))
      if (msg.type === 'sources') handlers.onSources(msg.sources ?? [], { mock: !!msg.mock })
      else if (msg.type === 'token') handlers.onToken(msg.text ?? '')
      else if (msg.type === 'error') {
        finished = true
        handlers.onError(msg.message || '回答失败')
      }
    } catch {
      /* 半包/坏包跳过 */
    }
  }

  const onChunk = (res: { data: ArrayBuffer }) => {
    const bytes = new Uint8Array(res.data)
    for (let i = 0; i < bytes.length; i++) {
      buf.push(bytes[i])
      // \n\n = 10,10：事件边界（ASCII，多字节字符内部不会出现）
      if (buf.length >= 2 && buf[buf.length - 1] === 10 && buf[buf.length - 2] === 10) {
        buf = buf.slice(0, -2)
        flushEvent(buf)
        buf = []
      }
    }
  }
  ;(task as any).onChunkReceived?.(onChunk)

  // 返回中断函数（页面卸载/用户点停止时调用）
  return () => {
    finished = true
    task.abort()
  }
}

// 文章尾「读完可以问」：按文章内容出 3 个预设问题（后端按篇缓存，force=1 换一批）
export function fetchAiSuggest(postId: number, force = false) {
  return api<{ questions: string[]; error?: string }>(
    `/ai/suggest?post_id=${postId}${force ? '&force=1' : ''}`,
  )
}

// 兜底：不用流式时的一次性问答（暂未用到，留作简单场景）
export function askOnce(question: string, postId?: number) {
  return api<{ answer?: string }>('/ai/ask', { method: 'POST', data: { question, post_id: postId } })
}
