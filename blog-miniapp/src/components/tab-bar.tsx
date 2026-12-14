// 【组件】底部菜单（壳页内视图切换，不再是原生 tabBar）：图标 + 中间凸起 ➕ write。
// 收 active/onSelect/theme 三个 props，自带两主题变量（不依赖外部传变量）。
import { View, Text, Image } from '@tarojs/components'
import homeIcon from '../assets/tab/home.png'
import homeOn from '../assets/tab/home-on.png'
import meIcon from '../assets/tab/me.png'
import meOn from '../assets/tab/me-on.png'
import plusIcon from '../assets/tab/plus.png'
import './tab-bar.css'

export type TabKey = 'home' | 'publish' | 'profile'

const TABS: Array<{ key: TabKey; label: string; icon: string; iconOn: string; center?: boolean }> = [
  { key: 'home', label: 'home', icon: homeIcon, iconOn: homeOn },
  { key: 'publish', label: 'write', icon: plusIcon, iconOn: plusIcon, center: true },
  { key: 'profile', label: 'me', icon: meIcon, iconOn: meOn },
]

export default function TabBar({
  active,
  onSelect,
  theme,
}: {
  active: TabKey
  onSelect: (t: TabKey) => void
  theme: 'dark' | 'light'
}) {
  return (
    <View className={`tab-bar ${theme === 'light' ? 'theme-light' : ''}`}>
      {TABS.map((t) => (
        <View
          key={t.key}
          className={`tab ${active === t.key ? 'active' : ''}`}
          onClick={() => onSelect(t.key)}
        >
          {t.center ? (
            <View className="plus">
              <Image className="plus-ico" src={t.icon} mode="aspectFit" />
            </View>
          ) : (
            <Image className="ico" src={active === t.key ? t.iconOn : t.icon} mode="aspectFit" />
          )}
          <Text className="lbl">{t.label}</Text>
        </View>
      ))}
    </View>
  )
}
