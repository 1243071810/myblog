// 【组件】回到顶部：滚过一屏渐显，点击平滑回顶。用在：内容长的页面（首页/列表/详情等）。
import { useEffect, useState } from 'react'

export default function BackToTop() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <button
      type="button"
      title="回到顶部"
      onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}
      className={`fixed right-6 bottom-6 z-20 grid h-[42px] w-[42px] cursor-pointer place-items-center rounded-[10px] border border-line bg-card text-base text-foreground transition-opacity duration-300 ${
        show ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      ↑
    </button>
  )
}
