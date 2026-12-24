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

// 一次性补全（非流式）：小活用，返回整段文本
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

// —— AI 起草（流式打字机）：把发布页已输入的标题+正文当提示词，生成草稿 ——
// 输出协议：第一行 `TITLE: <标题>`，空一行后是正文。流式解析：标题一出就回调，正文逐段回调。
// 提示词强制「说人话」：读者是刚接触主题的人（作者自己也不一定懂），先讲清是什么/有什么用再讲实现。
export interface DraftCbs {
  onTitle: (title: string) => void
  onContent: (delta: string) => void
  /** 第二行 TAGS: 解析出来的标签（可选；文章 2~3 个，TIL 1~2 个） */
  onTags?: (tags: string[]) => void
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
        '- tags：从内容提炼 1~2 个技术关键词（不带 #）',
        '输出格式（严格遵守）：第一行 TITLE: <标题>；第二行 TAGS: <标签1, 标签2>；空一行后输出正文。不要任何解释',
      ].join('\n')
    : [
        '你是技术博客写作助手。根据用户的提示生成一篇技术短文草稿（Markdown）。',
        '若输入是课程/口播转写稿，先整理成书面语：保留全部技术要点和代码思路，不新增原文没有的结论。',
        '读者是刚接触这个主题的人（作者本人也不一定懂这个流程），要求「说人话」：',
        '- 开头用日常语言讲清「这是什么、解决什么问题」；术语半句带过，不堆黑话',
        '- 言简意赅：删水词；不确定的内容写「待核实」，禁止编造',
        '- 语气像同事带你做一遍，不要教科书腔',
        '- title：≤30 字，具体有信息量',
        '- content：600~1200 字，结构固定（顺序不能变，标题层级严格按示例）：',
        '  1) 第一行必须是 markdown 引用块，严格以 "> " 开头：> 本文解决：……（一句话说清本文解决什么）',
        '  2) 紧接着输出「选题卡」导语块（:::card 方言，四行，只写真实内容，禁止出现任何 <尖括号> 占位符）。',
        '     样式照抄这个真实例子（换成你本文的内容）：',
        '     :::card',
        '     从「埋点一加就拖慢首屏、弱网丢数据」切入，给出一个能直接抄的埋点 SDK 骨架',
        '     用在哪：营销活动页的 UV/PV 与按钮点击上报；弱网时事件先落 localStorage 再补传；长列表曝光埋点用 IntersectionObserver 去重',
        '     读完能：拿到一份可复用的埋点清单，面试里能讲清楚「埋点如何做到不丢数据、不卡首屏」',
        '     写给：要给中后台或营销页加埋点的前端 · #埋点 #SDK #性能优化',
        '     :::',
        '  3) 「## 先做这 3 步」——编号步骤，含命令/代码',
        '  4) 「## 坑 / 什么时候别用」',
        '  5) 「## 参考」（没把握可写（无））',
        '  6) 「## 核心结论」≤3 条',
        '  7) 「## 可迁移的概念」1~2 个：**名字** + 定义 + 何时用/何时别用（日常开发场景，不绑死某个仓库）',
        '  8) 「## 怎么落到你的开发里」固定三条：· 场景/动作/验收 · 练手（side project 或本职项目）· 面试（举自己项目例子）',
        '  9) 「## 面试卡」1~2 张：Q + 一句话答 + 项目例子 + 常见追问',
        '  10) 「## 自测」2~3 个问句',
        '- 每个小节标题必须是 "## " 开头，正文段落之间空一行',
        '- 行动建议写「你的日常/你的项目」，不要写死某个仓库路径',
        '- tags：从内容提炼 2~3 个技术关键词（不带 #），和标题/内容强相关',
        '输出格式（严格遵守）：第一行 TITLE: <标题>；第二行 TAGS: <标签1, 标签2, 标签3>；空一行后输出正文。不要任何解释',
      ].join('\n')
}

export function llmDraftStream(cfg: LlmConfig, mode: 'post' | 'til', hint: string, cb: DraftCbs): Promise<void> {
  const messages: LlmMessage[] = [
    { role: 'system', content: draftPrompt(mode) },
    { role: 'user', content: `以下是我的提示词（标题和正文的草稿输入）：\n${hint}` },
  ]
  return new Promise((resolve, reject) => {
    let acc = ''
    let phase: 'head-wait' | 'content' = 'head-wait'
    // 头部协议：TITLE: <标题> \n TAGS: <标签逗号分隔> \n\n 正文……
    const applyHead = (head: string) => {
      let got = false
      for (const line of head.split('\n')) {
        const t = line.match(/^TITLE[:：]\s*(.+)$/i)
        if (t) {
          cb.onTitle(t[1].trim())
          got = true
          continue
        }
        const g = line.match(/^TAGS[:：]\s*(.+)$/i)
        if (g) {
          const tags = g[1]
            .split(/[,，、/|\s]+/)
            .map((s) => s.trim().replace(/^#/, ''))
            .filter(Boolean)
          if (tags.length && cb.onTags) cb.onTags(tags)
          got = true
        }
      }
      return got
    }
    llmStream(cfg, messages, {
      onToken: (delta) => {
        acc += delta
        if (phase === 'head-wait') {
          const sep = acc.indexOf('\n\n')
          if (sep === -1 && acc.length < 600) return // 头部还没结束
          const head = sep === -1 ? acc : acc.slice(0, sep)
          let rest = sep === -1 ? '' : acc.slice(sep + 2)
          if (!applyHead(head)) rest = acc // 没按协议出头部 → 整段当正文
          acc = ''
          phase = 'content'
          if (rest) cb.onContent(rest)
          return
        }
        if (acc) {
          cb.onContent(acc)
          acc = ''
        }
      },
      onDone: () => {
        if (acc) {
          if (phase === 'head-wait' && applyHead(acc)) {
            resolve()
            return
          }
          cb.onContent(acc)
        }
        resolve()
      },
      onError: (msg) => reject(new Error(msg || '生成失败')),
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
