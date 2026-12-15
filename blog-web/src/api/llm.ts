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

// —— AI 起草（流式打字机）：把写作台已输入的标题+正文当提示词，生成草稿 ——
// 输出协议：第一行 `TITLE: <标题>`，空一行后是正文。流式解析：标题一出就回调，正文逐段回调。
// 提示词强制「说人话」：读者是刚接触主题的人（作者自己也不一定懂），先讲清是什么/有什么用再讲实现。
export interface DraftCbs {
  onTitle: (title: string) => void
  onContent: (delta: string) => void
}

function draftPrompt(mode: 'post' | 'til'): string {
  return mode === 'til'
    ? [
        '你是技术博客写作助手。根据用户的提示生成一条 TIL（Today I Learned）短笔记草稿。',
        '读者是刚接触这个主题的人（作者本人也不一定懂），要求：',
        '- 先用一句大白话说清「这是什么 / 记它有什么用」，再给要点；术语第一次出现用括号解释',
        '- title：≤20 字，具体有信息量，不要「学习笔记」这类空话',
        '- content：≤280 字，可含一小段代码（``` 围栏）',
        '- 言简意赅，口吻自然，不要客套',
        '输出格式（严格遵守）：第一行输出 TITLE: <标题>，空一行后输出正文，不要任何解释',
      ].join('\n')
    : [
        '你是技术博客写作助手。根据用户的提示生成一篇技术短文草稿（Markdown）。',
        '读者是刚接触这个主题的人（作者本人也不一定懂这个流程），要求「说人话」：',
        '- 开头用日常语言讲清「这是什么、解决什么问题、做好了提效在哪」，再进实现',
        '- 术语第一次出现用括号或类比解释，不堆黑话；抽象流程用「输入 → 做什么 → 输出」讲清楚',
        '- title：≤30 字，具体有信息量',
        '- content：300~800 字，2~4 个 ## 小节；结构建议：① 一句话说清 + 用在哪 ② 怎么做（可执行步骤/小代码块）③ 提效/收益或坑',
        '- 要点式、可执行，不要空话',
        '输出格式（严格遵守）：第一行输出 TITLE: <标题>，空一行后输出正文，不要任何解释',
      ].join('\n')
}

export async function llmDraftStream(
  cfg: LlmConfig,
  mode: 'post' | 'til',
  hint: string,
  cb: DraftCbs,
  signal?: AbortSignal,
): Promise<void> {
  const messages: LlmMessage[] = [
    { role: 'system', content: draftPrompt(mode) },
    { role: 'user', content: `以下是我的提示词（标题和正文的草稿输入）：\n${hint}` },
  ]
  let acc = ''
  let phase: 'title-wait' | 'content' = 'title-wait'
  for await (const delta of llmChatStream(messages, cfg, signal)) {
    acc += delta
    if (phase === 'title-wait') {
      const nl = acc.indexOf('\n')
      if (nl === -1) continue // 首行还没结束（标题很短，不会卡感）
      const first = acc.slice(0, nl).trim()
      let rest = acc.slice(nl + 1).replace(/^\r?\n/, '')
      const m = first.match(/^TITLE[:：]\s*(.+)$/i)
      if (m) cb.onTitle(m[1].trim())
      else rest = acc // 没按协议出标题 → 整段当正文
      acc = ''
      phase = 'content'
      if (rest) cb.onContent(rest)
      continue
    }
    if (acc) {
      cb.onContent(acc)
      acc = ''
    }
  }
  // 流结束的尾巴
  if (acc) {
    const m = phase === 'title-wait' ? acc.match(/^TITLE[:：]\s*(.+)$/i) : null
    if (m) cb.onTitle(m[1].trim())
    else cb.onContent(acc)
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
