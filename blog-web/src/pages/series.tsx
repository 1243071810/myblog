// 【页面】系列专栏：快速锚点索引 + 系列大卡（课节树挂文章：主篇/扩展篇 + 题库入口）。用在：路由 /series。
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useSeries } from '@/hooks/use-catalog'
import { fetchQaSets } from '@/api/qa'
import { useAuth } from '@/contexts/auth'
import BackToTop from '@/components/back-to-top'
import type { SeriesPost } from '@/api/types'

/** 系列内文章行：主篇正常排，扩展篇缩进 + 徽章 */
function PostRow({ p }: { p: SeriesPost }) {
  const isExtra = p.series_role === 'extra'
  return (
    <Link
      to={`/posts/${p.id}`}
      className={`flex items-center gap-3 rounded-md px-2 py-[7px] text-sm transition-colors hover:bg-card2 hover:text-blue ${isExtra ? 'ml-10' : 'ml-6'}`}
    >
      <span className="w-[52px] shrink-0 font-mono text-[11px] text-muted-foreground">
        {p.created_at.slice(5, 10)}
      </span>
      {isExtra && (
        <span className="shrink-0 rounded border border-purple/40 bg-purple/10 px-1.5 font-mono text-[10px] text-purple">
          扩展
        </span>
      )}
      <span className="flex-1">{p.title}</span>
      <span className="font-mono text-[10.5px] text-muted-foreground">
        {p.reading_minutes != null ? `${p.reading_minutes} min` : ''}
      </span>
    </Link>
  )
}

