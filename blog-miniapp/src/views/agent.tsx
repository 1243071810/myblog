// 【页面】个人工作台（壳内 tab）：复盘 / 选题 / 题库 / 待审；定位是「帮你定制与复盘」，不是写稿工具。
// 点待审稿进文章详情；改稿发布回 Web。
import { useEffect, useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, ScrollView } from '@tarojs/components'
import { currentUser } from '../api/auth'
import { fetchPosts, fetchMyPosts, publishPost } from '../api/posts'
import { fetchAgentTopics, fetchAgentReport, fetchAgentBrief, fetchPracticeSummary, generateAgentTopics, pickAgentTopic, rejectAgentTopic, reviveAgentTopic, type AgentTopic, type AgentReport, type AgentBrief, type PracticeSummary } from '../api/agent'
import type { MyPostItem } from '../api/posts'
import { isTopicsBusy, setTopicsBusy, onTopicsBusy, notifyTopicsChanged } from '../lib/agent-bus'
import { api } from '../api/client'
import { useTheme } from '../lib/theme'
import '../pages/agent/index.css'

type Sec = 'recap' | 'topics' | 'lib' | 'review'

function matchFilter(t: AgentTopic, f: string) {
  if (!f) return true
  const k = f.toLowerCase()
  return (
    t.title?.toLowerCase().includes(k) ||
    (t.domain || '').toLowerCase().includes(k) ||
    (t.keywords || []).some((x) => String(x).toLowerCase().includes(k)) ||
    (t.scenarios || '').toLowerCase().includes(k) ||
    (t.angle || '').toLowerCase().includes(k)
  )
}

function noteBrief(itemId: string, action: string) {
  api<{ message: string }>('/agent/brief/events', {
    method: 'POST',
    data: { item_id: itemId, action },
  }).catch(() => {})
}

