// 【页面】首页：Hero + 范围/分类/标签筛选 + 内容流（置顶卡/TIL 卡/分页）+ 侧栏。用在：路由 /
// 「全部」= 站点文章流（含置顶卡 + 最新 TIL 迷你卡）；「我的」= 我的文章 + 我的 TIL 按时间混排。
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usePosts } from '@/hooks/use-posts'
import { useTils } from '@/hooks/use-tils'
import { fetchTils } from '@/api/tils'
import { useTags } from '@/hooks/use-catalog'
import { useAuth } from '@/contexts/auth'
import Hero from '@/components/hero'
import CreatorHub from '@/components/creator-hub'
import PostCard from '@/components/post-card'
import TilMini from '@/components/til-mini'
import Pagination from '@/components/pagination'
import Sidebar from '@/components/sidebar'
import { CATEGORIES } from '@/lib/categories'
import { tagClass } from '@/lib/tag-colors'
import BackToTop from '@/components/back-to-top'

const PAGE_SIZE = 10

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
  const { user, owner } = useAuth()
  const [page, setPage] = useState(1)
  // category: null = all。筛选按钮是四大分类（设计稿），和文章卡片上的技术标签是两套东西
  const [category, setCategory] = useState<string | null>(null)
  // 标签筛选：默认收起，用户点开才显示（和分类并列的第二维度）
  const [tag, setTag] = useState<string | null>(null)
  const [tagsOpen, setTagsOpen] = useState(false)
  // 「我的」范围筛选：只看自己发的（登录后才有的选项）
  const [mine, setMine] = useState(false)
  const { data, isPending, isError, error } = usePosts(page, PAGE_SIZE, category ?? undefined, tag ?? undefined, mine)
  const { data: tilData } = useTils(1, 1)
  const { data: tagData } = useTags()
  const tags = (tagData?.list ?? [])
  // 「我的」模式：把自己的 TIL 一起拉出来混进 feed（平时不请求）
  const { data: myTilData } = useQuery({
    queryKey: ['home-my-tils', tag ?? null],
    queryFn: () => fetchTils(1, 50, tag ?? undefined, true),
    enabled: mine,
    staleTime: 60 * 1000,
  })
  const myTils = mine ? (myTilData?.list ?? []) : []

  const posts = data?.list ?? []
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const unfiltered = !category && !tag && !mine
  const pinned = page === 1 && unfiltered ? posts[0] : undefined
  const rest = page === 1 && unfiltered ? posts.slice(1) : posts
  const latestTil = tilData?.list[0]
  // 「我的」feed：文章 + TIL 按时间倒序混排；「全部」保持纯文章流
  const feed = mine
    ? [
        ...rest.map((p) => ({ kind: 'post' as const, d: p.created_at, p })),
        ...myTils.map((t) => ({ kind: 'til' as const, d: t.created_at, t })),
      ].sort((a, b) => (a.d < b.d ? 1 : -1))
    : rest.map((p) => ({ kind: 'post' as const, d: p.created_at, p }))

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <Hero />

      {/* 工作台大菜单：登录后待办数字 + 简报入口，一键进 /my 对应栏（仅站主可见） */}
      {owner && <CreatorHub />}

      <div className="grid grid-cols-1 gap-10 pb-20 min-[920px]:grid-cols-[minmax(0,1fr)_310px]" id="posts">
        <section>
          <div className="mb-[18px] flex flex-wrap items-center justify-between gap-2 font-mono text-sm text-muted-foreground">
            <b className="text-foreground">$ ls -lt ./posts</b>
            <span>共 {data?.total ?? '…'} 篇</span>
          </div>

          {/* 一级范围：全部 / 我的（范围大类，和下面的分类细分不是一个层级） */}
          <div className="mb-4 inline-flex overflow-hidden rounded-md border border-line">
            <button
              type="button"
              onClick={() => {
                setMine(false)
                setCategory(null)
                setTag(null)
                setPage(1)
              }}
              className={`cursor-pointer px-5 py-1.5 font-mono text-sm transition-colors ${
                !mine ? 'bg-blue/10 text-blue' : 'text-muted-foreground hover:text-blue'
              }`}
            >
              全部
            </button>
            {/* 「我的」：登录后才看得到（游客只有全部）；选中实色绿，一眼醒目 */}
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMine(true)
                  setPage(1)
                }}
                className={`cursor-pointer border-l border-line px-5 py-1.5 font-mono text-sm transition-colors ${
                  mine ? 'bg-green text-white' : 'text-muted-foreground hover:bg-green/10 hover:text-green'
                }`}
              >
                我的
              </button>
            )}
          </div>

          {/* 二级细分：分类 + 标签（可与范围叠加；点已选中的分类即取消） */}
          <div className="mb-5 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCategory(category === c ? null : c)
                  setPage(1)
                }}
                className={`cursor-pointer rounded-md border px-3 py-[5px] font-mono text-xs transition-colors ${
                  category === c
                    ? 'border-blue bg-blue/10 text-blue'
                    : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
                }`}
              >
                {c}
              </button>
            ))}
            {/* 标签筛选开关：默认收起，选中过标签时常开并在按钮上标数 */}
            <button
              type="button"
              onClick={() => setTagsOpen((o) => !o)}
              className={`cursor-pointer rounded-md border border-dashed px-3 py-[5px] font-mono text-xs transition-colors ${
                tag
                  ? 'border-purple bg-purple/10 text-purple'
                  : 'border-line bg-card text-muted-foreground hover:border-purple hover:text-purple'
              }`}
            >
              # tags {tag ? `· ${tag} ${tagsOpen ? '▴' : '▾'}` : tagsOpen ? '▴' : '▾'}
            </button>
          </div>

          {/* 标签行（可折叠）：点选按标签筛文章，再点一次取消 */}
          {tagsOpen && tags.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {tags.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => {
                    setTag(tag === t.name ? null : t.name)
                    setPage(1)
                  }}
                  className={`cursor-pointer rounded-full border px-[9px] py-0.5 font-mono text-[11.5px] leading-[1.3] transition-colors ${tagClass(t.name)} ${
                    tag === t.name ? 'bg-purple/15 ring-1 ring-purple/50' : ''
                  }`}
                >
                  #{t.name}
                </button>
              ))}
              {tag && (
                <button
                  type="button"
                  onClick={() => {
                    setTag(null)
                    setPage(1)
                  }}
                  className="cursor-pointer rounded-full border border-line px-[9px] py-0.5 font-mono text-[11.5px] text-muted-foreground transition-colors hover:text-pink hover:border-pink"
                >
                  ✕ 清除标签
                </button>
              )}
            </div>
          )}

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

          {data && feed.length === 0 && (
            <div className="rounded-xl border border-dashed border-line bg-card p-14 text-center">
              <div className="mb-3 font-mono text-4xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted)]">
                404
              </div>
              <h3 className="text-[17px] font-bold">
                {mine && !tag && !category
                  ? '你还没有发过文章或 TIL'
                  : tag
                    ? `没有带 #${tag} 的文章`
                    : category
                      ? `没有 ${category} 分类的文章`
                      : '还没有文章'}
              </h3>
              <p className="mt-2 text-[13px] text-muted-foreground">
                {tag || category ? '换个筛选条件看看？' : '用 seed.mjs 灌几篇样例数据，或者去写作台写第一篇。'}
              </p>
            </div>
          )}

          {pinned && <PostCard post={pinned} pinned />}
          {pinned && latestTil && <TilMini til={latestTil} />}
          {/* 「我的」里的 TIL 用列表同款迷你卡，和文章卡视觉统一 */}
          {feed.map((item) =>
            item.kind === 'post' ? (
              <PostCard key={`p${item.p.id}`} post={item.p} />
            ) : (
              <TilMini key={`t${item.t.id}`} til={item.t} />
            ),
          )}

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

      <BackToTop />
    </div>
  )
}
