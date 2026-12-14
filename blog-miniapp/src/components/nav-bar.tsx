// 【组件】自定义导航栏（navigationStyle: custom）：导航是页面内容的一部分，
// 颜色跟主题变量从第一帧就正确——不再有"进页面后原生导航才翻色"的闪黑/闪白。
import { View, Text } from '@tarojs/components'
import './nav-bar.css'

export default function NavBar({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <View className="nav-bar">
      {onBack && (
        <Text className="back" onClick={onBack}>
          ‹
        </Text>
      )}
      <Text className="title">{title}</Text>
    </View>
  )
}
