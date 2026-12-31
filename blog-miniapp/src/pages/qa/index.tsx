// 【页面】题库（栈页）：面试卡速查，内容交互与 web /qa 一致——分类过滤 → 题集切换 → 导读 →
// 可展开面试卡（Q + 一句话答 + 项目例子 + 常见追问）+ 全部展开/收起。深链 ?set= 直达题集。
// 导航用吸顶目录条：分类 + 题集 chips 换行排布（不横滑、无序号轨），点题集切换。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { fetchQaSets, fetchQaSet, type QaSet, type QaSetDetail } from '../../api/qa'
import { useTheme } from '../../lib/theme'
import './index.css'

export default function Qa() {
  const theme = useTheme()
  const [sets, setSets] = useState<QaSet[]>([])
  const [loaded, setLoaded] = useState(false)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detail, setDetail] = useState<QaSetDetail | null>(null)
  const [openIds, setOpenIds] = useState<Set<number>>(new Set())
  const [tocOpen, setTocOpen] = useState(false) // 目录弹层展开
  const [showTop, setShowTop] = useState(false) // 回顶部按钮显隐

  // 首次拉题集列表；深链 ?set= 定位到指定题集（从工作台/系列卡跳入）
  useEffect(() => {
    fetchQaSets()
      .then((d) => {
        setSets(d.list)
        setLoaded(true)
        const p = Taro.getCurrentInstance()?.router?.params ?? {}
        const linked = Number(p.set) || null
        const first = linked ? d.list.find((s) => s.id === linked) : d.list[0]
        if (first) setActiveId(first.id)
      })
      .catch(() => setLoaded(true))
  }, [])

  // 切换题集 → 拉详情并清空展开状态
  useEffect(() => {
    if (activeId == null) return
    setDetail(null)
    setOpenIds(new Set())
    fetchQaSet(activeId)
      .then(setDetail)
      .catch((e) => Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' }))
  }, [activeId])

  const categories = [...new Set(sets.map((s) => s.category || '未分类'))]
  const allOpen = detail != null && detail.items.length > 0 && detail.items.every((it) => openIds.has(it.id))
  const curSet = sets.find((s) => s.id === activeId)
  const curLabel = curSet ? `${curSet.category || '未分类'} · ${curSet.title} · ${curSet.item_count ?? '?'} 题` : '目录'

  // 滚过一屏亮出「回顶部」
  Taro.usePageScroll(({ scrollTop }) => setShowTop(scrollTop > 400))

  const toggle = (id: number) => {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <View className={`page ${theme}`}>
      {/* 导航 + 目录条打包吸顶：滚多远都在 */}
      <View className="top-sticky">
      <NavBar title="qa · 题库" onBack={() => Taro.navigateBack()} />

      {/* 常驻目录条：☰ 菜单图标示意可点，一行显示当前位置，点开弹出完整目录切换 */}
      {sets.length > 0 && (
        <View className="toc-bar">
          <View className="toc-wrap">
            <View className="toc-trigger" onClick={() => setTocOpen((v) => !v)}>
              <Text className="toc-menu">☰</Text>
              <Text className="toc-cur">{curLabel}</Text>
              <Text className={`toc-caret ${tocOpen ? 'open' : ''}`}>▾</Text>
            </View>
            {tocOpen && (
              <View className="toc-pop">
                <Text className="toc-sec">sets · {sets.length}</Text>
                {categories.map((c) => (
                  <View key={c}>
                    <Text className="toc-cat-label">{c}</Text>
                    {sets
                      .filter((s) => (s.category || '未分类') === c)
                      .map((s) => (
                        <View
                          key={s.id}
                          className={`toc-item ${s.id === activeId ? 'on' : ''}`}
                          onClick={() => {
                            setActiveId(s.id)
                            setTocOpen(false)
                            setOpenIds(new Set())
                          }}
                        >
                          <Text className="toc-q">{s.title}</Text>
                          <Text className="toc-num">{s.item_count ?? '?'} 题</Text>
                        </View>
                      ))}
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}
      </View>

      {/* 头部 */}
      <View className="head">
        <Text className="head-cmd">$ cat qa/*.md · build 1228.12</Text>
        <View className="head-title-row">
          <Text className="head-title">题库</Text>
          <Text className="head-count">{sets.reduce((n, s) => n + (s.item_count ?? 0), 0)} 题</Text>
        </View>
        <Text className="head-desc">面试卡速查：Q + 一句话答 + 项目例子 + 常见追问。点题目展开，再点收起。</Text>
      </View>

      {!loaded && <Text className="empty">加载中…</Text>}
      {loaded && sets.length === 0 && <Text className="empty">题库还空着</Text>}

      {/* 导读 */}
      {detail?.intro && (
        <View className="intro">
          <Text className="intro-tag">导读</Text>
          <Text className="intro-text">{detail.intro}</Text>
          <Text className="intro-meta">
            分类：{detail.category || '未分类'} · {detail.items.length} 题
          </Text>
        </View>
      )}

      {/* 工具行：计数 + 全部展开/收起 */}
      {detail && (
        <View className="toolbar">
          <Text className="toolbar-count">questions · {detail.items.length}</Text>
          <Text
            className="toolbar-btn"
            onClick={() => setOpenIds(allOpen ? new Set() : new Set(detail.items.map((it) => it.id)))}
          >
            {allOpen ? '全部收起' : '全部展开'}
          </Text>
        </View>
      )}

      {/* 面试卡列表：点题头展开/收起 */}
      {detail && (
        <View className="cards">
          {detail.items.map((it, i) => {
            const open = openIds.has(it.id)
            return (
              <View key={it.id} id={`qa-${it.id}`} className={`qa-card card ${open ? 'open' : ''}`}>
                <View className="card-head" onClick={() => toggle(it.id)}>
                  <Text className={`card-no ${open ? 'on' : ''}`}>{String(i + 1).padStart(2, '0')}</Text>
                  <Text className="card-q">{it.question}</Text>
                  <Text className={`card-arrow ${open ? 'open' : ''}`}>▾</Text>
                </View>
                {open && (
                  <View className="card-body">
                    {it.answer && (
                      <View>
                        <Text className="tag tag-green">口播答</Text>
                        <Text className="body-text">{it.answer}</Text>
                      </View>
                    )}
                    {it.example && (
                      <View>
                        <Text className="tag tag-orange">项目例子</Text>
                        <Text className="body-example">{it.example}</Text>
                      </View>
                    )}
                    {it.followups.length > 0 && (
                      <View>
                        <Text className="tag tag-purple">追问与答案</Text>
                        {it.followups.map((f, j) =>
                          f.startsWith('答：') ? (
                            <View key={j} className="followup-ans">
                              <Text className="followup-ans-text">{f}</Text>
                            </View>
                          ) : (
                            <View key={j} className="followup">
                              <Text className="followup-dot">·</Text>
                              <Text className="followup-text">{f}</Text>
                            </View>
                          ),
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>
            )
          })}
        </View>
      )}

      {/* 悬浮回顶部：滚过一屏亮出 */}
      {showTop && (
        <View className="fab">
          <View className="fab-btn" onClick={() => Taro.pageScrollTo({ scrollTop: 0, duration: 300 })}>
            ↑ 顶
          </View>
        </View>
      )}
    </View>
  )
}
