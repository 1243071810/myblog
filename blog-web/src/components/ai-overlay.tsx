// 【组件】AI 问答浮层：全站问答对话框（对应设计稿 ai-overlay.js）。
// 流式打字机回答、引用来源卡片（点进原文）、推荐问题、可中断（AbortController）、Markdown 渲染。
// 用在：App 根部挂一个，useAi().open() 从任意地方拉起。
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { askAI, type AiSource } from '@/api/ai'
import { useAi } from '@/contexts/ai'
import { usePosts } from '@/hooks/use-posts'
import { site } from '@/config/site'
import MarkdownView from '@/components/markdown-view'

interface Msg {
  role: 'user' | 'ai'
  text: string
  sources?: AiSource[]
  streaming?: boolean
  mock?: boolean
  error?: boolean
}

const SUGGEST = [
  '这个博客最近在写什么？',
  'Express 5 的异步错误是怎么处理的？',
  '有什么前端性能优化的技巧？',
]

export default function AiOverlay() {
  const { isOpen, close, session } = useAi()
  const { data: postData } = usePosts(1, 1)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const msgsRef = useRef<HTMLDivElement>(null)

  // 新消息到/流式更新 → 滚到底部
  useEffect(() => {
    const el = msgsRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs])

  // 带问题打开（"读完可以问"、推荐问题）就自动问一轮
  useEffect(() => {
    if (isOpen && session.question && session.round > 0) {
      ask(session.question, session.postId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.round])

  // 关浮层 = 中断进行中的回答
  useEffect(() => {
    if (!isOpen) abortRef.current?.abort()
  }, [isOpen])

  const ask = async (question: string, postId?: number) => {
    const q = question.trim()
    if (!q) return
    setInput('')
    abortRef.current?.abort()   // 上一问还没完就问下一问：先掐掉旧流

    // 追加"用户问题 + 空的 AI 回答"，后面流式往 AI 那条里灌字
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
          onSources: (sources, meta) => patch((m) => ({ ...m, sources, mock: meta.mock })),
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

  const stop = () => {
    abortRef.current?.abort()
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center bg-black/55 pt-[10vh] backdrop-blur-[4px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="flex max-h-[74vh] w-[560px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-xl border border-line bg-card shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        {/* 头部 */}
        <div className="flex items-center gap-2.5 border-b border-line px-[18px] py-[13px] text-sm">
          <b className="flex items-center gap-2">
            <i className="h-2 w-2 rounded-full bg-green shadow-[0_0_8px_var(--green)]" />
            {site.name} AI
          </b>
          <span className="font-mono text-[11px] text-muted-foreground">
            基于 {postData?.total ?? '…'} 篇文章 · RAG
          </span>
          <button
            type="button"
            onClick={close}
            className="ml-auto h-[26px] w-[26px] cursor-pointer rounded-md border border-line bg-transparent text-xs text-muted-foreground hover:border-muted-foreground hover:text-foreground"
          >
            ✕
          </button>
        </div>

        {/* 消息区 */}
        <div ref={msgsRef} className="flex min-h-[260px] flex-1 flex-col gap-3 overflow-y-auto p-[18px]">
          {msgs.length === 0 && (
            <div className="max-w-[86%] self-start rounded-lg border border-line bg-card2 px-3.5 py-2.5 text-[13.5px] leading-[1.8]">
              你好 👋 我读过站内全部文章和 TIL，可以问我前端 / 后端 / AI 相关的问题，回答会附上出处。
            </div>
          )}

          {msgs.map((m, i) =>
            m.role === 'user' ? (
              <div
                key={i}
                className="max-w-[86%] self-end rounded-lg border border-blue/35 bg-blue/15 px-3.5 py-2.5 text-[13.5px] leading-[1.8]"
              >
                {m.text}
              </div>
            ) : (
              <div
                key={i}
                className={`max-w-[86%] self-start rounded-lg border border-line px-3.5 py-2.5 text-[13.5px] leading-[1.8] ${
                  m.error ? 'border-pink/40 bg-pink/10 text-pink' : 'bg-card2'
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
                {m.mock && <div className="mt-1.5 font-mono text-[10px] text-orange">⚠ mock 模式（LLM_API_KEY 未配置）</div>}
                {/* 引用来源卡片 */}
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-2.5 flex flex-col gap-2">
                    {m.sources.map((s) => (
                      <Link
                        key={`${s.kind}-${s.id}`}
                        to={s.kind === 'post' ? `/posts/${s.id}` : `/til#til-${s.id}`}
                        onClick={close}
                        className="flex items-center gap-2 rounded-lg border border-purple/35 bg-purple/8 px-3 py-2 font-mono text-[11px] transition-colors hover:border-purple"
                      >
                        <span>{s.kind === 'til' ? '⚡' : '📄'}</span>
                        <span className="truncate border-b border-dashed border-purple text-purple">{s.title}</span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {s.kind === 'til' ? 'TIL' : 'POST'} {s.n} · 引用来源
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
        </div>

        {/* 推荐问题 */}
        {msgs.length === 0 && (
          <div className="flex flex-wrap gap-2 border-t border-line px-[18px] py-2.5">
            {SUGGEST.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => ask(q, session.postId)}
                className="cursor-pointer rounded-full border border-line bg-background px-3 py-[5px] font-mono text-[11px] text-muted-foreground transition-colors hover:border-purple hover:text-purple"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* 输入行 */}
        <div className="flex gap-2 border-t border-line p-[12px_18px]">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ask(input, session.postId)}
            placeholder="问问这个博客…"
            className="min-w-0 flex-1 rounded-md border border-line bg-background px-3 py-2 text-[13px] outline-none focus:border-blue"
          />
          {msgs.some((m) => m.streaming) ? (
            <button
              type="button"
              onClick={stop}
              className="cursor-pointer rounded-md border border-orange bg-orange px-4 py-2 font-mono text-xs text-white"
            >
              ■ 停止
            </button>
          ) : (
            <button
              type="button"
              onClick={() => ask(input, session.postId)}
              className="cursor-pointer rounded-md border border-purple bg-purple px-4 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110"
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
