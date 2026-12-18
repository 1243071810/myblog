// 【页面】技能成长详情：档位、素材、下一步、相关选题卡。简报主焦点点进来。
import { useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { api } from '../../api/client'
import { useTheme } from '../../lib/theme'
import './index.css'

type Detail = {
  skill_id: string
  name: string
  tier: number
  tier_label: string
  tier_bar: string
  weight: number
  assets: {
    articles: Array<{ id: number; title: string; status: string; practiced_at?: string | null }>
    notes: Array<{ id: number; title: string; created_at?: string }>
    projects: Array<{ id: number; name: string }>
  }
  topics: Array<{ id: number; title: string; status: string }>
  series?: Array<{ id: number; name: string; description?: string | null }>
  lessons?: { done: number; total: number; rate: number; weak_titles: string[] }
}

export default function GrowthSkill() {
  const theme = useTheme()
  const [data, setData] = useState<Detail | null>(null)
  const [err, setErr] = useState('')

  Taro.useDidShow(() => {
    const rawId = Taro.getCurrentInstance()?.router?.params?.id ?? ''
    const id = rawId ? decodeURIComponent(rawId) : ''
    if (!id) {
      setErr('缺少技能 id')
      return
    }
    api<Detail>(`/agent/growth/skills/${encodeURIComponent(id)}`)
      .then(setData)
      .catch((e) => setErr((e as Error)?.message || '加载失败'))
  })

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/growth" onBack={() => Taro.navigateBack()} />
      {err ? (
        <Text className="empty">{err}</Text>
      ) : !data ? (
        <Text className="empty">加载中…</Text>
      ) : (
        <View>
          <Text className="name">{data.name}</Text>
          <Text className="bar">
            {data.tier_bar}  {data.tier_label}
          </Text>
          <Text className="hint">
            目标权重 {Math.round((data.weight || 0) * 100) / 100}
            {data.tier === 3 ? ' · 已可讲，可再演练保持状态' : ''}
          </Text>

          <Text className="sec">$ 素材</Text>
          {data.assets.articles.length === 0 &&
          data.assets.notes.length === 0 &&
          data.assets.projects.length === 0 ? (
            <Text className="empty">还没有素材。先记一条笔记或补一个来源。</Text>
          ) : null}
          {data.assets.notes.map((n) => (
            <View key={`n${n.id}`} className="item">
              <Text className="item-title">⚡ {n.title}</Text>
              <Text className="item-meta">笔记{n.created_at ? ` · ${String(n.created_at).slice(0, 10)}` : ''}</Text>
            </View>
          ))}
          {data.assets.projects.map((p) => (
            <View key={`p${p.id}`} className="item">
              <Text className="item-title">📦 {p.name}</Text>
              <Text className="item-meta">项目</Text>
            </View>
          ))}
          {data.assets.articles.map((a) => (
            <View
              key={`a${a.id}`}
              className="item"
              onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${a.id}` })}
            >
              <Text className="item-title">📄 {a.title}</Text>
              <Text className="item-meta">
                {a.status === 'published' ? '已发布' : '草稿'}
                {a.practiced_at ? ' · 已演练' : ''}
              </Text>
            </View>
          ))}

          <Text className="sec">$ 下一步</Text>
          <View className="btn-row">
            <View
              className="btn ok"
              onClick={() => {
                const art = data.assets.articles[0]
                if (art) {
                  Taro.navigateTo({ url: `/pages/growth/practice?assetId=${art.id}` })
                } else {
                  Taro.eventCenter.trigger('agent-sec', { sec: 'topics', filter: data?.skill_id || '' })
                  Taro.reLaunch({ url: '/pages/main/index?tab=agent' })
                  Taro.navigateBack()
                }
              }}
            >
              {data.assets.articles[0] ? '开始演练（5 问）' : '补素材 / 看选题'}
            </View>
            <View
              className="btn"
              onClick={() => {
                Taro.eventCenter.trigger('agent-sec', { sec: 'topics', filter: data?.skill_id || '' })
                Taro.reLaunch({ url: '/pages/main/index?tab=agent' })
                Taro.navigateBack()
              }}
            >
              看相关选题
            </View>
          </View>

          {data.lessons && data.lessons.total > 0 && (
            <Text className="hint">
              课节进度 {data.lessons.done}/{data.lessons.total}（{data.lessons.rate}%）
              {data.lessons.weak_titles.length ? ` · 待补：${data.lessons.weak_titles[0]}` : ''}
            </Text>
          )}
          <Text className="sec">$ 学习路径（系列）</Text>
          {(data.series || []).length === 0 && (
            <Text className="empty">暂无系列路径</Text>
          )}
          {(data.series || []).map((s) => (
            <View className="item" key={s.id}>
              <Text className="item-title">📚 {s.name}</Text>
              {s.description ? <Text className="item-meta">{s.description}</Text> : null}
            </View>
          ))}

          <Text className="sec">$ 相关选题卡</Text>
          {data.topics.length === 0 ? (
            <Text className="empty">暂无匹配卡，可在选题里生成</Text>
          ) : null}
          {data.topics.map((t) => (
            <View
              key={t.id}
              className="item"
              onClick={() => {
                Taro.eventCenter.trigger('agent-sec', { sec: 'topics', filter: data?.skill_id || '' })
                Taro.reLaunch({ url: '/pages/main/index?tab=agent' })
                Taro.navigateBack()
              }}
            >
              <Text className="item-title">{t.title}</Text>
              <Text className="item-meta">{t.status === 'picked' ? '已选' : t.status === 'rejected' ? '已弃' : '待选'}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
