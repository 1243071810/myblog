// 【组件】自定义导航栏（navigationStyle: custom）：页面内容的一部分，主题色第一帧即正确。
// 流内布局（不 fixed）：内容自然排在导航下方，结构上不存在"遮挡"；标题靠左，日夜滑块紧随其后。
import Taro from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import { setTheme, useTheme } from '../lib/theme'
import sunIcon from '../assets/tab/sun.png'
import moonIcon from '../assets/tab/moon.png'
import sunDark from '../assets/tab/sun-d.png'
import moonDark from '../assets/tab/moon-d.png'
import './nav-bar.css'

// 状态栏高度（px）→ rpx 写进 CSS 变量（rpx 不吃 pxtransform，数值准确）
const STATUS_H = (Taro.getSystemInfoSync().statusBarHeight || 0) * 2

export default function NavBar({ title, onBack }: { title: string; onBack?: () => void }) {
  const theme = useTheme()
  const light = theme === 'theme-light'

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
        {/* 日夜切换滑块：紧凑胶囊，紧跟标题 */}
        <View className="theme-slide" title="切换主题" onClick={() => setTheme(light ? 'dark' : 'light')}>
          <Image className="slide-ico" src={light ? sunDark : sunIcon} mode="aspectFit" />
          <Image className="slide-ico" src={light ? moonDark : moonIcon} mode="aspectFit" />
          <View className={`slide-knob ${light ? 'right' : ''}`} />
        </View>
      </View>
    </View>
  )
}
