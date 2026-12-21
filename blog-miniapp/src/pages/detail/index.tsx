// 【页面】文章详情：进度条 + 文章头 + Markdown 正文（rich-text）+ 读完可以问 + 底部操作栏（赞/藏/问AI）。
// 「读完可以问」和 web 同逻辑：模板三问（标题/小节即时拼）+「让 AI 按本文出题」（后端按篇缓存，可换一批），
// 点任何问题都带 post_id 进问答页——RAG 会把本文当核心资料。
// 对照设计稿 miniapp/detail.html。用在：首页/搜索点文章进入（navigateTo，带 ?id=）
import { useEffect, useMemo, useState } from 'react'
import Taro, { useLoad, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Input, ScrollView } from '@tarojs/components'
import { fetchPost, toggleLike, toggleFavorite } from '../../api/posts'
import { fetchAiSuggest } from '../../api/ai'
import { getLlmConfig } from '../../api/llm'
import { currentUser } from '../../api/auth'
import { AI_ENTRY_ENABLED } from '../../config/release'
import type { Post } from '../../api/types'
import { parseMarkdown, extractHeadings } from '../../lib/markdown'
import MdBody from '../../components/md-body'
import { useTheme } from '../../lib/theme'
import NavBar from '../../components/nav-bar'
import './index.css'

