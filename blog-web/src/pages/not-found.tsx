// 【页面】404 页：终端风错误提示 + 描边大 404 + 回首页按钮。用在：路由 *（未匹配的地址）
import { Link } from 'react-router-dom'
import { useSite } from '@/hooks/use-site'

export default function NotFound() {
  const site = useSite()
  return (
    <div className="flex min-h-[calc(100vh-200px)] items-center justify-center px-6 py-[60px]">
      <div className="w-full max-w-[640px]">
        <div className="mb-7 overflow-hidden rounded-xl border border-line bg-card shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-[7px] border-b border-line bg-card2 px-3.5 py-3">
            <span className="h-3 w-3 rounded-full bg-[#ff5f56]" />
            <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
            <span className="h-3 w-3 rounded-full bg-[#27c93f]" />
            <small className="ml-2.5 font-mono text-xs text-muted-foreground">404.sh</small>
          </div>
          <pre className="overflow-x-auto p-6 font-mono text-[13.5px] leading-[1.9] text-muted-foreground">
            <span className="text-green">$</span> curl{' '}
            <span className="text-orange">"https://{site.name}.dev/the-page"</span>
            {'\n'}HTTP/1.1 <span className="text-pink">404 Not Found</span>
            {'\n'}
            <span className="text-green">$</span> find ./ -name "the-page"
            {'\n'}
            <span className="text-pink">
              # nothing here. the page moved or never existed.
            </span>
          </pre>
        </div>

        <h1 className="font-mono text-[84px] font-bold leading-none text-transparent [-webkit-text-stroke:1.5px_var(--muted)]">
          404
        </h1>
        <h2 className="mt-2.5 text-[21px] font-bold">这页跑丢了</h2>
        <p className="mb-[22px] text-sm leading-[1.95] text-muted-foreground">
          链接可能写错了、文章搬家了，或者它还没被写出来。回首页看看最新内容，或者搜搜你想要的。
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-md border border-green bg-green px-[18px] py-2.5 font-mono text-sm text-white transition-[filter] hover:brightness-110"
          >
            $ cd /home
          </Link>
          <a
            href="#"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-card px-[18px] py-2.5 font-mono text-sm transition-[filter] hover:brightness-110"
          >
            🔍 搜索一下
          </a>
          <a
            href="#"
            className="inline-flex items-center gap-2 rounded-md border border-purple/45 bg-card px-[18px] py-2.5 font-mono text-sm text-purple transition-colors hover:border-purple"
          >
            ✦ 问问 AI
          </a>
        </div>
      </div>
    </div>
  )
}
