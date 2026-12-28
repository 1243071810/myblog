// 【页面】题库（栈页）：面试卡速查，和 web /qa 同一套交互——分类过滤 → 题集切换 → 导读 →
// 可展开面试卡（Q + 一句话答 + 项目例子 + 常见追问）+ 全部展开/收起。深链 ?set= 直达题集。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, ScrollView } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { fetchQaSets, fetchQaSet, type QaSet, type QaSetDetail } from '../../api/qa'
import { useTheme } from '../../lib/theme'
import './index.css'

export default function Qa() {
  const theme = useTheme()
  const [sets, setSets] = useState<QaSet[]>([])
  const [loaded, setLoaded] = useState(false)
  const [cat, setCat] = useState<string | null>(null) // 分类过滤
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detail, setDetail] = useState<QaSetDetail | null>(null)
  const [openIds, setOpenIds] = useState<Set<number>>(new Set())
  const [tocOpen, setTocOpen] = useState(false) // 目录弹层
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
        if (first) {
          setCat(first.category || '未分类')
          setActiveId(first.id)
        }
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
  const visibleSets = sets.filter((s) => (s.category || '未分类') === cat)
  const allOpen = detail != null && detail.items.length > 0 && detail.items.every((it) => openIds.has(it.id))

  // 滚过一屏后亮出「回顶部 / 目录」悬浮按钮
  Taro.usePageScroll(({ scrollTop }) => setShowTop(scrollTop > 400))

  const toggle = (id: number) => {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // 目录点题：展开题卡 → 关弹层 → 平滑滚到题卡
  const jumpToQuestion = (id: number) => {
    setOpenIds((prev) => new Set(prev).add(id))
    setTocOpen(false)
    setTimeout(() => Taro.pageScrollTo({ selector: `#qa-${id}`, duration: 300 }), 60)
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="qa · 题库" onBack={() => Taro.navigateBack()} />

      {/* 头部 */}
      <View className="head">
        <Text className="head-cmd">$ cat qa/*.md</Text>
        <View className="head-title-row">
          <Text className="head-title">题库</Text>
          <Text className="head-count">{sets.reduce((n, s) => n + (s.item_count ?? 0), 0)} 题</Text>
        </View>
        <Text className="head-desc">面试卡速查：Q + 一句话答 + 项目例子 + 常见追问。点题目展开，再点收起。</Text>
      </View>

      {!loaded && <Text className="empty">加载中…</Text>}
      {loaded && sets.length === 0 && <Text className="empty">题库还空着</Text>}

      {/* 分类过滤：只显示该分类的题集 */}
      {categories.length > 1 && (
        <ScrollView scrollX className="cat-scroll" enhanced showScrollbar={false}>
          <View className="cat-row">
            {categories.map((c) => (
              <Text
                key={c}
                className={`cat ${c === cat ? 'on' : ''}`}
                onClick={() => {
                  setCat(c)
                  const first = sets.find((s) => (s.category || '未分类') === c)
                  setActiveId(first ? first.id : null)
                }}
              >
                {c}
              </Text>
            ))}
          </View>
        </ScrollView>
      )}

      {/* 题集切换：横滑 chips，当前题集高亮 */}
      {visibleSets.length > 1 && (
        <ScrollView scrollX className="set-scroll" enhanced showScrollbar={false}>
          <View className="set-row">
            {visibleSets.map((s) => (
              <Text
                key={s.id}
                className={`set-chip ${s.id === activeId ? 'on' : ''}`}
                onClick={() => setActiveId(s.id)}
              >
                {s.title}
                <Text className="set-num">{s.item_count ?? '?'} 题</Text>
              </Text>
            ))}
          </View>
        </ScrollView>
      )}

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
              <View key={it.id} id={`qa-${it.id}`} className={`card ${open ? 'open' : ''}`}>
                <View className="card-head" onClick={() => toggle(it.id)}>
                  <Text className={`card-no ${open ? 'on' : ''}`}>{String(i + 1).padStart(2, '0')}</Text>
                  <Text className="card-q">{it.question}</Text>
                  <Text className={`card-arrow ${open ? 'open' : ''}`}>▾</Text>
                </View>
                {open && (
                  <View className="card-body">
                    {it.answer && (
                      <View>
                        <Text className="tag tag-green">一句话答</Text>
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
                        <Text className="tag tag-purple">常见追问</Text>
                        {it.followups.map((f, j) => (
                          <View key={j} className="followup">
                            <Text className="followup-dot">·</Text>
                            <Text className="followup-text">{f}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              </View>
            )
          })}
        </View>
      )}

      {/* 悬浮操作：滚过一屏亮出——目录（分类+逐题）与回顶部 */}
      {showTop && (
        <View className="fab">
          <View className="fab-btn" onClick={() => setTocOpen(true)}>
            目录
          </View>
          <View className="fab-btn" onClick={() => Taro.pageScrollTo({ scrollTop: 0, duration: 300 })}>
            ↑ 顶
          </View>
        </View>
      )}

      {/* 目录弹层：分类过滤 + 逐题序号目录（点题展开并直达） */}
      {tocOpen && (
        <View className="toc-mask" onClick={() => setTocOpen(false)}>
          <View className="toc-panel" onClick={(e) => e.stopPropagation()}>
            <View className="toc-head">
              <Text className="toc-title">目录</Text>
              <Text className="toc-close" onClick={() => setTocOpen(false)}>
                ✕
              </Text>
            </View>

            {categories.length > 1 && (
              <View className="toc-cats">
                {categories.map((c) => (
                  <Text
                    key={c}
                    className={`toc-cat ${c === cat ? 'on' : ''}`}
                    onClick={() => {
                      setCat(c)
                      const first = sets.find((s) => (s.category || '未分类') === c)
                      setActiveId(first ? first.id : null)
                    }}
                  >
                    {c}
                  </Text>
                ))}
              </View>
            )}

            {visibleSets.length > 1 && (
              <View className="toc-cats">
                {visibleSets.map((s) => (
                  <Text
                    key={s.id}
                    className={`toc-cat ${s.id === activeId ? 'on' : ''}`}
                    onClick={() => setActiveId(s.id)}
                  >
                    {s.title}
                  </Text>
                ))}
              </View>
            )}

            {detail && (
              <View className="toc-list">
                <Text className="toc-sec">questions · {detail.items.length}</Text>
                {detail.items.map((it, i) => (
                  <View key={it.id} className="toc-item" onClick={() => jumpToQuestion(it.id)}>
                    <Text className="toc-no">{String(i + 1).padStart(2, '0')}</Text>
                    <Text className="toc-q">{it.question}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  )
}
