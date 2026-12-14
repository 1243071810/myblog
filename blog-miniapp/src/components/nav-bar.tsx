// 【组件】自定义导航栏（navigationStyle: custom）：页面内容的一部分，主题色第一帧即正确。
// 流内布局（不 fixed）：内容自然排在导航下方，结构上不存在"遮挡"；标题靠左（对照设计稿）。
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import './nav-bar.css'

// 状态栏高度（px）→ rpx 写进 CSS 变量（rpx 不吃 pxtransform，数值准确）
const STATUS_H = (Taro.getSystemInfoSync().statusBarHeight || 0) * 2

export default function NavBar({ title, onBack }: { title: string; onBack?: () => void }) {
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
    </View>
  )
}
