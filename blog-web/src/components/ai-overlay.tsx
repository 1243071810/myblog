// 【组件】AI 问答浮层：全站问答对话框（对应设计稿 ai-overlay.js，尺寸放大 + 渐变描边精致化）。
// 流式打字机回答、引用来源卡片（点进原文）、推荐问题（每次打开随机 3 个）、可中断、Markdown 渲染。
// 用在：App 根部挂一个，useAi().open() 从任意地方拉起。
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { askAI, type AiSource } from '@/api/ai'
import { getLlmConfig } from '@/api/llm'
import { useAi } from '@/contexts/ai'
import { usePosts } from '@/hooks/use-posts'
import { useSite } from '@/hooks/use-site'
import MarkdownView from '@/components/markdown-view'
import LlmSettings from '@/components/llm-settings'

interface Msg {
  role: 'user' | 'ai'
  text: string
  sources?: AiSource[]
  streaming?: boolean
  error?: boolean
}

// 推荐问题池：每次打开随机挑 3 个（同一个池子，不同组合）。
// 从文章尾「读完可以问」进来时走的是文章定制问题，不走这里。
const SUGGEST_POOL = [
  '这个博客最近在写什么？',
  'Express 5 的异步错误是怎么处理的？',
  '有什么前端性能优化的技巧？',
  'JWT 存在哪里比较安全？',
  '站内搜索是怎么实现的？',
  'RAG 问答的检索原理是什么？',
  'node:sqlite 适合生产环境吗？',
  'React 19 有什么实用的新特性？',
  'TIL 和长文是怎么配合的？',
]

function pickSuggestions(postId?: number): string[] {
  if (postId) return ['这篇文章讲了什么？', '文中的核心观点有哪些？', '能举个实际应用的例子吗？']
  return [...SUGGEST_POOL].sort(() => Math.random() - 0.5).slice(0, 3)
}

