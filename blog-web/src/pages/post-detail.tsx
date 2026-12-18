// 【页面】文章详情页：阅读进度条、文章头（面包屑/标题/元信息/标签）、Markdown 正文、自动目录、上一篇/下一篇。用在：路由 /posts/:id
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { deletePost, toggleLike, toggleFavorite } from '@/api/posts'
import { fetchAiSuggest } from '@/api/ai'
import { getLlmConfig } from '@/api/llm'
import { usePost, usePosts } from '@/hooks/use-posts'
import { useAuth } from '@/contexts/auth'
import { useAi } from '@/contexts/ai'
import { useAiSuggest } from '@/hooks/use-ai'
import MarkdownView from '@/components/markdown-view'
import Toc from '@/components/toc'
import ConfirmModal from '@/components/confirm-modal'
import { errText, useToast } from '@/contexts/toast'
import { tagClass } from '@/lib/tag-colors'
import { site } from '@/config/site'

const ICON = {
  like: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  star: 'm12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  comment:
    'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  share:
    'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
}

function ActionButton({
  path,
  label,
  count,
  active = false,
  onClick,
}: {
  path: string
  label: string
  count?: number
  active?: boolean
  onClick?: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-[3px]">
      <button
        type="button"
        title={label}
        onClick={onClick}
        className={`grid h-11 w-11 cursor-pointer place-items-center rounded-full border bg-card transition-all hover:border-muted-foreground hover:text-foreground ${
          active ? 'border-pink text-pink [&_svg]:fill-current' : 'border-line text-muted-foreground'
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d={path} />
        </svg>
      </button>
      {count ? (
        <small className="w-11 text-center font-mono text-[11px] leading-none text-muted-foreground">
          {count}
        </small>
      ) : null}
    </div>
  )
}

export default function PostDetail() {
  const { id } = useParams()
  const postId = Number(id)
  const { data, isPending, isError, error } = usePost(postId)
  const { data: listData } = usePosts(1, 20)

  const [progress, setProgress] = useState(0)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [showTop, setShowTop] = useState(false)
  // 点赞/收藏：真数据（详情接口带计数和我的标记），开关走接口
  const [inter, setInter] = useState({ likes: 0, favorites: 0, liked: false, favorited: false })
  const [shared, setShared] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const { user } = useAuth()
  const { show } = useToast()
  const { open: openAi } = useAi()
  // 「读完可以问」两档出题：默认模板（标题/小节，即时 0 token）；AI 出题走 BYOK 门禁——
  // 没配 API Key 不给出（不烧 token）；已生成过的题按篇缓存，打开页面免费拉出来显示（cached=1）。
  const [sugBusy, setSugBusy] = useState(false)
  const queryClient = useQueryClient()
  const { data: suggestData } = useAiSuggest(postId, !!user)

  // 点按钮生成/换一批：必须配了 key 才允许烧 token
  const generateQuestions = async () => {
    if (!user) {
      show('请先登录后再使用 AI 问答', 'error')
      return
    }
    if (!getLlmConfig()) {
      show('先配置 API Key 才能让 AI 出题（⚙ 设置 → AI 配置）', 'error')
      return
    }
    setSugBusy(true)
    try {
      const had = (suggestData?.questions ?? []).length > 0
      const r = await fetchAiSuggest(postId, had) // 已有题 = force 换一批
      if (r.error) show(r.error, 'error')
      else if (r.questions.length > 0) queryClient.setQueryData(['ai-suggest', postId], r)
      else show('出题失败，请重试', 'error')
    } catch (e) {
      show((e as Error).message || '出题失败', 'error')
    } finally {
      setSugBusy(false)
    }
  }

  // 详情数据到了把互动状态灌进来（同组件换文章时跟着重置）
  useEffect(() => {
    if (data) {
      setInter({ likes: data.likes ?? 0, favorites: data.favorites ?? 0, liked: !!data.liked, favorited: !!data.favorited })
    }
  }, [data])

  const doLike = async () => {
    if (!user) {
      show('请先登录再点赞', 'error')
      return
    }
    try {
      const r = await toggleLike(postId)
      setInter((s) => ({ ...s, liked: !!r.liked, likes: r.likes }))
    } catch (e) {
      show((e as Error).message || '操作失败', 'error')
    }
  }

  const doFavorite = async () => {
    if (!user) {
      show('请先登录再收藏', 'error')
      return
    }
    try {
      const r = await toggleFavorite(postId)
      setInter((s) => ({ ...s, favorited: !!r.favorited, favorites: r.favorites }))
    } catch (e) {
      show((e as Error).message || '操作失败', 'error')
    }
  }

  // 模板出题（即时 0 token）：拿文章标题和正文小节（##/###）直接拼问题，不用等接口
  const templateQuestions = useMemo(() => {
    if (!data) return []
    const headings = [...data.content.matchAll(/^#{2,3}\s+(.+)$/gm)]
      .map((m) => m[1].trim().replace(/[#*`]/g, ''))
      .filter(Boolean)
    const qs = [`《${data.title}》讲了什么？`]
    for (const h of headings) {
      if (qs.length >= 3) break
      qs.push(`文中的「${h}」能展开讲讲吗？`)
    }
    if (qs.length < 3) qs.push('文中的核心观点有哪些？')
    if (qs.length < 3) qs.push('能举个实际应用的例子吗？')
    return qs.slice(0, 3)
  }, [data])
  // AI 出题结果：**追加**在默认题后面（不覆盖），紫胶囊 + ✦ 前缀区分；和默认题重复的剔掉。
  // 显示只看 Query 缓存（queryKey 按文章 id 分格 + staleTime Infinity）：出过题的文章
  // 任何时候回来都秒显、零请求；生成新题只在点按钮且配了 key 时发生
  const aiQuestions = (suggestData?.questions ?? []).filter((q) => !templateQuestions.includes(q))

  // 出题失败提示一次（按钮仍在，可重点）
  useEffect(() => {
    if (suggestData?.error) show(suggestData.error, 'error')
  }, [suggestData, show])
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - doc.clientHeight
      setProgress(max > 0 ? Math.min(100, Math.round((doc.scrollTop / max) * 100)) : 0)
      setShowTop(doc.scrollTop > 600)

      let current: string | null = null
      document
        .querySelectorAll<HTMLElement>('article h2[id], article h3[id]')
        .forEach((el) => {
          if (el.getBoundingClientRect().top < innerHeight * 0.3) current = el.id
        })
      setActiveId(current)
    }
    addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => removeEventListener('scroll', onScroll)
  }, [data])

  const list = listData?.list ?? []
  const index = list.findIndex((p) => p.id === postId)
  // 按首页列表顺序（最新在前）：上一篇 = 列表上一条（更新），下一篇 = 列表下一条（更早，继续读）
  const prevPost = index > 0 ? list[index - 1] : undefined
  const nextPost = index >= 0 && index < list.length - 1 ? list[index + 1] : undefined
  const related = list.filter((p) => p.id !== postId).slice(0, 3)

  return (
    <>
      {/* 阅读进度条 */}
      <div
        className="fixed left-0 top-0 z-20 h-[3px] transition-[width] duration-100"
        style={{
          width: `${progress}%`,
          background: 'linear-gradient(90deg, var(--blue), var(--purple), var(--pink))',
        }}
      />

      <div className="mx-auto grid max-w-[1240px] grid-cols-1 justify-center gap-12 px-6 py-10 min-[880px]:grid-cols-[minmax(0,760px)_260px] min-[1150px]:grid-cols-[56px_minmax(0,760px)_260px]">
        {/* 左侧操作栏（演示交互） */}
        <div className="sticky top-[110px] hidden self-start flex-col items-center gap-3.5 min-[1150px]:flex">
          <ActionButton
            path={ICON.like}
            label="点赞"
            count={inter.likes}
            active={inter.liked}
            onClick={doLike}
          />
          <ActionButton
            path={ICON.star}
            label="收藏"
            count={inter.favorites}
            active={inter.favorited}
            onClick={doFavorite}
          />
          <ActionButton
            path={ICON.share}
            label="复制链接"
            onClick={() => {
              navigator.clipboard?.writeText(location.href)
              setShared(true)
              setTimeout(() => setShared(false), 1500)
            }}
          />
          {shared && <small className="font-mono text-[10px] text-green">✓</small>}
        </div>

        {/* 正文 */}
        <main className="min-w-0">
          {isPending && <p className="font-mono text-sm text-muted-foreground">加载中…</p>}
          {isError && <p className="font-mono text-sm text-pink">出错了：{error.message}</p>}

          {data && (
            <>
              <div className="mb-[18px] font-mono text-[13px] text-muted-foreground">
                <Link to="/" className="transition-colors hover:text-blue">
                  ~/posts
                </Link>{' '}
                <span className="text-green">/</span> post-{data.id}.md
              </div>

              <h1 className="text-[clamp(28px,4vw,40px)] font-extrabold leading-[1.35] tracking-tight">
                {data.title}
              </h1>

              <div className="my-5 flex flex-wrap items-center gap-3.5 font-mono text-[13px] text-muted-foreground">
                <div className="grid h-[34px] w-[34px] place-items-center rounded-lg bg-linear-to-br from-blue to-purple text-[13px] font-bold text-white">
                  {site.avatar}
                </div>
                <b className="font-semibold text-foreground">{data.author}</b>
                <span>📅 {data.created_at.slice(0, 10)}</span>
                {data.category && (
                  <span className="rounded-full border border-blue/40 px-2.5 py-0.5 text-[11px] text-blue">
                    📁 {data.category}
                  </span>
                )}
                {data.reading_minutes != null && <span>⏱ {data.reading_minutes} min read</span>}
                {data.updated_at.slice(0, 10) !== data.created_at.slice(0, 10) && (
                  <span>✎ 更新于 {data.updated_at.slice(5, 10)}</span>
                )}
                <Link
                  to={`/practice/${data.id}`}
                  className="rounded-md border border-line px-3 py-1 text-[11px] transition-colors hover:border-purple hover:text-purple"
                >
                  ✎ 演练
                </Link>
              </div>

              {(data.tags ?? []).length > 0 && (
                <div className="mb-6 flex flex-wrap gap-1.5">
                  {data.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`inline-flex rounded-full border px-[9px] py-0.5 font-mono text-[11.5px] ${tagClass(tag)}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Agent 稿导语：读前先看「有什么用」，和选题卡/小程序一致 */}
              {data.agent_topic && (
                <div className="mb-6 rounded-xl border-l-[3px] border-purple bg-purple/8 px-4 py-3.5">
                  {data.agent_topic.angle && (
                    <p className="text-[14.5px] font-semibold leading-relaxed text-foreground">
                      {data.agent_topic.angle}
                    </p>
                  )}
                  {data.agent_topic.scenarios && (
                    <p className="mt-2 text-[13px] leading-[1.85] text-muted-foreground">
                      <span className="font-mono text-[11px] text-orange">用在哪：</span>
                      {data.agent_topic.scenarios}
                    </p>
                  )}
                  {data.agent_topic.payoff && (
                    <p className="mt-1 text-[13px] leading-[1.85] text-muted-foreground">
                      <span className="font-mono text-[11px] text-green">读完能：</span>
                      {data.agent_topic.payoff}
                    </p>
                  )}
                  <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                    写给：{data.agent_topic.audience || '开发者'}
                    {data.agent_topic.keywords?.length
                      ? ` · ${data.agent_topic.keywords.map((k) => `#${k}`).join(' ')}`
                      : ''}
                  </p>
                </div>
              )}

              {user?.id === data.author_id && (
                <div className="mb-6 flex flex-wrap items-center gap-3 rounded-md border border-dashed border-green/45 bg-green/5 px-4 py-2.5 font-mono text-[11px] tracking-[0.1em] text-muted-foreground">
                  <b className="text-green">✦ AUTHOR · 你的文章</b>
                  <span>这篇文章由你发布，可编辑或删除</span>
                  <span className="flex-1" />
                  <Link
                    to={`/write/${data.id}`}
                    className="rounded-md border border-line px-3 py-1 text-[11px] tracking-normal transition-colors hover:border-blue hover:text-blue"
                  >
                    ✎ 编辑
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConfirmDel(true)}
                    className="cursor-pointer rounded-md border border-pink/60 px-3 py-1 text-[11px] tracking-normal text-pink transition-colors hover:border-pink"
                  >
                    删除
                  </button>
                </div>
              )}

              <MarkdownView content={data.content} />

              {/* 读完可以问：默认按标题/小节即时出题；想要更贴文的点渐变按钮让 AI 出题 */}
              <div className="mt-10 rounded-xl border border-dashed border-purple/40 bg-purple/5 p-[18px_22px]">
                <div className="mb-3 font-mono text-[12px] text-purple">
                  <span className="text-green">// </span>✦ 读完可以问
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {templateQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => openAi(q, data.id)}
                      className="cursor-pointer rounded-full border border-line bg-card px-3.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-purple hover:text-purple"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {/* AI 出题按钮（常驻）：首次是发现入口，出过题后点一下换一批（默认三问始终不动） */}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {aiQuestions.length === 0 && (
                    <span className="text-[11px] text-muted-foreground">没找到想问的？</span>
                  )}
                  <button
                    type="button"
                    onClick={generateQuestions}
                    disabled={sugBusy}
                    className="cursor-pointer rounded-full border-none bg-linear-to-br from-blue to-purple px-4 py-1.5 text-xs font-medium text-white shadow-[0_4px_14px_rgba(88,166,255,0.35)] transition-[filter] hover:brightness-110 disabled:opacity-60"
                  >
                    {sugBusy
                      ? '✦ 出题中…'
                      : aiQuestions.length === 0
                        ? '✦ 让 AI 按本文出题'
                        : '✦ 让 AI 换一批题'}
                  </button>
                  {/* 没配 key 时的常驻引导（点了按钮也会弹提示）——直接去设置 */}
                  {!getLlmConfig() && (
                    <Link
                      to="/settings"
                      className="text-[11px] text-purple transition-colors hover:underline"
                    >
                      配置 API Key 后才能出题 →
                    </Link>
                  )}
                </div>
                {/* AI 出的题追加在这里（默认三问不覆盖），出题中默认题照常可点 */}
                {aiQuestions.length > 0 && (
                  <div className="mt-2.5">
                    <div className="mb-1.5 font-mono text-[10px] tracking-[0.12em] text-muted-foreground">
                      ✦ AI 按本文出题
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {aiQuestions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => openAi(q, data.id)}
                          className="cursor-pointer rounded-full border border-purple/30 bg-purple/8 px-3.5 py-1.5 text-xs text-foreground transition-colors hover:border-purple hover:bg-purple/15 hover:text-purple"
                        >
                          <span className="mr-1 text-purple">✦</span>
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-14 border-t border-line pt-6">
                <div className="rounded-[10px] border border-line bg-card p-3.5 px-[18px] text-[13px] text-muted-foreground">
                  📄 <b className="text-foreground">版权声明</b>：本文采用 CC BY-NC-SA 4.0
                  协议，转载请注明出处。
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 min-[600px]:grid-cols-2">
                  {prevPost ? (
                    <Link
                      to={`/posts/${prevPost.id}`}
                      className="rounded-[10px] border border-line bg-card p-[18px] transition-colors hover:border-blue"
                    >
                      <small className="font-mono text-xs text-muted-foreground">← 上一篇</small>
                      <div className="mt-1 font-semibold">{prevPost.title}</div>
                    </Link>
                  ) : (
                    <span />
                  )}
                  {nextPost && (
                    <Link
                      to={`/posts/${nextPost.id}`}
                      className="rounded-[10px] border border-line bg-card p-[18px] text-right transition-colors hover:border-blue"
                    >
                      <small className="font-mono text-xs text-muted-foreground">下一篇 →</small>
                      <div className="mt-1 font-semibold">{nextPost.title}</div>
                    </Link>
                  )}
                </div>
              </div>
            </>
          )}
        </main>

        {/* 右侧目录 + 相关文章 */}
        {data && (
          <Toc content={data.content} activeId={activeId} progress={progress} related={related} />
        )}
      </div>

      {/* 回到顶部 */}
      <button
        type="button"
        title="回到顶部"
        onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}
        className={`fixed bottom-6 right-6 z-20 grid h-[42px] w-[42px] cursor-pointer place-items-center rounded-[10px] border border-line bg-card text-base text-foreground transition-opacity duration-300 ${
          showTop ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        ↑
      </button>

      <ConfirmModal
        open={confirmDel}
        title="删除文章"
        description={`确定删除《${data?.title}》吗？删除后不可恢复。`}
        onConfirm={async () => {
          if (!data) return
          try {
            await deletePost(data.id)
            show('已删除', 'success')
            navigate('/')
          } catch (err) {
            show(errText(err), 'error')
          }
        }}
        onCancel={() => setConfirmDel(false)}
      />
    </>
  )
}
