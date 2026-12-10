import { usePosts } from '@/hooks/use-posts'

export default function App() {
  const { data, isPending, isError, error, isFetching } = usePosts(1, 5)

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-12">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted-foreground">$ curl /api/posts</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">数据已联通</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            阶段①-3 · Vite 代理 → Express → SQLite · TanStack Query 取数
          </p>
        </div>
        <button
          type="button"
          onClick={() => document.documentElement.classList.toggle('dark')}
          className="shrink-0 cursor-pointer rounded-md border border-line bg-card2 px-4 py-2 font-mono text-sm transition-colors hover:border-blue hover:text-blue"
        >
          $ toggle-theme
        </button>
      </header>

      {isPending && <p className="font-mono text-sm text-muted-foreground">加载中…</p>}
      {isError && (
        <p className="font-mono text-sm text-pink">出错了：{error.message}</p>
      )}
      {data && (
        <pre className="overflow-auto rounded-lg border border-line bg-card p-4 font-mono text-xs leading-relaxed text-foreground">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
      {isFetching && !isPending && (
        <p className="font-mono text-xs text-muted-foreground">后台刷新中…</p>
      )}
    </main>
  )
}
