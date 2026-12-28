// 【页面】题库（栈页）：面试卡速查，内容交互与 web /qa 一致——分类过滤 → 题集切换 → 导读 →
// 可展开面试卡（Q + 一句话答 + 项目例子 + 常见追问）+ 全部展开/收起。深链 ?set= 直达题集。
// 导航用右下角「目录」浮窗：内容同 web 端侧栏（题集分组 + 逐题），scroll-spy 高亮当前题，点题直达。
import { useEffect, useRef, useState } from 'react'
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
  const [cat, setCat] = useState<string | null>(null) // 分类过滤
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detail, setDetail] = useState<QaSetDetail | null>(null)
  const [openIds, setOpenIds] = useState<Set<number>>(new Set())
  const [tocOpen, setTocOpen] = useState(false) // 目录下拉展开
  const [showTop, setShowTop] = useState(false) // 回顶部按钮显隐
  const [activeQ, setActiveQ] = useState(0) // scroll-spy：当前题下标
  const topsRef = useRef<number[]>([]) // 各题卡的页面绝对 top（卡片开合/切集后重测）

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
    setActiveQ(0)
    fetchQaSet(activeId)
      .then(setDetail)
      .catch((e) => Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' }))
  }, [activeId])

  const categories = [...new Set(sets.map((s) => s.category || '未分类'))]
  const visibleSets = sets.filter((s) => (s.category || '未分类') === cat)
  const allOpen = detail != null && detail.items.length > 0 && detail.items.every((it) => openIds.has(it.id))
  const current = detail?.items[activeQ]

  // 题卡位置重测：详情到达 / 卡片开合 / 目录开合都会改变高度
  useEffect(() => {
    const t = setTimeout(() => {
      Taro.createSelectorQuery()
        .selectAll('.qa-card')
        .boundingClientRect((rects) => {
          if (!Array.isArray(rects) || !rects.length) {
            topsRef.current = []
            return
          }
          Taro.createSelectorQuery()
            .selectViewport()
            .scrollOffset((res) => {
              const st = (res && (res as { scrollTop?: number }).scrollTop) || 0
              topsRef.current = rects.map((r) => (r as { top: number }).top + st)
            })
            .exec()
        })
        .exec()
    }, 80)
    return () => clearTimeout(t)
  }, [detail, openIds, tocOpen])

  // 滚动：亮回顶部按钮 + scroll-spy 跟随当前题（下标没变不重渲染）
  Taro.usePageScroll(({ scrollTop }) => {
    setShowTop(scrollTop > 400)
    const tops = topsRef.current
    if (!tops.length) return
    const y = scrollTop + 140
    let idx = 0
    for (let i = 0; i < tops.length; i++) if (tops[i] <= y) idx = i
    setActiveQ(idx)
  })

  const toggle = (id: number) => {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // 目录点题：展开题卡 → 收起目录 → 平滑滚到题卡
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
        <Text className="head-cmd">$ cat qa/*.md · build 1228.7</Text>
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

      {/* 目录浮窗：内容同 web 端侧栏（题集分组 + 逐题），点题展开并直达 */}
      {tocOpen && (
        <View className="toc-mask" onClick={() => setTocOpen(false)}>
          <View className="toc-modal" onClick={(e) => e.stopPropagation()}>
            <View className="toc-modal-head">
              <Text className="toc-sec">目录</Text>
              <Text className="toc-modal-close" onClick={() => setTocOpen(false)}>
                ✕
              </Text>
            </View>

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
                        setCat(c)
                        setActiveId(s.id)
                        setOpenIds(new Set())
                        setActiveQ(0)
                      }}
                    >
                      <Text className="toc-q">{s.title}</Text>
                      <Text className="toc-num">{s.item_count ?? '?'} 题</Text>
                    </View>
                  ))}
              </View>
            ))}

            {detail && (
              <View className="toc-list">
                <Text className="toc-sec">questions · {detail.items.length}</Text>
                {detail.items.map((it, i) => (
                  <View
                    key={it.id}
                    className={`toc-item ${i === activeQ ? 'on' : ''}`}
                    onClick={() => jumpToQuestion(it.id)}
                  >
                    <Text className="toc-no">{String(i + 1).padStart(2, '0')}</Text>
                    <Text className="toc-q">{it.question}</Text>
                  </View>
                ))}
              </View>
            )}
            {!detail && <Text className="toc-sec">题目加载中…</Text>}
          </View>
        </View>
      )}

      {/* 悬浮操作：目录常驻，回顶部滚过一屏亮出 */}
      <View className="fab">
        <View className="fab-btn" onClick={() => setTocOpen(true)}>
          目录
        </View>
        {showTop && (
          <View className="fab-btn" onClick={() => Taro.pageScrollTo({ scrollTop: 0, duration: 300 })}>
            ↑ 顶
          </View>
        )}
      </View>
    </View>
  )
}
