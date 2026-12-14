// 【页面】搜索结果页：关键词全文检索（文章 + TIL），类型筛选 + 标签直达，命中词高亮。用在：路由 /search?q=…
import { type ReactNode, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSearch, useTags } from '@/hooks/use-catalog'
import { tagClass } from '@/lib/tag-colors'

const TYPES = [
  { key: '', label: 'all' },
  { key: 'post', label: 'posts' },
  { key: 'til', label: 'til' },
] as const

// 把命中词包成 <mark>。text 里可能有多个命中，切成「普通段 + 高亮段」交替渲染
function Highlight({ text, term }: { text: string; term: string }) {
  const t = term.trim()
  if (!t) return <>{text}</>
  const parts: ReactNode[] = []
  const lower = text.toLowerCase()
  const needle = t.toLowerCase()
  let i = 0
  for (;;) {
    const j = lower.indexOf(needle, i)
    if (j < 0) {
      parts.push(text.slice(i))
      break
    }
    parts.push(text.slice(i, j))
    parts.push(
      <mark key={j} className="rounded-sm bg-orange/25 text-orange">
        {text.slice(j, j + t.length)}
      </mark>,
    )
    i = j + t.length
  }
  return <>{parts}</>
}

function ResultSkeleton() {
  return (
    <div className="mb-4 rounded-xl border border-line bg-card p-6">
      <div className="mb-3 h-3 w-2/5 animate-pulse rounded-full bg-card2" />
      <div className="mb-3 h-5 w-3/5 animate-pulse rounded-full bg-card2" />
      <div className="h-3 w-full animate-pulse rounded-full bg-card2" />
    </div>
  )
}

export default function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [type, setType] = useState<'post' | 'til' | ''>('')
  const { data, isPending, isError } = useSearch(q, type || undefined)
  const { data: tagData } = useTags()
  const tags = (tagData?.list ?? []).slice(0, 12)

  const list = data?.list ?? []

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <div className="pt-12 pb-1.5">
        <h1 className="break-all font-mono text-[15px] font-medium text-muted-foreground">
          $ grep -r <em className="not-italic text-orange">"{q || '…'}"</em> ./posts{' '}
          <b className="text-foreground">{data ? `· ${data.total} 条结果` : ''}</b>
        </h1>
        <p className="mt-2 text-[13.5px] text-muted-foreground">在文章与 TIL 里全文检索。找不到？可以换个关键词。</p>
        {q && (
          <button
            type="button"
            onClick={() => setParams({ q: '' })}
            className="mt-2 cursor-pointer rounded-md border border-line bg-card px-3 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
          >
            ✕ 清除「{q}」
          </button>
        )}
        <div className="mt-4 mb-5 flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setType(t.key as 'post' | 'til' | '')}
              className={`cursor-pointer rounded-md border px-3 py-[5px] font-mono text-xs transition-colors ${
                type === t.key
                  ? 'border-blue bg-blue/10 text-blue'
                  : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {/* 标签直达：站内真实标签（按量取前 12），点一下就搜这个词 */}
        {tags.length > 0 && (
          <div className="mb-5">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              # tags · 点击搜索
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setParams({ q: q === t.name ? '' : t.name })}
                  className={`cursor-pointer rounded-full border px-[9px] py-0.5 font-mono text-[11.5px] leading-[1.3] transition-colors hover:opacity-80 ${tagClass(t.name)} ${
                    q === t.name ? 'bg-purple/10' : ''
                  }`}
                >
                  #{t.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="max-w-[820px] pt-4 pb-20">
        {/* 没输入关键词 */}
        {!q.trim() && (
          <div className="rounded-xl border border-dashed border-line bg-card p-14 text-center">
            <h3 className="text-[17px] font-bold">输入关键词开始搜索</h3>
            <p className="mt-2 text-[13px] text-muted-foreground">顶栏搜索框输入后回车，或按 Ctrl K 聚焦。</p>
          </div>
        )}

        {q.trim() && isPending && (
          <>
            <ResultSkeleton />
            <ResultSkeleton />
            <ResultSkeleton />
          </>
        )}

        {q.trim() && isError && (
          <div className="rounded-xl border border-dashed border-line bg-card p-10 text-center font-mono text-sm text-pink">
            搜索出错了，稍后再试。
          </div>
        )}

        {q.trim() && data && list.length === 0 && (
          <div className="rounded-xl border border-dashed border-line bg-card p-14 text-center">
            <div className="mb-3 font-mono text-4xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted)]">
              404
            </div>
            <h3 className="text-[17px] font-bold">没有找到与「{q}」相关的内容</h3>
            <p className="mt-2 text-[13px] text-muted-foreground">换个关键词试试？</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/"
                className="rounded-md border border-line bg-card px-4 py-2 font-mono text-xs transition-[filter] hover:brightness-110"
              >
                回首页
              </Link>
            </div>
          </div>
        )}

        {list.map((hit) => (
          <Link
            key={`${hit.kind}-${hit.id}`}
            to={hit.kind === 'post' ? `/posts/${hit.id}` : '/til'}
            className="mb-4 block rounded-xl border border-line bg-card p-6 transition-[border-color,transform] hover:translate-x-1 hover:border-blue"
          >
            <div className="mb-2 flex gap-3.5 font-mono text-[11px] text-muted-foreground">
              <span className={hit.kind === 'til' ? 'text-orange' : 'text-green'}>
                {hit.kind === 'til' ? '⚡ TIL' : '📄 POST'}
              </span>
              <span>{hit.created_at.slice(0, 10)}</span>
            </div>
            <h3 className="mb-1.5 text-[17px] font-bold">
              <Highlight text={hit.title} term={q} />
            </h3>
            <p className="text-[13.5px] leading-[1.8] text-muted-foreground">
              <Highlight text={hit.excerpt} term={q} />
            </p>
          </Link>
        ))}
      </div>
    </div>
  )
}
