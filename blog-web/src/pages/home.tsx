// 【页面】首页：Hero + 筛选按钮（真实标签）+ 文章列表（置顶卡/TIL 卡/分页）+ 侧栏。用在：路由 /
import { useState } from 'react'
import { usePosts } from '@/hooks/use-posts'
import { useTils } from '@/hooks/use-tils'
import { useTags } from '@/hooks/use-catalog'
import Hero from '@/components/hero'
import PostCard from '@/components/post-card'
import TilMini from '@/components/til-mini'
import Pagination from '@/components/pagination'
import Sidebar from '@/components/sidebar'

const PAGE_SIZE = 5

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
  // tag: null = all。筛选按钮来自 tags 接口（阶段③"布景接真数据"）
  const [tag, setTag] = useState<string | null>(null)
  const { data, isPending, isError, error } = usePosts(page, PAGE_SIZE, tag ?? undefined)
  const { data: tagData } = useTags()
  const { data: tilData } = useTils(1, 1)

  const posts = data?.list ?? []
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const pinned = page === 1 && !tag ? posts[0] : undefined
  const rest = page === 1 && !tag ? posts.slice(1) : posts
  const latestTil = tilData?.list[0]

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
            <button
              type="button"
              onClick={() => {
                setTag(null)
                setPage(1)
              }}
              className={`cursor-pointer rounded-md border px-3 py-[5px] font-mono text-xs transition-colors ${
                tag === null
                  ? 'border-blue bg-blue/10 text-blue'
                  : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
              }`}
            >
              all
            </button>
            {(tagData?.list ?? []).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTag(t.name)
                  setPage(1)
                }}
                className={`cursor-pointer rounded-md border px-3 py-[5px] font-mono text-xs transition-colors ${
                  tag === t.name
                    ? 'border-blue bg-blue/10 text-blue'
                    : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
                }`}
              >
                {t.name}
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
              <div className="mb-3 font-mono text-4xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted)]">
                404
              </div>
              <h3 className="text-[17px] font-bold">{tag ? `没有 #${tag} 的文章` : '还没有文章'}</h3>
              <p className="mt-2 text-[13px] text-muted-foreground">
                {tag ? '换个标签看看？' : '用 seed.mjs 灌几篇样例数据，或者去写作台写第一篇。'}
              </p>
            </div>
          )}

          {pinned && <PostCard post={pinned} pinned />}
          {pinned && latestTil && <TilMini til={latestTil} />}
          {rest.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}

          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={(p) => {
              setPage(p)
              document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth' })
            }}
          />
        </section>

        <Sidebar />
      </div>
    </div>
  )
}
