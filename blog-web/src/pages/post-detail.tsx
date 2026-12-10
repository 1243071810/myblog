import { useParams } from 'react-router-dom'
import { usePost } from '@/hooks/use-posts'

// 详情页整页在阶段①-5 实现，这里先放联调占位
export default function PostDetail() {
  const { id } = useParams()
  const postId = Number(id)
  const { data, isPending, isError, error } = usePost(postId)

  return (
    <div className="mx-auto max-w-[880px] px-6 py-14">
      <p className="font-mono text-sm text-muted-foreground">$ cat /posts/{id}</p>

      {isPending && <p className="mt-4 font-mono text-sm text-muted-foreground">加载中…</p>}
      {isError && <p className="mt-4 font-mono text-sm text-pink">出错了：{error.message}</p>}

      {data && (
        <>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight">{data.title}</h1>
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            {data.author} · {data.created_at.slice(0, 10)} · ⏱ {data.reading_minutes} min
          </p>
          <article className="mt-8 whitespace-pre-wrap leading-[1.85]">{data.content}</article>
          <p className="mt-10 rounded-md border border-dashed border-line p-4 font-mono text-xs text-muted-foreground">
            // 详情页排版（代码高亮、阅读进度、自动目录）在阶段①-5 实现
          </p>
        </>
      )}
    </div>
  )
}
