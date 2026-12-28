// 【组件】Hero 横幅：徽章 + 渐变大标题 + 简介 + CTA 按钮 + whoami.ts 打字机终端。用在：首页顶部。
// 备注：文案与代码块内容来自 useSite()（数据库真源，设置页可改）；me.name 登录后显示当前用户名。
import { useEffect, useMemo, useState } from 'react'
import { useSite, type SiteConfig } from '@/hooks/use-site'
import { useAuth } from '@/contexts/auth'

function buildCode(name: string, w: SiteConfig['whoami']): Array<[string, string]> {
  const stackParts: Array<[string, string]> = []
  w.stack.forEach((s, i) => {
    stackParts.push([`"${s}"`, 'text-green'])
    if (i < w.stack.length - 1) stackParts.push([', ', ''])
  })

  return [
    ['const ', 'text-pink'],
    ['me', 'text-blue'],
    [' = {\n  name: ', ''],
    [`"${name}"`, 'text-green'],
    [',\n  role: ', ''],
    [`"${w.role}"`, 'text-green'],
    [',\n  stack: [', ''],
    ...stackParts,
    ['],\n  years: ', ''],
    [`${w.years}`, 'text-orange'],
    [',\n  ', ''],
    ['async ', 'text-pink'],
    ['*', ''],
    ['write', 'text-purple'],
    ['() {\n    ', ''],
    ['// 边做边写，记录真正跑通的东西', 'text-muted-foreground'],
    ['\n    ', ''],
    ['yield ', 'text-pink'],
    [`"${w.line1}"`, 'text-green'],
    [';\n    ', ''],
    ['yield ', 'text-pink'],
    [`"${w.line2}"`, 'text-green'],
    [';\n  },\n};\n\n', ''],
    ['for await ', 'text-pink'],
    ['(', ''],
    ['const ', 'text-pink'],
    ['t of ', ''],
    ['me', 'text-blue'],
    ['.', ''],
    ['write', 'text-purple'],
    ['()) ', ''],
    ['console', 'text-blue'],
    ['.log(t);', ''],
  ]
}

function Typewriter({ code, total }: { code: Array<[string, string]>; total: number }) {
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (shown >= total) return
    const id = setTimeout(() => setShown((n) => n + 1), 18)
    return () => clearTimeout(id)
  }, [shown, total])

  let consumed = 0

  return (
    <pre className="min-h-[250px] overflow-x-auto p-5 font-mono text-[13.5px] leading-[1.85]">
      {code.map(([text, cls], i) => {
        const start = consumed
        consumed += text.length
        const visible = text.slice(0, Math.max(0, shown - start))
        return visible ? (
          <span key={i} className={cls}>
            {visible}
          </span>
        ) : null
      })}
      {shown < total && (
        <span className="ml-0.5 inline-block h-[1.05em] w-[0.55em] animate-[blink_1s_steps(1)_infinite] bg-green align-[-2px]" />
      )}
    </pre>
  )
}

export default function Hero() {
  const { user } = useAuth()
  const site = useSite()
  // whoami = 当前用户：登录后 me.name 用真名，未登录退回站名
  const name = user?.username ?? site.name
  const code = useMemo(() => buildCode(name, site.whoami), [name, site.whoami])
  const total = useMemo(() => code.reduce((sum, [text]) => sum + text.length, 0), [code])
  return (
    <section className="grid grid-cols-1 items-center gap-12 py-14 min-[920px]:grid-cols-2 min-[920px]:py-[72px]">
      <div>
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-green/40 bg-green/10 px-3 py-1 font-mono text-xs text-green">
          <i className="h-[7px] w-[7px] rounded-full bg-green shadow-[0_0_8px_var(--green)]" />
          v2026.12 · 本周更新 3 篇 · 新系列《AI 应用前端工程》
        </div>

        <h1 className="text-[clamp(32px,4.5vw,50px)] font-extrabold leading-[1.25] tracking-tight">
          Build the Stack,
          <br />
          <span
            style={{
              background: 'linear-gradient(90deg, var(--blue), var(--purple), var(--pink))',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            Ship with AI.
          </span>
        </h1>

        <p className="mt-[18px] max-w-[480px] text-base text-muted-foreground">
          {user && !site.filled ? '完善个人资料后，这里会显示你的自述。' : site.intro}
        </p>

        <div className="mt-7 flex gap-3">
          <a
            href="#posts"
            className="inline-flex items-center gap-2 rounded-md border border-green bg-green px-[18px] py-2.5 font-mono text-sm text-white transition-[filter] hover:brightness-110"
          >
            $ cat latest.md
          </a>
          <a
            href="#"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-card px-[18px] py-2.5 font-mono text-sm transition-[filter] hover:brightness-110"
          >
            ★ GitHub
          </a>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-card shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
        <div className="flex items-center gap-[7px] border-b border-line bg-card2 px-3.5 py-3">
          <span className="h-3 w-3 rounded-full bg-[#ff5f56]" />
          <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
          <span className="h-3 w-3 rounded-full bg-[#27c93f]" />
          <small className="ml-2.5 font-mono text-xs text-muted-foreground">whoami.ts</small>
        </div>
        {/* key=name：登录前后 me.name 变化时重新打字 */}
        <Typewriter key={name} code={code} total={total} />
      </div>
    </section>
  )
}
