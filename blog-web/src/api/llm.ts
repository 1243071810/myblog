// 【接口】BYOK 直连模型服务商（OpenAI 兼容 /chat/completions）。
// key 只存本机：「记住」存 localStorage；「仅本次会话」只在内存（刷新即失）。
// 请求**直接发给服务商**（CORS 已实测放行），全程不经过 blog-api——服务器只做资料检索。
export interface LlmConfig {
  baseUrl: string // 形如 https://token-plan-cn.xiaomimimo.com/v1
  apiKey: string
  model: string
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

const PERSIST_KEY = 'llm-config'

// 会话模式的 key 只活在模块内存里——刷新页面就没了，这是特性不是 bug
let sessionCfg: LlmConfig | null = null

export function getLlmConfig(): LlmConfig | null {
  if (sessionCfg) return sessionCfg
  try {
    return JSON.parse(localStorage.getItem(PERSIST_KEY) || 'null') as LlmConfig | null
  } catch {
    return null
  }
}

export function isPersistent(): boolean {
  return !!localStorage.getItem(PERSIST_KEY)
}

export function saveLlmConfig(cfg: LlmConfig, persist: boolean) {
  if (persist) {
    localStorage.setItem(PERSIST_KEY, JSON.stringify(cfg))
    sessionCfg = null
  } else {
    localStorage.removeItem(PERSIST_KEY)
    sessionCfg = cfg
  }
}

export function clearLlmConfig() {
  localStorage.removeItem(PERSIST_KEY)
  sessionCfg = null
}

// 测试连通：一条 max_tokens=1 的最小请求（只花 1 个 token）
export async function testLlm(cfg: LlmConfig): Promise<void> {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`连接失败（${res.status}）${body.slice(0, 120)}`)
  }
}

// 流式问答：SSE 逐段吐增量文本（和后端 llm.js 同协议）
export async function* llmChatStream(
  messages: LlmMessage[],
  cfg: LlmConfig,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model: cfg.model, messages, stream: true }),
    signal,
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`模型接口 ${res.status}：${body.slice(0, 160)}`)
  }

  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let nl
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (!line.startsWith('data: ')) continue
      const payload = line.slice(6)
      if (payload === '[DONE]') return
      try {
        const json = JSON.parse(payload)
        const text = json.choices?.[0]?.delta?.content
        if (text) yield text
      } catch {
        // 半包 JSON 下一段再解析
      }
    }
  }
}
