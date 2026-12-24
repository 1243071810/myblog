// 【页面】系列专栏：快速锚点索引 + 系列大卡（进度格 + 系列内目录 + 题库入口）。用在：路由 /series。
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useSeries } from '@/hooks/use-catalog'
import { fetchQaSets } from '@/api/qa'

export default function Series() {
  const { data, isPending, isError, error } = useSeries()
  const list = data?.list ?? []
  // 题库题集：分类 == 系列名 → 卡上挂「题库」入口
  const { data: qaData } = useQuery({
    queryKey: ['qa-sets'],
    queryFn: fetchQaSets,
    staleTime: 5 * 60 * 1000,
  })
  const qaByCategory = new Map((qaData?.list ?? []).map((q) => [q.category || '', q]))

  const jump = (id: number) => {
    document.getElementById(`series-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <div className="pt-12 pb-2">
        <h1 className="font-mono text-[15px] font-medium text-muted-foreground">
          $ ls ./series <b className="font-bold text-foreground">· {data?.list.length ?? '…'} 个系列</b>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">成套更新，按顺序读体验最佳。写完一篇点亮一格。</p>
      </div>

      {/* 快速锚点：21 个系列点名直达 */}
      {list.length > 3 && (
        <div className="mt-5 rounded-xl border border-line bg-card px-4 py-3">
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
                {qaByCategory.get(s.name) && (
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
                {(s.lessons?.length ?? 0) > 0 && (
                  <ul className="mt-2 max-w-[640px] space-y-1">
                    {s.lessons!.slice(0, 8).map((l) => (
                      <li key={l.id} className="text-[12px] text-muted-foreground">
                        {l.status === 'done' ? '✓' : '○'} {l.title}
                      </li>
                    ))}
                    {s.lessons!.length > 8 && (
                      <li className="text-[11px] text-muted-foreground">… 共 {s.lessons!.length} 节</li>
                    )}
                  </ul>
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

            {/* 系列内目录：主篇正常排，扩展篇缩进 + 徽章跟随（同槽多篇） */}
            <div>
              {s.posts.map((p) => {
                const isExtra = p.series_role === 'extra'
                return (
                  <Link
                    key={p.id}
                    to={`/posts/${p.id}`}
                    className={`flex items-center gap-3.5 border-b border-line px-6 py-[11px] text-sm transition-colors last:border-b-0 hover:bg-card2 hover:text-blue ${isExtra ? 'pl-24' : 'pl-16'}`}
                  >
                    <span className="w-[68px] shrink-0 font-mono text-[11px] text-muted-foreground">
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
              })}
              {s.posts.length === 0 && (
                <div className="px-6 py-4 pl-16 text-sm text-muted-foreground">这个系列还没有文章</div>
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
  )
}
