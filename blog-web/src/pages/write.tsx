// 【页面】写作台：Markdown 编辑 + 实时预览（防抖）+ 快捷工具条 + 发布/存草稿；带 /write/:id 编辑模式。
// 双模式（设计稿约定）：文章（分类单选 + 标签 ≤3，可存草稿）/ TIL（?mode=til，标签 ≤2，可带来源链接）。
// TIL 编辑：/write?mode=til&id=<TIL id>（从「我的」管理页进）。
// 用在：路由 /write、/write/:id（登录后）
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { createPost, updatePost } from '@/api/posts'
import { createTil, updateTil } from '@/api/tils'
import { usePost } from '@/hooks/use-posts'
import AgentLead from '@/components/agent-lead'
import { useTil } from '@/hooks/use-tils'
import { useTags, useSeries } from '@/hooks/use-catalog'
import MarkdownView from '@/components/markdown-view'
import TagInput from '@/components/tag-input'
import { getLlmConfig, llmDraftStream } from '@/api/llm'
import { errText, useToast } from '@/contexts/toast'
import { useAuth } from '@/contexts/auth'
import { CATEGORIES } from '@/lib/categories'
import { site } from '@/config/site'

const TOOLS: Array<{ title: string; label: string; before: string; after: string; ph: string }> = [
  { title: '加粗', label: 'B', before: '**', after: '**', ph: '加粗文字' },
  { title: '斜体', label: 'I', before: '*', after: '*', ph: '斜体文字' },
  { title: '标题', label: 'H', before: '\n## ', after: '\n', ph: '小节标题' },
  { title: '引用', label: '❯', before: '\n> ', after: '\n', ph: '引文' },
  { title: '代码', label: '{ }', before: '\n```js\n', after: '\n```\n', ph: '// 代码' },
  { title: '图片', label: 'img', before: '![', after: '](https://)', ph: '图片说明' },
  { title: '列表', label: '≡', before: '\n- ', after: '\n', ph: '列表项' },
  { title: '链接', label: '⌘', before: '[', after: '](https://)', ph: '链接文字' },
]