export default function AgentBoard() {
  const theme = useTheme()
  const [user, setUser] = useState(currentUser())
  const [topics, setTopics] = useState<AgentTopic[]>([])
  const [picked, setPicked] = useState<AgentTopic[]>([])
  const [lib, setLib] = useState<AgentTopic[]>([])
  const [drafts, setDrafts] = useState<MyPostItem[]>([])
  const [viewsTotal, setViewsTotal] = useState<number | null>(null)
  const [postTotal, setPostTotal] = useState(0)
  const [genBusy, setGenBusy] = useState(isTopicsBusy())
  const [busyCards, setBusyCards] = useState<Set<number>>(() => new Set())
  const [loaded, setLoaded] = useState(false)
  const [sec, setSec] = useState<Sec>('recap')
  const [briefOpen, setBriefOpen] = useState(false)
  const [scrollAnchor, setScrollAnchor] = useState<string | undefined>(undefined)
  const [topicFilter, setTopicFilter] = useState('')
  const [pubBusy, setPubBusy] = useState<number | 'all' | null>(null)
  const [report, setReport] = useState<AgentReport | null>(null)
  const [brief, setBrief] = useState<AgentBrief | null>(null)
  const [practiced, setPracticed] = useState<PracticeSummary[]>([])
  const [recapFocus, setRecapFocus] = useState<string | null>(null)
  const [publishedList, setPublishedList] = useState<MyPostItem[]>([])
  // 待审稿可能来自选题卡：按 run_id 挂上领域/用在哪/读完能
  const topicByRun = useMemo(() => {
    const m = new Map<string, AgentTopic>()
    for (const x of picked) if (x.run_id) m.set(x.run_id, x)
    return m
  }, [picked])

  const load = async () => {
    try {
      const [t, pickedRes, mine, posts] = await Promise.all([
        fetchAgentTopics('pending'),
        fetchAgentTopics('picked'),
        fetchMyPosts(),
        fetchPosts(1, 1),
      ])
      setTopics(t.list)
      setPicked(pickedRes.list.slice(0, 30))
      const all = await fetchAgentTopics()
      // 题库：出过的题都留档（含已弃）
      setLib(all.list.slice(0, 30))
      setDrafts(mine.list.filter((p) => p.status === 'draft'))
      setPublishedList(mine.list.filter((p) => p.status === 'published'))
      setPostTotal(posts.total)
      setViewsTotal(posts.views_total ?? 0)
      fetchAgentReport().then(setReport).catch(() => {})
      fetchAgentBrief().then(setBrief).catch(() => {})
      fetchPracticeSummary().then((d) => setPracticed(d.list)).catch(() => {})
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' })
    } finally {
      setLoaded(true)
    }
  }

  // 登录态跟着全局事件走：登录/退出/401 自动登出都会广播 user-updated——
  // 不同步的话，登出后这里还在渲染登录时的骨架，一屏空白
  useEffect(() => {
    const onUser = () => setUser(currentUser())
    Taro.eventCenter.on('user-updated', onUser)
    return () => Taro.eventCenter.off('user-updated', onUser)
  }, [])

  // 未登录不该占着工作台：自动送回首页，不给「空一块面积」的机会
  useEffect(() => {
    if (user) return
    const t = setTimeout(() => Taro.eventCenter.trigger('switch-tab', 'home'), 50)
    return () => clearTimeout(t)
  }, [user])

  // 数据跟着登录态走（user?.id 变了才重拉）：工作台视图是常驻挂载的，
  // 只在挂载瞬间判 user 的话——启动时未登录 → 登录后工作台永远不拉数据、卡在空转
  useEffect(() => {
    if (!user) {
      // 登出清数据，防止换号/下次登录看到上一个账号的残留
      setTopics([])
      setPicked([])
      setLib([])
      setDrafts([])
      setBrief(null)
      setLoaded(true)
      return
    }
    setLoaded(false)
    load()
    // 服务端可能正在出卡（别的设备/刚才进程）：对齐状态
    api<{ generating: boolean }>('/agent/topics/status')
      .then((d) => {
        if (d.generating) {
          setGenBusy(true)
          setTopicsBusy(true)
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // 出卡进行中：跨页面回进来仍显示「出卡中」
  useEffect(() => {
    return onTopicsBusy((b) => {
      setGenBusy(b)
    })
  }, [])

  // 首页三格 / 菜单：定位到 对应 sec；可带 skill filter 滤选题
  useEffect(() => {
    const onSec = (raw: string | { sec?: string; filter?: string }) => {
      if (typeof raw === 'string') {
        if (raw === 'review' || raw === 'topics' || raw === 'lib' || raw === 'recap') {
          setSec(raw as Sec)
          setBriefOpen(false) // 其它入口默认收起简报
          setScrollAnchor(undefined); setTimeout(() => setScrollAnchor('agent-top'), 30)
        }
        // 只有点「今日简报」才展开
        if (raw === 'brief') setBriefOpen(true)
        return
      }
      const s = raw?.sec
      if (s === 'review' || s === 'topics' || s === 'lib' || s === 'recap') {
        setSec(s as Sec)
        setBriefOpen(false)
      }
      if (raw?.filter !== undefined) setTopicFilter(raw.filter)
    }
    Taro.eventCenter.on('agent-sec', onSec)
    return () => Taro.eventCenter.off('agent-sec', onSec)
  }, [])

  const lockCard = (id: number) => setBusyCards((s) => new Set(s).add(id))
  const unlockCard = (id: number) =>
    setBusyCards((s) => {
      const n = new Set(s)
      n.delete(id)
      return n
    })

  const gen = async () => {
    if (isTopicsBusy() || genBusy) {
      Taro.showToast({ title: '正在出题中，请稍候', icon: 'none' })
      return
    }
    setGenBusy(true)
    setTopicsBusy(true)
    try {
      await generateAgentTopics(3)
      await load()
      notifyTopicsChanged()
      Taro.showToast({ title: '已生成选题卡', icon: 'success' })
      setGenBusy(false)
      setTopicsBusy(false)
    } catch (e: any) {
      if (e?.status === 409) {
        Taro.showToast({ title: '正在出题中，请稍候', icon: 'none' })
      } else {
        Taro.showToast({ title: e?.message || '生成失败', icon: 'none' })
        setGenBusy(false)
        setTopicsBusy(false)
      }
    }
  }

  const pick = async (t: AgentTopic) => {
    if (t.status !== 'pending' || busyCards.has(t.id)) return
    lockCard(t.id)
    Taro.showToast({ title: '写稿中…约 1 分钟', icon: 'none' })
    try {
      const r = await pickAgentTopic(t.id)
      await load()
      notifyTopicsChanged()
      Taro.showToast({ title: r.reused ? '已选过' : '草稿已写好', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '失败', icon: 'none' })
    } finally {
      unlockCard(t.id)
    }
  }

  const reject = (t: AgentTopic) => {
    if (t.status !== 'pending' || busyCards.has(t.id)) return
    Taro.showModal({
      title: '弃掉这张卡？',
      content: t.title,
      confirmText: '弃',
      confirmColor: '#f85149',
      success: async (r) => {
        if (!r.confirm) return
        lockCard(t.id)
        try {
          await rejectAgentTopic(t.id)
          await load()
          notifyTopicsChanged()
          Taro.showToast({ title: '已丢弃', icon: 'success' })
        } catch (e) {
          Taro.showToast({ title: (e as Error)?.message || '失败', icon: 'none' })
        } finally {
          unlockCard(t.id)
        }
      },
    })
  }


  // 发布草稿（人拍板）：单篇 / 全部
  const publishOne = (p: MyPostItem, thenAll = false) => {
    return new Promise<boolean>((resolve) => {
      Taro.showModal({
        title: thenAll ? '发布这篇？' : '发布这篇文章？',
        content: p.title,
        confirmText: '发布',
        success: async (r) => {
          if (!r.confirm) return resolve(false)
          setPubBusy(thenAll ? 'all' : p.id)
          try {
            await publishPost(p.id)
            resolve(true)
          } catch (e: any) {
            Taro.showToast({ title: e?.message || '发布失败', icon: 'none' })
            resolve(false)
          } finally {
            if (!thenAll) setPubBusy(null)
          }
        },
      })
    })
  }

  const publishOneClick = async (p: MyPostItem) => {
    const ok = await publishOne(p)
    if (ok) {
      await load()
      notifyTopicsChanged()
      Taro.showToast({ title: '已发布', icon: 'success' })
    }
  }

  const revive = (t: AgentTopic) => {
    if (busyCards.has(t.id)) return
    lockCard(t.id)
    reviveAgentTopic(t.id)
      .then(async () => {
        await load()
        notifyTopicsChanged()
        Taro.showToast({ title: '已重新入列', icon: 'success' })
      })
      .catch((e) => Taro.showToast({ title: (e as Error)?.message || '失败', icon: 'none' }))
      .finally(() => unlockCard(t.id))
  }

  const publishAll = async () => {
    if (drafts.length === 0) return
    Taro.showModal({
      title: '全部发布？',
      content: `将发布 ${drafts.length} 篇草稿，发布后公开可见`,
      confirmText: '全部发布',
      success: async (r) => {
        if (!r.confirm) return
        setPubBusy('all')
        let ok = 0
        for (const p of drafts) {
          try {
            await publishPost(p.id)
            ok += 1
          } catch {
            /* 单篇失败不中断 */
          }
        }
        setPubBusy(null)
        await load()
        notifyTopicsChanged()
        Taro.showToast({ title: `已发布 ${ok} 篇`, icon: 'success' })
      },
    })
  }

  return (
    <View className={`agent-page ${theme}`}>
      <ScrollView scrollY className="agent-scroll" scrollIntoView={scrollAnchor}>
      <View className="agent-inner">
      <View id="agent-top" />
      {!user ? (
        <View className="login-wrap">
          {/* 未登录：居中引导，不摆空白；题库是白名单私有，不在这儿引流 */}
          <View className="login-cta">
            <Text className="login-cta-t">未登录</Text>
            <Text className="login-cta-d">工作台是站主的定制面板，登录站主账号后可见。</Text>
            <View className="login-cta-btn" onClick={() => Taro.eventCenter.trigger('switch-tab', 'profile')}>
              去登录 ›
            </View>
          </View>
        </View>
      ) : (
        <View>
          {/* 今日简报：一行摘要常驻，点开才占高，不挡 tab 内容 */}
          {brief && (
            <View className={`brief ${briefOpen ? 'open' : ''}`}>
              <View className="brief-row" onClick={() => setBriefOpen((v) => !v)}>
                <Text className="brief-sum">
                  今日简报 ·{' '}
                  {brief.focus?.[0]?.title
                    ? `今天先补这块：${brief.focus[0].title}`
                    : brief.items.length
                      ? brief.items.map((it) => `${it.count} ${it.label.replace(/ →$/, '')}`).join(' · ')
                      : '今天不用赶'}
                </Text>
                <Text className="brief-toggle">{briefOpen ? '收起' : '展开'}</Text>
              </View>
              {briefOpen && (
                <View>
                  {brief.items.map((it) => (
                    <Text
                      key={it.type}
                      className="brief-item"
                      onClick={() => {
                        const go = it.go === 'stale' || it.go === 'posts' ? 'recap' : it.go
                        if (go === 'review' || go === 'topics' || go === 'recap' || go === 'lib') {
                          setSec(go as Sec)
                          noteBrief(`${it.type}_${go}`, 'opened')
                        }
                      }}
                    >
                      <Text className="brief-n">{it.count}</Text> {it.label} →
                    </Text>
                  ))}
                  {brief.focus?.length ? (
                    <View className="brief-focus">
                      {brief.focus.map((f) => (
                        <View
                          key={f.id}
                          className="focus-card"
                          onClick={() => {
                            const rid = f.target?.params?.id
                            if (f.target?.route === 'skill' && rid) {
                              Taro.navigateTo({ url: `/pages/growth/index?id=${encodeURIComponent(rid)}` })
                              noteBrief(f.id, 'opened')
                              return
                            }
                            const act = f.actions?.[0]
                            const tab = act?.target && (act.target as { tab?: string }).tab
                            if (tab === 'review' || tab === 'topics' || tab === 'recap' || tab === 'lib') {
                              setSec(tab as Sec)
                            }
                          }}
                        >
                          <Text className="focus-bar">{f.tier_bar} {f.tier_label}</Text>
                          <Text className="focus-title">{f.focus ? '★ ' : ''}{f.title}</Text>
                          {f.subtitle ? <Text className="focus-sub">{f.subtitle}</Text> : null}
                          <Text className="focus-meta">{f.est_min ? `约 ${f.est_min} 分钟` : ''}</Text>
                          <View
                            className="brief-ignore"
                            onClick={(e) => {
                              e.stopPropagation()
                              api<{ message: string }>('/agent/brief/events', {
                                method: 'POST',
                                data: { item_id: f.id, action: 'ignore' },
                              })
                                .then(() => {
                                  Taro.showToast({ title: '已忽略，两周内少推', icon: 'none' })
                                  setBrief((b) =>
                                    b ? { ...b, focus: (b.focus || []).filter((x) => x.id !== f.id) } : b,
                                  )
                                })
                                .catch(() => {})
                            }}
                          >
                            不相关
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {brief.growth?.length ? (
                    <View className="brief-growth">
                      {brief.growth.map((g) => (
                        <Text
                          key={g.type}
                          className="brief-item"
                          onClick={() => {
                            const go = g.go === 'stale' || g.go === 'posts' ? 'recap' : g.go
                            if (go === 'review' || go === 'topics' || go === 'recap' || go === 'lib') {
                              setSec(go as Sec)
                            }
                          }}
                        >
                          ✦ {g.text}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  <Text
                    className="brief-tip linkish"
                    onClick={() => {
                      const tg = brief.tip_target
                      if (tg?.route === 'detail' && tg.id) {
                        Taro.navigateTo({ url: `/pages/detail/index?id=${tg.id}` })
                        return
                      }
                      if (tg?.route === 'topics') setSec('topics')
                      if (tg?.route === 'recap') setSec('recap')
                    }}
                  >
                    {brief.tip} →
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* 面试题库入口：web /qa 的小程序版（面试卡速查），点开栈页 */}
          <View className="qa-entry" onClick={() => Taro.navigateTo({ url: '/pages/qa/index' })}>
            <Text className="qa-entry-t">✦ qa · 面试卡速查</Text>
            <Text className="qa-entry-go">进入 ›</Text>
          </View>

          {/* tab：复盘 / 选题 / 待审，一屏一件事 */}
          <View className="tab-row">
            {(
              [
                ['recap', '复盘'],
                ['topics', `选题${topics.length ? ` · ${topics.length}` : ''}`],
                ['lib', `题库${lib.length ? ` · ${lib.length}` : ''}`],
                ['review', `待审${drafts.length ? ` · ${drafts.length}` : ''}`],
              ] as const
            ).map(([k, label]) => (
              <Text key={k} className={`tab ${sec === k ? 'on' : ''} ${k}`} onClick={() => {
                  setSec(k as Sec)
                  if (k !== 'recap') setBriefOpen(false)
                  setScrollAnchor(undefined); setTimeout(() => setScrollAnchor('agent-top'), 30)
                }}>
                {label}
              </Text>
            ))}
          </View>

          {sec === 'recap' && (
            <View>
              <Text className="sec-title">$ recap · 复盘</Text>
              <Text className="hint">给自己的产出与质量看板：面试可讲、短板可见。不是考核。</Text>
              <View className="stats">
                <View className="stat" onClick={() => setRecapFocus('posts')}>
                  <Text className="num" onClick={() => setRecapFocus('posts')}>{postTotal}</Text>
                  <Text className="lbl">文章 ›</Text>
                </View>
                <View className="stat" onClick={() => setRecapFocus('views')}>
                  <Text className="num" onClick={() => setRecapFocus('views')}>{viewsTotal ?? '…'}</Text>
                  <Text className="lbl">阅读 ›</Text>
                </View>
                <View className="stat" onClick={() => setRecapFocus('drafts')}>
                  <Text className="num" onClick={() => setRecapFocus('drafts')}>{drafts.length}</Text>
                  <Text className="lbl">待审 ›</Text>
                </View>
              </View>

              {report && (
                <View>
                  <Text className="sec-title">$ pipeline · 流水线</Text>
                  <View className="stats">
                    <View className="stat" onClick={() => setRecapFocus('published')}>
                      <Text className="num" onClick={() => setRecapFocus('published')}>{report.posts.published}</Text>
                      <Text className="lbl">已发布 ›</Text>
                    </View>
                    <View className="stat" onClick={() => setRecapFocus('adopt')}>
                      <Text className="num" onClick={() => setRecapFocus('adopt')}>{report.topics.pick_rate}%</Text>
                      <Text className="lbl">选题采纳 ›</Text>
                    </View>
                    <View className="stat" onClick={() => setRecapFocus('cites')}>
                      <Text className="num" onClick={() => setRecapFocus('cites')}>{report.quality.avg_citations}</Text>
                      <Text className="lbl">均引用 ›</Text>
                    </View>
                  </View>
                  <View className="stats" style={{ marginTop: 12 }}>
                    <View className="stat" onClick={() => setRecapFocus('ai')}>
                      <Text className="num" onClick={() => setRecapFocus('ai')}>{report.quality.llm_write_rate}%</Text>
                      <Text className="lbl">AI 成文 ›</Text>
                    </View>
                    <View className="stat" onClick={() => setRecapFocus('chars')}>
                      <Text className="num">
                        {Math.round(report.quality.avg_draft_chars / 100) / 10}k
                      </Text>
                      <Text className="lbl">均字数 ›</Text>
                    </View>
                    <View className="stat" onClick={() => setRecapFocus('resume')}>
                      <Text className="num" onClick={() => setRecapFocus('chars')}>{report.pipeline.resume_count}</Text>
                      <Text className="lbl">断点续跑 ›</Text>
                    </View>
                  </View>
                  <Text className="hint" style={{ marginTop: 16 }}>
                    选题 {report.topics.picked} 选 / {report.topics.rejected} 弃 · 缓存命中{' '}
                    {report.pipeline.search_cache_hits} · 搜索失败 {report.pipeline.search_errors}
                  </Text>
                </View>
              )}

              {recapFocus && (
                <View className="recap-detail">
                  <View className="recap-head">
                    <Text className="recap-title">
                      {recapFocus === 'drafts' ? '待审草稿' :
                       recapFocus === 'published' || recapFocus === 'posts' ? '文章列表' :
                       recapFocus === 'adopt' ? '选题采纳' :
                       recapFocus === 'cites' ? '均引用' :
                       recapFocus === 'ai' ? 'AI 成文' :
                       recapFocus === 'chars' ? '篇幅' :
                       recapFocus === 'resume' ? '断点续跑' : '阅读量'}
                    </Text>
                    <Text className="recap-close" onClick={() => setRecapFocus(null)}>✕</Text>
                  </View>

                  {recapFocus === 'drafts' && (
                    <View>
                      {drafts.map((p) => (
                        <Text key={p.id} className="recap-item" onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}>
                          · {p.title}
                        </Text>
                      ))}
                      {!drafts.length && <Text className="hint">没有待审稿</Text>}
                      <View className="btn-row">
                        <View className="btn" onClick={() => setSec('review')}>去待审 ›</View>
                      </View>
                    </View>
                  )}

                  {(recapFocus === 'published' || recapFocus === 'posts') && (
                    <View>
                      {publishedList.slice(0, 10).map((p) => (
                        <Text key={p.id} className="recap-item" onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}>
                          · {p.title}
                        </Text>
                      ))}
                      {!publishedList.length && <Text className="hint">还没有已发布文章</Text>}
                    </View>
                  )}

                  {recapFocus === 'views' && (
                    <Text className="hint">阅读量累计「非作者打开」次数。给自己看哪篇有人读，不做排行榜。</Text>
                  )}
                  {recapFocus === 'adopt' && (
                    <Text className="hint">采纳 = 选 /（选+弃+待选）。偏低就去设置调技术栈权重或弃掉不合口味的题。</Text>
                  )}
                  {recapFocus === 'cites' && (
                    <Text className="hint">平均每篇引用来源数。高 = 可溯源好讲；低 = 多补调研，或标明「个人经验」。</Text>
                  )}
                  {recapFocus === 'ai' && (
                    <Text className="hint">机器起稿占比。越高越要自己改事实与口吻；演练过才是你的。</Text>
                  )}
                  {recapFocus === 'chars' && (
                    <Text className="hint">太长可拆系列，太短补「怎么落到你的开发」。</Text>
                  )}
                  {recapFocus === 'resume' && (
                    <Text className="hint">中断后从节点继续的次数。0 也正常，说明还没踩过中断。</Text>
                  )}
                </View>
              )}

              <Text className="sec-title">$ practiced · 已演练</Text>
              <Text className="hint">能讲的底气来自自己答过。点开可再练。</Text>
              {practiced.length === 0 && (
                <Text className="empty">还没有演练过的文章。去「待审」或文章详情点「演练」。</Text>
              )}
              {practiced.map((p) => (
                <View
                  className="card"
                  key={p.id}
                  onClick={() => Taro.navigateTo({ url: `/pages/growth/practice?assetId=${p.id}` })}
                >
                  <Text className="title">{p.title}</Text>
                  <Text className="meta">
                    已答 {p.answered_count} 题 · {String(p.practiced_at || '').slice(0, 10)}
                  </Text>
                  {(p.questions || []).slice(0, 3).map((q, i) => (
                    <Text key={i} className="desc">Q{i + 1}. {q}</Text>
                  ))}
                  <View className="btn-row">
                    <View className="btn">再练一遍</View>
                    <View
                      className="btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })
                      }}
                    >
                      看原文
                    </View>
                  </View>
                </View>
              ))}

              <Text className="hint" style={{ marginTop: 20 }}>
                机器不代你发布。把待审清零，把「能讲 5 分钟」的文挑出来。
              </Text>
            </View>
          )}

          {sec === 'topics' && (
            <View>
              <Text className="sec-title">$ topics · 选题</Text>
              <Text className="hint">选中才写稿；弃掉以后不再出。</Text>
              <Text
                className="hint linkish"
                onClick={() => Taro.navigateTo({ url: '/pages/settings/index' })}
              >
                不满意这批？到「设置」补全职业 / 技术栈 / 简介 →
              </Text>
              <View
                className={`btn primary ${genBusy ? 'busy' : ''}`}
                style={{ marginBottom: 18 }}
                onClick={() => !genBusy && gen()}
              >
                {genBusy ? '生成中，请稍候…' : '✦ 生成选题卡'}
              </View>

              {topicFilter && (
                <Text className="hint">
                  筛选：#{topicFilter}{' '}
                  <Text className="hint linkish" onClick={() => setTopicFilter('')}>
                    清除
                  </Text>
                </Text>
              )}
              {loaded && topics.filter((x) => matchFilter(x, topicFilter)).length === 0 && (
                <Text className="empty">暂无待选卡。点上方「生成选题卡」。</Text>
              )}
              {topics.filter((x) => matchFilter(x, topicFilter)).map((t) => (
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
                      className={`btn ok ${busyCards.has(t.id) ? 'busy' : ''}`}
                      onClick={() => pick(t)}
                    >
                      {busyCards.has(t.id) ? '生成中…' : '选，写稿'}
                    </View>
                    <View
                      className={`btn danger ${busyCards.has(t.id) ? 'busy' : ''}`}
                      onClick={() => reject(t)}
                    >
                      弃
                    </View>
                  </View>
                </View>
              ))}

              {picked.length > 0 && (
                <View>
                  <Text className="sec-title">$ picked · 最近已选</Text>
                  <Text className="hint">和当初选卡时同款；成稿在「待审」。</Text>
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
          )}

          {sec === 'lib' && (
            <View>
              <Text className="sec-title">$ library · 题库（含已弃）</Text>
              <Text className="hint">出过的题都留档。入列不重新生成、不费额度。</Text>
              {loaded && lib.length === 0 && <Text className="empty">题库还空着。生成过的题会留在这里。</Text>}
              {lib.length > 0 && (
                <View>
                  <Text className="hint">可直接选 / 弃 / 重新入列。</Text>
                  {lib.map((t) => (
                    <View className="card purple done" key={t.id}>
                      <View className="tag-row">
                        <Text className={`tag ${t.status === 'picked' ? 'done' : t.status === 'rejected' ? 'takes' : ''}`}>
                          {t.status === 'picked' ? '已选' : t.status === 'rejected' ? '已弃' : '待选'}
                        </Text>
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
                      {t.status === 'rejected' && (
                        <View className="btn-row">
                          <View
                            className={`btn ok ${busyCards.has(t.id) ? 'busy' : ''}`}
                            onClick={() => revive(t)}
                          >
                            {busyCards.has(t.id) ? '生成中…' : '重新入列'}
                          </View>
                        </View>
                      )}
                      {t.status === 'pending' && (
                        <View className="btn-row">
                          <View
                            className={`btn ok ${busyCards.has(t.id) ? 'busy' : ''}`}
                            onClick={() => pick(t)}
                          >
                            {busyCards.has(t.id) ? '生成中…' : '选，写稿'}
                          </View>
                          <View
                            className={`btn danger ${busyCards.has(t.id) ? 'busy' : ''}`}
                            onClick={() => reject(t)}
                          >
                            弃
                          </View>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {sec === 'review' && (
            <View>
              <Text className="sec-title">$ review · 待审稿</Text>
              <Text className="hint">点一条看全文；确认没问题可直接发布（发前仍要你点头）。</Text>
              {drafts.length > 0 && (
                <View className="btn-row" style={{ marginBottom: 16 }}>
                  <View
                    className={`btn ok ${pubBusy === 'all' ? 'busy' : ''}`}
                    onClick={() => pubBusy !== 'all' && publishAll()}
                  >
                    {pubBusy === 'all' ? '发布中…' : `全部发布（${drafts.length}）`}
                  </View>
                </View>
              )}
              {loaded && drafts.length === 0 && (
                <Text className="empty">暂无待审稿。去「选题」选一张卡。</Text>
              )}
              {drafts.map((p) => {
                const tk = p.agent_run_id ? topicByRun.get(p.agent_run_id) : undefined
                return (
                <View
                  className="card purple"
                  key={p.id}
                  onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}
                >
                  <View className="tag-row">
                    <Text className="tag done">待审</Text>
                    {tk?.domain ? <Text className="tag">{tk.domain}</Text> : p.agent_run_id ? <Text className="tag">agent</Text> : null}
                    {tk?.takes ? <Text className="tag takes">{tk.takes}</Text> : p.reading_minutes ? <Text className="tag takes">约 {p.reading_minutes} 分钟</Text> : null}
                  </View>
                  <Text className="title">{p.title}</Text>
                  <Text className="desc">{tk?.angle || p.summary || '（无摘要）'}</Text>
                  {tk?.scenarios ? <Text className="use">用在哪：{tk.scenarios}</Text> : null}
                  {tk?.payoff ? <Text className="use">读完能：{tk.payoff}</Text> : null}
                  {(tk?.audience || tk?.keywords?.length) && (
                    <Text className="meta">
                      写给：{tk.audience || '开发者'}
                      {tk.keywords?.length ? ` · ${tk.keywords.map((k) => `#${k}`).join(' ')}` : ''}
                    </Text>
                  )}
                  <View className="btn-row">
                    <View
                      className="btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })
                      }}
                    >
                      看全文
                    </View>
                    <View
                      className="btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        Taro.navigateTo({ url: `/pages/growth/practice?assetId=${p.id}` })
                      }}
                    >
                      演练
                    </View>
                    <View
                      className={`btn ok ${pubBusy === p.id || pubBusy === 'all' ? 'busy' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (pubBusy !== 'all') publishOneClick(p)
                      }}
                    >
                      {pubBusy === p.id ? '…' : '发布'}
                    </View>
                  </View>
                </View>
                )
              })}
            </View>
          )}
        </View>
      )}
      </View>
      </ScrollView>
    </View>
  )
}
