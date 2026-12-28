// 【组件】首页右侧栏：名片、提交热力图、latest til、tech stack、系列、订阅 共 6 个盒。用在：首页右栏。
// 名片资料读 useSite()（数据库真源）；tech stack 清单在 config/site.ts；热力图、TIL、系列接真接口。
import { Link } from 'react-router-dom'
import Heatmap from './heatmap'
import { useSite } from '@/hooks/use-site'
import { useTilHeatmap, useTils } from '@/hooks/use-tils'
import { useSeries } from '@/hooks/use-catalog'
import { useAuth } from '@/contexts/auth'
import { streakOf } from '@/components/heatmap'

function BoxTitle({ children }: { children: string }) {
  return (
    <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
      <span className="text-green">// </span>
      {children}
    </h4>
  )
}

export default function Sidebar() {
  const { user } = useAuth()
  const site = useSite()
  const { data: heat } = useTilHeatmap()
  const { data: tilData } = useTils(1, 3)
  const { data: seriesData } = useSeries()

  const days = heat?.days ?? {}
  const tils = tilData?.list ?? []
  const series = seriesData?.list ?? []
  // 资料没保存过：名片/热力图不冒充内容，换成完善引导（保存后自动出现）
  const unconfigured = !!user && !site.filled

  return (
    <aside className="flex flex-col gap-[18px]">
      {unconfigured ? (
        <div className="rounded-xl border border-dashed border-purple/40 bg-purple/5 p-[22px]">
          <b className="block text-[15px]">完善资料后展示</b>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            名片和创作足迹会在你保存个人资料后出现在这里。
          </p>
          <Link
            to="/settings"
            className="mt-3 inline-flex rounded-md border border-purple px-2.5 py-1 font-mono text-xs text-purple transition-colors hover:bg-purple hover:text-white"
          >
            去完善 →
          </Link>
        </div>
      ) : (
        <>
      {/* 个人名片 */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <div className="flex items-center gap-3.5">
          <div className="grid h-14 w-14 place-items-center rounded-xl bg-linear-to-br from-blue to-purple font-mono text-xl font-bold text-white">
            {site.avatar}
          </div>
          <div>
            <b className="block">{site.name}</b>
            <small className="font-mono text-xs text-muted-foreground">{site.role}</small>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] text-muted-foreground">{site.bio}</p>
        <div className="mt-3.5 flex gap-2">
          {['GitHub', 'RSS', 'Email'].map((l) => (
            <a
              key={l}
              href="#"
              className="rounded-md border border-line px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
            >
              {l}
            </a>
          ))}
        </div>
      </div>

      {/* 提交热力图 */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>commits · 最近 18 周</BoxTitle>
        <Heatmap
          days={days}
          streak={streakOf(days)}
          note={`本年 ${Object.values(days).reduce((a, b) => a + b, 0)} 条记录`}
        />
      </div>
        </>
      )}

      {/* latest til */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>latest til</BoxTitle>
        <ul>
          {tils.map((t) => (
            <li
              key={t.id}
              className="flex justify-between gap-2 border-b border-dashed border-line py-[9px] text-[13.5px] last:border-b-0"
            >
              <Link to="/til" className="truncate transition-colors hover:text-blue">
                ⚡ {t.title}
              </Link>
              <small className="shrink-0 font-mono text-muted-foreground">
                {t.tags[0] ? `#${t.tags[0]}` : ''}
              </small>
            </li>
          ))}
          {tils.length === 0 && <li className="py-2 text-xs text-muted-foreground">还没有 TIL</li>}
        </ul>
        <Link
          to="/til"
          className="mt-3 flex h-[34px] w-full items-center justify-center rounded-md border border-line bg-card font-mono text-xs transition-[filter] hover:brightness-110"
        >
          view all →
        </Link>
      </div>

      {/* tech stack */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>tech stack</BoxTitle>
        <div className="flex flex-wrap gap-1.5">
          {site.stack.map((t) => (
            <span
              key={t}
              className="rounded-md bg-card2 px-2.5 py-[3px] font-mono text-xs"
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* series */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>series</BoxTitle>
        <ul>
          {series.map((s) => (
            <li
              key={s.id}
              className="flex justify-between border-b border-dashed border-line py-[9px] text-[13.5px] last:border-b-0"
            >
              <Link to="/series" className="truncate transition-colors hover:text-blue">
                {s.name}
              </Link>
              <small className="shrink-0 font-mono text-muted-foreground">{s.count} 篇</small>
            </li>
          ))}
          {series.length === 0 && <li className="py-2 text-xs text-muted-foreground">还没有系列</li>}
        </ul>
      </div>

      {/* subscribe */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>subscribe</BoxTitle>
        <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
          <input
            placeholder="you@example.com"
            className="min-w-0 flex-1 rounded-md border border-line bg-background px-2.5 py-2 font-mono text-xs outline-none focus:border-blue"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-md border-none bg-blue px-3 py-2 font-mono text-xs text-white"
          >
            订阅
          </button>
        </form>
      </div>
    </aside>
  )
}
