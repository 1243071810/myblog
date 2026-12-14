// 【组件】自定义导航栏（navigationStyle: custom）：页面内容的一部分，主题色第一帧即正确。
// 流内布局（不 fixed）：内容自然排在导航下方，结构上不存在"遮挡"；标题靠左（对照设计稿）。
// 日夜滑块：按微信胶囊（右上角系统按钮）的实测坐标定位——正好贴在它左边、垂直居中对齐。
import Taro from '@tarojs/taro'
import { useEffect, useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import { setTheme, useTheme } from '../lib/theme'
import sunIcon from '../assets/tab/sun.png'
import moonIcon from '../assets/tab/moon.png'
import sunDark from '../assets/tab/sun-d.png'
import moonDark from '../assets/tab/moon-d.png'
import './nav-bar.css'

// 状态栏高度（px）→ rpx 写进 CSS 变量（rpx 不吃 pxtransform，数值准确）
const STATUS_H = (Taro.getSystemInfoSync().statusBarHeight || 0) * 2

// 滑块尺寸（逻辑 px；css 里 88px/44px 是设计 px = 2 倍逻辑）
const SLIDER_W = 44
const SLIDER_H = 22

export default function NavBar({ title, onBack }: { title: string; onBack?: () => void }) {
  const theme = useTheme()
  const light = theme === 'theme-light'
  const [slidePos, setSlidePos] = useState<{ left: number; top: number } | null>(null)

  // 按微信胶囊实测坐标放滑块：贴胶囊左侧 8px、垂直居中
  useEffect(() => {
    try {
      const rect = Taro.getMenuButtonBoundingClientRect()
      setSlidePos({
        left: rect.left - 8 - SLIDER_W,
        top: rect.top + (rect.height - SLIDER_H) / 2,
      })
    } catch {
      // 拿不到坐标（极少数环境）：退到右上偏左的保守位
      setSlidePos({ left: 280, top: (Taro.getSystemInfoSync().statusBarHeight || 20) + 10 })
    }
  }, [])

  return (
    <View className="nav-bar" style={{ '--status-h': `${STATUS_H}rpx` } as Record<string, string>}>
      <View className="nav-status" />
      <View className="nav-content">
        {onBack && (
          <Text className="back" onClick={onBack}>
            ‹
          </Text>
        )}
        <Text className="title">{title}</Text>
      </View>

      {/* 日夜切换滑块：毛玻璃轨道 + 两端日/月 + 白滑钮（左=暗，右=亮） */}
      {slidePos && (
        <View
          className="theme-slide"
          title="切换主题"
          style={{ left: `${slidePos.left * 2}rpx`, top: `${slidePos.top * 2}rpx` } as Record<string, string>}
          onClick={() => setTheme(light ? 'dark' : 'light')}
        >
          <Image className="slide-ico" src={light ? sunDark : sunIcon} mode="aspectFit" />
          <Image className="slide-ico" src={light ? moonDark : moonIcon} mode="aspectFit" />
          <View className={`slide-knob ${light ? 'right' : ''}`} />
        </View>
      )}
    </View>
  )
}
