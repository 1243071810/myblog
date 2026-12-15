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

// 一次性补全（非流式）：AI 起草这类小活用，返回整段文本
export async function llmChat(cfg: LlmConfig, messages: LlmMessage[], maxTokens = 1200): Promise<string> {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model: cfg.model, messages, max_tokens: maxTokens }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`生成失败（${res.status}）${body.slice(0, 120)}`)
  }
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

// —— AI 起草：把写作台已输入的标题+正文当提示词，生成草稿填回去 ——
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
