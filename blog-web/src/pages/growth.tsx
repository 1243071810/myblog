// 【页面】技能成长详情（web）：档位、素材、下一步、相关选题。简报/技能列表可跳入。
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '@/api/client'

type Detail = {
  skill_id: string
  name: string
  tier: number
  tier_label: string
  tier_bar: string
  weight: number
  assets: {
    articles: Array<{ id: number; title: string; status: string; practiced_at?: string | null }>
    notes: Array<{ id: number; title: string; created_at?: string }>
    projects: Array<{ id: number; name: string }>
  }
  topics: Array<{ id: number; title: string; status: string; payoff?: string }>
  series?: Array<{ id: number; name: string; description?: string | null }>
  lessons?: { done: number; total: number; rate: number; weak_titles: string[] }
}

export default function GrowthSkill() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState<Detail | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!id) return
    api<Detail>(`/agent/growth/skills/${encodeURIComponent(id)}`)
      .then(setData)
      .catch((e) => setErr((e as Error).message || '加载失败'))
  }, [id])

  if (err) return <div className="mx-auto max-w-[820px] px-6 py-16 text-sm text-pink">{err}</div>
  if (!data) {
    return <div className="mx-auto max-w-[820px] px-6 py-16 text-sm text-muted-foreground">加载中…</div>
  }

  return (
    <div className="mx-auto max-w-[820px] px-6 py-12">
      <p className="font-mono text-sm text-muted-foreground">$ growth / {data.skill_id}</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{data.name}</h1>
      <p className="mt-2 font-mono text-sm text-purple">
        {data.tier_bar} · {data.tier_label} · 权重 {data.weight}
      </p>
      <p className="mt-3 text-[13px] text-muted-foreground">
        从素材到能讲：0 无素材 → 1 有素材 → 2 有成文 → 3 可讲（180 天内演练过）。
      </p>

      <h2 className="mt-8 font-mono text-xs uppercase tracking-[0.16em] text-green">素材</h2>
      <div className="mt-3 flex flex-col gap-2">
        {data.assets.notes.map((n) => (
          <div key={`n${n.id}`} className="rounded-xl border border-line bg-card px-4 py-3">
            <div className="font-semibold">⚡ {n.title}</div>
            <div className="mt-1 font-mono text-[11px] text-muted-foreground">笔记</div>
          </div>
        ))}
        {data.assets.projects.map((p) => (
          <div key={`p${p.id}`} className="rounded-xl border border-line bg-card px-4 py-3">
            <div className="font-semibold">📦 {p.name}</div>
            <div className="mt-1 font-mono text-[11px] text-muted-foreground">项目</div>
          </div>
        ))}
        {data.assets.articles.map((a) => (
          <div
            key={`a${a.id}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-card px-4 py-3 transition-colors hover:border-blue"
          >
            <Link to={`/posts/${a.id}`} className="min-w-0 flex-1 font-semibold transition-colors hover:text-blue">
              📄 {a.title}
            </Link>
            <span className="font-mono text-[11px] text-muted-foreground">
              {a.status === 'published' ? '已发布' : '草稿'}
              {a.practiced_at ? ' · 已演练' : ''}
            </span>
            <Link
              to={`/practice/${a.id}`}
              className="shrink-0 rounded-md border border-line px-3 py-1.5 font-mono text-xs transition-colors hover:border-purple hover:text-purple"
            >
              演练
            </Link>
          </div>
        ))}
        {!data.assets.notes.length && !data.assets.articles.length && !data.assets.projects.length && (
          <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted-foreground">
            还没有素材，先写笔记或补来源
          </div>
        )}
      </div>

      <h2 className="mt-8 font-mono text-xs uppercase tracking-[0.16em] text-green">下一步</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => navigate('/write')}
          className="cursor-pointer rounded-md border border-green bg-green px-4 py-2 font-mono text-xs text-white hover:brightness-110"
        >
          写成讲稿 / 补来源
        </button>
        <button
          type="button"
          onClick={() => navigate(`/my?tab=topics&skill=${encodeURIComponent(data.skill_id)}`)}
          className="cursor-pointer rounded-md border border-line px-4 py-2 font-mono text-xs text-muted-foreground hover:border-blue hover:text-blue"
        >
          看相关选题卡
        </button>
      </div>

      {data.lessons && data.lessons.total > 0 && (
        <p className="mt-4 text-[12px] text-muted-foreground">
          课节进度 {data.lessons.done}/{data.lessons.total}（{data.lessons.rate}%）
          {data.lessons.weak_titles.length ? ` · 待补：${data.lessons.weak_titles[0]}` : ''}
        </p>
      )}
      <h2 className="mt-8 font-mono text-xs uppercase tracking-[0.16em] text-green">学习路径（系列）</h2>
      <div className="mt-3 flex flex-col gap-2">
        {(data.series || []).map((s) => (
          <Link
            key={s.id}
            to={`/series#series-${s.id}`}
            className="rounded-xl border border-line bg-card px-4 py-3 transition-colors hover:border-blue"
          >
            <div className="font-semibold">📚 {s.name}</div>
            {s.description && <div className="mt-1 text-[12px] text-muted-foreground">{s.description}</div>}
          </Link>
        ))}
        {!(data.series || []).length && (
          <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[12px] text-muted-foreground">
            暂无系列路径，可在系列里挂到该技能
          </div>
        )}
      </div>

      <h2 className="mt-8 font-mono text-xs uppercase tracking-[0.16em] text-green">相关选题卡</h2>
      <div className="mt-3 flex flex-col gap-2">
        {data.topics.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => navigate(`/my?tab=topics&skill=${encodeURIComponent(data.skill_id)}`)}
            className="cursor-pointer rounded-xl border border-line bg-card px-4 py-3 text-left hover:border-purple"
          >
            <div className="font-semibold">{t.title}</div>
            {t.payoff && <div className="mt-1 text-[12px] text-muted-foreground">{t.payoff}</div>}
          </button>
        ))}
        {!data.topics.length && (
          <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[12px] text-muted-foreground">
            暂无匹配卡
          </div>
        )}
      </div>
    </div>
  )
}
