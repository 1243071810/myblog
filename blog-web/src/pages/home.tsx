// 【页面】首页：Hero + 筛选按钮 + 文章列表（置顶卡/TIL 卡/分页）+ 侧栏。用在：路由 /
import { useState } from 'react'
import { usePosts } from '@/hooks/use-posts'
import Hero from '@/components/hero'
import PostCard from '@/components/post-card'
import TilMini from '@/components/til-mini'
import Pagination from '@/components/pagination'
import Sidebar from '@/components/sidebar'

const PAGE_SIZE = 5

const FILTERS = ['all', 'frontend', 'backend', 'ai', 'engineering']

function SkeletonCard() {
  return (
    <div className="mb-4 rounded-xl border border-line bg-card p-[22px]">
      <div className="mb-3 h-3 w-1/4 animate-pulse rounded-full bg-card2" />
      <div className="mb-3 h-5 w-3/4 animate-pulse rounded-full bg-card2" />
      <div className="h-3 w-full animate-pulse rounded-full bg-card2" />
    </div>
  )
}

export default function Home() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const { data, isPending, isError, error } = usePosts(page, PAGE_SIZE)

  const posts = data?.list ?? []
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const pinned = page === 1 ? posts[0] : undefined
  const rest = page === 1 ? posts.slice(1) : posts

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <Hero />

      <div className="grid grid-cols-1 gap-10 pb-20 min-[920px]:grid-cols-[1fr_310px]" id="posts">
        <section>
          <div className="mb-[18px] flex justify-between font-mono text-sm text-muted-foreground">
            <b className="text-foreground">$ ls -lt ./posts</b>
            <span>共 {data?.total ?? '…'} 篇</span>
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`cursor-pointer rounded-md border px-3 py-[5px] font-mono text-xs transition-colors ${
                  filter === f
                    ? 'border-blue bg-blue/10 text-blue'
                    : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {isPending && (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          )}

          {isError && (
            <div className="rounded-xl border border-dashed border-line bg-card p-10 text-center font-mono text-sm text-pink">
              出错了：{error.message}
            </div>
          )}

          {data && posts.length === 0 && (
            <div className="rounded-xl border border-dashed border-line bg-card p-14 text-center">
              <div className="mb-3 font-mono text-4xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted-foreground)]">
                404
              </div>
              <h3 className="text-[17px] font-bold">还没有文章</h3>
              <p className="mt-2 text-[13px] text-muted-foreground">
                用 seed.mjs 灌几篇样例数据，或者去写作台写第一篇。
              </p>
            </div>
          )}

          {pinned && <PostCard post={pinned} pinned />}
          {pinned && <TilMini />}
          {rest.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}

          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </section>

        <Sidebar />
      </div>
    </div>
  )
}
