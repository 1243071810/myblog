// 【页面】搜索（栈页）：关键词搜全站（GET /api/search，FTS5 中文子串 + 短词 LIKE 兜底）。
// 文章结果 → detail 详情页；TIL 结果 → 弹 TilViewer 全文（复用 home 同款弹层）。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import TilViewer from '../../components/til-viewer'
import { search } from '../../api/search'
import { fetchTil } from '../../api/tils'
import { fetchTags } from '../../api/tags'
import type { SearchHit, Til } from '../../api/types'
import { useTheme } from '../../lib/theme'
import './index.css'

const TYPES = [
  { key: '', label: '全部' },
  { key: 'post', label: '📝 文章' },
  { key: 'til', label: '⚡ TIL' },
]

export default function Search() {
  const theme = useTheme()
  const [q, setQ] = useState('')
  const [type, setType] = useState<'' | 'post' | 'til'>('')
  const [list, setList] = useState<SearchHit[] | null>(null)
  const [total, setTotal] = useState(0)
  const [busy, setBusy] = useState(false)
  const [openTil, setOpenTil] = useState<Til | null>(null)
  // 进页自动聚焦一次就撤：focus 常驻会在每次重渲染（点标签搜索）时把键盘弹回来挡结果
  const [autoFocus, setAutoFocus] = useState(true)
  // 标签直达：站内真实标签（按量取前 12），点击直接搜这个词
  const [tags, setTags] = useState<string[]>([])

  useEffect(() => {
    fetchTags()
      .then((d) => setTags(d.list.slice(0, 12).map((t) => t.name)))
      .catch(() => {})
  }, [])

  const doSearch = async (kw = q, t: '' | 'post' | 'til' = type) => {
    const word = kw.trim()
    if (!word) {
      Taro.showToast({ title: '输入关键词再搜', icon: 'none' })
      return
    }
    Taro.hideKeyboard() // 收起键盘，别挡住结果
    setBusy(true)
    try {
      const d = await search(word, t || undefined)
      setList(d.list)
      setTotal(d.total)
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '搜索失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  const switchType = (t: '' | 'post' | 'til') => {
    setType(t)
    if (list) doSearch(q, t) // 已有结果时切类型立即重搜
  }

  const openHit = async (h: SearchHit) => {
    if (h.kind === 'post') {
      Taro.navigateTo({ url: `/pages/detail/index?id=${h.id}` })
    } else {
      try {
        const t = await fetchTil(h.id)
        setOpenTil(t)
      } catch (e) {
        Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' })
      }
    }
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/search" onBack={() => Taro.navigateBack()} />

      <View className="search-row">
        <Input
          className="input"
          value={q}
          placeholder="搜文章 / TIL…"
          placeholderClass="ph"
          confirmType="search"
          focus={autoFocus}
          onBlur={() => setAutoFocus(false)}
          onInput={(e) => setQ(e.detail.value)}
          onConfirm={() => doSearch()}
        />
        {q !== '' && (
          <Text
            className="clear"
            onClick={() => {
              setQ('')
              setList(null)
              setTotal(0)
            }}
          >
            ✕
          </Text>
        )}
        <View className={`go ${busy ? 'busy' : ''}`} onClick={() => !busy && doSearch()}>
          <Text>{busy ? '…' : '搜索'}</Text>
        </View>
      </View>

      <View className="chips-row">
        {TYPES.map((t) => (
          <Text
            key={t.key}
            className={`chip ${type === t.key ? 'on' : ''}`}
            onClick={() => switchType(t.key as '' | 'post' | 'til')}
          >
            {t.label}
          </Text>
        ))}
      </View>

      {/* 标签直达：点一下就搜这个词 */}
      {tags.length > 0 && (
        <View className="tag-row">
          <Text className="tag-hint"># 标签直达 · 点击搜索</Text>
          <View className="tag-chips">
            {tags.map((t) => (
              <Text
                key={t}
                className={`tchip ${q.trim() === t ? 'on' : ''}`}
                onClick={() => {
                  setQ(t)
                  doSearch(t)
                }}
              >
                #{t}
              </Text>
            ))}
          </View>
        </View>
      )}

      {list && (
        <Text className="result-count">
          {total > 0 ? `命中 ${total} 条` : '没有结果'}
        </Text>
      )}

      {list?.map((h) => (
        <View className="hit" key={`${h.kind}-${h.id}`} onClick={() => openHit(h)}>
          <View className="hit-head">
            <Text className={`kind ${h.kind}`}>{h.kind === 'post' ? 'post' : 'til'}</Text>
            <Text className="hit-date">{h.created_at.slice(0, 10)}</Text>
          </View>
          <Text className="hit-title">{h.title}</Text>
          <Text className="hit-excerpt">{h.excerpt}</Text>
        </View>
      ))}

      {!list && <Text className="hint">输入关键词搜全站：文章正文、TIL、标签都能命中</Text>}

      <TilViewer til={openTil} onClose={() => setOpenTil(null)} />
    </View>
  )
}
