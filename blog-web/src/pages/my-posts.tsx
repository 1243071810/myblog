// 【页面】我的管理：选题卡（Agent）+ 自己的全部文章（含草稿）+ TIL + 收藏/点赞。用在：路由 /my（登录后）
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useMyPosts, useMyFavorites, useMyLikes } from '@/hooks/use-posts'
import { useMyTils, useMyTilLikes } from '@/hooks/use-tils'
import { deletePost, publishPost, toggleFavorite, toggleLike, type MyPostItem } from '@/api/posts'
import { deleteTil, toggleTilLike, type MyTilItem } from '@/api/tils'
import {
  fetchAgentTopics,
  fetchAgentReport,
  fetchAgentBrief,
  type AgentReport,
  type AgentBrief,
  generateAgentTopics,
  pickAgentTopic,
  rejectAgentTopic,
  reviveAgentTopic,
  type AgentTopic,
} from '@/api/agent'
import ConfirmModal from '@/components/confirm-modal'
import { errText, useToast } from '@/contexts/toast'
import { useAuth } from '@/contexts/auth'
import BackToTop from '@/components/back-to-top'

function StatusBadge({ status }: { status: string }) {
  return status === 'draft' ? (
    <span className="rounded-full border border-orange/40 bg-orange/10 px-2.5 py-0.5 font-mono text-[11px] text-orange">
      草稿
    </span>
  ) : (
    <span className="rounded-full border border-green/40 bg-green/10 px-2.5 py-0.5 font-mono text-[11px] text-green">
      已发布
    </span>
  )
}

function matchTopicSkill(t: AgentTopic, f: string) {
  if (!f) return true
  const k = f.toLowerCase()
  return (
    t.title?.toLowerCase().includes(k) ||
    (t.domain || '').toLowerCase().includes(k) ||
    (t.keywords || []).some((x) => String(x).toLowerCase().includes(k)) ||
    (t.angle || '').toLowerCase().includes(k) ||
    (t.scenarios || '').toLowerCase().includes(k)
  )
}

