// 【组件】TIL 卡片：一条短笔记。layout 三种排版——waterfall 瀑布流（默认）/ timeline 时间线 / compact 紧凑。
// 用在：TIL 页。标签可点（触发筛选），正文走 MarkdownView（支持 ``` 代码块）。
import type { Til } from '@/api/types'
import { tagClass } from '@/lib/tag-colors'
import MarkdownView from './markdown-view'

export type TilLayout = 'waterfall' | 'timeline' | 'compact'

interface TilCardProps {
  til: Til
  layout: TilLayout
  onTagClick?: (tag: string) => void
}

function TagList({ til, onTagClick }: Pick<TilCardProps, 'til' | 'onTagClick'>) {
  return (
    <span className="flex gap-2">
      {til.tags.map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => onTagClick?.(tag)}
          className={`cursor-pointer border-none bg-transparent p-0 font-mono text-[11px] font-medium hover:underline ${tagClass(tag)}`}
        >
          #{tag}
        </button>
      ))}
    </span>
  )
}

// 来源链接的域名（坏 URL 兜底显示原始链接）
function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

export default function TilCard({ til, layout, onTagClick }: TilCardProps) {
  const date = til.created_at.slice(5, 10) // MM-DD

  // 紧凑排版：一行一条（标签 | 标题 | 日期），正文/来源都不展开
  if (layout === 'compact') {
    return (
      <div
        id={`til-${til.id}`}
        className="grid grid-cols-[auto_1fr_auto] items-center gap-3.5 scroll-mt-20 border-b border-line px-[18px] py-3 transition-colors last:border-b-0 target:bg-blue/10 hover:bg-card2"
      >
        <TagList til={til} onTagClick={onTagClick} />
        <h3 className="truncate text-sm font-semibold">{til.title}</h3>
        <span className="font-mono text-[11px] text-muted-foreground">{date}</span>
      </div>
    )
  }

  const timeline = layout === 'timeline'

  return (
    <div
      id={`til-${til.id}`}
      className={`relative scroll-mt-20 rounded-xl border border-line bg-card p-[18px_20px] transition-colors target:border-blue target:shadow-[0_0_0_3px_var(--blue)] hover:border-blue/60 ${timeline ? 'mb-4' : 'mb-3.5'}`}
    >
      {/* 时间线排版：左边轨道上的日期和圆点（瀑布流没有这两个） */}
      {timeline && (
        <>
          <span className="absolute -left-[102px] top-[18px] w-[66px] text-right font-mono text-[11px] text-muted-foreground">
            {date}
          </span>
          <i className="absolute -left-[30px] top-[21px] h-[11px] w-[11px] rounded-full border-2 border-green bg-background" />
        </>
      )}

      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
        <TagList til={til} onTagClick={onTagClick} />
        {!timeline && <span>📌 {date}</span>}
      </div>

      <h3 className="my-1.5 text-[15.5px] leading-[1.5] font-semibold transition-colors hover:text-blue">
        {til.title}
      </h3>

      <div className="text-[13.5px] leading-[1.8] text-foreground/85">
        <MarkdownView content={til.content} />
      </div>

      {til.source_url && (
        <div className="mt-2 font-mono text-[11px] text-muted-foreground">
          🔗 来源：
          <a
            href={til.source_url}
            target="_blank"
            rel="noreferrer"
            className="border-b border-dashed border-blue text-blue"
          >
            {hostOf(til.source_url)}
          </a>
        </div>
      )}
    </div>
  )
}
