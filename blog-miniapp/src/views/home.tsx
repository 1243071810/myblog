// 【页面】小程序首页：分类筛选 + 文章卡列表 + TIL 迷你卡（对照设计稿 miniapp/home.html）。用在：tab home
import { useEffect, useState } from 'react'
import Taro, { useReachBottom } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { fetchPosts } from '../api/posts'
import { fetchTags } from '../api/tags'
import { api, apiHost } from '../api/client'
import { currentUser } from '../api/auth'
import type { PostListItem, Til, TilListResponse } from '../api/types'
import TilViewer from '../components/til-viewer'
import './home.css'

// 分类四选一（和 web 的 lib/categories.ts 保持一致）
const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering']

export default function Home() {
  const [category, setCategory] = useState<string | null>(null)
  const [mine, setMine] = useState(false) // 「我的」范围筛选（登录后才显示入口）
  const [tag, setTag] = useState<string | null>(null) // 标签筛选（和 web 首页同款）
  const [tagsOpen, setTagsOpen] = useState(false) // 标签行默认收起
  const [allTags, setAllTags] = useState<string[]>([])
  const [user, setUser] = useState(currentUser())
  const [posts, setPosts] = useState<PostListItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [openTil, setOpenTil] = useState<Til | null>(null)
  const [err, setErr] = useState('')
  const [til, setTil] = useState<Til | null>(null)

  const load = async (p: number, cat: string | null, m: boolean, tagStr: string | null) => {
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

  useEffect(() => {
    load(1, null, false, null)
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

  // 触底翻页
  useReachBottom(() => {
    if (!loading && posts.length < total) load(page + 1, category, mine, tag)
  })

  const switchCategory = (c: string) => {
    const cat = category === c ? null : c // 点已选中的分类 = 取消
    setCategory(cat)
    load(1, cat, mine, tag)
  }

  const toggleMine = () => {
    setMine(true)
    load(1, category, true, tag)
  }

  const toggleTag = (t: string) => {
    const next = tag === t ? null : t // 点已选中的标签 = 取消
    setTag(next)
    load(1, category, mine, next)
  }

  const showAll = () => {
    setMine(false)
    setCategory(null)
    setTag(null)
    load(1, null, false, null)
  }

  const openPost = (id: number) => Taro.navigateTo({ url: `/pages/detail/index?id=${id}` })

  return (
    <View className="page">
      {/* 搜索条 + AI 入口 */}
      <View className="search-row" onClick={() => Taro.navigateTo({ url: '/pages/search/index' })}>
        <Text className="search-ph">搜索文章…</Text>
        <Text className="ai-btn" onClick={(e) => { e.stopPropagation(); Taro.navigateTo({ url: '/pages/ask/index' }) }}>
          ✦ AI
        </Text>
      </View>

      {/* 一级范围：全部 / 我的（范围大类；游客只有全部，我的实色绿醒目） */}
      <View className="scope-row">
        <Text className={`scope ${!mine ? 'on' : ''}`} onClick={showAll}>全部</Text>
        {user && <Text className={`scope mine ${mine ? 'on' : ''}`} onClick={toggleMine}>我的</Text>}
      </View>

      {/* 二级细分：分类 + 标签（可与范围叠加；点已选中的即取消） */}
      <View className="chips-row">
        {CATEGORIES.map((c) => (
          <Text key={c} className={`chip ${category === c ? 'on' : ''}`} onClick={() => switchCategory(c)}>
            {c}
          </Text>
        ))}
        {/* 标签开关：默认收起（和 web 首页同款），选中标签时常开 */}
        <Text className={`chip dashed ${tag ? 'on purple' : ''}`} onClick={() => setTagsOpen((o) => !o)}>
          # tags {tag ? `· ${tag} ${tagsOpen ? '▴' : '▾'}` : tagsOpen ? '▴' : '▾'}
        </Text>
      </View>

      {/* 标签行（可折叠）：点选按标签筛文章，再点一次取消 */}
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
          $ ls -lt ./posts · 共 {total} 篇 · API {apiHost()}
        </Text>
      </View>

      {/* 加载失败：把真实原因亮在页面上（域名白名单/网络不通一眼可见） */}
      {err !== '' && (
        <View className="err-box" onClick={() => load(1, category, mine)}>
          <Text className="err-txt">加载失败：{err}</Text>
          <Text className="err-retry">↑ 点这里重试</Text>
        </View>
      )}

      {/* 文章卡（第一条带 pinned 角标；第一条后面穿插 TIL 迷你卡） */}
      {posts.map((p, i) => (
        <View key={p.id}>
          <View className="mp-post" onClick={() => openPost(p.id)}>
            {i === 0 && page === 1 && !category && !mine && <Text className="pin">📌 pinned</Text>}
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
      {posts.length > 0 && posts.length >= total && (
        <View className="end-row">
          <Text className="end">— end of list · 已到底部 —</Text>
        </View>
      )}
      {loading && (
        <View className="end-row">
          <Text className="end">loading…</Text>
        </View>
      )}
        {/* TIL 全文弹层（点迷你卡弹出） */}
        <TilViewer til={openTil} onClose={() => setOpenTil(null)} />
    </View>
  )
}
