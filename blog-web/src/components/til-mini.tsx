// 【组件】TIL 迷你卡：首页文章流里穿插的短笔记条（橙色左边框）。用在：首页第 1 页、置顶卡之后。
import { Link } from 'react-router-dom'
import type { Til } from '@/api/types'

export default function TilMini({ til }: { til: Til }) {
  // 摘要只取散文部分：代码块整段去掉，再压成一行
  const preview = til.content.replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim()

  return (
    <Link
      to={`/til#til-${til.id}`}
      className="mb-4 flex items-start gap-3.5 rounded-md border border-dashed border-line border-l-[3px] border-l-orange bg-orange/5 p-3.5 transition-[border-color,transform] hover:translate-x-1 hover:border-orange sm:p-[14px_18px]"
    >
      <span className="text-base leading-[1.4]">⚡</span>
      <div className="min-w-0 flex-1">
        <div className="mb-[3px] flex gap-2.5 font-mono text-[10.5px] text-muted-foreground">
          {til.tags[0] && <b className="font-medium text-purple">#{til.tags[0]}</b>}
          <span>{til.created_at.slice(5, 10)}</span>
        </div>
        <h4 className="text-[14.5px] font-semibold leading-[1.5]">TIL · {til.title}</h4>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{preview}</p>
      </div>
      <span className="shrink-0 self-center rounded-full border border-orange/40 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-orange">
        TIL →
      </span>
    </Link>
  )
}
