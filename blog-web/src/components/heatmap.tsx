// 【组件】提交热力图：18 周 × 7 天的绿格子（GitHub 风）。用在：首页侧栏。
// 备注：随机演示数据，阶段③接 GET /api/til/heatmap。
import { useState } from 'react'

// 提交热力图（演示数据，阶段③接 GET /api/til/heatmap）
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

function randomLevel(): string {
  const r = Math.random()
  return r > 0.85 ? 'l4' : r > 0.65 ? 'l3' : r > 0.45 ? 'l2' : r > 0.3 ? 'l1' : ''
}

export default function Heatmap() {
  const [cells] = useState(() => Array.from({ length: 18 * 7 }, randomLevel))

  return (
    <>
      <div className="grid grid-cols-[repeat(18,1fr)] gap-[3px]">
        {cells.map((level, i) => (
          <i
            key={i}
            className={`aspect-square rounded-[2px] ${CELL_LIGHT[level]} ${CELL_DARK[level]}`}
          />
        ))}
      </div>
      <div className="mt-2.5 font-mono text-[11px] text-muted-foreground">
        本年 328 次提交 · 连续写作 21 天
      </div>
    </>
  )
}

export { LEVELS }
