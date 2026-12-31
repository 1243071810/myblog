// 【页面】题库：面试卡速查。题集列表（按分类）→ 选中后展示导语 + 可展开的面试卡
//（Q + 一句话答 + 项目例子 + 常见追问）。数据来自 /api/qa，追加批次跑 blog-api/seed-qa.mjs。
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchQaSets, fetchQaSet } from '@/api/qa'
import { useAuth } from '@/contexts/auth'
import BackToTop from '@/components/back-to-top'

export default function Qa() {
  const { user, owner } = useAuth()
  const [sp] = useSearchParams()
  const setFromUrl = Number(sp.get('set')) || null
  const { data: setsData, isPending } = useQuery({
    queryKey: ['qa-sets'],
    queryFn: fetchQaSets,
    staleTime: 5 * 60 * 1000,
    enabled: owner, // 题库是站主私有备考库，非站主不请求
  })
  const sets = setsData?.list ?? []
  const [activeCat, setActiveCat] = useState<string | null>(null) // 分类过滤（null = 跟随深链/默认）
  const [activeId, setActiveId] = useState<number | null>(null)
  const [openIds, setOpenIds] = useState<Set<number>>(new Set())

  // 深链定位：/qa?set=5 → 先落到该题集的分类，再选中它（从系列页跳进来直达）
  const linkedSet = setFromUrl != null ? sets.find((s) => s.id === setFromUrl) : undefined
  const cat = activeCat ?? linkedSet?.category ?? (sets.length ? sets[0].category || '未分类' : null)
  const visibleSets = sets.filter((s) => (s.category || '未分类') === cat)
  const currentId = activeId ?? (linkedSet && (linkedSet.category || '未分类') === cat ? linkedSet.id : visibleSets[0]?.id) ?? null
  const { data: detail } = useQuery({
    queryKey: ['qa-set', currentId],
    queryFn: () => fetchQaSet(currentId!),
    enabled: owner && currentId != null,
    staleTime: 5 * 60 * 1000,
  })

  const categories = [...new Set(sets.map((s) => s.category || '未分类'))]
  const allOpen = detail != null && detail.items.length > 0 && detail.items.every((it) => openIds.has(it.id))
  const [activeQ, setActiveQ] = useState<number | null>(null) // 题目 scroll-spy：侧栏跟随高亮

  // 题目目录：点题直达 + 展开；滚动时高亮当前题（观察每张题卡）
  useEffect(() => {
    if (!detail) return
    const els = detail.items.map((it) => document.getElementById(`qa-${it.id}`)).filter((el): el is HTMLElement => !!el)
    if (!els.length) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting)
        if (!visible.length) return
        const top = visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        setActiveQ(Number(top.target.id.replace('qa-', '')))
      },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [detail])

  const jumpToQuestion = (id: number) => {
    setOpenIds((prev) => new Set(prev).add(id)) // 顺手展开，落地就能读
    setActiveQ(id)
    document.getElementById(`qa-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const toggle = (id: number) => {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // 题库是站主私有备考库（放工作台里的那种）：非站主只见一扇门
  if (!owner) {
    return (
      <div className="mx-auto max-w-[560px] px-6 py-24 text-center">
        <p className="font-mono text-sm text-muted-foreground">$ cat qa/*.md</p>
        <h1 className="mt-3 text-2xl font-extrabold">题库仅白名单用户可见</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {user ? '当前账号不在白名单内。' : '登录白名单账号后才能查看。'}
        </p>
        {!user && (
          <Link
            to="/login"
            className="mt-5 inline-flex rounded-full border border-purple/40 bg-purple/10 px-4 py-1.5 font-mono text-sm text-purple transition-colors hover:bg-purple hover:text-white"
          >
            去登录 →
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1120px] px-6 py-12">
      {/* 头部 */}
      <div>
        <p className="font-mono text-sm text-muted-foreground">$ cat qa/*.md</p>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">题库</h1>
          <span className="rounded-full border border-purple/40 bg-purple/10 px-2.5 py-0.5 font-mono text-[11px] text-purple">
            {sets.reduce((n, s) => n + (s.item_count ?? 0), 0)} 题
          </span>
        </div>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          面试卡速查：Q + 一句话答 + 项目例子 + 常见追问。点题目展开，再点收起。
        </p>
      </div>

      {isPending && <p className="mt-8 font-mono text-sm text-muted-foreground">加载中…</p>}

      {/* 内容 + 题集目录双栏：桌面端右侧粘性目录切换；窄屏沿用分类 chips + 题集卡片 */}
      <div className="mt-6 grid grid-cols-1 gap-10 min-[900px]:grid-cols-[minmax(0,1fr)_230px]">
        <div className="min-w-0">
      {/* 分类过滤：选中后只显示该分类的题集（窄屏；桌面端由侧栏分组承担） */}
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2 min-[900px]:hidden">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setActiveCat(c)
                setActiveId(null)
                setOpenIds(new Set())
              }}
              className={`cursor-pointer rounded-full border px-3 py-1 font-mono text-[12px] transition-colors ${
                c === cat
                  ? 'border-purple bg-purple/10 text-purple'
                  : 'border-line text-muted-foreground hover:border-purple hover:text-purple'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* 当前分类下的题集切换（窄屏；桌面端由侧栏承担） */}
      <div className="mt-5 grid grid-cols-1 gap-2.5 min-[560px]:grid-cols-2 min-[900px]:hidden">
        {visibleSets.map((s) => {
          const on = s.id === currentId
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveId(s.id)
                setOpenIds(new Set())
              }}
              className={`cursor-pointer rounded-xl border px-4 py-3 text-left transition-colors ${
                on
                  ? 'border-green bg-green/8 shadow-[0_0_0_1px_var(--green)]'
                  : 'border-line bg-card hover:border-green/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[14px] font-semibold ${on ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {s.title}
                </span>
                <span className={`shrink-0 font-mono text-[11px] ${on ? 'text-green' : 'text-muted-foreground/70'}`}>
                  {s.item_count ?? '?'} 题
                </span>
              </div>
              {s.category && (
                <p className="mt-1 font-mono text-[11px] text-muted-foreground/70">#{s.category}</p>
              )}
            </button>
          )
        })}
      </div>

      {/* 导语 + 面试卡 */}
      {detail && (
        <>
          {detail.intro && (
            <div className="mt-8 rounded-xl border-l-[3px] border-purple bg-purple/8 px-4 py-3.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-purple">导读</p>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-foreground">{detail.intro}</p>
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                分类：{detail.category || '未分类'} · {detail.items.length} 题
              </p>
            </div>
          )}

          {/* 工具行：计数 + 全部展开/收起 */}
          <div className="mt-6 flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              questions · {detail.items.length}
            </p>
            <button
              type="button"
              onClick={() =>
                setOpenIds(allOpen ? new Set() : new Set(detail.items.map((it) => it.id)))
              }
              className="cursor-pointer rounded-full border border-line px-3 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-purple hover:text-purple"
            >
              {allOpen ? '全部收起' : '全部展开'}
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2.5">
            {detail.items.map((it, i) => {
              const open = openIds.has(it.id)
              return (
                <div
                  key={it.id}
                  id={`qa-${it.id}`}
                  className={`scroll-mt-24 overflow-hidden rounded-xl border bg-card transition-colors ${
                    open ? 'border-purple/50' : 'border-line hover:border-purple/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(it.id)}
                    className="flex w-full cursor-pointer items-start gap-3.5 px-4 py-3.5 text-left"
                  >
                    <span
                      className={`mt-[1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] transition-colors ${
                        open ? 'bg-purple text-white' : 'bg-purple/10 text-purple'
                      }`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="flex-1 text-[15px] font-semibold leading-relaxed">{it.question}</span>
                    <span
                      className={`mt-1 font-mono text-[13px] text-muted-foreground transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    >
                      ▾
                    </span>
                  </button>
                  {open && (
                    <div className="border-t border-line px-4 py-4">
                      {it.answer && (
                        <div>
                          <span className="inline-block rounded border border-green/40 bg-green/10 px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-green">
                            口播答
                          </span>
                          <p className="mt-1.5 text-[13.5px] leading-[1.95] text-foreground">{it.answer}</p>
                        </div>
                      )}
                      {it.example && (
                        <div className="mt-3.5">
                          <span className="inline-block rounded border border-orange/40 bg-orange/10 px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-orange">
                            项目例子
                          </span>
                          <p className="mt-1.5 rounded-md bg-card2 px-3 py-2 text-[13px] leading-[1.85] text-muted-foreground">
                            {it.example}
                          </p>
                        </div>
                      )}
                      {it.followups.length > 0 && (
                        <div className="mt-3.5">
                          <span className="inline-block rounded border border-purple/40 bg-purple/10 px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-purple">
                            追问与答案
                          </span>
                          <ul className="mt-1.5 flex flex-col gap-1.5">
                            {it.followups.map((f, j) =>
                              f.startsWith('答：') ? (
                                <li
                                  key={j}
                                  className="ml-3 rounded-md bg-card2 px-3 py-1.5 text-[12.5px] leading-[1.85] text-muted-foreground"
                                >
                                  {f}
                                </li>
                              ) : (
                                <li key={j} className="flex gap-2 text-[13px] leading-[1.8] text-foreground">
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-purple/60" />
                                  {f}
                                </li>
                              ),
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
        </div>

        {/* 桌面端：右侧粘性目录——上半题集切换、下半当前题集的逐题目录（点题展开+直达） */}
        <aside className="hidden min-[900px]:block">
          <div className="sticky top-24 max-h-[calc(100vh-120px)] overflow-y-auto pr-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">sets · {sets.length}</p>
            {categories.map((c) => {
              const group = sets.filter((s) => (s.category || '未分类') === c)
              return (
                <div key={c} className="mt-3">
                  <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/60">{c}</p>
                  <ul>
                    {group.map((s) => {
                      const on = s.id === currentId
                      return (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCat(c)
                              setActiveId(s.id)
                              setOpenIds(new Set())
                              setActiveQ(null)
                            }}
                            className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-[7px] text-left text-[12.5px] transition-colors ${
                              on
                                ? 'bg-purple/10 font-medium text-purple'
                                : 'text-muted-foreground hover:bg-card2 hover:text-purple'
                            }`}
                          >
                            <span className="min-w-0 truncate">{s.title}</span>
                            <span className="ml-auto shrink-0 font-mono text-[10px] opacity-60">{s.item_count ?? '?'}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}

            {/* 逐题目录：当前题集的题目，点击展开并滚到题卡 */}
            {detail && detail.items.length > 0 && (
              <div className="mt-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  questions · {detail.items.length}
                </p>
                <ul className="mt-1.5">
                  {detail.items.map((it, i) => {
                    const on = activeQ === it.id
                    return (
                      <li key={it.id}>
                        <button
                          type="button"
                          onClick={() => jumpToQuestion(it.id)}
                          className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-[5px] text-left text-[12px] transition-colors ${
                            on
                              ? 'bg-purple/10 font-medium text-purple'
                              : 'text-muted-foreground hover:bg-card2 hover:text-purple'
                          }`}
                        >
                          <span className="shrink-0 font-mono text-[10px] opacity-60">{String(i + 1).padStart(2, '0')}</span>
                          <span className="min-w-0 truncate">{it.question}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>

      <BackToTop />
    </div>
  )
}
