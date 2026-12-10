import Heatmap from './heatmap'

function BoxTitle({ children }: { children: string }) {
  return (
    <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
      <span className="text-green">// </span>
      {children}
    </h4>
  )
}

const TECH_STACK = [
  'TypeScript',
  'React',
  'Vue',
  'Next.js',
  'Node.js',
  'Express 5',
  'node:sqlite',
  'OpenAI API',
  'LangChain.js',
  'Vercel AI SDK',
]

const LATEST_TILS = [
  { title: '⚡ text-wrap: balance', tag: '#CSS' },
  { title: '⚡ Promise.withResolvers()', tag: '#JS' },
  { title: '⚡ 稳定输出 JSON 小技巧', tag: '#LLM' },
]

const SERIES = [
  { name: 'AI 应用前端工程', count: '8 篇' },
  { name: 'Express 5 实战', count: '4 篇' },
  { name: 'React 实战', count: '5 篇' },
]

export default function Sidebar() {
  return (
    <aside className="flex flex-col gap-[18px]">
      {/* 个人名片 */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <div className="flex items-center gap-3.5">
          <div className="grid h-14 w-14 place-items-center rounded-xl bg-linear-to-br from-blue to-purple font-mono text-xl font-bold text-white">
            T
          </div>
          <div>
            <b className="block">tom</b>
            <small className="font-mono text-xs text-muted-foreground">Full-stack × AI Learner</small>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] text-muted-foreground">
          在读学生 / 全栈学习者，前端、后端与 AI 应用都在写。用文字对抗遗忘，偶尔给开源项目提
          PR。
        </p>
        <div className="mt-3.5 flex gap-2">
          {['GitHub', 'RSS', 'Email'].map((l) => (
            <a
              key={l}
              href="#"
              className="rounded-md border border-line px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
            >
              {l}
            </a>
          ))}
        </div>
      </div>

      {/* 提交热力图 */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>commits · 最近 18 周</BoxTitle>
        <Heatmap />
      </div>

      {/* latest til */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>latest til</BoxTitle>
        <ul>
          {LATEST_TILS.map((t) => (
            <li
              key={t.title}
              className="flex justify-between gap-2 border-b border-dashed border-line py-[9px] text-[13.5px] last:border-b-0"
            >
              <a href="#" className="transition-colors hover:text-blue">
                {t.title}
              </a>
              <small className="shrink-0 font-mono text-muted-foreground">{t.tag}</small>
            </li>
          ))}
        </ul>
        <a
          href="#"
          className="mt-3 flex h-[34px] w-full items-center justify-center rounded-md border border-line bg-card font-mono text-xs transition-[filter] hover:brightness-110"
        >
          view all →
        </a>
      </div>

      {/* tech stack */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>tech stack</BoxTitle>
        <div className="flex flex-wrap gap-1.5">
          {TECH_STACK.map((t) => (
            <span
              key={t}
              className="rounded-md bg-card2 px-2.5 py-[3px] font-mono text-xs"
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* series */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>series</BoxTitle>
        <ul>
          {SERIES.map((s) => (
            <li
              key={s.name}
              className="flex justify-between border-b border-dashed border-line py-[9px] text-[13.5px] last:border-b-0"
            >
              <span>{s.name}</span>
              <small className="font-mono text-muted-foreground">{s.count}</small>
            </li>
          ))}
        </ul>
      </div>

      {/* subscribe */}
      <div className="rounded-xl border border-line bg-card p-[22px]">
        <BoxTitle>subscribe</BoxTitle>
        <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
          <input
            placeholder="you@example.com"
            className="min-w-0 flex-1 rounded-md border border-line bg-background px-2.5 py-2 font-mono text-xs outline-none focus:border-blue"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-md border-none bg-blue px-3 py-2 font-mono text-xs text-white"
          >
            订阅
          </button>
        </form>
      </div>
    </aside>
  )
}
