// 【组件】全站骨架：吸顶导航 + 完善资料引导 + 页面出口（Outlet）+ 页脚。用在：App.tsx 里包住所有路由。
import { Outlet } from 'react-router-dom'
import SiteHeader from './site-header'
import SiteFooter from './site-footer'
import ProfileNudge from './profile-nudge'

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <ProfileNudge />
      <div className="flex-1">
        <Outlet />
      </div>
      <SiteFooter />
    </div>
  )
}
