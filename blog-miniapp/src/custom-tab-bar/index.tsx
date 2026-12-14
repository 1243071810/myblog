// 【组件】自定义底部菜单栏（tabBar.custom，对照设计稿 miniapp.css .tab-bar）：
// 图标 + 中间凸起的绿色 ➕ write 按钮 + mono 小字标签，当前页蓝色高亮。点按 switchTab。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import homeIcon from '../assets/tab/home.png'
import homeOn from '../assets/tab/home-on.png'
import meIcon from '../assets/tab/me.png'
import meOn from '../assets/tab/me-on.png'
import plusIcon from '../assets/tab/plus.png'
import { getTheme, type Theme } from '../lib/theme'
import './index.css'

const TABS = [
  { page: 'pages/home/index', label: 'home', icon: homeIcon, iconOn: homeOn, center: false },
  { page: 'pages/publish/index', label: 'write', icon: plusIcon, iconOn: plusIcon, center: true },
  { page: 'pages/profile/index', label: 'me', icon: meIcon, iconOn: meOn, center: false },
]

export default function CustomTabBar() {
  const path = Taro.getCurrentInstance().router?.path ?? ''
  const [theme, setThemeState] = useState<Theme>(getTheme())

  // 主题切换是别的页面触发的，订阅事件即时换色；点按时再兜底读一次（防事件丢失导致残留旧色）
  useEffect(() => {
    const onTheme = (t: Theme) => setThemeState(t)
    Taro.eventCenter.on('theme-change', onTheme)
    return () => Taro.eventCenter.off('theme-change', onTheme)
  }, [])

  const go = (page: string) => {
    setThemeState(getTheme())
    Taro.switchTab({ url: '/' + page })
  }

  return (
    <View className={`tab-bar ${theme === 'light' ? 'theme-light' : ''}`}>
      {TABS.map((t) => {
        const on = path === t.page
        return (
          <View
            key={t.page}
            className={`tab ${on ? 'active' : ''}`}
            onClick={() => go(t.page)}
          >
            {t.center ? (
              <View className="plus">
                <Image className="plus-ico" src={t.icon} mode="aspectFit" />
              </View>
            ) : (
              <Image className="ico" src={on ? t.iconOn : t.icon} mode="aspectFit" />
            )}
            <Text className="lbl">{t.label}</Text>
          </View>
        )
      })}
    </View>
  )
}
