// 【页面】题库：面试卡速查。题集列表（按分类）→ 选中后展示导语 + 可展开的面试卡
//（Q + 一句话答 + 项目例子 + 常见追问）。数据来自 /api/qa，追加批次跑 blog-api/seed-qa.mjs。
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchQaSets, fetchQaSet } from '@/api/qa'

export default function Qa() {
  const [sp] = useSearchParams()
  const setFromUrl = Number(sp.get('set')) || null
  const { data: setsData, isPending } = useQuery({
    queryKey: ['qa-sets'],
    queryFn: fetchQaSets,
    staleTime: 5 * 60 * 1000,
  })
  const sets = setsData?.list ?? []
  const [activeId, setActiveId] = useState<number | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)

  // 优先级：手选 > URL 深链（/qa?set=5）> 第一套
  const currentId = activeId ?? setFromUrl ?? sets[0]?.id ?? null
  const { data: detail } = useQuery({
    queryKey: ['qa-set', currentId],
    queryFn: () => fetchQaSet(currentId!),
    enabled: currentId != null,
    staleTime: 5 * 60 * 1000,
  })

  const categories = [...new Set(sets.map((s) => s.category || '未分类'))]

  return (
    <div className="mx-auto max-w-[880px] px-6 py-12">
      <div>
        <p className="font-mono text-sm text-muted-foreground">$ cat qa/*.md</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">题库</h1>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          面试卡速查：Q + 一句话答 + 项目例子 + 常见追问。点题目展开，再点收起。
        </p>
      </div>

      {isPending && <p className="mt-8 font-mono text-sm text-muted-foreground">加载中…</p>}

      {/* 分类筛选 */}
      {categories.length > 1 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {categories.map((c) => {
            const inCat = sets.filter((s) => (s.category || '未分类') === c)
            const active = inCat.some((s) => s.id === currentId)
            return (
              <button
                key={c}
                type="button"
                onClick={() => setActiveId(inCat[0].id)}
                className={`cursor-pointer rounded-full border px-3 py-1 font-mono text-[12px] transition-colors ${
                  active
                    ? 'border-purple bg-purple/10 text-purple'
                    : 'border-line text-muted-foreground hover:border-purple hover:text-purple'
                }`}
              >
                {c}
              </button>
            )
          })}
        </div>
      )}

      {/* 题集切换 */}
      <div className="mt-5 flex flex-wrap gap-2">
        {sets.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setActiveId(s.id)
              setOpenId(null)
            }}
            className={`cursor-pointer rounded-md border px-3.5 py-2 text-left text-[13px] transition-colors ${
              s.id === currentId
                ? 'border-green bg-green/10 text-foreground'
                : 'border-line bg-card text-muted-foreground hover:border-green hover:text-foreground'
            }`}
          >
            {s.title}
            <span className="ml-2 font-mono text-[11px] opacity-70">{s.item_count ?? '?'} 题</span>
          </button>
        ))}
      </div>

      {/* 导语 + 面试卡 */}
      {detail && (
        <>
          {detail.intro && (
            <div className="mt-8 rounded-xl border-l-[3px] border-purple bg-purple/8 px-4 py-3.5">
              <p className="text-[14.5px] leading-relaxed text-foreground">{detail.intro}</p>
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                分类：{detail.category || '未分类'} · {detail.items.length} 题
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            {detail.items.map((it, i) => {
              const open = openId === it.id
              return (
                <div key={it.id} className="rounded-xl border border-line bg-card">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : it.id)}
                    className="flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left"
                  >
                    <span className="mt-[2px] font-mono text-[12px] text-purple">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="flex-1 text-[15px] font-semibold leading-relaxed">{it.question}</span>
                    <span className="mt-[2px] font-mono text-[11px] text-muted-foreground">{open ? '−' : '+'}</span>
                  </button>
                  {open && (
                    <div className="border-t border-line px-4 py-3.5">
                      {it.answer && (
                        <p className="text-[13.5px] leading-[1.9] text-foreground">
                          <span className="mr-1.5 font-mono text-[11px] text-green">一句话答：</span>
                          {it.answer}
                        </p>
                      )}
                      {it.example && (
                        <p className="mt-2.5 text-[13px] leading-[1.85] text-muted-foreground">
                          <span className="mr-1.5 font-mono text-[11px] text-orange">项目例子：</span>
                          {it.example}
                        </p>
                      )}
                      {it.followups.length > 0 && (
                        <div className="mt-2.5">
                          <span className="font-mono text-[11px] text-purple">常见追问：</span>
                          <ul className="mt-1 flex flex-col gap-1">
                            {it.followups.map((f, j) => (
                              <li key={j} className="text-[13px] leading-[1.8] text-muted-foreground">
                                · {f}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
