// 【页面】项目集：项目卡（图标 + 状态徽章 + 技术标签 + 链接 + 星标）+ 题库入口。用在：路由 /projects。
import { Link } from 'react-router-dom'
import { useProjects } from '@/hooks/use-catalog'
import { tagClass } from '@/lib/tag-colors'

const STATUS_LABEL: Record<string, string> = {
  live: 'maintained',
  wip: 'wip',
  lab: 'lab',
}

const STATUS_CLASS: Record<string, string> = {
  live: 'border-green/40 text-green',
  wip: 'border-orange/40 text-orange',
  lab: 'border-purple/40 text-purple',
}

export default function Projects() {
  const { data, isPending, isError, error } = useProjects()
  const list = data?.list ?? []

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <div className="pt-12 pb-2">
        <h1 className="font-mono text-[15px] font-medium text-muted-foreground">
          $ ls ./projects <b className="font-bold text-foreground">· {data?.list.length ?? '…'} 个项目</b>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">自己写的、自己在用的。每个项目都对应一个系列或一批笔记。</p>
      </div>

      {/* 题库入口：面试卡速查（数据在 /api/qa，按分类分批） */}
      <div className="pt-6">
        <Link
          to="/qa"
          className="block rounded-xl border border-purple/40 bg-purple/5 p-[18px_22px] transition-colors hover:border-purple"
        >
          <div className="flex items-center gap-2">
            <h3 className="font-bold">题库 · 面试卡速查</h3>
            <span className="rounded-full border border-purple/40 bg-purple/10 px-2.5 py-0.5 font-mono text-[11px] text-purple">
              qa
            </span>
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">
            按分类整理的面试题：Q + 一句话答 + 项目例子 + 常见追问。考前速查，点题展开。
          </p>
        </Link>
      </div>

      {isPending && (
        <div className="grid grid-cols-1 gap-[18px] py-[18px] min-[760px]:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[180px] animate-pulse rounded-xl border border-line bg-card2" />
          ))}
        </div>
      )}

      {isError && (
        <div className="my-5 rounded-xl border border-dashed border-line bg-card p-10 text-center font-mono text-sm text-pink">
          出错了：{error.message}
        </div>
      )}

      {data && list.length === 0 && (
        <div className="my-5 rounded-xl border border-dashed border-line bg-card p-14 text-center">
          <h3 className="text-[17px] font-bold">还没有项目</h3>
          <p className="mt-2 text-[13px] text-muted-foreground">做点什么放上来吧。</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-[18px] py-[18px] pb-20 min-[760px]:grid-cols-2">
        {list.map((p) => {
          const links = [
            ['code', p.code_url],
            ['docs', p.docs_url],
            ['demo', p.demo_url],
            ['article', p.article_url],
            ['notes', p.notes_url],
          ].filter(([, url]) => url) as Array<[string, string]>

          return (
            <div
              key={p.id}
              className="flex flex-col gap-3 rounded-xl border border-line bg-card p-[22px_24px] transition-[border-color,transform] hover:-translate-y-0.5 hover:border-blue"
            >
              <div className="flex items-center gap-2.5">
                <div className="grid h-[38px] w-[38px] place-items-center rounded-lg border border-line bg-card2 font-mono text-base">
                  {p.icon}
                </div>
                <h3 className="font-mono text-base font-bold">{p.name}</h3>
                <span
                  className={`ml-auto rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${STATUS_CLASS[p.status] ?? ''}`}
                >
                  {STATUS_LABEL[p.status] ?? p.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {p.tech.map((t) => (
                  <span
                    key={t}
                    className={`inline-flex rounded-full border px-[9px] py-0.5 font-mono text-[11.5px] ${tagClass(t)}`}
                  >
                    {t}
                  </span>
                ))}
              </div>

              <p className="flex-1 text-[13.5px] leading-[1.8] text-muted-foreground">{p.description}</p>

              <div className="flex items-center gap-3.5 border-t border-dashed border-line pt-2.5 font-mono text-[11.5px]">
                {links.map(([label, url]) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="border-b border-dashed border-blue text-blue"
                  >
                    {label}
                  </a>
                ))}
                <span className="ml-auto text-muted-foreground">
                  ★ {p.stars} · updated {p.updated_at.slice(5, 10)}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
