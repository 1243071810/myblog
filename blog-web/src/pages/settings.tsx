// 【页面】设置：站主资料编辑（写入 /api/site，Hero whoami / 名片 / 关于页同源渲染）+ AI 配置入口。
// 用在：路由 /settings（登录后）。个人站先不做角色细分——登录即可编辑。
import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { fetchSite, updateSite } from '@/api/catalog'
import { useToast } from '@/contexts/toast'
import LlmSettings from '@/components/llm-settings'

export default function Settings() {
  const { show } = useToast()
  const qc = useQueryClient()
  const [llmOpen, setLlmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    name: '',
    role: '',
    intro: '',
    bio: '',
    wRole: '',
    wStack: '',
    wYears: '',
    wLine1: '',
    wLine2: '',
    email: '',
    github: '',
    rss: '',
  })

  // 从接口拉当前值填表（只拉一次；别用 useSite 的合并对象做依赖，它每次渲染都是新引用）
  useEffect(() => {
    fetchSite()
      .then((d) =>
        setForm({
          name: d.name,
          role: d.role,
          intro: d.intro,
          bio: d.bio,
          wRole: d.whoami.role,
          wStack: d.whoami.stack.join(', '),
          wYears: String(d.whoami.years),
          wLine1: d.whoami.line1,
          wLine2: d.whoami.line2,
          email: d.contacts.email,
          github: d.contacts.github,
          rss: d.contacts.rss,
        }),
      )
      .catch((e) => show((e as Error).message || '加载失败', 'error'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (!form.name.trim()) {
      show('站主名不能为空', 'error')
      return
    }
    setBusy(true)
    try {
      await updateSite({
        name: form.name.trim(),
        role: form.role.trim(),
        intro: form.intro.trim(),
        bio: form.bio.trim(),
        whoami: {
          role: form.wRole.trim(),
          stack: form.wStack.split(/[,,、]/).map((s) => s.trim()).filter(Boolean),
          years: Math.max(0, Math.min(99, Number(form.wYears) || 0)),
          line1: form.wLine1.trim(),
          line2: form.wLine2.trim(),
        },
        contacts: { email: form.email.trim(), github: form.github.trim(), rss: form.rss.trim() },
      })
      qc.invalidateQueries({ queryKey: ['site'] })
      show('资料已保存', 'success')
    } catch (e) {
      show((e as Error).message || '保存失败', 'error')
    } finally {
      setBusy(false)
    }
  }

  const field = 'w-full rounded-md border border-line bg-card px-3.5 py-2.5 font-mono text-[13.5px] text-foreground outline-none transition-colors focus:border-blue'
  const label = 'mt-6 mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground'

  return (
    <div className="mx-auto max-w-[720px] px-6">
      <div className="pt-12 pb-20">
        <h1 className="font-mono text-[15px] font-medium text-muted-foreground">
          $ edit profile <b className="text-foreground">· 站主资料</b>
        </h1>
        <p className="mt-2 text-[13.5px] text-muted-foreground">
          Hero whoami 卡片、侧栏名片、关于页都渲染这份数据；改完全站即时生效。
        </p>

        <form onSubmit={submit} className="mt-8">
          <div className={label}>name · 站主名</div>
          <input className={field} value={form.name} onChange={set('name')} placeholder="显示在 ~/xxx" />

          <div className={label}>role · 名片头衔</div>
          <input className={field} value={form.role} onChange={set('role')} placeholder="前端开发 × AI · 4 年经验" />

          <div className={label}>bio · 一句话介绍</div>
          <textarea className={`${field} min-h-[88px] leading-[1.8]`} value={form.bio} onChange={set('bio')} placeholder="名片下方的自述" maxLength={200} />

          <div className={label}>intro · 首页简介</div>
          <textarea className={`${field} min-h-[88px] leading-[1.8]`} value={form.intro} onChange={set('intro')} placeholder="Hero 大标题下的段落" maxLength={200} />

          <div className={label}>whoami · 终端卡片</div>
          <div className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2">
            <input className={field} value={form.wRole} onChange={set('wRole')} placeholder="role，如 Front-end × AI" />
            <input className={field} value={form.wYears} onChange={set('wYears')} placeholder="years，如 4" />
          </div>
          <input className={`${field} mt-3`} value={form.wStack} onChange={set('wStack')} placeholder="stack，逗号分隔：React, TypeScript, LLM" />
          <div className="grid grid-cols-1 gap-3 mt-3 min-[560px]:grid-cols-2">
            <input className={field} value={form.wLine1} onChange={set('wLine1')} placeholder="第一句 yield，如 Build the Stack." />
            <input className={field} value={form.wLine2} onChange={set('wLine2')} placeholder="第二句 yield，如 Ship with AI." />
          </div>

          <div className={label}>contacts · 联系方式（留空不显示）</div>
          <div className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
            <input className={field} value={form.email} onChange={set('email')} placeholder="Email" />
            <input className={field} value={form.github} onChange={set('github')} placeholder="GitHub 链接" />
            <input className={field} value={form.rss} onChange={set('rss')} placeholder="RSS 链接" />
          </div>

          <div className="mt-8 flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-md border border-green bg-green px-6 py-2.5 font-mono text-sm text-white transition-[filter] hover:brightness-110 disabled:opacity-60"
            >
              {busy ? '…' : '$ save profile'}
            </button>
            <button
              type="button"
              onClick={() => setLlmOpen(true)}
              className="cursor-pointer rounded-md border border-line bg-card px-6 py-2.5 font-mono text-sm transition-colors hover:border-blue hover:text-blue"
            >
              ⚙ AI 配置（BYOK）
            </button>
          </div>
        </form>
      </div>

      <LlmSettings open={llmOpen} onClose={() => setLlmOpen(false)} />
    </div>
  )
}
