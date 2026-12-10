// 【组件】文章卡片：日期/阅读时长、标题、摘要、标签胶囊，整卡可点进详情。用在：首页列表。
// 备注：pinned 属性显示 📌 置顶角标；tagsOf/TAG_STYLES 导出给详情页复用（标签是关键词推的演示数据）。
import { Link } from 'react-router-dom'
import type { PostListItem } from '@/api/types'

// 关键词 → 标签配色（演示映射，阶段③接真实 tags API）
export const TAG_STYLES: Record<string, string> = {
  'Node.js': 'text-green border-green/40',
  Express: 'text-purple border-purple/40',
  SQLite: 'text-orange border-orange/40',
  JWT: 'text-blue border-blue/40',
  TypeScript: 'text-blue border-blue/40',
  Security: 'text-pink border-pink/40',
  React: 'text-react border-react/40',
  Vue: 'text-vue border-vue/40',
  AI: 'text-pink border-pink/40',
  Tailwind: 'text-purple border-purple/40',
}

const KEYWORDS: Array<[string, string]> = [
  ['Express', 'Express'],
  ['Node', 'Node.js'],
  ['SQLite', 'SQLite'],
  ['JWT', 'JWT'],
  ['TypeScript', 'TypeScript'],
  ['TS', 'TypeScript'],
  ['React', 'React'],
  ['Vue', 'Vue'],
  ['AI', 'AI'],
  ['LLM', 'AI'],
  ['Tailwind', 'Tailwind'],
  ['Security', 'Security'],
]

export function tagsOf(post: PostListItem): string[] {
  const text = `${post.title} ${post.summary ?? ''}`
  const tags: string[] = []
  for (const [keyword, tag] of KEYWORDS) {
    if (text.includes(keyword) && !tags.includes(tag)) tags.push(tag)
    if (tags.length >= 3) break
  }
  return tags
}

interface PostCardProps {
  post: PostListItem
  pinned?: boolean
}

export default function PostCard({ post, pinned = false }: PostCardProps) {
  const tags = tagsOf(post)

  return (
    <Link
      to={`/posts/${post.id}`}
      className="relative mb-4 block rounded-xl border border-line bg-card p-[22px] transition-[border-color,transform] hover:translate-x-1 hover:border-blue"
    >
      {pinned && <span className="absolute right-5 top-[18px] font-mono text-[11px] text-orange">📌 pinned</span>}

      <div className="flex flex-wrap gap-4 font-mono text-xs text-muted-foreground">
        <span>{post.created_at.slice(0, 10)}</span>
        {post.reading_minutes != null && <span>⏱ {post.reading_minutes} min</span>}
      </div>

      <h3 className="my-2 text-[19px] leading-[1.45] font-bold transition-colors hover:text-blue">
        {post.title}
      </h3>

      {post.summary && <p className="text-sm text-muted-foreground">{post.summary}</p>}

      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className={`inline-flex whitespace-nowrap rounded-full border px-[9px] py-0.5 font-mono text-[11.5px] leading-[1.3] ${TAG_STYLES[tag] ?? 'text-muted-foreground border-line'}`}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </Link>
  )
}