export default function Write() {
  const { id } = useParams()
  const { user, owner } = useAuth()
  const postId = Number(id)
  const isEdit = Number.isFinite(postId) && postId > 0
  // 双模式：?mode=til 进 TIL 模式；TIL 编辑带 ?mode=til&id=N（文章编辑 /write/:id 锁定文章模式）
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'post' | 'til'>(params.get('mode') === 'til' ? 'til' : 'post')
  const isTil = mode === 'til'
  const tilId = Number(params.get('id'))
  const isTilEdit = isTil && Number.isFinite(tilId) && tilId > 0

  // 非站主：写作台整页不给编辑器——个人独立编辑站点，发文需站主开通（后端白名单兜底）
  if (user && !owner) {
    return (
      <div className="mx-auto max-w-[720px] px-6 py-24 text-center">
        <div className="mb-4 font-mono text-5xl text-muted-foreground/40">✍</div>
        <h1 className="text-2xl font-extrabold tracking-tight">本站由站主独立编辑</h1>
        <p className="mx-auto mt-4 max-w-[460px] text-sm leading-relaxed text-muted-foreground">
          发文功能仅对站主开放。想投稿、转载或开通发文权限？请联系站主
          <span className="font-mono text-foreground"> {site.name}</span>
          {site.contacts?.email ? (
            <>
              {' '}
              <a href={`mailto:${site.contacts.email}`} className="text-blue hover:underline">
                {site.contacts.email}
              </a>
            </>
          ) : null}
          ，站主审核后可由站主发布。
        </p>
        <Link
          to="/"
          className="mt-8 inline-block rounded-md border border-green bg-green px-5 py-2 font-mono text-sm text-white transition-[filter] hover:brightness-110"
        >
          ← 回首页
        </Link>
      </div>
    )
  }

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [seriesId, setSeriesId] = useState<number | null>(null) // 归属系列（可选，挂进 /series 专栏）
  const [seriesOrder, setSeriesOrder] = useState('') // 系列内槽位（可空，空则按时间排）
  const [seriesRole, setSeriesRole] = useState<'main' | 'extra'>('main') // 主篇（一槽一篇）/ 扩展篇（同槽可挂多篇）
  const [sourceUrl, setSourceUrl] = useState('')
  const [preview, setPreview] = useState('')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)

  // AI 起草（流式打字机）：标题+正文当提示词；标题一出即填，正文逐字流入替换提示词
  const aiDraft = async () => {
    const cfg = getLlmConfig()
    if (!cfg) {
      show('先配置 API Key 才能 AI 起草（⚙ 设置 → AI 配置）', 'error')
      return
    }
    const hint = `${title}\n${content}`.trim()
    if (!hint) {
      show('先写两句你想记什么，AI 才有提示词', 'error')
      return
    }
    setAiBusy(true)
    let started = false // 正文首段到了才替换提示词（失败时提示词还在）
    try {
      await llmDraftStream(cfg, mode, hint, {
        onTitle: (t) => setTitle(t),
        onTags: (ts) => setTags(ts.slice(0, isTil ? 2 : 3)),
        onContent: (d) => {
          if (!started) {
            started = true
            setContent(d)
          } else {
            setContent((c) => c + d)
          }
        },
      })
      show('草稿已生成，继续编辑即可', 'success')
    } catch (e) {
      show(errText(e), 'error')
    } finally {
      setAiBusy(false)
    }
  }
  const navigate = useNavigate()
  const { show } = useToast()

  const { data: postData, isPending: loadingPost } = usePost(isEdit ? postId : 0)
  const { data: tilData, isPending: loadingTil } = useTil(isTilEdit ? tilId : 0)
  const { data: tagData } = useTags()
  const { data: seriesData } = useSeries()
  const seriesList = seriesData?.list ?? []
  // 序号槽位：选中系列后可下拉选择。一槽一篇主篇（被占禁选），扩展篇可挂到任意槽
  const currentSeries = seriesList.find((s) => s.id === seriesId)
  const slotMain = new Map<number, string>() // 槽位 → 主篇标题
  const slotExtras = new Map<number, number>() // 槽位 → 扩展篇数
  for (const p of currentSeries?.posts ?? []) {
    if (p.series_order == null || p.id === postId) continue
    if ((p.series_role ?? 'main') === 'main') slotMain.set(p.series_order, p.title)
    else slotExtras.set(p.series_order, (slotExtras.get(p.series_order) ?? 0) + 1)
  }
  // 空位提示用系列课节名（第 n 篇 ≈ 第 n 节课），写什么一目了然
  const lessonBySlot = new Map<number, string>()
  ;(currentSeries?.lessons ?? [])
    .slice()
    .sort((a, b) => a.sort - b.sort)
    .forEach((l, i) => lessonBySlot.set(i + 1, l.title))
  const orderSlots =
    Math.max(
      currentSeries?.planned ?? 0,
      ...slotMain.keys(),
      ...slotExtras.keys(),
      ...lessonBySlot.keys(),
      Number(seriesOrder) || 0,
      0,
    ) + 1

  // 编辑模式：载入旧文回填（含分类、标签）
  useEffect(() => {
    if (postData) {
      setTitle(postData.title)
      setContent(postData.content)
      setCategory(postData.category)
      setTags(postData.tags ?? [])
      setSeriesId(postData.series_id ?? null)
      setSeriesOrder(postData.series_order != null ? String(postData.series_order) : '')
      setSeriesRole(postData.series_role === 'extra' ? 'extra' : 'main')
    }
  }, [postData])

  // TIL 编辑：载入旧 TIL 回填（含标签、来源）
  useEffect(() => {
    if (tilData) {
      setTitle(tilData.title)
      setContent(tilData.content)
      setTags(tilData.tags ?? [])
      setSeriesId(null)
      setSeriesOrder('')
      setSourceUrl(tilData.source_url ?? '')
    }
  }, [tilData])

  // 实时预览：300ms 防抖，避免每敲一个字都渲染
  useEffect(() => {
    const id2 = setTimeout(() => setPreview(content), 300)
    return () => clearTimeout(id2)
  }, [content])

  const wrap = (before: string, after: string, ph: string) => {
    const ta = taRef.current
    if (!ta) return
    const s = ta.selectionStart
    const e = ta.selectionEnd
    const txt = ta.value.slice(s, e) || ph
    ta.setRangeText(before + txt + after, s, e, 'select')
    setContent(ta.value)
    ta.focus()
  }

  const save = async (status: 'draft' | 'published') => {
    if (!title.trim() || !content.trim()) {
      setError('标题和正文不能为空')
      return
    }
    if (isTil && title.trim().length > 60) {
      setError('TIL 标题最多 60 字')
      return
    }
    setPending(true)
    setError('')
    try {
      // TIL 模式：新建只有"记一条"（没有草稿态）；编辑则 PUT 回原条目
      if (isTil) {
        const input = {
          title: title.trim(),
          content,
          tags,
          ...(sourceUrl.trim() ? { source_url: sourceUrl.trim() } : {}),
        }
        if (isTilEdit) {
          await updateTil(tilId, input)
          show('TIL 已更新', 'success')
          navigate(`/til#til-${tilId}`)
          return
        }
        await createTil(input)
        show('TIL 已发布', 'success')
        navigate('/til')
        return
      }
      const input = {
        title: title.trim(),
        content,
        status,
        tags,
        category,
        series_id: seriesId,
        series_order: seriesOrder.trim() ? Number(seriesOrder) : null,
        series_role: seriesRole,
      }
      if (isEdit) {
        await updatePost(postId, input)
        if (status === 'published') {
          navigate(`/posts/${postId}`)
          return
        }
      } else {
        const { id: newId } = await createPost(input)
        if (status === 'published') {
          navigate(`/posts/${newId}`)
          return
        }
      }
      setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }))
      show('已存草稿', 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
      show(errText(err), 'error')
    } finally {
      setPending(false)
    }
  }

  const publishedSaved = postData?.status === 'published'

  return (
    <div className="flex h-screen flex-col">
      {/* 顶栏 */}
      <div className="flex items-center gap-4 border-b border-line bg-card px-5 py-3">
        <Link to="/" className="shrink-0 font-mono text-[15px] font-bold">
          <span className="text-green">~/</span>
          {site.name}
        </Link>

        {/* 模式切换：文章 / TIL（编辑时锁定对应模式） */}
        <div className="flex shrink-0 overflow-hidden rounded-md border border-line">
          {(['post', 'til'] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={isEdit || isTilEdit}
              onClick={() => setMode(m)}
              className={`cursor-pointer border-none px-2.5 py-1.5 font-mono text-[11px] disabled:cursor-not-allowed ${
                mode === m ? 'bg-blue text-white' : 'bg-card text-muted-foreground'
              }`}
            >
              {m === 'post' ? '文章' : '⚡ TIL'}
            </button>
          ))}
        </div>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={isTil ? 60 : undefined}
          placeholder={isTil ? '今天学到了什么？（一句话标题，≤60 字）' : '输入文章标题…'}
          className="min-w-0 flex-1 bg-transparent text-[19px] font-bold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground"
        />
        <span className="shrink-0 rounded-full border border-green/45 bg-green/10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-green">
          ●{' '}
          {savedAt
            ? `draft saved ${savedAt}`
            : isTil
              ? isTilEdit
                ? 'editing · til'
                : 'new til'
              : isEdit
                ? publishedSaved
                  ? 'editing · published'
                  : 'editing · draft'
                : 'new draft'}
        </span>
        {!isTil && (!isEdit || !publishedSaved) && (
          <button
            type="button"
            disabled={pending}
            onClick={() => save('draft')}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-line bg-card px-3.5 py-2 font-mono text-xs transition-[filter] hover:brightness-110 disabled:opacity-60"
          >
            存草稿
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => save('published')}
          className="shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-green bg-green px-3.5 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-60"
        >
          {pending ? '…' : isTil ? (isTilEdit ? '保存修改' : '$ write til') : isEdit && publishedSaved ? '保存修改' : '$ publish'}
        </button>
      </div>

      {/* 分类 / 标签条（设计稿 .til-bar）：文章模式带分类单选，TIL 模式只有标签 + 来源 */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-line bg-card px-5 py-2 font-mono text-[11px] text-muted-foreground">
        {!isTil && (
          <>
            <span className="tracking-[0.16em]">分类</span>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(category === c ? null : c)}
                className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
                  category === c
                    ? 'border-blue bg-blue/12 text-blue'
                    : 'border-line bg-transparent text-muted-foreground hover:border-blue hover:text-blue'
                }`}
              >
                {c}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-line" />
            <span className="tracking-[0.16em]">标签</span>
          </>
        )}
        {isTil && <span className="tracking-[0.16em]">TAGS</span>}
        <TagInput
          tags={tags}
          onChange={setTags}
          max={isTil ? 2 : 3}
          suggestions={(tagData?.list ?? []).map((t) => t.name)}
        />
        {isTil && (
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="🔗 来源链接（可选）：MDN、推文、文档…"
            className="min-w-[200px] flex-1 rounded-md border border-line bg-background px-2.5 py-[5px] text-[11px] text-foreground outline-none placeholder:text-muted-foreground focus:border-blue"
          />
        )}
        <span className="ml-auto">
          {isTil ? '⚡ TIL · 建议 280 字以内，写长了就该写成文章 · 发布即双端可见' : '分类用于筛选与归档 · 标签最多 3 个'}
        </span>
      </div>

      {/* 归属系列（仅文章模式）：选了之后文章挂进 /series 对应专栏 */}
      {!isTil && (
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line bg-card px-5 py-2 font-mono text-[11px] text-muted-foreground">
          <span className="tracking-[0.16em]">系列</span>
          <select
            value={seriesId ?? ''}
            onChange={(e) => setSeriesId(e.target.value ? Number(e.target.value) : null)}
            className="cursor-pointer rounded-full border border-line bg-background px-2.5 py-0.5 font-mono text-[11px] text-foreground outline-none"
          >
            <option value="">不进系列</option>
            {seriesList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {seriesId != null && (
            <>
              <span className="tracking-[0.16em]">身份</span>
              {(['main', 'extra'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSeriesRole(r)}
                  className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
                    seriesRole === r
                      ? 'border-green bg-green/12 text-green'
                      : 'border-line text-muted-foreground hover:border-green hover:text-green'
                  }`}
                  title={r === 'main' ? '课后主篇：一个槽位只允许一篇' : '扩展篇：同槽可挂多篇，跟随主篇'}
                >
                  {r === 'main' ? '主篇' : '扩展篇'}
                </button>
              ))}
              <span className="tracking-[0.16em]">序号</span>
              <select
                value={seriesOrder}
                onChange={(e) => setSeriesOrder(e.target.value)}
                className="cursor-pointer rounded-full border border-line bg-background px-2.5 py-0.5 font-mono text-[11px] text-foreground outline-none"
              >
                <option value="">自动（按时间排）</option>
                {Array.from({ length: orderSlots }, (_, n) => n + 1).map((n) => {
                  const mainTitle = slotMain.get(n)
                  const extras = slotExtras.get(n) ?? 0
                  // 主篇模式：已有主篇的槽位禁选（一槽一篇）；扩展篇：任意槽可挂
                  const blocked = seriesRole === 'main' && mainTitle != null
                  const label =
                    mainTitle != null
                      ? `第 ${n} 篇 · ${seriesRole === 'extra' ? `扩展到《${mainTitle}》下` : `主篇《${mainTitle}》已占`}${extras ? ` · 已有扩展 ${extras} 篇` : ''}`
                      : `第 ${n} 篇 · ${lessonBySlot.get(n) ?? '空位'}${extras ? ` · 已有扩展 ${extras} 篇` : ''}`
                  return (
                    <option key={n} value={String(n)} disabled={blocked}>
                      {label}
                    </option>
                  )
                })}
              </select>
              <button
                type="button"
                onClick={() => {
                  setSeriesId(null)
                  setSeriesOrder('')
                }}
                className="cursor-pointer text-muted-foreground hover:text-pink"
              >
                ✕
              </button>
            </>
          )}
          <span className="ml-auto">一槽一篇主篇 · 扩展篇同槽跟随主篇 · 序号选「自动」按时间排</span>
        </div>
      )}

      {/* Agent 稿的选题卡导语（存库字段，不在正文里）——编辑/预览同见，和详情页同款紫卡 */}
      {postData?.agent_topic && (
        <div className="px-6 pt-5">
          <AgentLead topic={postData.agent_topic} />
        </div>
      )}

      {/* 双栏：编辑 / 预览 */}
      <div className="grid min-h-0 flex-1 grid-cols-1 min-[880px]:grid-cols-2">
        <div className="flex min-h-0 flex-col border-line min-[880px]:border-r">
          <div className="flex items-center justify-between border-b border-line bg-card2 px-3.5 py-2 font-mono text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
              <span className="ml-2">draft.md</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={aiDraft}
                disabled={aiBusy}
                className="cursor-pointer rounded-full border border-purple/50 bg-purple/10 px-2.5 py-0.5 text-[11px] text-purple transition-colors hover:bg-purple hover:text-white disabled:opacity-60"
                title="把当前标题+正文当提示词，生成草稿替换"
              >
                {aiBusy ? '✦ 起草中…' : '✦ AI 起草'}
              </button>
              <span>markdown</span>
            </div>
          </div>
          <textarea
            ref={taRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
            placeholder="用 Markdown 开始写…（支持 :::tip / :::warn / :::bug 提示块）"
            className="min-h-0 flex-1 resize-none bg-background p-5 font-mono text-[13.5px] leading-[1.9] text-foreground outline-none"
            style={{
              backgroundImage: 'radial-gradient(var(--line) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
        </div>

        <div className="hidden min-h-0 flex-col min-[880px]:flex">
          <div className="flex items-center justify-between border-b border-line bg-card2 px-3.5 py-2 font-mono text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
              <span className="ml-2">preview</span>
            </div>
            <span className="flex items-center gap-1.5 text-green">
              <i className="h-[7px] w-[7px] rounded-full bg-green shadow-[0_0_8px_var(--green)]" />
              live preview
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-background px-7 py-5">
            {preview.trim() ? (
              <MarkdownView content={preview} />
            ) : (
              <p className="font-mono text-sm text-muted-foreground">在左侧输入内容，这里实时预览。</p>
            )}
          </div>
        </div>
      </div>

      {/* 底栏 */}
      <div className="flex h-[52px] items-center gap-4 border-t border-line bg-card px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
        {!isTil && (
          <div className="flex overflow-hidden rounded-md border border-line">
            {TOOLS.map((t) => (
              <button
                key={t.title}
                type="button"
                title={t.title}
                onClick={() => wrap(t.before, t.after, t.ph)}
                className="h-8 w-[34px] cursor-pointer border-r border-line bg-card text-xs last:border-r-0 hover:bg-blue hover:text-white"
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <span className="normal-case tracking-normal">
          {(isEdit && loadingPost) || (isTilEdit && loadingTil)
            ? '载入旧文…'
            : isTil
              ? `${content.length} 字 · 建议 280 字内`
              : `${content.length} 字 · 约 ${Math.max(1, Math.ceil(content.length / 400))} 分钟${savedAt ? ` · auto-saved ${savedAt}` : ''}`}
        </span>
        {error && <span className="normal-case tracking-normal text-pink">ERR · {error}</span>}
      </div>
    </div>
  )
}