export default function AiOverlay() {
  const { isOpen, close, session } = useAi()
  const site = useSite()
  const { data: postData } = usePosts(1, 1)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [suggest, setSuggest] = useState<string[]>(() => pickSuggestions())
  const [settingsOpen, setSettingsOpen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const msgsRef = useRef<HTMLDivElement>(null)

  // 新消息到/流式更新 → 滚到底部
  useEffect(() => {
    const el = msgsRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs])

  // 带问题打开（"读完可以问"）就自动问一轮；每次打开换一批推荐问题
  useEffect(() => {
    setSuggest(pickSuggestions(session.postId))
    if (isOpen && session.question && session.round > 0) {
      ask(session.question, session.postId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.round])

  // 关浮层 = 中断进行中的回答
  useEffect(() => {
    if (!isOpen) abortRef.current?.abort()
  }, [isOpen])

  // Esc 关抽屉
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])

  const ask = async (question: string, postId?: number) => {
    const q = question.trim()
    if (!q) return
    // BYOK：没配自己的 key 就先弹设置（key 只存本机，直连服务商）
    if (!getLlmConfig()) {
      setSettingsOpen(true)
      return
    }
    setInput('')
    abortRef.current?.abort()   // 上一问还没完就问下一问：先掐掉旧流

    setMsgs((m) => [...m, { role: 'user', text: q }, { role: 'ai', text: '', streaming: true }])
    const ctrl = new AbortController()
    abortRef.current = ctrl

    const patch = (fn: (m: Msg) => Msg) =>
      setMsgs((list) => list.map((m, i) => (i === list.length - 1 && m.role === 'ai' ? fn(m) : m)))

    try {
      await askAI(
        q,
        postId,
        {
          onSources: (sources) => patch((m) => ({ ...m, sources })),
          onToken: (text) => patch((m) => ({ ...m, text: m.text + text })),
          onDone: () => patch((m) => ({ ...m, streaming: false })),
          onError: (message) => patch((m) => ({ ...m, text: message, streaming: false, error: true })),
        },
        ctrl.signal,
      )
    } catch {
      // AbortError：用户点了停止或关了浮层，正常收场
      patch((m) => ({ ...m, streaming: false }))
    }
  }

  const stop = () => abortRef.current?.abort()

  const newChat = () => {
    abortRef.current?.abort()
    setMsgs([])
    setSuggest(pickSuggestions())
  }

  if (!isOpen) return null

  return (
    <>
    <div
      className="fixed inset-0 z-[200] bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      {/* 右侧抽屉：占屏 65%（小屏全宽），左边圆角 + 渐变描边（蓝→紫→粉） */}
      <div className="absolute top-0 right-0 h-full w-[65vw] min-w-[320px] animate-[drawer-in_0.3s_ease-out] bg-linear-to-l from-blue via-purple to-pink p-[1.5px] shadow-[0_0_90px_rgba(0,0,0,0.5)] max-sm:w-full">
        <div className="flex h-full flex-col overflow-hidden rounded-l-[18px] bg-card">
          {/* 头部 */}
          <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-linear-to-br from-blue to-purple text-[15px] text-white shadow-[0_4px_14px_rgba(88,166,255,0.35)]">
              ✦
            </span>
            <div>
              <b className="block text-[15px] leading-tight">{site.name} AI</b>
              <span className="font-mono text-[10.5px] text-muted-foreground">
                基于 {postData?.total ?? '…'} 篇文章 · RAG 检索问答
              </span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="AI 设置（自带 Key）"
                className={`cursor-pointer rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                  getLlmConfig()
                    ? 'border-line text-muted-foreground hover:border-blue hover:text-blue'
                    : 'border-orange text-orange hover:brightness-110'
                }`}
              >
                ⚙{getLlmConfig() ? '' : ' 配 key'}
              </button>
              <button
                type="button"
                onClick={newChat}
                className="cursor-pointer rounded-full border border-line px-3 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-purple hover:text-purple"
              >
                ✦ 新对话
              </button>
              <button
                type="button"
                onClick={close}
                className="grid h-[28px] w-[28px] cursor-pointer place-items-center rounded-full border border-line bg-transparent text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>
          </div>

          {/* 消息区（小字号 + 紧凑行高：一屏能多看好几轮对话） */}
          <div ref={msgsRef} className="flex min-h-[260px] flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
            {msgs.length === 0 && (
              <div className="flex flex-col items-center gap-2.5 pt-6 pb-3 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-blue to-pink text-xl text-white shadow-[0_10px_30px_rgba(188,140,255,0.35)]">
                  ✦
                </span>
                <h3 className="text-[15px] font-bold">你好，我是 {site.name} AI 👋</h3>
                <p className="max-w-[420px] text-[12px] leading-[1.8] text-muted-foreground">
                  我读过站内全部文章和 TIL，可以问我前端 / 后端 / AI 相关的问题，回答会标注出处，点引用卡片能跳回原文。
                </p>
              </div>
            )}

            {msgs.map((m, i) =>
              m.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[520px] rounded-2xl rounded-br-md border border-blue/35 bg-blue/15 px-3.5 py-2 text-[12.5px] leading-[1.7]">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-linear-to-br from-blue to-purple text-[10px] text-white">
                    ✦
                  </span>
                  <div
                    className={`max-w-[720px] rounded-2xl rounded-tl-md border px-3.5 py-2 text-[12.5px] leading-[1.7] ${
                      m.error ? 'border-pink/40 bg-pink/10 text-pink' : 'border-line bg-card2'
                    }`}
                  >
                    {m.text ? (
                      <div className="ai-stream-body">
                        <MarkdownView content={m.text} />
                      </div>
                    ) : m.streaming ? (
                      <span className="text-muted-foreground">检索站内资料中…</span>
                    ) : null}
                    {m.streaming && m.text && (
                      <i className="ml-0.5 inline-block h-[1.05em] w-[0.55em] animate-[blink_1s_steps(1)_infinite] bg-green align-[-2px]" />
                    )}
                    {/* 引用来源卡片 */}
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2.5 flex flex-col gap-1.5">
                        {m.sources.map((s) => (
                          <Link
                            key={`${s.kind}-${s.id}`}
                            to={s.kind === 'post' ? `/posts/${s.id}` : `/til#til-${s.id}`}
                            onClick={close}
                            className="flex items-center gap-2 rounded-xl border border-purple/35 bg-purple/8 px-3 py-1.5 font-mono text-[10.5px] transition-colors hover:border-purple hover:bg-purple/15"
                          >
                            <span>{s.kind === 'til' ? '⚡' : '📄'}</span>
                            <span className="truncate border-b border-dashed border-purple text-purple">{s.title}</span>
                            <span className="ml-auto shrink-0 text-[9.5px] text-muted-foreground">
                              {s.kind === 'til' ? 'TIL' : 'POST'} {s.n} · 引用来源
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>

          {/* 推荐问题（没对话时显示，每次打开随机换一批）——抽屉宽，做成大号醒目胶囊 */}
          {msgs.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2.5 border-t border-line px-8 py-5">
              {suggest.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => ask(q, session.postId)}
                  className="cursor-pointer rounded-full border border-purple/30 bg-purple/8 px-5 py-2.5 text-[13px] text-foreground transition-colors hover:border-purple hover:bg-purple/15 hover:text-purple"
                >
                  <span className="mr-1.5 text-purple">✦</span>
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* 输入行 */}
          <div className="border-t border-line bg-card2/40 p-4">
            <div className="flex items-center gap-2 rounded-full border border-line bg-background px-2 py-1.5 transition-colors focus-within:border-blue">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && ask(input, session.postId)}
                placeholder="问问这个博客…"
                className="min-w-0 flex-1 bg-transparent px-3 text-[12.5px] outline-none"
              />
              {msgs.some((m) => m.streaming) ? (
                <button
                  type="button"
                  onClick={stop}
                  title="停止生成"
                  className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-linear-to-br from-orange to-pink text-xs text-white transition-[filter] hover:brightness-110"
                >
                  ■
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => ask(input, session.postId)}
                  title="发送"
                  className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-linear-to-br from-blue to-purple text-sm text-white shadow-[0_4px_14px_rgba(88,166,255,0.4)] transition-[filter] hover:brightness-110"
                >
                  ↑
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
    <LlmSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
