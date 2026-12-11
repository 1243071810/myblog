// 【组件】提交热力图：18 周 × 7 天的绿格子（GitHub 风）。用在：首页侧栏、TIL 页侧栏。
// 数据来自 GET /api/til/heatmap：{ days: { 'YYYY-MM-DD': 条数 } }，格子按当天条数分级上色。
import { useMemo } from 'react'

const LEVELS = ['', 'l1', 'l2', 'l3', 'l4'] as const

const CELL_LIGHT: Record<string, string> = {
  '': 'bg-card2',
  l1: 'bg-[#9be9a8]',
  l2: 'bg-[#40c463]',
  l3: 'bg-[#30a14e]',
  l4: 'bg-[#216e39]',
}

const CELL_DARK: Record<string, string> = {
  '': 'bg-card2',
  l1: 'dark:bg-[#0e4429]',
  l2: 'dark:bg-[#006d32]',
  l3: 'dark:bg-[#26a641]',
  l4: 'dark:bg-[#39d353]',
}

// 当天条数 → 色阶：0 空 / 1 / 2-3 / 4-6 / 7+
function levelOf(n: number): string {
  if (n <= 0) return ''
  if (n === 1) return 'l1'
  if (n <= 3) return 'l2'
  if (n <= 6) return 'l3'
  return 'l4'
}

// 日期键统一成 'YYYY-MM-DD'，用本地时区（和接口的 date(created_at, 'localtime') 对齐）
function dayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// 连续记录天数：从最近有记录的一天往回数（本地日期逐天 -1）
export function streakOf(days: Record<string, number>): number {
  const keys = Object.keys(days).sort()
  if (keys.length === 0) return 0
  // key + T00:00:00 是本地零点，setDate 也在本地日期上减
  const cursor = new Date(keys[keys.length - 1] + 'T00:00:00')
  let streak = 0
  while (days[dayKey(cursor)] > 0) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

interface HeatmapProps {
  days: Record<string, number>
  /** 连续记录天数（调用方算好传入，显示在格子下方） */
  streak?: number
  /** 格子下方的统计文案 */
  note?: string
}

export default function Heatmap({ days, streak, note }: HeatmapProps) {
  // 生成最近 18 周 × 7 天的格子：从"最近一周的周日"往回铺
  const cells = useMemo(() => {
    const out: Array<{ key: string; level: string }> = []
    const today = new Date()
    const end = new Date(today)
    end.setDate(end.getDate() + (6 - end.getDay())) // 推到本周日，最后一列对齐
    for (let i = 18 * 7 - 1; i >= 0; i--) {
      const d = new Date(end)
      d.setDate(d.getDate() - i)
      const key = dayKey(d)
      out.push({ key, level: levelOf(days[key] ?? 0) })
    }
    return out
  }, [days])

  return (
    <>
      <div className="grid grid-cols-[repeat(18,1fr)] gap-[3px]">
        {cells.map((c) => (
          <i
            key={c.key}
            title={`${c.key} · ${days[c.key] ?? 0} 条`}
            className={`aspect-square rounded-[2px] ${CELL_LIGHT[c.level]} ${CELL_DARK[c.level]}`}
          />
        ))}
      </div>
      {(note || streak != null) && (
        <div className="mt-2.5 font-mono text-[11px] text-muted-foreground">
          {streak != null && streak > 0 && <span className="mr-2 text-orange">🔥 连续 {streak} 天</span>}
          {note}
        </div>
      )}
    </>
  )
}

export { LEVELS }
