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

// 一次性补全（非流式）：AI 起草这类小活用，返回整段文本
export function llmChat(cfg: LlmConfig, messages: LlmMessage[], maxTokens = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    Taro.request({
      url: `${cfg.baseUrl}/chat/completions`,
      method: 'POST',
      data: { model: cfg.model, messages, max_tokens: maxTokens },
      header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const data = res.data as { choices?: Array<{ message?: { content?: string } }> }
          resolve(data.choices?.[0]?.message?.content ?? '')
        } else {
          reject(new Error(`生成失败（${res.statusCode}）`))
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '网络异常')),
    })
  })
}

// —— AI 起草：把发布页已输入的标题+正文当提示词，生成草稿填回去 ——
export interface Draft {
  title: string
  content: string
}

function parseDraft(text: string): Draft {
  const m = text.match(/\{[\s\S]*\}/)
  if (m) {
    try {
      const j = JSON.parse(m[0])
      if (j.title || j.content) {
        return { title: String(j.title ?? '').trim(), content: String(j.content ?? '').trim() }
      }
    } catch { /* 兜底走整段 */ }
  }
  return { title: '', content: text.trim() }
}

export async function llmDraft(cfg: LlmConfig, mode: 'post' | 'til', hint: string): Promise<Draft> {
  const sys =
    mode === 'til'
      ? [
          '你是技术博客写作助手。根据用户的提示生成一条 TIL（Today I Learned）短笔记草稿。',
          '要求：',
          '- title：≤20 字，具体有信息量，不要「学习笔记」这类空话',
          '- content：≤280 字，直接给结论/要点/坑，可含一小段代码（``` 围栏）',
          '- 言简意赅，口吻自然，不要客套',
          '只输出 JSON：{"title":"...","content":"..."}，不要任何解释',
        ].join('\n')
      : [
          '你是技术博客写作助手。根据用户的提示生成一篇技术短文草稿（Markdown）。',
          '要求：',
          '- title：≤30 字，具体有信息量',
          '- content：300~800 字，2~4 个 ## 小节，要点式、可执行，不要空话；需要时给代码块',
          '只输出 JSON：{"title":"...","content":"..."}，不要任何解释',
        ].join('\n')
  const answer = await llmChat(
    cfg,
    [
      { role: 'system', content: sys },
      { role: 'user', content: `以下是我的提示词（标题和正文的草稿输入）：\n${hint}` },
    ],
    mode === 'til' ? 700 : 2200,
  )
  return parseDraft(answer)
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