// 模板出题（0 token）：标题 + 正文小节直接拼，和 web 的 templateQuestions 同算法
function templateQuestions(post: Post): string[] {
  const headings = parseMarkdown(post.content || '')
    .filter((b) => b.type === 'h2' || b.type === 'h3')
    .map((b) => (b.text ?? '').replace(/[*`#]/g, ''))
    .filter(Boolean)
  const qs = [`《${post.title}》讲了什么？`]
  for (const h of headings) {
    if (qs.length >= 3) break
    qs.push(`文中的「${h}」能展开讲讲吗？`)
  }
  if (qs.length < 3) qs.push('文中的核心观点有哪些？')
  if (qs.length < 3) qs.push('能举个实际应用的例子吗？')
  return qs.slice(0, 3)
}

export default function Detail() {
  const theme = useTheme()
  const [id, setId] = useState(0)
  const [post, setPost] = useState<Post | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [errMsg, setErrMsg] = useState('')
  const [progress, setProgress] = useState(0)
  // 点赞/收藏：真数据（详情接口带计数和我的标记）
  const [inter, setInter] = useState({ likes: 0, favorites: 0, liked: false, favorited: false })
  // 标题过长：默认两行收起，点整行标题展开完整换行/再点收起（右下角小箭头，超出才显示）
  const [titleOpen, setTitleOpen] = useState(false)
  // 全文大纲：☰ 按钮弹出，点章节锚点跳转
  const [tocOpen, setTocOpen] = useState(false)
  const [scrollIntoView, setScrollIntoView] = useState<string | undefined>(undefined) // 锚点跳转；undefined = 不传（传 '' 会滚到顶）
  const [askText, setAskText] = useState('')
  const [aiQuestions, setAiQuestions] = useState<string[]>([])
  const [sugBusy, setSugBusy] = useState(false)

  useLoad((options) => {
    const pid = Number(options?.id ?? 0)
    setId(pid)
    fetchPost(pid)
      .then((p) => {
        setPost(p)
        setInter({ likes: p.likes ?? 0, favorites: p.favorites ?? 0, liked: !!p.liked, favorited: !!p.favorited })
        setState('ok')
        Taro.setNavigationBarTitle({ title: p.title.slice(0, 12) })
        // 已生成过的题免费拉出来显示（cached=1 不生成、零 token）；没配 key 也照样看得到
        if (currentUser()) {
          fetchAiSuggest(pid, false, true)
            .then((d) => {
              const tpl = templateQuestions(p)
              setAiQuestions((d.questions ?? []).filter((q) => !tpl.includes(q)))
            })
            .catch(() => {})
        }
      })
      .catch((e) => {
        setErrMsg((e as Error)?.message || '文章加载失败')
        setState('error')
      })
  })

  // 赞/藏开关（未登录先拦）
  const doLike = async () => {
    if (!currentUser()) {
      Taro.showToast({ title: '请先登录再点赞', icon: 'none' })
      return
    }
    try {
      const r = await toggleLike(id)
      setInter((s) => ({ ...s, liked: !!r.liked, likes: r.likes }))
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '操作失败', icon: 'none' })
    }
  }

  const doFavorite = async () => {
    if (!currentUser()) {
      Taro.showToast({ title: '请先登录再收藏', icon: 'none' })
      return
    }
    try {
      const r = await toggleFavorite(id)
      setInter((s) => ({ ...s, favorited: !!r.favorited, favorites: r.favorites }))
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '操作失败', icon: 'none' })
    }
  }

  // 顶部阅读进度条：跟正文 ScrollView 的滚动联动（正文是唯一会动的区域）
  const [viewH, setViewH] = useState(0) // 正文滚动区可视高度（量一次算百分比用）
  const [topH, setTopH] = useState(0) // 顶部块（导航+进度条）高度
  const [headH, setHeadH] = useState(260) // 文章头块高度；初始给安全值防 scroll-view 原生组件盖住标题吃点击
  const [barH, setBarH] = useState(0) // 底部操作栏高度
  const [winH, setWinH] = useState(() => Taro.getSystemInfoSync().windowHeight || 0) // 视口高度（先取 windowHeight，量到 .page 实测后覆盖）

  // 一次量齐：各固定块高度。titleOpen 变了要重量——标题展开/收起改变文章头高度。
  // 溢出判断用字数估算（40rpx 标题在 ~640rpx 宽度下每行约 16 字，两行 ≈ 32 字，留余量取 24）。
  useEffect(() => {
    const measure = () => {
      const q = Taro.createSelectorQuery()
      q.select('.page').boundingClientRect()
      q.select('.top-block').boundingClientRect()
      q.select('.head-block').boundingClientRect()
      q.select('.action-bar').boundingClientRect()
      q.select('.article-scroll').boundingClientRect()
      q.exec((res) => {
        const num = (r: unknown) => ((r as { height?: number } | null)?.height ?? 0)
        const top = num(res?.[1])
        const head = num(res?.[2])
        const bar = num(res?.[3])
        const view = num(res?.[4])
        const page = num(res?.[0])
        if (page > 0) setWinH(page)
        if (top > 0) setTopH(top)
        setHeadH(head)
        if (bar > 0) setBarH(bar)
        if (view > 0) setViewH(view)
      })
    }
    // 10ms 首量（标题展开/收起后立即让位，防 scroll-view 原生组件盖住标题吃点击）
    const t0 = setTimeout(measure, 10)
    const t1 = setTimeout(measure, 80)
    const t2 = setTimeout(measure, 400)
    return () => {
      clearTimeout(t0)
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [state, titleOpen])

  const onArticleScroll = (e: { detail: { scrollTop: number; scrollHeight: number } }) => {
    const { scrollTop, scrollHeight } = e.detail
    const h = (scrollHeight || 1) - (viewH || 1)
    setProgress(h > 0 ? Math.min(100, Math.round((scrollTop / h) * 100)) : 0)
  }

  useShareAppMessage(() => ({ title: post?.title ?? "xxx's notes", path: `/pages/detail/index?id=${id}` }))

  // 带着问题和 post_id 进问答页（RAG 以本文为核心资料）
  const goAsk = (q: string) => {
    if (!currentUser()) {
      Taro.showToast({ title: '请先在「我的」登录', icon: 'none' })
      return
    }
    if (!q.trim()) return
    Taro.navigateTo({ url: `/pages/ask/index?q=${encodeURIComponent(q.trim())}&post_id=${id}` })
  }

  // AI 按本文出题：首次生成；已有 AI 题再点 = force 换一批（默认三问不动）
  const loadAiQuestions = async () => {
    if (!currentUser()) {
      Taro.showToast({ title: '请先在「我的」登录', icon: 'none' })
      return
    }
    // BYOK 门禁：没配 API Key 不给出题（不烧 token）；弹窗引导去配置，已生成过的题照常显示
    if (!getLlmConfig()) {
      Taro.showModal({
        title: '需要 API Key',
        content: '配置自己的 API Key 后才能让 AI 出题（不配置不烧 token）',
        confirmText: '去设置',
        success: (r) => {
          if (r.confirm) Taro.navigateTo({ url: '/pages/settings/index' })
        },
      })
      return
    }
    if (!post || sugBusy) return
    setSugBusy(true)
    try {
      const d = await fetchAiSuggest(post.id, aiQuestions.length > 0)
      const tpl = templateQuestions(post)
      setAiQuestions((d.questions ?? []).filter((q) => !tpl.includes(q)))
      if ((d.questions ?? []).length === 0) Taro.showToast({ title: d.error || '没出成，可再试', icon: 'none' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '出题失败', icon: 'none' })
    } finally {
      setSugBusy(false)
    }
  }

  // 全文大纲（id 和 md-body 的锚点一致，点击跳转）
  const headings = useMemo(
    () => (post ? extractHeadings(post.content || '', 'article') : []),
    [post],
  )

  // 跳到指定章节：先清锚点再设，scrollIntoView 同值不重放（undefined = 不触发）
  const gotoHeading = (id: string) => {
    setTocOpen(false)
    setScrollIntoView(undefined)
    setTimeout(() => setScrollIntoView(id), 50)
  }

  return (
    <View className={`page ${theme}`}>
      {/* 顶部固定块：导航 + 进度条 */}
      <View className="top-block">
        <NavBar title="文章" onBack={() => Taro.navigateBack()} />
        <View className="progress-track">
          <View className="progress" style={{ width: `${progress}%` }} />
        </View>
      </View>

      {/* 文章头固定块：标题 + 作者 + 分类 + 标签（不随正文滚）。点整块展开/收起标题 */}
      {post && (
        <View
          className="head-block"
          onClick={() => setTitleOpen((v) => !v)}
        >
          <View className="head">
            <View className="title-row">
              {headings.length > 0 && (
                <Text
                  className="toc-btn"
                  onClick={(e) => {
                    e.stopPropagation?.()
                    setTocOpen(true)
                  }}
                >
                  ☰
                </Text>
              )}
              <View className="title-main">
                {/* 收起 = max-height 裁两行；展开 = 不裁完整换行。
                    根因：word-break:break-word 阻止换行致单行溢出——改 break-all 后正常换行 */}
                <View className={`title ${titleOpen ? '' : 'title-clip'}`}>
                  {post.title}
                </View>
              </View>
            </View>
            <View className="meta">
              <Text>@ {post.author}</Text>
              <Text>{post.created_at.slice(0, 10)}</Text>
              {post.reading_minutes != null && <Text>⏱ {post.reading_minutes} min</Text>}
              {post.category && <Text className="cat">📁 {post.category}</Text>}
            </View>
            {(post.tags ?? []).length > 0 && (
              <View className="tags">
                {(post.tags ?? []).map((t) => (
                  <Text key={t} className="tag">{t}</Text>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* 正文滚动区：scroll-view 必须显式高度（flex:1 在小程序不可靠，会塌成 0 黑屏） */}
      <ScrollView
        scrollY
        className="article-scroll"
        style={{ height: `${Math.max(160, (winH || 600) - topH - headH - barH)}px` }}
        scrollIntoView={scrollIntoView}
        onScroll={onArticleScroll}
      >
        <View className="article-inner">
          <View id="article-top" />
          {state === 'loading' && (
            <View className="state-box">
              <Text className="state-txt">loading…</Text>
            </View>
          )}
          {state === 'error' && (
            <View className="state-box">
              <Text className="state-txt err">加载失败：{errMsg}</Text>
              <Text className="retry" onClick={() => Taro.navigateBack()}>← 返回</Text>
            </View>
          )}

          {post && (
            <View>

          {/* Agent 导语随正文滚，不钉在头 */}
          {post.agent_topic && (
            <View className="agent-lead">
              {post.agent_topic.angle ? (
                <Text className="lead-angle">{post.agent_topic.angle}</Text>
              ) : null}
              {post.agent_topic.scenarios ? (
                <Text className="lead-line">用在哪：{post.agent_topic.scenarios}</Text>
              ) : null}
              {post.agent_topic.payoff ? (
                <Text className="lead-line">读完能：{post.agent_topic.payoff}</Text>
              ) : null}
              {(post.agent_topic.audience || post.agent_topic.keywords?.length) && (
                <Text className="lead-meta">
                  写给：{post.agent_topic.audience || '开发者'}
                  {post.agent_topic.keywords?.length
                    ? ` · ${post.agent_topic.keywords.map((k) => `#${k}`).join(' ')}`
                    : ''}
                </Text>
              )}
            </View>
          )}

          {/* Markdown 正文 → rich-text（idPrefix 与大纲锚点一致） */}
          <MdBody content={post.content || ''} idPrefix="article" />

          {/* 读完可以问（和 web 同逻辑）：模板三问 + AI 按本文出题/换一批 + 自由提问，全带 post_id。
              AI 定稿不上小程序，整块常关——日后要放改 src/config/release.ts 的 AI_ENTRY_ENABLED */}
          {AI_ENTRY_ENABLED && (
          <View className="ask-box">
            <Text className="ask-title">✦ 读完可以问</Text>
            {/* 模板三问（即时 0 token，默认题永不覆盖） */}
            <View className="q-chips">
              {templateQuestions(post).map((q) => (
                <Text key={q} className="q-chip" onClick={() => goAsk(q)}>{q}</Text>
              ))}
            </View>
            {/* AI 出题入口（常驻）：首次=按本文出题，出过=换一批 */}
            <View className="ai-row">
              {aiQuestions.length === 0 && <Text className="ai-pre">没找到想问的？</Text>}
              <Text className={`ai-gen ${sugBusy ? 'busy' : ''}`} onClick={loadAiQuestions}>
                {sugBusy ? '✦ 出题中…' : aiQuestions.length === 0 ? '✦ 让 AI 按本文出题' : '✦ 让 AI 换一批题'}
              </Text>
            </View>
            {/* AI 出的题追加显示 */}
            {aiQuestions.length > 0 && (
              <View>
                <Text className="ai-lbl">✦ AI 按本文出题</Text>
                <View className="q-chips">
                  {aiQuestions.map((q) => (
                    <Text key={q} className="q-chip ai" onClick={() => goAsk(q)}>✦ {q}</Text>
                  ))}
                </View>
              </View>
            )}
            {/* 自由提问：问 AI 在左，输入框在右 */}
            <View className="ask-row">
              <Text className="ask-btn" onClick={() => goAsk(askText)}>问 AI</Text>
              <Input
                className="ask-input"
                value={askText}
                placeholder="问问 AI 这篇文章的要点…"
                placeholderClass="ph"
                confirmType="send"
                onInput={(e) => setAskText(e.detail.value)}
                onConfirm={() => goAsk(askText)}
              />
            </View>
          </View>
          )}
            </View>
          )}
          <View id="article-bottom" />
        </View>
      </ScrollView>

      {/* 快速回顶 / 到底 浮动按钮 */}
      <View className="float-btns">
        <Text className="float-btn" onClick={() => gotoHeading('article-top')}>↑</Text>
        <Text className="float-btn" onClick={() => gotoHeading('article-bottom')}>↓</Text>
      </View>

      {/* 全文大纲面板：☰ 弹出，点章节跳转（scrollIntoView 锚点） */}
      {tocOpen && headings.length > 0 && (
        <View className="toc-mask" onClick={() => setTocOpen(false)}>
          <View className="toc-panel" onClick={(e) => e.stopPropagation()}>
            <View className="toc-head">
              <Text className="toc-title">☰ 全文大纲</Text>
              <Text className="toc-close" onClick={() => setTocOpen(false)}>✕</Text>
            </View>
            <ScrollView scrollY className="toc-list">
              {headings.map((h) => (
                <Text
                  key={h.id}
                  className={`toc-item ${h.level === 'h3' ? 'lv3' : ''}`}
                  onClick={() => gotoHeading(h.id)}
                >
                  {h.level === 'h3' ? '└ ' : '▸ '}
                  {h.text}
                </Text>
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      {/* 底部操作栏（固定，不随内容滚） */}
      {post && (
        <View className="action-bar">
          <Text className={`act ${inter.liked ? 'on' : ''}`} onClick={doLike}>
            {inter.liked ? '♥' : '♡'} {inter.likes > 0 ? inter.likes : ''}
          </Text>
          <Text className={`act ${inter.favorited ? 'on' : ''}`} onClick={doFavorite}>
            {inter.favorited ? '★' : '☆'} {inter.favorites > 0 ? inter.favorites : ''}
          </Text>
          <Text className="act" onClick={() => goAsk(post.title)}>💬</Text>
          <Text
            className="act"
            onClick={() => Taro.navigateTo({ url: `/pages/growth/practice?assetId=${post.id}` })}
          >
            ✎ 演练
          </Text>
          <Text className="act" onClick={() => Taro.showToast({ title: '点右上角可分享', icon: 'none' })}>↗</Text>
        </View>
      )}
    </View>
  )
}
