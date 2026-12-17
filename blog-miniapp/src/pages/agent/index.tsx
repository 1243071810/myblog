// 【页面】Agent 轻后台（栈页）：今日待办 + 选题卡 选/弃 + 待审稿只读 + 简要统计。
// 手机上只做「三分钟决定」；改稿、发布回 Web。不做长文编辑。
import { useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { currentUser } from '../../api/auth'
import { fetchPosts, fetchMyPosts } from '../../api/posts'
import { fetchAgentTopics, generateAgentTopics, pickAgentTopic, rejectAgentTopic, type AgentTopic } from '../../api/agent'
import type { MyPostItem } from '../../api/posts'
import { isTopicsBusy, setTopicsBusy, onTopicsBusy, notifyTopicsChanged } from '../../lib/agent-bus'
import { useTheme } from '../../lib/theme'
import './index.css'

export default function AgentBoard() {
  const theme = useTheme()
  const [user] = useState(currentUser())
  const [topics, setTopics] = useState<AgentTopic[]>([])
  const [picked, setPicked] = useState<AgentTopic[]>([])
  const [drafts, setDrafts] = useState<MyPostItem[]>([])
  const [viewsTotal, setViewsTotal] = useState<number | null>(null)
  const [postTotal, setPostTotal] = useState(0)
  const [busy, setBusy] = useState<number | 'gen' | null>(isTopicsBusy() ? 'gen' : null)
  const [loaded, setLoaded] = useState(false)
  const reviewRef = useRef<any>(null)
  const topicsRef = useRef<any>(null)
  const statsRef = useRef<any>(null)

  // 首页三格直达：?sec=review|topics|stats
  Taro.useDidShow(() => {
    const sec = Taro.getCurrentInstance()?.router?.params?.sec
    setTimeout(() => {
      const map: Record<string, any> = {
        review: reviewRef,
        topics: topicsRef,
        stats: statsRef,
      }
      const target = sec ? map[sec] : null
      target?.current?.scrollIntoView?.({ duration: 200 })
    }, 80)
  })

  const load = async () => {
    try {
      const [t, pickedRes, mine, posts] = await Promise.all([
        fetchAgentTopics('pending'),
        fetchAgentTopics('picked'),
        fetchMyPosts(),
        fetchPosts(1, 1),
      ])
      setTopics(t.list)
      setPicked(pickedRes.list.slice(0, 5))
      setDrafts(mine.list.filter((p) => p.status === 'draft'))
      setPostTotal(posts.total)
      setViewsTotal(posts.views_total ?? 0)
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' })
    } finally {
      setLoaded(true)
    }
  }

  useEffect(() => {
    if (user) load()
    else setLoaded(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 出卡进行中：跨页面回进来仍显示「出卡中」
  useEffect(() => {
    return onTopicsBusy((b) => {
      setBusy(b ? 'gen' : null)
    })
  }, [])

  const gen = async () => {
    if (isTopicsBusy()) {
      Taro.showToast({ title: '还在出卡，请稍候', icon: 'none' })
      return
    }
    setBusy('gen')
    setTopicsBusy(true)
    try {
      await generateAgentTopics(3)
      await load()
      notifyTopicsChanged()
      Taro.showToast({ title: '已出 3 张候选', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '出卡失败', icon: 'none' })
    } finally {
      setTopicsBusy(false)
    }
  }

  const pick = async (t: AgentTopic) => {
    if (t.status !== 'pending') {
      Taro.showToast({ title: '这张已处理过', icon: 'none' })
      return
    }
    setBusy(t.id)
    try {
      const r = await pickAgentTopic(t.id)
      await load()
      notifyTopicsChanged()
      Taro.showToast({ title: r.reused ? '已选过' : '草稿已写好', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '失败', icon: 'none' })
    } finally {
      setBusy(null)
    }
  }

  const reject = (t: AgentTopic) => {
    if (t.status !== 'pending') {
      Taro.showToast({ title: '这张已处理过', icon: 'none' })
      return
    }
    Taro.showModal({
      title: '弃掉这张卡？',
      content: t.title,
      confirmText: '弃',
      confirmColor: '#f85149',
      success: async (r) => {
        if (!r.confirm) return
        setBusy(t.id)
        try {
          await rejectAgentTopic(t.id)
          await load()
          notifyTopicsChanged()
          Taro.showToast({ title: '已丢弃', icon: 'success' })
        } catch (e) {
          Taro.showToast({ title: (e as Error)?.message || '失败', icon: 'none' })
        } finally {
          setBusy(null)
        }
      },
    })
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/agent" onBack={() => Taro.navigateBack()} />

      {!user ? (
        <View>
          <Text className="empty">未登录 · 先到「我的」登录</Text>
        </View>
      ) : (
        <View>
          {/* 待办摘要 */}
          <View ref={statsRef}>
            <Text className="sec-title">$ today · 今日待办</Text>
            <View className="stats">
              <View className="stat">
                <Text className="num">{topics.length}</Text>
                <Text className="lbl">待选卡</Text>
              </View>
              <View className="stat">
                <Text className="num">{drafts.length}</Text>
                <Text className="lbl">待审稿</Text>
              </View>
              <View className="stat">
                <Text className="num">{viewsTotal ?? '…'}</Text>
                <Text className="lbl">views</Text>
              </View>
            </View>
          </View>

          {/* 选题卡 */}
          <View ref={topicsRef}>
            <Text className="sec-title">$ topics · 选题</Text>
          <Text className="hint">选中才写稿；弃掉以后不再出。改稿发布请到网页端。</Text>
          <Text
            className="hint linkish"
            onClick={() => Taro.navigateTo({ url: '/pages/settings/index' })}
          >
            不满意这批？到「设置」补全职业 / 技术栈 / 简介，下次更贴你 →
          </Text>
          <View className="btn-row" style={{ marginBottom: 18 }}>
            <View className={`btn ${busy === 'gen' ? 'busy' : ''}`} onClick={() => busy !== 'gen' && gen()}>
              {busy === 'gen' ? '出卡中…' : '出 3 张候选'}
            </View>
          </View>

          {loaded && topics.length === 0 && <Text className="empty">暂无待选卡，点上方出一批</Text>}
          {topics.map((t) => (
            <View className="card purple" key={t.id}>
              <View className="tag-row">
                {t.domain ? <Text className="tag">{t.domain}</Text> : null}
                {t.takes ? <Text className="tag takes">{t.takes}</Text> : null}
              </View>
              <Text className="title">{t.title}</Text>
              <Text className="desc">{t.angle}</Text>
              {t.scenarios ? <Text className="use">用在哪：{t.scenarios}</Text> : null}
              {t.payoff ? <Text className="use">读完能：{t.payoff}</Text> : null}
              {(t.audience || t.keywords?.length) && (
                <Text className="meta">
                  写给：{t.audience || '开发者'}
                  {t.keywords?.length ? ` · ${t.keywords.map((k) => `#${k}`).join(' ')}` : ''}
                </Text>
              )}
              <View className="btn-row">
                <View
                  className={`btn ok ${busy === t.id ? 'busy' : ''}`}
                  onClick={() => busy !== t.id && pick(t)}
                >
                  {busy === t.id ? '…' : '选，写稿'}
                </View>
                <View
                  className={`btn danger ${busy === t.id ? 'busy' : ''}`}
                  onClick={() => busy !== t.id && reject(t)}
                >
                  弃
                </View>
              </View>
            </View>
          ))}

          {/* 最近已选：完整卡片样式（和选时一致），只读不再出按钮 */}
          {picked.length > 0 && (
            <View>
              <Text className="sec-title">$ picked · 最近已选</Text>
              <Text className="hint">和当初选卡时同款展示；成稿在「待审稿」。</Text>
              {picked.map((t) => (
                <View className="card purple done" key={t.id}>
                  <View className="tag-row">
                    <Text className="tag done">已选</Text>
                    {t.domain ? <Text className="tag">{t.domain}</Text> : null}
                    {t.takes ? <Text className="tag takes">{t.takes}</Text> : null}
                  </View>
                  <Text className="title">{t.title}</Text>
                  <Text className="desc">{t.angle}</Text>
                  {t.scenarios ? <Text className="use">用在哪：{t.scenarios}</Text> : null}
                  {t.payoff ? <Text className="use">读完能：{t.payoff}</Text> : null}
                  {(t.audience || t.keywords?.length) && (
                    <Text className="meta">
                      写给：{t.audience || '开发者'}
                      {t.keywords?.length ? ` · ${t.keywords.map((k) => `#${k}`).join(' ')}` : ''}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}
          </View>

          {/* 待审稿只读 */}
          <View ref={reviewRef}>
            <Text className="sec-title">$ review · 待审稿</Text>
          <Text className="hint">机器初稿。点标题看全文；改和发到网页端「待审稿」处理。</Text>
          {loaded && drafts.length === 0 && <Text className="empty">暂无待审稿</Text>}
          {drafts.map((p) => (
            <View
              className="card"
              key={p.id}
              onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}
            >
              <Text className="title">{p.title}</Text>
              <Text className="desc">{p.summary || '（无摘要）'}</Text>
              <Text className="meta">只读 · 改稿请到 Web</Text>
            </View>
          ))}
          </View>

          <Text className="hint" style={{ marginTop: 28 }}>
            全站文章 {postTotal} 篇 · 机器不代你发布
          </Text>
        </View>
      )}
    </View>
  )
}