export default function Series() {
  const { owner } = useAuth()
  const { data, isPending, isError, error } = useSeries()
  const list = data?.list ?? []
  // 题库题集：分类 == 系列名 → 卡上挂「题库」入口
  const { data: qaData } = useQuery({
    queryKey: ['qa-sets'],
    queryFn: fetchQaSets,
    staleTime: 5 * 60 * 1000,
  })
  const qaByCategory = new Map((qaData?.list ?? []).map((q) => [q.category || '', q]))

  const [activeId, setActiveId] = useState<number | null>(null) // scroll-spy：当前滚到的系列
  const [tocOpen, setTocOpen] = useState(false) // 移动端目录弹层

  const jump = (id: number) => {
    setActiveId(id)
    setTocOpen(false)
    document.getElementById(`series-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // scroll-spy：观察每个系列卡，滚进视口上部带的那个就是"当前"，侧栏跟着高亮
  useEffect(() => {
    if (!list.length) return
    const els = list.map((s) => document.getElementById(`series-${s.id}`)).filter((el): el is HTMLElement => !!el)
    if (!els.length) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting)
        if (!visible.length) return
        const top = visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        setActiveId(Number(top.target.id.replace('series-', '')))
      },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [data])

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <div className="pt-12 pb-2">
        <h1 className="font-mono text-[15px] font-medium text-muted-foreground">
          $ ls ./series <b className="font-bold text-foreground">· {data?.list.length ?? '…'} 个系列</b>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">成套更新，按顺序读体验最佳。写完一篇点亮一格。</p>
      </div>

      {/* 快速锚点：窄屏保留（点名直达）；桌面端由右侧 sticky 目录取代 */}
      {list.length > 3 && (
        <div className="mt-5 rounded-xl border border-line bg-card px-4 py-3 min-[920px]:hidden">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">jump to</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {list.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => jump(s.id)}
                className="cursor-pointer rounded-full border border-line px-3 py-1 text-[12px] text-muted-foreground transition-colors hover:border-purple hover:text-purple"
              >
                <span className="mr-1 font-mono text-[10px] opacity-60">{String(i + 1).padStart(2, '0')}</span>
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 内容 + 目录双栏：桌面端右侧粘性目录，窄屏单栏 */}
      <div className="grid grid-cols-1 gap-10 min-[920px]:grid-cols-[minmax(0,1fr)_230px]">
        <div className="min-w-0">
      {isPending && (
        <>
          {[0, 1].map((i) => (
            <div key={i} className="my-[18px] rounded-xl border border-line bg-card p-6">
              <div className="mb-3 h-5 w-1/3 animate-pulse rounded-full bg-card2" />
              <div className="h-3 w-2/3 animate-pulse rounded-full bg-card2" />
            </div>
          ))}
        </>
      )}

      {isError && (
        <div className="my-5 rounded-xl border border-dashed border-line bg-card p-10 text-center font-mono text-sm text-pink">
          出错了：{error.message}
        </div>
      )}

      {data && list.length === 0 && (
        <div className="my-5 rounded-xl border border-dashed border-line bg-card p-14 text-center">
          <h3 className="text-[17px] font-bold">还没有系列</h3>
          <p className="mt-2 text-[13px] text-muted-foreground">系列建好后会在这里成套展示。</p>
        </div>
      )}

      {list.map((s, i) => {
        const done = s.count >= s.planned
        // 课节树挂文章：第 n 篇 ↔ 第 n 节课；主篇在前、扩展篇跟随；超出课节/未编排的归 extraPosts
        const lessons = (s.lessons ?? []).slice().sort((a, b) => a.sort - b.sort)
        const postsBySlot = new Map<number, SeriesPost[]>()
        const extraPosts: SeriesPost[] = []
        for (const p of s.posts) {
          const n = p.series_order
          if (n != null && n >= 1 && n <= lessons.length) {
            const arr = postsBySlot.get(n) ?? []
            arr.push(p)
            postsBySlot.set(n, arr)
          } else {
            extraPosts.push(p)
          }
        }
        for (const arr of postsBySlot.values()) {
          arr.sort((a, b) => ((a.series_role ?? 'main') === 'main' ? 0 : 1) - ((b.series_role ?? 'main') === 'main' ? 0 : 1))
        }
        return (
          <div
            key={s.id}
            id={`series-${s.id}`}
            className="my-[18px] scroll-mt-20 overflow-hidden rounded-xl border border-line bg-card transition-colors hover:border-blue/50"
          >
            {/* 卡头：编号 + 简介 + 进度格 + 状态 */}
            <div className="flex gap-[18px] border-b border-line px-6 pt-[22px] pb-[18px]">
              <div className="shrink-0 font-mono text-[30px] font-bold leading-none text-transparent [-webkit-text-stroke:1px_var(--muted)]">
                {String(i + 1).padStart(2, '0')}
              </div>
              <div className="flex-1">
                <h2 className="mb-1.5 text-[21px] font-bold">{s.name}</h2>
                <p className="max-w-[640px] text-[13.5px] leading-[1.8] text-muted-foreground">{s.description}</p>
                {owner && qaByCategory.get(s.name) && (
                  <Link
                    to={`/qa?set=${qaByCategory.get(s.name)!.id}`}
                    className="mt-2 inline-flex items-center gap-1 rounded-full border border-purple/40 bg-purple/10 px-2.5 py-0.5 font-mono text-[11px] text-purple transition-colors hover:bg-purple hover:text-white"
                  >
                    题库 · {qaByCategory.get(s.name)!.item_count ?? '?'} 题 →
                  </Link>
                )}
                {(s.lessons?.length ?? 0) > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    课节进度 {s.done_count ?? 0} / {s.lessons!.length}
                  </p>
                )}
                {(s.skills?.length ?? 0) > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-purple">
                    {s.skills!.map((g) => (
                      <span key={g.skill_id} className="mr-2">
                        {g.tier_bar} {g.name}
                      </span>
                    ))}
                  </p>
                )}
                {/* 进度格：计划几格就画几格，已更的点亮紫色 */}
                <div className="mt-2 flex gap-1">
                  {Array.from({ length: s.planned }, (_, n) => (
                    <i
                      key={n}
                      className={`h-[5px] w-[22px] rounded-[3px] ${n < s.count ? 'bg-purple' : 'bg-card2'}`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-start gap-3 font-mono text-[11px] uppercase text-muted-foreground">
                <span
                  className={`rounded-full border px-2.5 py-0.5 ${
                    done ? 'border-green/40 text-green' : 'border-blue/40 text-blue'
                  }`}
                >
                  {done ? '已完结' : '连载中'}
                </span>
                <span>
                  {s.count} / {s.planned} 篇
                </span>
                {s.posts.length > 0 && (
                  // 系列内最新一篇的日期 = 更新日期（posts 按阅读顺序排，不能取 [0]）
                  <span>更新于 {s.posts.map((p) => p.created_at.slice(5, 10)).sort().pop()}</span>
                )}
              </div>
            </div>

            {/* 课节树：文章长在对应课节下（主篇 + 扩展篇缩进跟随）；无课节的纯专栏直接列文章 */}
            <div>
              {lessons.length > 0 ? (
                <ul>
                  {lessons.map((l, n) => {
                    const slot = n + 1
                    const attached = postsBySlot.get(slot) ?? []
                    return (
                      <li key={l.id} className="border-b border-line px-6 py-[9px] last:border-b-0">
                        <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
                          <span className="w-[52px] shrink-0 font-mono text-[11px]">
                            {l.status === 'done' ? '✓' : '○'}
                          </span>
                          <span>{l.title}</span>
                        </div>
                        {attached.map((p) => (
                          <PostRow key={p.id} p={p} />
                        ))}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                s.posts.map((p) => <PostRow key={p.id} p={p} />)
              )}
              {extraPosts.length > 0 && (
                <div className="border-t border-dashed border-line px-6 py-2">
                  <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    未编排 / 附加
                  </p>
                  {extraPosts.map((p) => (
                    <PostRow key={p.id} p={p} />
                  ))}
                </div>
              )}
              {s.posts.length === 0 && (
                <div className="px-6 py-4 text-sm text-muted-foreground">这个系列还没有文章</div>
              )}
            </div>

            <div className="px-6 py-3 pl-16 font-mono text-[11px] text-muted-foreground">
              {done ? (
                <>
                  系列完结 ✓ ·{' '}
                  {s.posts[0] && (
                    <Link to={`/posts/${s.posts[0].id}`} className="border-b border-dashed border-blue text-blue">
                      从第一篇开始读 →
                    </Link>
                  )}
                </>
              ) : (
                <>
                  已更新 {s.count} / {s.planned} 篇 ·{' '}
                  {s.posts[0] && (
                    <Link to={`/posts/${s.posts[0].id}`} className="border-b border-dashed border-blue text-blue">
                      从第一篇开始读 →
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        )
      })}
        </div>

        {/* 桌面端：右侧粘性目录——滚到哪个系列高亮哪个（scroll-spy），点击直达 */}
        <aside className="hidden min-[920px]:block">
          <div className="sticky top-24">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">index</p>
            <ul className="mt-2 max-h-[72vh] overflow-y-auto pr-1">
              {list.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => jump(s.id)}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-[7px] text-left text-[12.5px] transition-colors ${
                      activeId === s.id
                        ? 'bg-purple/10 font-medium text-purple'
                        : 'text-muted-foreground hover:bg-card2 hover:text-purple'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-60">{String(i + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 truncate">{s.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* 移动端：右下角悬浮「目录」按钮 + 底部弹层（桌面端由侧栏负责） */}
      {list.length > 3 && (
        <>
          <button
            type="button"
            onClick={() => setTocOpen(true)}
            className="fixed right-5 bottom-6 z-40 cursor-pointer rounded-full border border-line bg-card px-4 py-2.5 font-mono text-xs shadow-lg min-[920px]:hidden"
          >
            目录
          </button>
          {tocOpen && (
            <div className="fixed inset-0 z-50 bg-black/40 min-[920px]:hidden" onClick={() => setTocOpen(false)}>
              <div
                className="absolute inset-x-0 bottom-0 max-h-[72vh] overflow-y-auto rounded-t-2xl border-t border-line bg-card p-4 pb-8"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">jump to</p>
                <ul className="mt-2">
                  {list.map((s, i) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => jump(s.id)}
                        className={`w-full cursor-pointer rounded-md px-2.5 py-2.5 text-left text-[13px] transition-colors ${
                          activeId === s.id ? 'bg-purple/10 text-purple' : 'text-muted-foreground'
                        }`}
                      >
                        <span className="mr-2 font-mono text-[10px] opacity-60">{String(i + 1).padStart(2, '0')}</span>
                        {s.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}

      <BackToTop />
    </div>
  )
}
