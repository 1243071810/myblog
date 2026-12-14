// 【组件】自定义导航栏（navigationStyle: custom）：页面内容的一部分，主题色第一帧即正确。
// 流内布局（不 fixed）：内容自然排在导航下方，结构上不存在"遮挡"；标题靠左（对照设计稿）。
// 右侧带主题开关（☀/☾ 一个图标，哪里都能切）。
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { setTheme, useTheme } from '../lib/theme'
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
        {/* 主题开关放左侧：右上角是微信系统胶囊的地盘，放那会被遮挡 */}
        <Text className="toggle" title="切换主题" onClick={() => setTheme(light ? 'dark' : 'light')}>
          {light ? '☾' : '☀'}
        </Text>
        <Text className="title">{title}</Text>
      </View>
    </View>
  )
}
