// 【组件】顶部吸顶导航：logo、菜单、搜索框（Ctrl+K 聚焦，打字即弹标题/标签联想，回车进结果页）、✦ AI 按钮、明暗切换（localStorage 记忆）。用在：Layout 顶部，全站共用。
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useSite } from '@/hooks/use-site'
import { useAuth } from '@/contexts/auth'
import { useAi } from '@/contexts/ai'
import { fetchSearch } from '@/api/catalog'
import type { SearchHit } from '@/api/types'

const NAV = [
  { label: 'posts', to: '/' },
  { label: 'series', to: '/series' },
  { label: 'projects', to: '/projects' },
  { label: 'til', to: '/til' },
  { label: 'qa', to: '/qa' },
  { label: 'about', to: '/about' },
]

const RECENT_KEY = 'search-recent'
const RECENT_MAX = 6

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    const list = raw ? (JSON.parse(raw) as string[]) : []
    return Array.isArray(list) ? list.filter((s) => typeof s === 'string').slice(0, RECENT_MAX) : []
  } catch {
    return []
  }
}

function pushRecent(q: string) {
  const list = [q, ...loadRecent().filter((s) => s !== q)].slice(0, RECENT_MAX)
  localStorage.setItem(RECENT_KEY, JSON.stringify(list))
}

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
  const { user, owner, logout } = useAuth()
  const { open: openAi } = useAi()
  const site = useSite()
  const searchRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [keyword, setKeyword] = useState('')
  const [open, setOpen] = useState(false)
  const [hits, setHits] = useState<SearchHit[]>([])
  const [recent, setRecent] = useState<string[]>(() => loadRecent())
  const [active, setActive] = useState(-1) // 下拉高亮下标，-1 = 不高亮

  const q = keyword.trim()
  // 下拉内容：有词 → 联想结果；无词 → 最近搜索
  const items: Array<{ kind: 'hit' | 'recent'; key: string; label: string; hit?: SearchHit }> = q
    ? hits.map((h) => ({ kind: 'hit' as const, key: `${h.kind}-${h.id}`, label: h.title, hit: h }))
    : recent.map((r) => ({ kind: 'recent' as const, key: `r-${r}`, label: r }))

  const goSearch = (text: string) => {
    const t = text.trim()
    if (!t) return
    pushRecent(t)
    setRecent(loadRecent())
    setOpen(false)
    setActive(-1)
    searchRef.current?.blur()
    navigate(`/search?q=${encodeURIComponent(t)}`)
  }

  // 选中一项 = Enter 的效果：联想进详情/TIL 锚点，最近搜索则直接搜
  const pickItem = (it: (typeof items)[number]) => {
    if (it.kind === 'hit' && it.hit) {
      setOpen(false)
      setActive(-1)
      pushRecent(q || it.label)
      setRecent(loadRecent())
      navigate(it.hit.kind === 'post' ? `/posts/${it.hit.id}` : `/til#til-${it.hit.id}`)
      return
    }
    setKeyword(it.label)
    goSearch(it.label)
  }

  // 回车：有高亮项则先走那一项，否则搜关键词
  const submitSearch = () => {
    if (active >= 0 && items[active]) {
      pickItem(items[active])
      return
    }
    goSearch(keyword)
  }

  // 打字防抖 250ms 再查联想（只取标题/标签层面的命中，不做摘要预览）
  useEffect(() => {
    if (!q) {
      setHits([])
      setActive(-1)
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      fetchSearch(q)
        .then((d) => {
          if (cancelled) return
          setHits(d.list.slice(0, 8))
          setActive(-1)
        })
        .catch(() => {
          if (!cancelled) setHits([])
        })
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q])

  // 点外面收起下拉
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    addEventListener('mousedown', onDown)
    return () => removeEventListener('mousedown', onDown)
  }, [])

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

            <div
              ref={boxRef}
              className="relative w-[230px]"
              onClick={() => searchRef.current?.focus()}
            >
              <div className="flex cursor-text items-center gap-2 rounded-md border border-line bg-card px-3 py-1.5 transition-colors focus-within:border-blue">
                <input
                  ref={searchRef}
                  value={keyword}
                  onChange={(e) => {
                    setKeyword(e.target.value)
                    setOpen(true)
                  }}
                  onFocus={() => setOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      submitSearch()
                    } else if (e.key === 'Escape') {
                      setOpen(false)
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault()
                      setOpen(true)
                      setActive((i) => (items.length ? (i + 1) % items.length : -1))
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault()
                      setActive((i) => (items.length ? (i <= 0 ? items.length - 1 : i - 1) : -1))
                    }
                  }}
                  placeholder="搜索文章…"
                  className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
                />
                {keyword && (
                  <button
                    type="button"
                    aria-label="清除关键词"
                    className="cursor-pointer font-mono text-[11px] text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation()
                      setKeyword('')
                      setActive(-1)
                      setOpen(true)
                      searchRef.current?.focus()
                    }}
                  >
                    ✕
                  </button>
                )}
                <button
                  type="button"
                  aria-label="搜索"
                  title="搜索（等同 Enter）"
                  className="shrink-0 cursor-pointer rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-blue hover:text-blue"
                  onClick={(e) => {
                    e.stopPropagation()
                    submitSearch()
                  }}
                >
                  ⌕
                </button>
              </div>

              {open && items.length > 0 && (
                <div className="absolute top-[calc(100%+6px)] left-0 right-0 z-20 overflow-hidden rounded-md border border-line bg-card shadow-lg">
                  {!q && (
                    <div className="flex items-center justify-between px-3 pt-2 pb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      <span>recent</span>
                      <button
                        type="button"
                        className="cursor-pointer hover:text-pink"
                        onClick={() => {
                          localStorage.removeItem(RECENT_KEY)
                          setRecent([])
                        }}
                      >
                        clear
                      </button>
                    </div>
                  )}
                  <ul className="max-h-[320px] overflow-y-auto">
                    {items.map((it, i) => (
                      <li key={it.key}>
                        <button
                          type="button"
                          onClick={() => pickItem(it)}
                          className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-[13px] transition-colors ${
                            i === active ? 'bg-blue/10 text-blue' : 'text-foreground hover:bg-card2'
                          }`}
                        >
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            {it.kind === 'recent' ? '⏱' : it.hit?.kind === 'til' ? '⚡' : '📄'}
                          </span>
                          <span className="truncate">{it.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {q && (
                    <div className="border-t border-line px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
                      ↑↓ 选中 · Enter 打开 · Esc 关闭
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {user ? (
            <>
              {/* 发文入口只有站主可见：个人独立编辑站点，非站主连入口都不给（后端还有白名单兜底） */}
              {owner && (
                <Link
                  to="/write"
                  className="shrink-0 whitespace-nowrap rounded-md border border-green bg-green px-2.5 py-1.5 font-mono text-[13px] text-white transition-[filter] hover:brightness-110"
                >
                  ✍ 写
                </Link>
              )}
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
          {user && (
          <button
            type="button"
            onClick={() => openAi()}
            title="问问这个博客"
            className="cursor-pointer rounded-md border border-purple/45 bg-card px-2.5 py-1.5 font-mono text-[13px] text-purple transition-colors hover:border-purple"
          >
            ✦ AI
          </button>
          )}
          <ThemeToggle />
        </div>
      </nav>
    </header>
  )
}
