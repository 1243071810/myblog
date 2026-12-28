// 【组件】文章卡片：日期/阅读时长、标题、摘要、标签胶囊，整卡可点进详情。用在：首页列表。
// 备注：pinned 属性显示 📌 置顶角标；标签来自接口（post.tags），配色见 lib/tag-colors.ts。
import { Link } from 'react-router-dom'
import type { PostListItem } from '@/api/types'
import { tagClass } from '@/lib/tag-colors'

interface PostCardProps {
  post: PostListItem
  pinned?: boolean
}

export default function PostCard({ post, pinned = false }: PostCardProps) {
  const tags = post.tags ?? []

  return (
    <Link
      to={`/posts/${post.id}`}
      className="relative mb-4 block rounded-xl border border-line bg-card p-4 transition-[border-color,transform] hover:translate-x-1 hover:border-blue sm:p-[22px]"
    >
      {pinned && <span className="absolute right-4 top-4 font-mono text-[11px] text-orange sm:right-5 sm:top-[18px]">📌 pinned</span>}

      {/* 置顶角标占右上角，meta 行让出右侧空间防重叠（窄屏 meta 换行时更明显） */}
      <div className={`flex flex-wrap gap-4 font-mono text-xs text-muted-foreground ${pinned ? 'pr-[86px]' : ''}`}>
        <span>{post.created_at.slice(0, 10)}</span>
        {post.reading_minutes != null && <span>⏱ {post.reading_minutes} min</span>}
      </div>

      <h3 className="my-2 text-[17px] leading-[1.45] font-bold transition-colors hover:text-blue sm:text-[19px]">
        {post.title}
      </h3>

      {post.summary && <p className="text-sm text-muted-foreground">{post.summary}</p>}

      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className={`inline-flex whitespace-nowrap rounded-full border px-[9px] py-0.5 font-mono text-[11.5px] leading-[1.3] ${tagClass(tag)}`}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </Link>
  )
}
