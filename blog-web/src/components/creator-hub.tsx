// 【组件】首页工作台大菜单：待办数字 + 今日简报入口，一键进 /my 对应栏。
// 和小程序首页 creator-hub 同一套信息架构；登录后才显示。
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchAgentBrief, fetchAgentTopics } from '@/api/agent'
import { fetchMyPosts, fetchPosts } from '@/api/posts'
import { useAuth } from '@/contexts/auth'

export default function CreatorHub() {
  const { user } = useAuth()

  const { data: topicsData } = useQuery({
    queryKey: ['hub-topics'],
    queryFn: () => fetchAgentTopics('pending'),
    enabled: !!user,
    staleTime: 30 * 1000,
  })
  const { data: mineData } = useQuery({
    queryKey: ['hub-mine'],
    queryFn: fetchMyPosts,
    enabled: !!user,
    staleTime: 30 * 1000,
  })
  const { data: postsData } = useQuery({
    queryKey: ['hub-views'],
    queryFn: () => fetchPosts(1, 1),
    enabled: !!user,
    staleTime: 60 * 1000,
  })
  const { data: brief } = useQuery({
    queryKey: ['hub-brief'],
    queryFn: fetchAgentBrief,
    enabled: !!user,
    staleTime: 60 * 1000,
  })

  if (!user) return null

  const drafts = (mineData?.list ?? []).filter((p) => p.status === 'draft').length
  const pending = topicsData?.list?.length ?? 0
  const views = postsData?.views_total ?? 0
  const briefTip = brief
    ? brief.focus?.[0]?.title
      ? `${brief.focus[0].title}（今日待补）`
      : brief.items?.length
        ? `${brief.items[0].count} ${brief.items[0].label.replace(/ →$/, '')}`
        : brief.tip || '今天不用赶'
    : '今天没有必须做的事'

  return (
    <div className="mb-[18px] rounded-2xl border border-purple/40 bg-linear-to-br from-purple/14 to-blue/8 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link
          to="/my"
          className="font-mono text-[15px] font-bold tracking-wider text-purple transition-colors hover:brightness-125"
        >
          ✦ 工作台
        </Link>
        <Link to="/my" className="ml-auto min-w-0 text-right">
          <span className="font-mono text-xs text-blue transition-colors hover:brightness-125">今日简报 ›</span>{' '}
          <span className="text-xs text-muted-foreground">{briefTip}</span>
        </Link>
      </div>

      <div className="mt-3 flex">
        <Link
          to="/my?tab=review"
          className="flex-1 text-center transition-colors hover:brightness-110"
        >
          <span className={`block font-mono text-2xl font-bold ${drafts > 0 ? 'text-orange' : 'text-foreground'}`}>
            {drafts}
          </span>
          <span className="mt-1 block font-mono text-[11px] tracking-[0.12em] text-muted-foreground">待审稿</span>
        </Link>
        <Link
          to="/my?tab=topics"
          className="flex-1 text-center transition-colors hover:brightness-110"
        >
          <span className={`block font-mono text-2xl font-bold ${pending > 0 ? 'text-orange' : 'text-foreground'}`}>
            {pending}
          </span>
          <span className="mt-1 block font-mono text-[11px] tracking-[0.12em] text-muted-foreground">待选卡</span>
        </Link>
        <Link to="/my" className="flex-1 text-center transition-colors hover:brightness-110">
          <span className="block font-mono text-2xl font-bold text-foreground">{views}</span>
          <span className="mt-1 block font-mono text-[11px] tracking-[0.12em] text-muted-foreground">复盘</span>
        </Link>
      </div>

      {(drafts > 0 || pending > 0) && (
        <p className="mt-3 text-center text-xs text-orange">
          {drafts > 0 ? `${drafts} 篇稿等你审` : ''}
          {drafts > 0 && pending > 0 ? ' · ' : ''}
          {pending > 0 ? `${pending} 张卡可选` : ''}
        </p>
      )}
    </div>
  )
}