function PostRow({
  post,
  highlight,
  onDelete,
  onPublish,
  publishing,
}: {
  post: MyPostItem
  highlight?: boolean
  onDelete: () => void
  onPublish?: () => void
  publishing?: boolean
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border p-[18px_22px] transition-colors ${
        highlight
          ? 'border-orange bg-orange/10 shadow-[0_0_0_3px_var(--orange)]'
          : 'border-line bg-card hover:border-blue'
      }`}
    >
      <StatusBadge status={post.status} />
      {/* 「待审」只在草稿态显示；已发布只标来源，不再催审 */}
      {post.agent_run_id && post.status === 'draft' && (
        <span
          title={post.agent_run_id}
          className="rounded-full border border-purple/40 bg-purple/10 px-2.5 py-0.5 font-mono text-[11px] text-purple"
        >
          agent · 待审
        </span>
      )}
      {post.agent_run_id && post.status !== 'draft' && (
        <span
          title={post.agent_run_id}
          className="rounded-full border border-line bg-card px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground"
        >
          agent
        </span>
      )}
      <Link to={`/posts/${post.id}`} className="min-w-0 flex-1 font-bold transition-colors hover:text-blue">
        {post.title}
      </Link>
      <span className="font-mono text-xs text-muted-foreground">{post.updated_at.slice(0, 10)}</span>
      <div className="flex gap-2">
        {post.status === 'draft' && onPublish && (
          <button
            type="button"
            disabled={publishing}
            onClick={onPublish}
            className="cursor-pointer rounded-md border border-green bg-green px-3 py-1.5 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
          >
            {publishing ? '发布中…' : '▲ 发布'}
          </button>
        )}
        <Link
          to={`/write/${post.id}`}
          className="rounded-md border border-line px-3 py-1.5 font-mono text-xs transition-colors hover:border-blue hover:text-blue"
        >
          {post.status === 'draft' ? '✎ 去审 / 编辑' : '✎ 编辑'}
        </Link>
        <Link
          to={`/practice/${post.id}`}
          className="rounded-md border border-line px-3 py-1.5 font-mono text-xs transition-colors hover:border-purple hover:text-purple"
        >
          演练
        </Link>
        <button
          type="button"
          onClick={onDelete}
          className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
        >
          删除
        </button>
      </div>
    </div>
  )
}

export default function MyPosts() {
  const { data, isPending, isError, error } = useMyPosts()
  const { data: tilData, isPending: tilPending } = useMyTils()
  const { data: favData, isPending: favPending } = useMyFavorites()
  const { data: likeData, isPending: likePending } = useMyLikes()
  const { data: tilLikeData, isPending: tilLikePending } = useMyTilLikes()
  // 五栏 tab（文章/选题/TIL/收藏/点赞）：文章默认，选题单独不抢版面
  const [tab, setTab] = useState<'posts' | 'review' | 'topics' | 'tils' | 'favs' | 'likes'>('posts')
  const [target, setTarget] = useState<MyPostItem | null>(null)
  const [tilTarget, setTilTarget] = useState<MyTilItem | null>(null)
  const [topics, setTopics] = useState<AgentTopic[] | null>(null)
  const [library, setLibrary] = useState<AgentTopic[]>([])
  const [libOpen, setLibOpen] = useState(false)
  const navigate = useNavigate()
  const [sp] = useSearchParams()
  const [topicSkill, setTopicSkill] = useState(sp.get('skill') || '')
  const [report, setReport] = useState<AgentReport | null>(null)
  const [brief, setBrief] = useState<AgentBrief | null>(null)
  const [busyCards, setBusyCards] = useState<Set<number>>(() => new Set())
  const [genBusy, setGenBusy] = useState(false)
  const [topicsOpen, setTopicsOpen] = useState(true)
  const [justPickedId, setJustPickedId] = useState<number | null>(null)
  const queryClient = useQueryClient()
  const { show } = useToast()
  const { owner } = useAuth()

  const agentDrafts = (data?.list ?? []).filter((p) => p.status === 'draft' && p.agent_run_id)
  const humanDrafts = (data?.list ?? []).filter((p) => p.status === 'draft' && !p.agent_run_id)
  const published = (data?.list ?? []).filter((p) => p.status !== 'draft')
  const pendingCount = topics?.length ?? 0
  const todoCount = pendingCount + agentDrafts.length

  useEffect(() => {
    const s = sp.get('skill')
    if (s) {
      setTopicSkill(s)
      setTab('topics')
    }
    // 首页工作台入口可深链到某栏：/my?tab=review 等（review/topics 仅站主）
    const t = sp.get('tab')
    if (t === 'posts' || t === 'review' || t === 'topics' || t === 'tils' || t === 'favs' || t === 'likes') {
      if ((t === 'review' || t === 'topics') && !owner) return
      setTab(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp])

  useEffect(() => {
    // 工作台数据只对站主拉取（非站主看不到工作台，也别把选题数泄露给普通账号）
    if (!owner) return
    refreshTopics()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner])

  const doRevive = async (t: AgentTopic) => {
    if (busyCards.has(t.id)) return
    lockCard(t.id)
    try {
      const r = await reviveAgentTopic(t.id)
      show(r.message || '已重新入列', 'success')
      await refreshTopics()
    } catch (err) {
      show(errText(err), 'error')
    } finally {
      unlockCard(t.id)
    }
  }

  const refreshTopics = async () => {
    try {
      const d = await fetchAgentTopics('pending')
      setTopics(d.list)
      const all = await fetchAgentTopics()
      // 题库：出过的题都留档（含待选/已选/已弃）
      setLibrary(all.list)
      fetchAgentReport().then(setReport).catch(() => {})
      fetchAgentBrief().then(setBrief).catch(() => {})
    } catch {
      /* 列表失败不挡页面 */
    }
  }

  const genTopics = async () => {
    setGenBusy(true)
    try {
      await generateAgentTopics(3)
      await refreshTopics()
      show('已出 3 张候选卡', 'success')
    } catch (err: any) {
      if (err?.status === 409 || /出题中/.test(err?.message || '')) {
        show('正在出题中，请稍候', 'error')
      } else {
        show(errText(err), 'error')
      }
    } finally {
      setGenBusy(false)
    }
  }

  const lockCard = (id: number) => setBusyCards((s) => new Set(s).add(id))
  const unlockCard = (id: number) =>
    setBusyCards((s) => {
      const n = new Set(s)
      n.delete(id)
      return n
    })

  // 同一张卡处理中不能再点；其它卡不锁，可并行选
  const doPick = async (t: AgentTopic) => {
    if (busyCards.has(t.id)) return
    lockCard(t.id)
    show('写稿中…约 1 分钟，可离开本页', 'success')
    try {
      const r = await pickAgentTopic(t.id)
      show(r.message || '草稿已写好', 'success')
      await queryClient.invalidateQueries({ queryKey: ['my-posts'] })
      await refreshTopics()
      if (r.post_id) {
        setTab('review')
        setJustPickedId(r.post_id)
        setTimeout(() => setJustPickedId(null), 4000)
      }
    } catch (err) {
      show(errText(err), 'error')
    } finally {
      unlockCard(t.id)
    }
  }

  const doReject = async (t: AgentTopic) => {
    if (busyCards.has(t.id)) return
    lockCard(t.id)
    try {
      const r = await rejectAgentTopic(t.id)
      show(r.message || '已丢弃', 'success')
      await refreshTopics()
    } catch (err) {
      show(errText(err), 'error')
    } finally {
      unlockCard(t.id)
    }
  }

  const confirmDelete = async () => {
    if (!target) return
    try {
      await deletePost(target.id)
      setTarget(null)
      show('已删除', 'success')
      queryClient.invalidateQueries({ queryKey: ['my-posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    } catch (err) {
      show(errText(err), 'error')
    }
  }

  // 单篇一键发布（草稿 → 已发布；后端白名单校验）
  const [pubBusy, setPubBusy] = useState<Set<number>>(() => new Set())
  const [pubAllBusy, setPubAllBusy] = useState(false)

  const doPublish = async (post: MyPostItem) => {
    if (pubBusy.has(post.id)) return
    setPubBusy((s) => new Set(s).add(post.id))
    try {
      const r = await publishPost(post.id)
      show(r.message || '已发布', 'success')
      queryClient.invalidateQueries({ queryKey: ['my-posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    } catch (err) {
      show(errText(err), 'error')
    } finally {
      setPubBusy((s) => {
        const n = new Set(s)
        n.delete(post.id)
        return n
      })
    }
  }

  // 批量发布：逐篇调接口，成功的继续、失败的计数汇总
  const publishAll = async (list: MyPostItem[]) => {
    if (pubAllBusy || list.length === 0) return
    setPubAllBusy(true)
    let ok = 0
    let fail = 0
    try {
      for (const p of list) {
        try {
          await publishPost(p.id)
          ok++
        } catch {
          fail++
        }
      }
      show(fail === 0 ? `已发布 ${ok} 篇` : `发布成功 ${ok} 篇，失败 ${fail} 篇`, fail === 0 ? 'success' : 'error')
      queryClient.invalidateQueries({ queryKey: ['my-posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    } finally {
      setPubAllBusy(false)
    }
  }

  const confirmDeleteTil = async () => {
    if (!tilTarget) return
    try {
      await deleteTil(tilTarget.id)
      setTilTarget(null)
      show('已删除', 'success')
      queryClient.invalidateQueries({ queryKey: ['my-tils'] })
      queryClient.invalidateQueries({ queryKey: ['tils'] })
      queryClient.invalidateQueries({ queryKey: ['til-heatmap'] })
    } catch (err) {
      show(errText(err), 'error')
    }
  }

  // 取消收藏（我的收藏区用）
  const unfavorite = async (postId: number) => {
    try {
      await toggleFavorite(postId)
      show('已取消收藏', 'success')
      queryClient.invalidateQueries({ queryKey: ['my-favorites'] })
    } catch (err) {
      show(errText(err), 'error')
    }
  }

  // 取消点赞（我的点赞区用）
  const unlikePost = async (postId: number) => {
    try {
      await toggleLike(postId)
      show('已取消点赞', 'success')
      queryClient.invalidateQueries({ queryKey: ['my-likes'] })
    } catch (err) {
      show(errText(err), 'error')
    }
  }

  const unlikeTil = async (tilId: number) => {
    try {
      await toggleTilLike(tilId)
      show('已取消点赞', 'success')
      queryClient.invalidateQueries({ queryKey: ['my-til-likes'] })
    } catch (err) {
      show(errText(err), 'error')
    }
  }

  return (
    <div className="mx-auto max-w-[880px] px-6 py-12">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted-foreground">$ ls ./my</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">我的管理</h1>
        </div>
        {owner && (
          <Link
            to="/write"
            className="shrink-0 rounded-md border border-green bg-green px-4 py-2 font-mono text-sm text-white transition-[filter] hover:brightness-110"
          >
            ✍ 写新文章
          </Link>
        )}
      </div>

      {/* 顶栏：今日待办 + 选题入口（常驻，不点 tab 也能出卡/去选）—— 站主工作台专属 */}
      {owner && (
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-orange/40 bg-orange/8 px-4 py-2.5">
        <span className="font-mono text-xs font-semibold tracking-wide text-orange">今日待办</span>
        {todoCount > 0 ? (
          <>
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTopicsOpen(true)
                  setTab('topics')
                }}
                className="cursor-pointer rounded-md border border-orange/50 bg-card px-2.5 py-1 font-mono text-xs text-orange transition-colors hover:border-orange"
              >
                {pendingCount} 张卡待选
              </button>
            )}
            {agentDrafts.length > 0 && (
              <button
                type="button"
                onClick={() => setTab('review')}
                className="cursor-pointer rounded-md border border-orange/50 bg-card px-2.5 py-1 font-mono text-xs text-orange transition-colors hover:border-orange"
              >
                {agentDrafts.length} 篇草稿待审
              </button>
            )}
          </>
        ) : (
          <span className="text-[12px] text-muted-foreground">暂无待办</span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTopicsOpen(true)
              setTab('topics')
            }}
            className="cursor-pointer rounded-md border border-purple/50 bg-card px-2.5 py-1 font-mono text-xs text-purple transition-colors hover:border-purple"
          >
            选题{pendingCount ? ` · ${pendingCount}` : ''}
          </button>
          <button
            type="button"
            disabled={genBusy}
            onClick={genTopics}
            className="cursor-pointer rounded-md border border-purple/50 bg-card px-2.5 py-1 font-mono text-xs text-purple transition-colors hover:border-purple disabled:opacity-50"
          >
            {genBusy ? '出卡中…' : '出 3 张候选'}
          </button>
        </div>
      </div>
      )}

      {/* 今日简报：先看再决定做不做 —— 站主工作台专属 */}
      {owner && brief && brief.items.length > 0 && (
        <section className="mt-3 rounded-lg border border-blue/35 bg-blue/5 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px]">
            <span className="text-blue">今日简报 · {brief.date.slice(5)}</span>
            {brief.items.map((it) => (
              <button
                key={it.type}
                type="button"
                onClick={() => {
                  if (it.go === 'review' || it.go === 'topics') setTab(it.go)
                }}
                className="cursor-pointer rounded-md border border-line bg-card px-2 py-0.5 text-muted-foreground hover:border-blue hover:text-blue"
              >
                <b className="text-foreground">{it.count}</b> {it.label}
              </button>
            ))}
            <button
                type="button"
                onClick={() => {
                  const tg = brief.tip_target
                  if (tg?.route === 'detail' && tg.id) {
                    navigate(`/posts/${tg.id}`)
                    return
                  }
                  if (tg?.route === 'topics') setTab('topics')
                  if (tg?.route === 'recap') setTab('posts')
                }}
                className="cursor-pointer text-muted-foreground hover:text-blue"
              >
                {brief.tip} →
              </button>
          </div>
          {brief.growth && brief.growth.length > 0 && (
            <div className="mt-2 flex flex-col gap-1">
              {brief.growth.map((g) => (
                <button
                  key={g.type}
                  type="button"
                  onClick={() => {
                    const tg = g.target
                    if (tg?.route === 'detail' && tg.id) {
                      navigate(`/posts/${tg.id}`)
                      return
                    }
                    if (g.go === 'review' || g.go === 'topics') setTab(g.go)
                    else setTab('posts')
                  }}
                  className="cursor-pointer text-left text-[12px] text-muted-foreground hover:text-blue"
                >
                  ✦ {g.text}
                </button>
              ))}
              {(brief.focus || []).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    const rid = f.target?.params?.id
                    if (f.target?.route === 'skill' && rid) {
                      navigate(`/growth/${encodeURIComponent(rid)}`)
                      return
                    }
                    const tab = f.actions?.[0]?.target && (f.actions[0].target as { tab?: string }).tab
                    if (tab === 'review' || tab === 'topics') setTab(tab)
                  }}
                  className="cursor-pointer text-left text-[12px] text-foreground hover:text-blue"
                >
                  {f.focus ? '★ ' : '· '}
                  {f.tier_bar} {f.title}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 复盘：流水线质量，服务自己 —— 站主工作台专属 */}
      {owner && report && (
        <section className="mt-3 rounded-lg border border-line bg-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
            <span className="text-foreground">复盘</span>
            <span>已发布 <b className="text-foreground">{report.posts.published}</b></span>
            <span>选题采纳 <b className="text-foreground">{report.topics.pick_rate}%</b></span>
            <span>均引用 <b className="text-foreground">{report.quality.avg_citations}</b></span>
            <span>AI 成文 <b className="text-foreground">{report.quality.llm_write_rate}%</b></span>
            <span>断点续跑 <b className="text-foreground">{report.pipeline.resume_count}</b></span>
            <span>
              {report.topics.picked} 选 / {report.topics.rejected} 弃
            </span>
          </div>
        </section>
      )}

      {/* 文章 / 待审稿 / 选题… tab；文章优先 */}
      <div className="mt-5 inline-flex max-w-full flex-wrap overflow-hidden rounded-md border border-line">
        {(
          [
            ['posts', `文章 · ${data?.list.length ?? 0}`],
            ['review', `待审稿${agentDrafts.length ? ` · ${agentDrafts.length}` : ''}`],
            ['topics', `选题${pendingCount ? ` · ${pendingCount}` : ''}`],
            ['tils', `TIL · ${tilData?.list.length ?? 0}`],
            ['favs', `收藏 · ${favData?.list.length ?? 0}`],
            ['likes', `点赞 · ${(likeData?.list.length ?? 0) + (tilLikeData?.list.length ?? 0)}`],
          ] as const
        )
          // 待审稿/选题是站主工作台专属：非站主连 tab 都不显示
          .filter(([key]) => owner || (key !== 'review' && key !== 'topics'))
          .map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`cursor-pointer border-l border-line px-4 py-1.5 font-mono text-sm transition-colors first:border-l-0 ${
              tab === key
                ? key === 'favs'
                  ? 'bg-yellow/15 text-yellow'
                  : key === 'likes'
                    ? 'bg-pink/15 text-pink'
                    : key === 'tils'
                      ? 'bg-purple/15 text-purple'
                      : key === 'topics' || key === 'review'
                        ? 'bg-orange/15 text-orange'
                        : 'bg-blue/10 text-blue'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* —— Agent 选题卡：单独 tab，先选/弃，选中才写稿 —— */}
      {owner && tab === 'topics' && (
      <section id="agent-topics" className="mt-6 rounded-xl border border-purple/35 bg-purple/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-sm text-purple">
              $ agent topics · 待选{pendingCount ? ` · ${pendingCount}` : ''}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              选中的才会调研并写成草稿；弃掉的以后不再出。三分钟点完即可。
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              不满意这批？
              <Link to="/settings" className="text-blue hover:underline">
                到设置补全职业 / 技术栈 / 简介
              </Link>
              ，下次更贴你；弃掉的题也不会再来。
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setTopicsOpen((v) => !v)}
              className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-purple hover:text-purple"
            >
              {topicsOpen ? '收起' : `展开${pendingCount ? ` (${pendingCount})` : ''}`}
            </button>
            <button
              type="button"
              disabled={genBusy}
              onClick={genTopics}
              className="cursor-pointer rounded-md border border-purple/50 bg-card px-3 py-1.5 font-mono text-xs text-purple transition-colors hover:border-purple disabled:opacity-50"
            >
              {genBusy ? '出卡中…' : '出 3 张候选'}
            </button>
            <button
              type="button"
              onClick={() => {
                setLibOpen(true)
                setTimeout(() => {
                  document.getElementById('topic-library')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }, 50)
              }}
              className={`cursor-pointer rounded-md border px-3 py-1.5 font-mono text-xs transition-colors ${
                libOpen
                  ? 'border-purple bg-purple/10 text-purple'
                  : 'border-line text-muted-foreground hover:border-purple hover:text-purple'
              }`}
            >
              题库（含已弃）{library.length ? ` ${library.length}` : ''}
            </button>
          </div>
        </div>

        {topicsOpen && (
          <>
            {topics === null && (
              <p className="mt-4 font-mono text-xs text-muted-foreground">加载选题卡…</p>
            )}
            {topics !== null && topics.length === 0 && (
              <p className="mt-4 rounded-lg border border-dashed border-line bg-card px-4 py-6 text-center text-[13px] text-muted-foreground">
                暂无待选卡。点「出 3 张候选」来一批；
                <Link to="/settings" className="text-blue hover:underline">
                  完善资料
                </Link>
                会让题目更准。
              </p>
            )}
            {topicSkill && (
              <p className="mb-2 text-[12px] text-muted-foreground">
                筛选 #{topicSkill}{' '}
                <button type="button" className="text-blue hover:underline" onClick={() => setTopicSkill('')}>
                  清除
                </button>
              </p>
            )}
            {topics !== null && topics.filter((x) => matchTopicSkill(x, topicSkill)).length > 0 && (
              <ul className="mt-4 flex flex-col gap-3">
                {topics.filter((x) => matchTopicSkill(x, topicSkill)).map((t) => (
                  <li key={t.id} className="rounded-lg border border-line bg-card p-[14px_16px]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {t.domain && (
                            <span className="rounded-full border border-blue/40 bg-blue/10 px-2 py-0.5 font-mono text-[10px] text-blue">
                              {t.domain}
                            </span>
                          )}
                          {t.takes && (
                            <span className="font-mono text-[10px] text-muted-foreground">{t.takes}</span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-[15px] font-bold leading-snug">{t.title}</h3>
                        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{t.angle}</p>
                        {t.scenarios && (
                          <p className="mt-1.5 text-[13px] leading-relaxed">
                            <span className="font-mono text-[11px] text-orange">用在哪：</span>
                            {t.scenarios}
                          </p>
                        )}
                        {t.payoff && (
                          <p className="mt-1 text-[13px] leading-relaxed">
                            <span className="font-mono text-[11px] text-green">读完能：</span>
                            {t.payoff}
                          </p>
                        )}
                        <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                          写给：{t.audience}
                          {t.keywords?.length ? ` · #${t.keywords.join(' #')}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          disabled={busyCards.has(t.id)}
                          onClick={() => doPick(t)}
                          className="cursor-pointer rounded-md border border-green bg-green px-3 py-1.5 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
                        >
                          {busyCards.has(t.id) ? '生成中…' : '选，写稿'}
                        </button>
                        <button
                          type="button"
                          disabled={busyCards.has(t.id)}
                          onClick={() => doReject(t)}
                          className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink disabled:opacity-50"
                        >
                          弃
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {/* 题库面板：右上角「题库」跳到这里；出过的题都留着，含已弃可捞回 */}
        {libOpen && (
          <div id="topic-library" className="mt-6 scroll-mt-24 border-t border-dashed border-line pt-4">
            <p className="text-[12px] text-muted-foreground">
              出过的题都留档；「重新入列」不重新生成、不费额度。
            </p>
            {library.length === 0 && (
              <p className="mt-2 text-[12px] text-muted-foreground">题库还空着。</p>
            )}
            <ul className="mt-3 flex flex-col gap-3">
              {library.map((t) => (
                <li
                  key={t.id}
                  className={`rounded-lg border p-[14px_16px] ${
                    t.status === 'picked'
                      ? 'border-green/35 bg-green/5'
                      : t.status === 'rejected'
                        ? 'border-line bg-card opacity-90'
                        : 'border-purple/35 bg-purple/5'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                            t.status === 'picked'
                              ? 'border border-green/40 bg-green/10 text-green'
                              : t.status === 'rejected'
                                ? 'border border-pink/40 bg-pink/10 text-pink'
                                : 'border border-blue/40 bg-blue/10 text-blue'
                          }`}
                        >
                          {t.status === 'picked' ? '已选' : t.status === 'rejected' ? '已弃' : '待选'}
                        </span>
                        {t.domain && (
                          <span className="rounded-full border border-blue/40 bg-blue/10 px-2 py-0.5 font-mono text-[10px] text-blue">
                            {t.domain}
                          </span>
                        )}
                        {t.takes && (
                          <span className="font-mono text-[10px] text-muted-foreground">{t.takes}</span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-[15px] font-bold leading-snug">{t.title}</h3>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{t.angle}</p>
                      {t.scenarios && (
                        <p className="mt-1.5 text-[13px] leading-relaxed">
                          <span className="font-mono text-[11px] text-orange">用在哪：</span>
                          {t.scenarios}
                        </p>
                      )}
                      {t.payoff && (
                        <p className="mt-1 text-[13px] leading-relaxed">
                          <span className="font-mono text-[11px] text-green">读完能：</span>
                          {t.payoff}
                        </p>
                      )}
                      <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        写给：{t.audience || '开发者'}
                        {t.keywords?.length ? ` · #${t.keywords.join(' #')}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {t.status === 'rejected' && (
                        <button
                          type="button"
                          disabled={busyCards.has(t.id)}
                          onClick={() => doRevive(t)}
                          className="cursor-pointer rounded-md border border-green bg-green px-3 py-1.5 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
                        >
                          {busyCards.has(t.id) ? '生成中…' : '重新入列'}
                        </button>
                      )}
                      {t.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyCards.has(t.id)}
                            onClick={() => doPick(t)}
                            className="cursor-pointer rounded-md border border-green bg-green px-3 py-1.5 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
                          >
                            {busyCards.has(t.id) ? '生成中…' : '选，写稿'}
                          </button>
                          <button
                            type="button"
                            disabled={busyCards.has(t.id)}
                            onClick={() => doReject(t)}
                            className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-pink hover:text-pink disabled:opacity-50"
                          >
                            弃
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      )}

      {/* —— 我的文章：Agent 草稿 / 自己的草稿 / 已发布 —— */}
      {tab === 'posts' && (
        <>
          {isPending && <p className="mt-8 font-mono text-sm text-muted-foreground">加载中…</p>}
          {isError && <p className="mt-8 font-mono text-sm text-pink">出错了：{error.message}</p>}

          {data && data.list.length === 0 && (
            <div className="mt-8 rounded-xl border border-dashed border-line bg-card p-14 text-center">
              <div className="mb-3 font-mono text-4xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted)]">
                00
              </div>
              <h3 className="text-[17px] font-bold">还没有写过文章</h3>
              <p className="mt-2 text-[13px] text-muted-foreground">
                {owner
                  ? '点右上角「写新文章」，或在上面选一张选题卡让 Agent 先起稿。'
                  : '本站由站主独立编辑，登录账号可以收藏与点赞喜欢的文章。'}
              </p>
            </div>
          )}

          {humanDrafts.length > 0 && (
            <>
              <div className="mt-8 mb-2 flex items-center justify-between gap-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-orange">我的草稿</p>
                {owner && (
                  <button
                    type="button"
                    disabled={pubAllBusy}
                    onClick={() => publishAll(humanDrafts)}
                    className="cursor-pointer rounded-md border border-green bg-green px-3 py-1 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
                  >
                    {pubAllBusy ? '发布中…' : `全部发布 · ${humanDrafts.length}`}
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-3">
                {humanDrafts.map((post) => (
                  <PostRow
                    key={post.id}
                    post={post}
                    onDelete={() => setTarget(post)}
                    onPublish={owner ? () => doPublish(post) : undefined}
                    publishing={pubBusy.has(post.id)}
                  />
                ))}
              </div>
            </>
          )}

          {published.length > 0 && (
            <>
              <p className="mt-8 mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-green">
                已发布
              </p>
              <div className="flex flex-col gap-3">
                {published.map((post) => (
                  <PostRow key={post.id} post={post} onDelete={() => setTarget(post)} />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* —— 待审稿：Agent 产稿单独一栏，和「文章」分开 —— */}
      {owner && tab === 'review' && (
        <>
          <div className="mt-8 flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-sm text-muted-foreground">$ agent drafts · 待你审</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">Agent 草稿</h2>
              <p className="mt-1.5 max-w-[520px] text-[13px] text-muted-foreground">
                机器写的初稿都在这里。点「去审 / 编辑」改事实和口吻，或直接一键发布。
              </p>
            </div>
            {agentDrafts.length > 0 && owner && (
              <button
                type="button"
                disabled={pubAllBusy}
                onClick={() => publishAll(agentDrafts)}
                className="shrink-0 cursor-pointer rounded-md border border-green bg-green px-4 py-2 font-mono text-sm text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
              >
                {pubAllBusy ? '发布中…' : `全部发布 · ${agentDrafts.length}`}
              </button>
            )}
          </div>
          {agentDrafts.length === 0 && (
            <div className="mt-6 rounded-xl border border-dashed border-line bg-card p-10 text-center">
              <p className="text-[13px] text-muted-foreground">
                暂无待审稿。去「选题」选一张卡，Agent 会写到这里。
              </p>
            </div>
          )}
          {agentDrafts.length > 0 && (
            <div className="mt-6 flex flex-col gap-3">
              {agentDrafts.map((post) => (
                <PostRow
                  key={post.id}
                  post={post}
                  highlight={justPickedId === post.id}
                  onDelete={() => setTarget(post)}
                  onPublish={owner ? () => doPublish(post) : undefined}
                  publishing={pubBusy.has(post.id)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* —— 我的 TIL —— */}
      {tab === 'tils' && (
        <>
          <div className="mt-8 flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-sm text-muted-foreground">$ ls ./my-tils</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">我的 TIL</h2>
            </div>
            <Link
              to="/write?mode=til"
              className="shrink-0 rounded-md border border-green bg-green px-4 py-2 font-mono text-sm text-white transition-[filter] hover:brightness-110"
            >
              ⚡ 记一条 TIL
            </Link>
          </div>

          {tilPending && <p className="mt-6 font-mono text-sm text-muted-foreground">加载中…</p>}

          {tilData && tilData.list.length === 0 && (
            <div className="mt-6 rounded-xl border border-dashed border-line bg-card p-10 text-center">
              <p className="text-[13px] text-muted-foreground">还没有记过 TIL。一两句话 + 一段代码就算一条。</p>
            </div>
          )}

      <div className="mt-6 flex flex-col gap-3">
        {tilData?.list.map((til) => (
          <div
            key={til.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-card p-[18px_22px] transition-colors hover:border-blue"
          >
            <span className="rounded-full border border-orange/40 bg-orange/10 px-2.5 py-0.5 font-mono text-[11px] text-orange">
              ⚡ TIL
            </span>
            <Link
              to={`/til#til-${til.id}`}
              className="min-w-0 flex-1 font-bold transition-colors hover:text-blue"
            >
              {til.title}
            </Link>
            <span className="font-mono text-xs text-muted-foreground">{til.created_at.slice(0, 10)}</span>
            <div className="flex gap-2">
              <Link
                to={`/write?mode=til&id=${til.id}`}
                className="rounded-md border border-line px-3 py-1.5 font-mono text-xs transition-colors hover:border-blue hover:text-blue"
              >
                ✎ 编辑
              </Link>
              <button
                type="button"
                onClick={() => setTilTarget(til)}
                className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
              >
                删除
              </button>
            </div>
          </div>
        ))}
          </div>
        </>
      )}

      {/* —— 我的收藏 —— */}
      {tab === 'favs' && (
        <>
          <div className="mt-8">
            <div>
              <p className="font-mono text-sm text-muted-foreground">$ ls ./my-stars</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">我的收藏</h2>
            </div>
          </div>

        {favPending && <p className="mt-6 font-mono text-sm text-muted-foreground">加载中…</p>}

        {favData && favData.list.length === 0 && (
          <div className="mt-6 rounded-xl border border-dashed border-line bg-card p-10 text-center">
            <p className="text-[13px] text-muted-foreground">还没有收藏。在文章里点 ☆ 收藏，之后就能在这找到。</p>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3">
          {favData?.list.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-card p-[18px_22px] transition-colors hover:border-blue"
            >
              <span className="rounded-full border border-purple/40 bg-purple/10 px-2.5 py-0.5 font-mono text-[11px] text-purple">
                ★ 收藏
              </span>
              <Link
                to={`/posts/${p.id}`}
                className="min-w-0 flex-1 font-bold transition-colors hover:text-blue"
              >
                {p.title}
              </Link>
              <span className="font-mono text-xs text-muted-foreground">{p.created_at.slice(0, 10)}</span>
              <button
                type="button"
                onClick={() => unfavorite(p.id)}
                className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
              >
                取消收藏
              </button>
            </div>
          ))}
        </div>
        </>
      )}

      {/* —— 我的点赞（文章 + TIL，两种回顾动机和收藏分开） —— */}
      {tab === 'likes' && (
        <>
          <div className="mt-8">
            <p className="font-mono text-sm text-muted-foreground">$ ls ./my-likes</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight">我的点赞</h2>
            <p className="mt-1.5 text-[13px] text-muted-foreground">读完说「好」的那些 —— 收藏是以后要读，这里是回味。</p>
          </div>

          {(likePending || tilLikePending) && (
            <p className="mt-6 font-mono text-sm text-muted-foreground">加载中…</p>
          )}

          {likeData && tilLikeData && likeData.list.length === 0 && tilLikeData.list.length === 0 && (
            <div className="mt-6 rounded-xl border border-dashed border-line bg-card p-10 text-center">
              <p className="text-[13px] text-muted-foreground">还没有点过赞。在文章或 TIL 里点 ♥，之后就能在这找到。</p>
            </div>
          )}

          {likeData && likeData.list.length > 0 && (
            <>
              <p className="mt-6 mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">posts</p>
              <div className="flex flex-col gap-3">
                {likeData.list.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-card p-[18px_22px] transition-colors hover:border-blue"
                  >
                    <span className="rounded-full border border-pink/40 bg-pink/10 px-2.5 py-0.5 font-mono text-[11px] text-pink">
                      ♥ 文章
                    </span>
                    <Link
                      to={`/posts/${p.id}`}
                      className="min-w-0 flex-1 font-bold transition-colors hover:text-blue"
                    >
                      {p.title}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">{p.created_at.slice(0, 10)}</span>
                    <button
                      type="button"
                      onClick={() => unlikePost(p.id)}
                      className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
                    >
                      取消点赞
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tilLikeData && tilLikeData.list.length > 0 && (
            <>
              <p className="mt-8 mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">til</p>
              <div className="flex flex-col gap-3">
                {tilLikeData.list.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-card p-[18px_22px] transition-colors hover:border-blue"
                  >
                    <span className="rounded-full border border-orange/40 bg-orange/10 px-2.5 py-0.5 font-mono text-[11px] text-orange">
                      ♥ TIL
                    </span>
                    <Link
                      to={`/til#til-${t.id}`}
                      className="min-w-0 flex-1 font-bold transition-colors hover:text-blue"
                    >
                      {t.title}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">{t.created_at.slice(0, 10)}</span>
                    <button
                      type="button"
                      onClick={() => unlikeTil(t.id)}
                      className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
                    >
                      取消点赞
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <ConfirmModal
        open={target !== null}
        title="删除文章"
        description={`确定删除《${target?.title}》吗？删除后不可恢复。`}
        onConfirm={confirmDelete}
        onCancel={() => setTarget(null)}
      />
      <ConfirmModal
        open={tilTarget !== null}
        title="删除 TIL"
        description={`确定删除「${tilTarget?.title}」吗？删除后不可恢复。`}
        onConfirm={confirmDeleteTil}
        onCancel={() => setTilTarget(null)}
      />

      <BackToTop />
    </div>
  )
}
