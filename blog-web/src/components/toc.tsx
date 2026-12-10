// 【组件】自动目录：从 Markdown 提取 h2/h3 生成右栏目录（滚动高亮跟随）+ 相关文章卡。用在：文章详情页右栏。
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import GithubSlugger from 'github-slugger'
import type { PostListItem } from '@/api/types'

export interface TocItem {
  depth: number
  text: string
  id: string
}

// 从 Markdown 源码提取 h2/h3，slug 规则与 rehype-slug 一致
export function extractHeadings(markdown: string): TocItem[] {
  const slugger = new GithubSlugger()
  const items: TocItem[] = []
  let inFence = false

  for (const line of markdown.split('\n')) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = /^(#{2,3})\s+(.+)$/.exec(line)
    if (m) {
      const text = m[2].trim()
      items.push({ depth: m[1].length, text, id: slugger.slug(text) })
    }
  }
  return items
}

interface TocProps {
  content: string
  activeId: string | null
  progress: number
  related: PostListItem[]
}

export default function Toc({ content, activeId, progress, related }: TocProps) {
  const headings = useMemo(() => extractHeadings(content), [content])

  return (
    <aside className="sticky top-24 hidden max-h-[calc(100vh-120px)] self-start overflow-auto min-[880px]:block">
      <div className="mb-3 flex justify-between font-mono text-[13px] text-muted-foreground">
        <span>
          <span className="text-muted-foreground">// </span>目录
        </span>
        <span className="text-green">{progress}%</span>
      </div>

      <ul className="border-l border-line">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={`block border-l-2 border-transparent py-1.5 pl-3.5 text-[13.5px] leading-[1.5] transition-all hover:text-foreground ${
                h.depth === 3 ? 'pl-7 text-[13px]' : ''
              } ${
                activeId === h.id
                  ? 'border-l-blue bg-linear-to-r from-blue/10 to-transparent text-blue'
                  : 'text-muted-foreground'
              }`}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>

      {related.length > 0 && (
        <div className="mt-6 rounded-[10px] border border-line bg-card p-4 text-[13px]">
          <h5 className="mb-2 font-mono text-xs font-medium text-muted-foreground">
            <span className="text-green">// </span>相关文章
          </h5>
          {related.map((p) => (
            <Link key={p.id} to={`/posts/${p.id}`} className="block py-[5px] transition-colors hover:text-blue">
              {p.title}
            </Link>
          ))}
        </div>
      )}
    </aside>
  )
}
