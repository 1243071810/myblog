// 【组件】页脚：版权与技术栈声明。用在：Layout 底部，全站共用。
import { useSite } from '@/hooks/use-site'

export default function SiteFooter() {
  const site = useSite()
  return (
    <footer className="border-t border-line py-[26px]">
      <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-2.5 px-6 font-mono text-xs text-muted-foreground">
        <span>© 2026 {site.name}&apos;s notes · MIT License</span>
        <span>Built with Express 5 + SQLite</span>
        <span>
          <a
            href="https://beian.miit.gov.cn"
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-blue"
          >
            苏ICP备2026107371号-1
          </a>
        </span>
      </div>
    </footer>
  )
}
