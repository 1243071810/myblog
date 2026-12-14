// 【接口】BYOK 直连模型服务商（OpenAI 兼容 /chat/completions）。
// key 只存本机：「记住」存 Taro Storage；「仅本次会话」只在内存（退出小程序即失）。
// 请求**直接发给服务商**，全程不经过 blog-api——服务器只做资料检索（/api/ai/context）。
// 流式用 enableChunked 按字节收 SSE（和之前调本站 /ai/ask 同一套解析）。
import Taro from '@tarojs/taro'
import { utf8Decode } from '../lib/codec'

export interface LlmConfig {
  baseUrl: string // 形如 https://token-plan-cn.xiaomimimo.com/v1
  apiKey: string
  model: string
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

const STORE_KEY = 'llm-config'

// 会话模式的 key 只活在模块内存里——退出小程序就没了，这是特性不是 bug
let sessionCfg: LlmConfig | null = null

export function getLlmConfig(): LlmConfig | null {
  if (sessionCfg) return sessionCfg
  try {
    return Taro.getStorageSync(STORE_KEY) || null
  } catch {
    return null
  }
}

export function isPersistent(): boolean {
  return !!Taro.getStorageSync(STORE_KEY)
}

export function saveLlmConfig(cfg: LlmConfig, persist: boolean) {
  if (persist) {
    Taro.setStorageSync(STORE_KEY, cfg)
    sessionCfg = null
  } else {
    Taro.removeStorageSync(STORE_KEY)
    sessionCfg = cfg
  }
}

export function clearLlmConfig() {
  Taro.removeStorageSync(STORE_KEY)
  sessionCfg = null
}

// 测试连通：一条 max_tokens=1 的最小请求（只花 1 个 token）
export function testLlm(cfg: LlmConfig): Promise<void> {
  return new Promise((resolve, reject) => {
    Taro.request({
      url: `${cfg.baseUrl}/chat/completions`,
      method: 'POST',
      data: { model: cfg.model, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 },
      header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve()
        else reject(new Error(`连接失败（${res.statusCode}）`))
      },
      fail: (err) => reject(new Error(err.errMsg || '网络异常')),
    })
  })
}

// 流式问答：SSE 逐段吐增量文本。返回中断函数。
export function llmStream(
  cfg: LlmConfig,
  messages: LlmMessage[],
  handlers: { onToken: (t: string) => void; onDone: () => void; onError: (m: string) => void },
): () => void {
  let finished = false
  const task = Taro.request({
    url: `${cfg.baseUrl}/chat/completions`,
    method: 'POST',
    data: { model: cfg.model, messages, stream: true },
    enableChunked: true,
    header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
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

  // 字节缓冲：攒到 \n\n（事件分隔符，ASCII，中文多字节拆不开）再整事件解码
  let buf: number[] = []
  const flushEvent = (bytes: number[]) => {
    const text = utf8Decode(new Uint8Array(bytes))
    const line = text.trim()
    if (!line.startsWith('data: ')) return
    const payload = line.slice(6)
    if (payload === '[DONE]') {
      if (!finished) {
        finished = true
        handlers.onDone()
      }
      return
    }
    try {
      const json = JSON.parse(payload)
      const t = json.choices?.[0]?.delta?.content
      if (t) handlers.onToken(t)
    } catch {
      /* 半包/坏包跳过 */
    }
  }

  const onChunk = (res: { data: ArrayBuffer }) => {
    const bytes = new Uint8Array(res.data)
    for (let i = 0; i < bytes.length; i++) {
      buf.push(bytes[i])
      if (buf.length >= 2 && buf[buf.length - 1] === 10 && buf[buf.length - 2] === 10) {
        buf = buf.slice(0, -2)
        flushEvent(buf)
        buf = []
      }
    }
  }
  ;(task as any).onChunkReceived?.(onChunk)

  return () => {
    finished = true
    task.abort()
  }
}
