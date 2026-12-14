// 【组件】顶部吸顶导航：logo、菜单、搜索框（Ctrl+K 聚焦，回车进结果页）、✦ AI 按钮、明暗切换（localStorage 记忆）。用在：Layout 顶部，全站共用。
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useSite } from '@/hooks/use-site'
import { useAuth } from '@/contexts/auth'
import { useAi } from '@/contexts/ai'

const NAV = [
  { label: 'posts', to: '/' },
  { label: 'series', to: '/series' },
  { label: 'projects', to: '/projects' },
  { label: 'til', to: '/til' },
  { label: 'about', to: '/about' },
]

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-[13px] text-foreground transition-colors hover:border-blue hover:text-blue"
    >
      {dark ? '☀ light' : '☾ dark'}
    </button>
  )
}

export default function SiteHeader() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { open: openAi } = useAi()
  const site = useSite()
  const searchRef = useRef<HTMLInputElement>(null)
  const [keyword, setKeyword] = useState('')

  // 回车进搜索结果页（关键词带走）
  const submitSearch = () => {
    const q = keyword.trim()
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-background/85 backdrop-blur-md">
      <nav className="mx-auto flex h-[62px] max-w-[1240px] items-center justify-between px-6">
        <Link to="/" className="font-mono text-lg font-bold">
          <span className="text-green">~/</span>{user?.username ?? site.name}
          <span className="ml-1 inline-block h-[18px] w-[9px] animate-[blink_1s_steps(1)_infinite] bg-green align-[-3px]" />
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-6 font-mono text-sm min-[920px]:flex">
            {NAV.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={`transition-colors hover:text-blue ${pathname === item.to ? 'text-blue before:content-["./"]' : 'text-muted-foreground'}`}
              >
                {item.label}
              </Link>
            ))}

            <div className="flex w-[230px] cursor-text items-center gap-2 rounded-md border border-line bg-card px-3 py-1.5">
              <input
                ref={searchRef}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitSearch()}
                placeholder="搜索文章…"
                className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
              />
              {keyword && (
                <button
                  type="button"
                  aria-label="清除关键词"
                  className="cursor-pointer font-mono text-[11px] text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setKeyword('')
                    searchRef.current?.focus()
                  }}
                >
                  ✕
                </button>
              )}
              <kbd className="shrink-0 rounded border border-line px-1.5 font-mono text-[11px] text-muted-foreground">
                Ctrl K
              </kbd>
            </div>
          </div>

          {user ? (
            <>
              <Link
                to="/write"
                className="shrink-0 whitespace-nowrap rounded-md border border-green bg-green px-2.5 py-1.5 font-mono text-[13px] text-white transition-[filter] hover:brightness-110"
              >
                ✍ 写
              </Link>
              <Link
                to="/my"
                className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1.5 font-mono text-[13px] transition-colors ${
                  pathname === '/my'
                    ? 'border-blue bg-blue/10 text-blue'
                    : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
                }`}
              >
                我的
              </Link>
              <Link
                to="/settings"
                title="设置"
                className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1.5 font-mono text-[13px] transition-colors ${
                  pathname === '/settings'
                    ? 'border-blue bg-blue/10 text-blue'
                    : 'border-line bg-card text-muted-foreground hover:border-blue hover:text-blue'
                }`}
              >
                ⚙
              </Link>
              <span className="hidden shrink-0 font-mono text-xs text-muted-foreground min-[560px]:inline">
                @{user.username}
              </span>
              <button
                type="button"
                onClick={logout}
                className="shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-[13px] text-muted-foreground transition-colors hover:border-pink hover:text-pink"
              >
                退出
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="shrink-0 whitespace-nowrap rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-[13px] transition-colors hover:border-blue hover:text-blue"
            >
              $ login
            </Link>
          )}
          <button
            type="button"
            onClick={() => openAi()}
            title="问问这个博客"
            className="cursor-pointer rounded-md border border-purple/45 bg-card px-2.5 py-1.5 font-mono text-[13px] text-purple transition-colors hover:border-purple"
          >
            ✦ AI
          </button>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  )
}
