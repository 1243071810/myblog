// 【页面】小程序首页：顶部块（搜索+筛选）钉死不动，列表在 ScrollView 里自己滚。
// all = 长文与短笔记按时间混排；posts = 只看长文；til = 只看短笔记。卡片点开详情/全文弹层。
import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, ScrollView } from '@tarojs/components'
import { fetchPosts, fetchMyPosts } from '../api/posts'
import { fetchTils } from '../api/tils'
import { fetchTags } from '../api/tags'
import { fetchAgentTopics, fetchAgentBrief } from '../api/agent'
import { isTopicsBusy, isTopicsFlash, onTopicsBusy } from '../lib/agent-bus'
import { currentUser, isOwnerSync } from '../api/auth'
import { AI_ENTRY_ENABLED, canUsePublish } from '../config/release'
import type { PostListItem, Til } from '../api/types'
import TilViewer from '../components/til-viewer'
import './home.css'

// 分类四选一（posts 专属，和 web 的 lib/categories.ts 保持一致）
const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering']
const TYPES = ['all', 'posts', 'til'] as const
type ContentType = (typeof TYPES)[number]

export default function Home() {
  // 内容类型：all 混排 / posts 长文 / til 短笔记
  const [type, setType] = useState<ContentType>('all')
  const [category, setCategory] = useState<string | null>(null)
  const [mine, setMine] = useState(false) // 「我的」范围筛选（登录后才显示入口）
  const [tag, setTag] = useState<string | null>(null) // 标签筛选（通用）
  const [tagsOpen, setTagsOpen] = useState(false) // 标签行默认收起
  const [allTags, setAllTags] = useState<string[]>([])
  const [user, setUser] = useState(currentUser())
  // 工作台角标：待选卡 / 待审稿 / 阅读（复盘）
  const [hubTopics, setHubTopics] = useState(0)
  const [hubDrafts, setHubDrafts] = useState(0)
  const [hubViews, setHubViews] = useState(0)
  const [hubBriefTip, setHubBriefTip] = useState('')

  // 两路列表（all 模式按时间混排）
  const [posts, setPosts] = useState<PostListItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [tils, setTils] = useState<Til[]>([])
  const [tilTotal, setTilTotal] = useState(0)
  const [tilPage, setTilPage] = useState(1)

  const [loading, setLoading] = useState(false)
  const [openTil, setOpenTil] = useState<Til | null>(null)
  const [err, setErr] = useState('')
  const [scrollTop, setScrollTop] = useState(0) // 仅回顶按钮阈值
  const [scrollIntoView, setScrollIntoView] = useState('') // 回顶锚点
  const [restoreTick, setRestoreTick] = useState(0) // 恢复触发器（进 useMemo 依赖）
  const scrollRef = useRef(0) // 当前滚动位置（handleScroll 逐帧更新）
  const savedScrollRef = useRef(0) // 打开弹框时存的滚动位置
  const targetScrollRef = useRef(0) // scroll-top 值（恢复时设为目标；平时=当前值=原地踏步）

  // 打开弹框：先存滚动位置（关闭时 scrollRef 可能已被重置）
  const openTilViewer = useCallback((t: Til) => {
    savedScrollRef.current = scrollRef.current
    setOpenTil(t)
  }, [])

  // 弹层里点赞后同步列表和当前打开的那条（只赞不藏）
  const onTilLike = useCallback((id: number, liked: boolean, likes: number) => {
    setTils((prev) => prev.map((t) => (t.id === id ? { ...t, liked, likes } : t)))
    setOpenTil((prev) => (prev && prev.id === id ? { ...prev, liked, likes } : prev))
  }, [])
  const [topH, setTopH] = useState(220) // 顶部块高度（px，JS 量）——列表区的 top 靠它，不赌 flex
  const showHub = !!user && canUsePublish(isOwnerSync()) // 工作台卡片显隐会改顶部高度，量测要跟着变

  // 量顶部块高度（搜索+筛选的高度随标签行/类型/工作台卡显隐变化，变一次量一次）
  useEffect(() => {
    setTimeout(() => {
      Taro.createSelectorQuery()
        .select('.top-sticky')
        .boundingClientRect((rect) => {
          const h = (rect as { height?: number } | null)?.height
          if (h && h > 0) setTopH(h)
        })
        .exec()
    }, 50)
  }, [tagsOpen, type, showHub])

  const loadPosts = async (p: number, cat: string | null, m: boolean, tagStr: string | null) => {
    setLoading(true)
    setErr('')
    try {
      const d = await fetchPosts(p, 10, cat ?? undefined, m, tagStr ?? undefined)
      setPosts((prev) => (p === 1 ? d.list : [...prev, ...d.list]))
      setTotal(d.total)
      setPage(p)
    } catch (e) {
      // 把失败原因显示在页面上（只 toast 一闪看不见，空白页最难排查）
      setErr((e as Error)?.message || '加载失败')
    } finally {
      setLoading(false)
    }
  }

  const loadTils = async (p: number, m: boolean, tagStr: string | null) => {
    setLoading(true)
    setErr('')
    try {
      const d = await fetchTils(p, 10, tagStr ?? undefined, m)
      setTils((prev) => (p === 1 ? d.list : [...prev, ...d.list]))
      setTilTotal(d.total)
      setTilPage(p)
    } catch (e) {
      setErr((e as Error)?.message || '加载失败')
    } finally {
      setLoading(false)
    }
  }

  // 按当前类型从第 1 页重刷（all = 两路都刷）
  const reload = (m = mine, cat: string | null = category, tagStr: string | null = tag) => {
    if (type === 'til') loadTils(1, m, tagStr)
    else if (type === 'posts') loadPosts(1, cat, m, tagStr)
    else {
      loadPosts(1, cat, m, tagStr)
      loadTils(1, m, tagStr)
    }
  }

  useEffect(() => {
    loadPosts(1, null, false, null)
    loadTils(1, false, null)
    // 标签直达（和 web 首页同款：默认收起，点开才显示）
    fetchTags()
      .then((d) => setAllTags(d.list.map((t) => t.name)))
      .catch(() => {})
  }, [])

  // 登录/退出后「我的」入口跟着显隐
  useEffect(() => {
    const onUser = () => setUser(currentUser())
    Taro.eventCenter.on('user-updated', onUser)
    return () => Taro.eventCenter.off('user-updated', onUser)
  }, [])

  // 工作台角标：登录才拉；出卡完成/状态变化时刷新，刚出完闪一会儿
  const [hubFlash, setHubFlash] = useState(false)
  const loadHub = () => {
    if (!user) return
    fetchAgentTopics('pending')
      .then((d) => setHubTopics(d.list.length))
      .catch(() => {})
    fetchMyPosts()
      .then((d) => setHubDrafts(d.list.filter((p) => p.status === 'draft').length))
      .catch(() => {})
    fetchPosts(1, 1)
      .then((d) => setHubViews(d.views_total ?? 0))
      .catch(() => {})
    fetchAgentBrief()
      .then((b) => {
        const f = b.focus?.[0]
        const it = b.items?.[0]
        if (f?.title) setHubBriefTip(`${f.title}（今日待补）`)
        else if (it) setHubBriefTip(`${it.count} ${it.label.replace(/ →$/, '')}`)
        else setHubBriefTip(b.tip || '今天不用赶')
      })
      .catch(() => {})
    setHubFlash(isTopicsFlash())
  }
  useEffect(() => {
    if (!user) {
      setHubTopics(0)
      setHubDrafts(0)
      return
    }
    loadHub()
    const off = onTopicsBusy(() => {
      loadHub()
      if (isTopicsFlash()) {
        setHubFlash(true)
        setTimeout(() => setHubFlash(false), 6000)
      }
    })
    return off
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // 触底翻页（ScrollView 的 onScrollToLower，all = 两路没到底的都翻）
  const onReachListBottom = () => {
    if (loading) return
    const morePosts = type !== 'til' && posts.length < total
    const moreTils = type !== 'posts' && tils.length < tilTotal
    if (type === 'all') {
      if (morePosts) loadPosts(page + 1, category, mine, tag)
      if (moreTils) loadTils(tilPage + 1, mine, tag)
      return
    }
    if (type === 'til' && moreTils) loadTils(tilPage + 1, mine, tag)
    if (type === 'posts' && morePosts) loadPosts(page + 1, category, mine, tag)
  }

  // 逐帧更新 useRef（零渲染）；targetScrollRef 同步当前值。
  // setScrollTop 防抖 200ms——滚动中触发重渲染会打断惯性滚动（卡在 400 阈值处）。
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleScroll = useCallback((e: { detail: { scrollTop: number } }) => {
    const st = e.detail.scrollTop
    scrollRef.current = st
    targetScrollRef.current = st
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => {
      if ((st > 400) !== (scrollTop > 400)) setScrollTop(st)
    }, 200)
  }, [scrollTop])

  // 关闭弹层：设目标位置到 ref → restoreTick +1 强制一次重建下发 scroll-top。
  // targetScrollRef 在 handleScroll 持续同步，mainContent 其他原因重建时 scroll-top=当前=不拉回。
  const closeTil = useCallback(() => {
    targetScrollRef.current = savedScrollRef.current + 0.001
    setOpenTil(null)
    setTimeout(() => setRestoreTick((t) => t + 1), 50)
  }, [])

  // 回顶：先清锚点再设，scrollIntoView 同值不重放
  const goTop = () => {
    setScrollIntoView('')
    setTimeout(() => setScrollIntoView('list-top'), 50)
  }

  // 类型切换：清掉 posts 专属的分类，重刷目标列表
  const switchType = (t: ContentType) => {
    if (t === type) return
    setType(t)
    setCategory(null)
    if (t === 'til') loadTils(1, mine, tag)
    else if (t === 'posts') loadPosts(1, null, mine, tag)
    else {
      loadPosts(1, null, mine, tag)
      loadTils(1, mine, tag)
    }
  }

  const switchCategory = (c: string) => {
    const cat = category === c ? null : c // 点已选中的分类 = 取消
    setCategory(cat)
    loadPosts(1, cat, mine, tag)
  }

  const toggleMine = () => {
    setMine(true)
    reload(true)
  }

  const toggleTag = (t: string) => {
    const next = tag === t ? null : t // 点已选中的标签 = 取消
    setTag(next)
    reload(mine, category, next)
  }

  const showAll = () => {
    setMine(false)
    setCategory(null)
    setTag(null)
    reload(false, null, null)
  }

  const openPost = (id: number) => Taro.navigateTo({ url: `/pages/detail/index?id=${id}` })

  // all 模式：两路按时间倒序混排
  const merged =
    type === 'all'
      ? [
          ...posts.map((p) => ({ kind: 'post' as const, d: p.created_at, p })),
          ...tils.map((t) => ({ kind: 'til' as const, d: t.created_at, t })),
        ].sort((a, b) => (a.d < b.d ? 1 : -1))
      : []

  // useMemo 重建时机：restoreTick（恢复）+ scrollTop（跨阈值，频率极低）。
  // 重建时闭包读 targetScrollRef.current 最新值 = scroll-top 原地踏步不拉回。
  const mainContent = useMemo(() => (
    <View className="home-page">
      {/* 顶部固定块：搜索 + 筛选都不动，下面的列表单独滚 */}
      <View className="top-sticky">
        {/* 搜索条 + AI 入口（AI 定稿不上小程序，入口常关；日后要放改 src/config/release.ts） */}
        <View className="search-row" onClick={() => Taro.navigateTo({ url: '/pages/search/index' })}>
          <Text className="search-ph">搜索文章…</Text>
          {AI_ENTRY_ENABLED && (
            <Text className="ai-btn" onClick={(e) => { e.stopPropagation(); Taro.navigateTo({ url: '/pages/ask/index' }) }}>
              ✦ AI
            </Text>
          )}
        </View>

        {/* 工作台大菜单：个人定制（选题/待审/复盘），一键进工作台——仅 full 模式 + 站主可见 */}
        {showHub && (
          <View
            className={`creator-hub ${hubFlash ? 'flash' : ''}`}
            onClick={() => Taro.eventCenter.trigger('switch-tab', 'agent')}
          >
            <View className="hub-row">
              <Text
                className="hub-title"
                onClick={(e) => {
                  e.stopPropagation?.()
                  Taro.reLaunch({ url: '/pages/main/index?tab=agent' })
                }}
              >
                ✦ 工作台
              </Text>
              <View
                className="hub-brief"
                onClick={() => {
                  Taro.eventCenter.trigger('switch-tab', 'agent'); Taro.eventCenter.trigger('agent-sec', 'brief')
                }}
              >
                <View className="hub-brief-right">
                  <Text className="hub-brief-link">今日简报 ›</Text>
                  <Text className="hub-brief-tip">
                    {isTopicsBusy() ? '出卡中…' : hubBriefTip || '今天没有必须做的事'}
                  </Text>
                </View>
              </View>
            </View>
            <View className="hub-row">
              <View
                className="hub-cell"
                onClick={(e) => {
                  e.stopPropagation()
                  Taro.eventCenter.trigger('switch-tab', { key: 'agent', sec: 'review' })
                }}
              >
                <Text className={`hub-num ${hubDrafts > 0 ? 'hot' : ''}`}>{hubDrafts}</Text>
                <Text className="hub-lbl">待审稿</Text>
              </View>
              <View
                className="hub-cell"
                onClick={(e) => {
                  e.stopPropagation()
                  Taro.eventCenter.trigger('switch-tab', { key: 'agent', sec: 'topics' })
                }}
              >
                <Text className={`hub-num ${hubTopics > 0 || hubFlash ? 'hot' : ''}`}>{hubTopics}</Text>
                <Text className="hub-lbl">待选卡</Text>
              </View>
              <View
                className="hub-cell"
                onClick={(e) => {
                  e.stopPropagation()
                  Taro.eventCenter.trigger('switch-tab', { key: 'agent', sec: 'recap' })
                }}
              >
                <Text className="hub-num">{hubViews}</Text>
                <Text className="hub-lbl">复盘</Text>
              </View>
            </View>
            {(hubDrafts > 0 || hubTopics > 0 || hubFlash) && (
              <Text className="hub-tip">
                {hubFlash ? '✦ 新选题卡已就绪，点进来看看' : ''}
                {!hubFlash && hubDrafts > 0 ? `${hubDrafts} 篇稿等你审` : ''}
                {!hubFlash && hubDrafts > 0 && hubTopics > 0 ? ' · ' : ''}
                {!hubFlash && hubTopics > 0 ? `${hubTopics} 张卡可选` : ''}
              </Text>
            )}
          </View>
        )}

      {/* 筛选一行：左「全部/我的」范围段，右 all/posts/til 类型 */}
      <View className="filter-row">
        <View className="scope-row">
          <Text className={`scope ${!mine ? 'on' : ''}`} onClick={showAll}>全部</Text>
          {user && <Text className={`scope mine ${mine ? 'on' : ''}`} onClick={toggleMine}>我的</Text>}
        </View>
        <View className="type-chips">
          {TYPES.map((t) => (
            <Text
              key={t}
              className={`chip type-chip ${type === t ? `on ${t === 'til' ? 'purple' : ''}` : ''}`}
              onClick={() => switchType(t)}
            >
              {t}
            </Text>
          ))}
        </View>
      </View>

      {/* 二级细分：分类（posts 专属）+ 标签（通用；点已选中的即取消） */}
      <View className="home-chips">
        {type !== 'til' &&
          CATEGORIES.map((c) => (
            <Text key={c} className={`chip ${category === c ? 'on' : ''}`} onClick={() => switchCategory(c)}>
              {c}
            </Text>
          ))}
        {/* 标签开关：默认收起（和 web 首页同款），选中标签时常开 */}
        <Text className={`chip dashed ${tag ? 'on purple' : ''}`} onClick={() => setTagsOpen((o) => !o)}>
          # tags {tag ? `· ${tag} ${tagsOpen ? '▴' : '▾'}` : tagsOpen ? '▴' : '▾'}
        </Text>
      </View>

      {/* 标签行（可折叠）：点选按标签筛内容，再点一次取消 */}
        {tagsOpen && allTags.length > 0 && (
          <View className="home-chips tag-row">
            {allTags.map((t) => (
              <Text key={t} className={`tchip ${tag === t ? 'on' : ''}`} onClick={() => toggleTag(t)}>
                #{t}
              </Text>
            ))}
            {tag && (
              <Text className="tchip clear" onClick={() => toggleTag(tag)}>
                ✕ 清除标签
              </Text>
            )}
          </View>
        )}
      </View>

      {/* 列表滚动区：唯一会动的部分（top = 量出来的顶部块高度） */}
      <ScrollView
        scrollY
        className="list-scroll"
        style={{ top: `${topH}px` }}
        scrollIntoView={scrollIntoView}
        onScrollToLower={onReachListBottom}
        onScroll={handleScroll}
        scrollTop={targetScrollRef.current}
      >
      <View className="list-inner">
      <View id="list-top" />
      <View className="count-row">
        <Text className="count">
          {type === 'til'
            ? `$ ls -lt ./til · 共 ${tilTotal} 条`
            : type === 'posts'
              ? `$ ls -lt ./posts · 共 ${total} 篇`
              : `$ ls -lt . · 共 ${total + tilTotal} 条`}
        </Text>
      </View>

      {/* 加载失败：把真实原因亮在页面上（域名白名单/网络不通一眼可见） */}
      {err !== '' && (
        <View className="err-box" onClick={() => reload()}>
          <Text className="err-txt">加载失败：{err}</Text>
          <Text className="err-retry">↑ 点这里重试</Text>
        </View>
      )}

      {/* all：长文 + 短笔记按时间混排 */}
      {type === 'all' &&
        merged.map((item) =>
          item.kind === 'post' ? (
            <View className="mp-post" key={`p${item.p.id}`} onClick={() => openPost(item.p.id)}>
              <View className="meta">
                <Text>@ {item.p.author}</Text>
                <Text>{item.p.created_at.slice(0, 10)}</Text>
                {item.p.reading_minutes != null && <Text>⏱ {item.p.reading_minutes} min</Text>}
              </View>
              <Text className="title">{item.p.title}</Text>
              {item.p.summary ? <Text className="summary">{item.p.summary}</Text> : null}
              {item.p.tags.length > 0 && (
                <View className="chips">
                  {item.p.tags.map((t) => (
                    <Text key={t} className="tag">{t}</Text>
                  ))}
                </View>
              )}
            </View>
          ) : (
            <View className="mp-til" key={`t${item.t.id}`} onClick={() => openTilViewer(item.t)}>
              <Text className="bolt">⚡</Text>
              <View className="t-main">
                <View className="t-meta">
                  <Text className="t-tag">#{item.t.tags[0] ?? 'TIL'}</Text>
                  <Text className="t-author">@ {item.t.author}</Text>
                  {(item.t.likes ?? 0) > 0 && <Text className="t-date">♥ {item.t.likes}</Text>}
                  <Text className="t-date">{item.t.created_at.slice(5, 10)}</Text>
                </View>
                <Text className="t-title">{item.t.title}</Text>
                <Text className="t-sum">{item.t.content.replace(/```[\s\S]*?```/g, ' ').slice(0, 40)}…</Text>
              </View>
              <Text className="go">TIL</Text>
            </View>
          ),
        )}

      {/* posts：长文列表（第一条带 pinned 角标；纯长文列表） */}
      {type === 'posts' &&
        posts.map((p, i) => (
          <View key={p.id}>
            <View className="mp-post" onClick={() => openPost(p.id)}>
              {i === 0 && page === 1 && !category && !mine && !tag && <Text className="pin">📌 pinned</Text>}
              <View className="meta">
                <Text>@ {p.author}</Text>
                <Text>{p.created_at.slice(0, 10)}</Text>
                {p.reading_minutes != null && <Text>⏱ {p.reading_minutes} min</Text>}
              </View>
              <Text className="title">{p.title}</Text>
              {p.summary ? <Text className="summary">{p.summary}</Text> : null}
              {p.tags.length > 0 && (
                <View className="chips">
                  {p.tags.map((t) => (
                    <Text key={t} className="tag">{t}</Text>
                  ))}
                </View>
              )}
            </View>
          </View>
        ))}

      {/* til：短笔记列表（点开全文弹层） */}
      {type === 'til' &&
        tils.map((t) => (
          <View className="mp-til" key={t.id} onClick={() => openTilViewer(t)}>
            <Text className="bolt">⚡</Text>
            <View className="t-main">
              <View className="t-meta">
                <Text className="t-tag">#{t.tags[0] ?? 'TIL'}</Text>
                <Text className="t-author">@ {t.author}</Text>
                {(t.likes ?? 0) > 0 && <Text className="t-date">♥ {t.likes}</Text>}
                <Text className="t-date">{t.created_at.slice(5, 10)}</Text>
              </View>
              <Text className="t-title">{t.title}</Text>
              <Text className="t-sum">{t.content.replace(/```[\s\S]*?```/g, ' ').slice(0, 40)}…</Text>
            </View>
            <Text className="go">TIL</Text>
          </View>
        ))}

      {/* 列表尾 */}
      {((type === 'til' && tils.length >= tilTotal && tils.length > 0) ||
        (type === 'posts' && posts.length >= total && posts.length > 0) ||
        (type === 'all' && posts.length >= total && tils.length >= tilTotal && posts.length + tils.length > 0)) && (
        <View className="end-row">
          <Text className="end">— end of list · 已到底部 —</Text>
        </View>
      )}
      {loading && (
        <View className="end-row">
          <Text className="end">loading…</Text>
        </View>
      )}
      </View>
      </ScrollView>

      {/* TIL 全文弹层：独立于 home-page，开关不触发列表重建 */}
    </View>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [posts, tils, topH, scrollIntoView, type, category, mine, tag, total, tilTotal, page, tilPage, loading, err, tagsOpen, allTags, user, merged, restoreTick, hubTopics, hubDrafts, hubViews, hubFlash])

  return (
    <>
      {mainContent}
      {/* 一键回顶：滚深了才出现（移出 mainContent，scrollTop 不在依赖里才能实时更新） */}
      {scrollTop > 400 && (
        <View className="to-top" onClick={goTop}>
          <Text>↑</Text>
        </View>
      )}
      {openTil && <TilViewer til={openTil} onClose={closeTil} onLike={onTilLike} />}
    </>
  )
}
