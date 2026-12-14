// 【页面】关于我：自我介绍、现在在学、时间线、联系方式 + 侧栏（名片/数字统计/tech stack/本站实现）。用在：路由 /about。
import { useSite } from '@/hooks/use-site'
import { usePosts } from '@/hooks/use-posts'
import { useTils } from '@/hooks/use-tils'
import { useProjects } from '@/hooks/use-catalog'

// 「现在在学」是站主的自述文案——改这里就行（时间线里的站名走 useSite()）
const NOW = [
  '把 blog-api 做成真正能上线的项目（限流、日志、部署）',
  '大模型应用的前端工程化：流式、Agent、成本控制',
  'React 19 Server Components 在真实项目里的取舍',
  '系统补计算机基础（网络、操作系统、数据库）',
]

export default function About() {
  const site = useSite()
  const { data: postData } = usePosts(1, 1)
  const { data: tilData } = useTils(1, 1)
  const { data: projectData } = useProjects()

  const TIMELINE = [
    { when: '现在', text: `搭建 ${site.name} 的笔记站，开始持续输出；blog-api 上线，TIL 系统投入使用` },
    { when: '去年 · 秋', text: '系统学习 Express / Node.js 后端，完成 Express 5 实战系列' },
    { when: '去年 · 夏', text: '开始接触 AI 应用开发，手写流式对话组件' },
    { when: '前年', text: '前端入门，从 React 基础到第一个真实项目' },
  ]

  // 联系方式走设置页填的链接（空的不显示）
  const CONTACT: Array<[string, string, string]> = []
  if (site.contacts.email) CONTACT.push(['✉', 'Email', `mailto:${site.contacts.email}`])
  if (site.contacts.github) CONTACT.push(['⌥', 'GitHub', site.contacts.github])
  if (site.contacts.rss) CONTACT.push(['📡', 'RSS 订阅', site.contacts.rss])

  return (
    <div className="mx-auto max-w-[1240px] px-6">
      <div className="grid grid-cols-1 gap-10 py-12 pb-20 min-[920px]:grid-cols-[1fr_310px]">
        <main>
          <h1 className="mb-[18px] font-mono text-[15px] font-medium text-muted-foreground">
            $ cat about.md <b className="font-bold text-foreground">· 关于我</b>
          </h1>

          <p className="my-2.5 text-[15px] leading-[1.95] text-foreground/90">
            你好，我是 <strong>{site.name}</strong>。{site.role}。
          </p>
          <p className="my-2.5 text-[15px] leading-[1.95] text-foreground/90">
            这个站点是我的公开学习笔记：<strong>只写自己真正跑通过的东西</strong>。写长文（posts）梳理体系，记短笔记（TIL）捕捉灵感，做项目（projects）验证想法。如果你也在学类似的东西，欢迎一起交流。
          </p>

          <h2 className="mt-9 mb-3 border-b border-line pb-2 text-xl font-bold">
            <span className="mr-2 font-mono text-xs text-green">01 /</span>现在在学
          </h2>
          <ul className="my-2">
            {NOW.map((item) => (
              <li key={item} className="flex gap-3 border-b border-dashed border-line py-[9px] text-sm last:border-b-0">
                <span className="font-mono text-green">▸</span>
                {item}
              </li>
            ))}
          </ul>

          <h2 className="mt-9 mb-3 border-b border-line pb-2 text-xl font-bold">
            <span className="mr-2 font-mono text-xs text-green">02 /</span>走过的时间线
          </h2>
          <ul className="my-2 ml-1 border-l-2 border-line pl-[22px]">
            {TIMELINE.map((t) => (
              <li key={t.when} className="relative py-2 pb-3.5 text-sm leading-[1.8]">
                <i className="absolute -left-[28px] top-[15px] h-[9px] w-[9px] rounded-full border-2 border-green bg-background" />
                <span className="mb-0.5 block font-mono text-[11px] tracking-[0.1em] text-muted-foreground">
                  {t.when}
                </span>
                {t.text}
              </li>
            ))}
          </ul>

          <h2 className="mt-9 mb-3 border-b border-line pb-2 text-xl font-bold">
            <span className="mr-2 font-mono text-xs text-green">03 /</span>怎么找我
          </h2>
          <p className="my-2.5 text-[15px] leading-[1.95] text-foreground/90">
            邮件回得最快；GitHub 上能看到我最近在折腾什么；RSS 适合不想被打扰的读者。
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            {CONTACT.map(([icon, label, href]) => (
              <a
                key={label}
                href={href}
                target={href.startsWith('http') ? '_blank' : undefined}
                rel="noreferrer"
                className="inline-flex gap-2 rounded-lg border border-line px-4 py-2 font-mono text-xs text-foreground transition-colors hover:border-blue hover:text-blue"
              >
                {icon} {label}
              </a>
            ))}
          </div>
        </main>

        <aside className="flex flex-col gap-[18px]">
          {/* 名片 */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <div className="flex items-center gap-3.5">
              <div className="grid h-14 w-14 place-items-center rounded-xl bg-linear-to-br from-blue to-purple font-mono text-xl font-bold text-white">
                {site.avatar}
              </div>
              <div>
                <b className="block">{site.name}</b>
                <small className="font-mono text-xs text-muted-foreground">{site.role}</small>
              </div>
            </div>
            <p className="mt-3 text-[13.5px] text-muted-foreground">{site.bio}</p>
            <div className="mt-3.5 flex gap-2">
              {CONTACT.map(([, label, href]) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel="noreferrer"
                  className="rounded-md border border-line px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          {/* 数字统计（真数据） */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
              <span className="text-green">// </span>numbers
            </h4>
            <div className="grid gap-2.5">
              <div className="font-mono text-[22px] font-bold">
                {postData?.total ?? '…'} <small className="ml-1 text-[11px] font-normal text-muted-foreground">posts · 长文</small>
              </div>
              <div className="font-mono text-[22px] font-bold">
                {tilData?.total ?? '…'} <small className="ml-1 text-[11px] font-normal text-muted-foreground">til · 短笔记</small>
              </div>
              <div className="font-mono text-[22px] font-bold">
                {projectData?.list.length ?? '…'} <small className="ml-1 text-[11px] font-normal text-muted-foreground">projects · 项目</small>
              </div>
            </div>
          </div>

          {/* tech stack */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
              <span className="text-green">// </span>tech stack
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {site.stack.map((t) => (
                <span key={t} className="rounded-md bg-card2 px-2.5 py-[3px] font-mono text-xs">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* 本站实现 */}
          <div className="rounded-xl border border-line bg-card p-[22px]">
            <h4 className="mb-3.5 font-mono text-[13px] font-medium text-muted-foreground">
              <span className="text-green">// </span>本站实现
            </h4>
            <p className="font-mono text-[11.5px] leading-[2] text-muted-foreground">
              前端：React + Vite + Tailwind
              <br />
              后端：Express 5 + node:sqlite
              <br />
              鉴权：JWT · 密码 bcrypt
              <br />
              内容：posts + TIL 双轨
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
