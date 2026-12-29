// 【页面】TIL（Today I Learned 短笔记）：三种排版切换（瀑布流/时间线/紧凑）+ 标签筛选 + 连续记录热力图。
// 支持 #til-<id> 锚点直达（首页 TIL 卡、搜索结果跳过来会带 hash，滚到那条并高亮）。
// 用在：路由 /til。
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import TilCard, { type TilLayout } from '@/components/til-card'
import Heatmap, { streakOf } from '@/components/heatmap'
import { useTilHeatmap, useTils } from '@/hooks/use-tils'
import { usePosts } from '@/hooks/use-posts'
import { useTags } from '@/hooks/use-catalog'
import { useAuth } from '@/contexts/auth'
import BackToTop from '@/components/back-to-top'

const LAYOUTS: Array<{ key: TilLayout; label: string }> = [
  { key: 'waterfall', label: '▦ 瀑布流' },
  { key: 'timeline', label: '┃ 时间线' },
  { key: 'compact', label: '☰ 紧凑' },
]

export default function Til() {
  const [layout, setLayout] = useState<TilLayout>('waterfall')
  const [tag, setTag] = useState<string | null>(null)
  const [mine, setMine] = useState(false) // 「我的」范围筛选（登录后才有的选项）
  const { hash } = useLocation()
  const { user } = useAuth()

  const { data, isPending, isError, error } = useTils(1, 50, tag ?? undefined, mine)
  const { data: heat } = useTilHeatmap()
  const { data: tagData } = useTags()
  const { data: postData } = usePosts(1, 3)

  // 带 #til-<id> 进来时：等列表渲染完再滚到那条（CSS :target 负责高亮）
  useEffect(() => {
    if (!hash) return
    const el = document.getElementById(hash.slice(1))
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [hash, data])

  const tils = data?.list ?? []
  const days = heat?.days ?? {}
  const tags = tagData?.list ?? []

  // 本月条数：从热力图按日期前缀统计（本地 YYYY-MM）
  const thisMonth = useMemo(() => {
    const now = new Date()
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    return Object.entries(days)
      .filter(([day]) => day.startsWith(prefix))
      .reduce((sum, [, n]) => sum + n, 0)
  }, [days])

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      {/* 页头：标题 + 排版切换 */}
      <div className="flex flex-wrap items-end justify-between gap-3 pt-12 pb-[18px]">
        <div>
          <h1 className="font-mono text-[15px] font-medium text-muted-foreground">
            $ ls ./til <b className="font-bold text-foreground">· {data?.total ?? '…'} 条</b>
          </h1>
          <p className="mt-1.5 max-w-[520px] text-[13.5px] leading-[1.8] text-muted-foreground">
            Today I Learned —— 一两句话 + 一段代码的小笔记。学到什么记什么，写长了就该写成文章。
          </p>
        </div>
        <div className="flex overflow-hidden rounded-lg border border-line">
          {LAYOUTS.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => setLayout(l.key)}
              className={`cursor-pointer border-none px-3 py-1.5 font-mono text-[11.5px] ${
                layout === l.key ? 'bg-blue text-white' : 'bg-card text-muted-foreground'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* 一级范围：全部 / 我的（范围大类；游客只有全部） */}
      <div className="mb-4 inline-flex overflow-hidden rounded-md border border-line">
        <button
          type="button"
          onClick={() => {
            setMine(false)
            setTag(null)
          }}
          className={`cursor-pointer px-5 py-1.5 font-mono text-sm transition-colors ${
            !mine ? 'bg-blue/10 text-blue' : 'text-muted-foreground hover:text-blue'
          }`}
        >
          全部
        </button>
        {user && (
          <button
            type="button"
            onClick={() => setMine(true)}
            className={`cursor-pointer border-l border-line px-5 py-1.5 font-mono text-sm transition-colors ${
              mine ? 'bg-green text-white' : 'text-muted-foreground hover:bg-green/10 hover:text-green'
            }`}
          >
            我的
          </button>
        )}
      </div>

      {/* 二级细分：标签（可与范围叠加；点已选中的标签即取消） */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {tags.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTag(tag === t.name ? null : t.name)}
            className={`cursor-pointer rounded-md border px-3 py-[5px] font-mono text-xs transition-colors ${
              tag === t.name
                ? 'border-blue bg-blue/10 text-blue'
                : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
            }`}
          >
            {t.name}
          </button>
        ))}
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {data?.total ?? 0} NOTES · 本月 {thisMonth} 条
        </span>
      </div>

      <div className="grid grid-cols-1 gap-9 pb-20 min-[920px]:grid-cols-[1fr_290px]">
        <div>
          {/* 写一条 CTA */}
          <div className="mb-[18px] flex items-center justify-between rounded-xl border border-dashed border-line p-[16px_20px]">
            <span className="font-mono text-[12.5px] text-muted-foreground">
              <b className="text-foreground">⚡ 今天学到了什么？</b> 记一条 TIL，写完自动同步小程序
            </span>
            <Link
              to="/write?mode=til"
              className="rounded-md border border-green bg-green px-4 py-2 font-mono text-[12.5px] text-white transition-[filter] hover:brightness-110"
            >
              $ write til
            </Link>
          </div>

          {isPending && (
            <>
              {[0, 1, 2].map((i) => (
                <div key={i} className="mb-3.5 rounded-xl border border-line bg-card p-[18px_20px]">
                  <div className="mb-3 h-3 w-1/5 animate-pulse rounded-full bg-card2" />
                  <div className="mb-3 h-4 w-2/3 animate-pulse rounded-full bg-card2" />
                  <div className="h-3 w-full animate-pulse rounded-full bg-card2" />
                </div>
              ))}
            </>
          )}

          {isError && (
            <div className="rounded-xl border border-dashed border-line bg-card p-10 text-center font-mono text-sm text-pink">
              出错了：{error.message}
            </div>
          )}

          {data && tils.length === 0 && (
            <div className="rounded-xl border border-dashed border-line bg-card p-14 text-center">
              <div className="mb-3 font-mono text-4xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted)]">
                ∅
              </div>
              <h3 className="text-[17px] font-bold">
                {mine && !tag ? '你还没写过 TIL' : tag ? `没有 #${tag} 的 TIL` : '还没有 TIL'}
              </h3>
              <p className="mt-2 text-[13px] text-muted-foreground">
                {tag ? '换个标签看看？' : '点上面的 $ write til 记第一条。'}
              </p>
            </div>
          )}

          {/* 三种排版的容器：紧凑 = 整组装一个盒子；时间线 = 左侧轨道 */}
          <div
            className={
              layout === 'compact'
                ? 'overflow-hidden rounded-xl border border-line bg-card'
                : layout === 'timeline'
                  ? 'ml-[70px] border-l-2 border-line pl-[22px]'
                  : ''
            }
          >
            {tils.map((til) => (
              <TilCard key={til.id} til={til} layout={layout} onTagClick={setTag} />
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-[18px]">
          {/* 连续记录 */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
              <span className="text-green">// </span>— STREAK · 连续记录 —
            </h4>
            <div>
              <span className="font-mono text-[26px] font-bold text-orange">🔥 {streakOf(days)}</span>{' '}
              <span className="font-mono text-xs text-muted-foreground">天</span>
            </div>
            <div className="mt-2.5">
              <Heatmap days={days} note={`本月 ${thisMonth} 条 · 共 ${data?.total ?? 0} 条`} />
            </div>
          </div>

          {/* 标签云 */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
              <span className="text-green">// </span>— TAGS · 标签 —
            </h4>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTag(t.name)}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs transition-colors ${
                    tag === t.name ? 'border-blue text-blue' : 'border-line text-muted-foreground hover:border-blue hover:text-blue'
                  }`}
                >
                  {t.name}
                </button>
              ))}
              {tags.length === 0 && <span className="text-xs text-muted-foreground">还没有标签</span>}
            </div>
          </div>

          {/* 长文 */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
              <span className="text-green">// </span>— LATEST POSTS · 长文 —
            </h4>
            <ul>
              {(postData?.list ?? []).map((p) => (
                <li
                  key={p.id}
                  className="border-b border-dashed border-line py-[9px] text-[13.5px] last:border-b-0"
                >
                  <Link to={`/posts/${p.id}`} className="transition-colors hover:text-blue">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <BackToTop />
    </div>
  )
}
