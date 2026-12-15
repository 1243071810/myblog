// 【页面】小程序首页：搜索吸顶 + posts/TIL 类型切换 + 范围/分类/标签筛选 + 列表。用在：tab home。
// posts 流里穿插 TIL 迷你卡（点开全文弹层）；切到 TIL 类型看短笔记列表（复用同款弹层）。
import { useEffect, useState } from 'react'
import Taro, { useReachBottom } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { fetchPosts } from '../api/posts'
import { fetchTils } from '../api/tils'
import { fetchTags } from '../api/tags'
import { api, apiHost } from '../api/client'
import { currentUser } from '../api/auth'
import type { PostListItem, Til, TilListResponse } from '../api/types'
import TilViewer from '../components/til-viewer'
import './home.css'

// 分类四选一（posts 专属，和 web 的 lib/categories.ts 保持一致）
const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering']

export default function Home() {
  // 内容类型：posts 长文流 / til 短笔记列表
  const [type, setType] = useState<'posts' | 'til'>('posts')
  const [category, setCategory] = useState<string | null>(null)
  const [mine, setMine] = useState(false) // 「我的」范围筛选（登录后才显示入口）
  const [tag, setTag] = useState<string | null>(null) // 标签筛选（posts/til 通用）
  const [tagsOpen, setTagsOpen] = useState(false) // 标签行默认收起
  const [allTags, setAllTags] = useState<string[]>([])
  const [user, setUser] = useState(currentUser())

  // posts 列表
  const [posts, setPosts] = useState<PostListItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  // til 列表
  const [tils, setTils] = useState<Til[]>([])
  const [tilTotal, setTilTotal] = useState(0)
  const [tilPage, setTilPage] = useState(1)

  const [loading, setLoading] = useState(false)
  const [openTil, setOpenTil] = useState<Til | null>(null)
  const [err, setErr] = useState('')
  const [til, setTil] = useState<Til | null>(null) // posts 流里的 TIL 迷你卡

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

  // 按当前类型从第 1 页重刷（筛选手柄统一走它）
  const reload = (m = mine, cat: string | null = category, tagStr: string | null = tag) => {
    if (type === 'til') loadTils(1, m, tagStr)
    else loadPosts(1, cat, m, tagStr)
  }

  useEffect(() => {
    loadPosts(1, null, false, null)
    // 首页流里的 TIL 迷你卡
    api<TilListResponse>('/til?size=1')
      .then((d) => setTil(d.list[0] ?? null))
      .catch(() => {})
    // 标签直达（和 web 首页同款：默认收起，点开才显示）
    fetchTags()
      .then((d) => setAllTags(d.list.slice(0, 12).map((t) => t.name)))
      .catch(() => {})
  }, [])

  // 登录/退出后「我的」入口跟着显隐
  useEffect(() => {
    const onUser = () => setUser(currentUser())
    Taro.eventCenter.on('user-updated', onUser)
    return () => Taro.eventCenter.off('user-updated', onUser)
  }, [])

  // 触底翻页（按类型分流）
  useReachBottom(() => {
    if (loading) return
    if (type === 'til') {
      if (tils.length < tilTotal) loadTils(tilPage + 1, mine, tag)
    } else if (posts.length < total) {
      loadPosts(page + 1, category, mine, tag)
    }
  })

  // 类型切换：清掉 posts 专属的分类，重刷目标列表
  const switchType = (t: 'posts' | 'til') => {
    if (t === type) return
    setType(t)
    setCategory(null)
    if (t === 'til') loadTils(1, mine, tag)
    else loadPosts(1, null, mine, tag)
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
    if (type === 'til') loadTils(1, false, null)
    else loadPosts(1, null, false, null)
  }

  const openPost = (id: number) => Taro.navigateTo({ url: `/pages/detail/index?id=${id}` })

  return (
    <View className="page">
      {/* 搜索条 + AI 入口（吸顶：怎么滚都固定在最上面） */}
      <View className="search-sticky">
        <View className="search-row" onClick={() => Taro.navigateTo({ url: '/pages/search/index' })}>
          <Text className="search-ph">搜索文章…</Text>
          <Text className="ai-btn" onClick={(e) => { e.stopPropagation(); Taro.navigateTo({ url: '/pages/ask/index' }) }}>
            ✦ AI
          </Text>
        </View>
      </View>

      {/* 内容类型：posts 长文 / TIL 短笔记 */}
      <View className="scope-row type-row">
        <Text className={`scope ${type === 'posts' ? 'on' : ''}`} onClick={() => switchType('posts')}>posts</Text>
        <Text className={`scope til ${type === 'til' ? 'on' : ''}`} onClick={() => switchType('til')}>TIL</Text>
      </View>

      {/* 一级范围：全部 / 我的（范围大类；游客只有全部，我的实色绿醒目） */}
      <View className="scope-row">
        <Text className={`scope ${!mine ? 'on' : ''}`} onClick={showAll}>全部</Text>
        {user && <Text className={`scope mine ${mine ? 'on' : ''}`} onClick={toggleMine}>我的</Text>}
      </View>

      {/* 二级细分：分类（posts 专属）+ 标签（通用；点已选中的即取消） */}
      <View className="chips-row">
        {type === 'posts' &&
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
        <View className="chips-row tag-row">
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

      <View className="count-row">
        <Text className="count">
          {type === 'til'
            ? `$ ls -lt ./til · 共 ${tilTotal} 条 · API ${apiHost()}`
            : `$ ls -lt ./posts · 共 ${total} 篇 · API ${apiHost()}`}
        </Text>
      </View>

      {/* 加载失败：把真实原因亮在页面上（域名白名单/网络不通一眼可见） */}
      {err !== '' && (
        <View className="err-box" onClick={() => reload()}>
          <Text className="err-txt">加载失败：{err}</Text>
          <Text className="err-retry">↑ 点这里重试</Text>
        </View>
      )}

      {/* TIL 列表：短笔记卡（点开全文弹层） */}
      {type === 'til' &&
        tils.map((t) => (
          <View className="mp-til" key={t.id} onClick={() => setOpenTil(t)}>
            <Text className="bolt">⚡</Text>
            <View className="t-main">
              <View className="t-meta">
                <Text className="t-tag">#{t.tags[0] ?? 'TIL'}</Text>
                <Text className="t-author">@ {t.author}</Text>
                <Text className="t-date">{t.created_at.slice(5, 10)}</Text>
              </View>
              <Text className="t-title">{t.title}</Text>
              <Text className="t-sum">{t.content.replace(/```[\s\S]*?```/g, ' ').slice(0, 40)}…</Text>
            </View>
            <Text className="go">TIL</Text>
          </View>
        ))}

      {/* 文章卡（第一条带 pinned 角标；第一条后面穿插 TIL 迷你卡） */}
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
            {i === 0 && til && (
              <View className="mp-til" onClick={() => setOpenTil(til)}>
                <Text className="bolt">⚡</Text>
                <View className="t-main">
                  <View className="t-meta">
                    <Text className="t-tag">#{til.tags[0] ?? 'TIL'}</Text>
                    <Text className="t-author">@ {til.author}</Text>
                    <Text className="t-date">{til.created_at.slice(5, 10)}</Text>
                  </View>
                  <Text className="t-title">{til.title}</Text>
                  <Text className="t-sum">{til.content.replace(/```[\s\S]*?```/g, ' ').slice(0, 40)}…</Text>
                </View>
                <Text className="go">TIL</Text>
              </View>
            )}
          </View>
        ))}

      {/* 列表尾 */}
      {((type === 'til' && tils.length >= tilTotal && tils.length > 0) ||
        (type === 'posts' && posts.length >= total && posts.length > 0)) && (
        <View className="end-row">
          <Text className="end">— end of list · 已到底部 —</Text>
        </View>
      )}
      {loading && (
        <View className="end-row">
          <Text className="end">loading…</Text>
        </View>
      )}
      {/* TIL 全文弹层（点卡片弹出） */}
      <TilViewer til={openTil} onClose={() => setOpenTil(null)} />
    </View>
  )
}
