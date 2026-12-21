// 【页面】登录/注册页：auth.sh 终端卡片 + 登录/注册双 Tab，受控表单校验，成功后跳回来源页。用在：路由 /login
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { usePosts } from '@/hooks/use-posts'
import { useTils } from '@/hooks/use-tils'
import { useAuth } from '@/contexts/auth'
import { useSite } from '@/hooks/use-site'
import PasswordInput from '@/components/password-input'

type Mode = 'login' | 'register'

export default function Login() {
  const site = useSite()
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const { data: postData } = usePosts(1, 1)
  const { data: tilData } = useTils(1, 1)
  // commits 装饰数改成真数据：文章 + TIL 总数
  const commits = postData && tilData ? postData.total + tilData.total : null

  // 已登录还来 /login → 回来源页（放 useEffect，渲染期不能导航）
  useEffect(() => {
    if (user) navigate(from, { replace: true })
  }, [user, from, navigate])

  if (user) return null

  const validate = (): string | null => {
    if (mode === 'register') {
      if (username.length < 2 || username.length > 20) return 'ERR · 用户名需 2-20 个字符'
      if (password.length < 8) return 'ERR · 密码至少 8 位'
      if (password !== confirm) return 'ERR · 两次输入的密码不一致'
      return null
    }
    if (!username || !password) return 'ERR · 请输入用户名和密码'
    return null
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const msg = validate()
    if (msg) {
      setError(msg)
      return
    }
    setPending(true)
    setError('')
    try {
      if (mode === 'register') await register(username, password)
      else await login(username, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(`ERR · ${err instanceof Error ? err.message : '请求失败'}`)
    } finally {
      setPending(false)
    }
  }

  const inputCls =
    'w-full rounded-md border border-line bg-background px-3.5 py-2.5 font-mono text-sm outline-none transition-colors focus:border-blue'
  const labelCls = 'mb-1.5 mt-4 block font-mono text-xs text-muted-foreground'

  return (
    <div
      className="flex flex-1 items-center justify-center px-6 py-16"
      style={{
        backgroundImage: 'radial-gradient(var(--line) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      <div className="grid w-full max-w-[1020px] items-center gap-14 min-[900px]:grid-cols-[1fr_420px]">
        {/* 左侧品牌区 */}
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-green/40 bg-green/10 px-3 py-1 font-mono text-xs text-green">
            <i className="h-[7px] w-[7px] rounded-full bg-green shadow-[0_0_8px_var(--green)]" />
            auth service · JWT · bcrypt
          </div>
          <h1 className="text-[clamp(28px,3.6vw,42px)] font-extrabold leading-[1.3] tracking-tight">
            登录后即可
            <br />
            <span
              style={{
                background: 'linear-gradient(90deg, var(--blue), var(--purple), var(--pink))',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              点赞收藏
            </span>
            与互动。
          </h1>
          <p className="mt-[18px] max-w-[440px] text-[15.5px] leading-[1.9] text-muted-foreground">
            {site.name}&apos;s notes
            是个人独立编辑的技术笔记站点，前端 / AI / 全栈都写。登录后可以点赞、收藏喜欢的文章。不设广告，不作推送，唯愿文字被认真对待。
          </p>
          <div className="mt-7 hidden border-t border-line pt-[22px] min-[900px]:block">
            <div className="flex gap-8">
              <div>
                <div className="font-mono text-2xl font-bold">{postData?.total ?? '…'}</div>
                <div className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  posts
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold">{postData?.views_total ?? '…'}</div>
                <div className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  views
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold">{commits ?? '…'}</div>
                <div className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  commits
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 右侧 auth.sh 卡片 */}
        <div className="overflow-hidden rounded-xl border border-line bg-card shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-[7px] border-b border-line bg-card2 px-3.5 py-3">
            <span className="h-3 w-3 rounded-full bg-[#ff5f56]" />
            <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
            <span className="h-3 w-3 rounded-full bg-[#27c93f]" />
            <small className="ml-2.5 font-mono text-xs text-muted-foreground">auth.sh</small>
          </div>

          <div className="px-8 pb-[34px] pt-[30px]">
            <h2 className="font-mono text-lg before:content-['$_'] before:text-green">
              {mode === 'login' ? 'login --token' : 'register --new'}
            </h2>
            <div className="mb-[22px] mt-1.5 font-mono text-xs text-muted-foreground">
              {mode === 'login'
                ? 'POST /api/auth/login · 200 OK'
                : 'POST /api/auth/register · 201 Created'}
            </div>

            <div className="mb-6 flex overflow-hidden rounded-md border border-line">
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m)
                    setError('')
                  }}
                  className={`flex-1 cursor-pointer border-none bg-card py-2.5 font-mono text-[13px] transition-colors ${
                    mode === m ? 'bg-blue/10 text-blue' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {m === 'login' ? '登录' : '注册'}
                </button>
              ))}
            </div>

            <form onSubmit={onSubmit}>
              <label className={labelCls}>USERNAME</label>
              <input
                className={inputCls}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={mode === 'register' ? '2-20 个字符，注册后不可修改' : '请输入用户名'}
                autoComplete="username"
              />

              <label className={labelCls}>PASSWORD</label>
              <PasswordInput
                value={password}
                onChange={setPassword}
                placeholder={mode === 'register' ? '至少 8 位' : '请输入密码'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />

              {mode === 'register' && (
                <>
                  <label className={labelCls}>CONFIRM PASSWORD</label>
                  <PasswordInput
                    value={confirm}
                    onChange={setConfirm}
                    placeholder="再输入一次密码"
                    autoComplete="new-password"
                  />
                </>
              )}

              {error ? (
                <div className="mt-3 font-mono text-xs text-pink">{error}</div>
              ) : mode === 'register' ? (
                <div className="mt-3 font-mono text-xs text-muted-foreground">
                  HINT · 注册成功后自动登录
                </div>
              ) : null}

              <button
                type="submit"
                disabled={pending}
                className="mt-6 flex h-[46px] w-full cursor-pointer items-center justify-center rounded-md border border-green bg-green font-mono text-sm text-white transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? '…' : mode === 'login' ? '$ sign in' : '$ sign up'}
              </button>
            </form>

            <div className="mt-[18px] text-center font-mono text-xs text-muted-foreground">
              {mode === 'login' ? 'NO ACCOUNT? ' : 'HAVE ACCOUNT? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setError('')
                }}
                className="cursor-pointer border-b border-dashed border-blue bg-transparent p-0 font-mono text-xs text-blue"
              >
                {mode === 'login' ? 'SIGN UP →' : '← SIGN IN'}
              </button>
            </div>

            <div className="mt-4 text-center font-mono text-xs text-muted-foreground">
              <Link to="/" className="border-b border-dashed border-line transition-colors hover:text-blue">
                ← 先回首页看看
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
