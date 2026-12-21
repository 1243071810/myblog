// 【组件】底部菜单（壳页内视图切换，不再是原生 tabBar）：图标 + 中间凸起 ➕ write。
// 收 active/onSelect/theme 三个 props，自带两主题变量（不依赖外部传变量）。
// 图标是烧死颜色的 PNG——暗/亮各一套（亮色用深灰/深蓝，白底上才看得清）。
import { View, Text, Image } from '@tarojs/components'
import homeIcon from '../assets/tab/home.png'
import homeOn from '../assets/tab/home-on.png'
import homeLight from '../assets/tab/home-light.png'
import homeLightOn from '../assets/tab/home-light-on.png'
import meIcon from '../assets/tab/me.png'
import meOn from '../assets/tab/me-on.png'
import meLight from '../assets/tab/me-light.png'
import meLightOn from '../assets/tab/me-light-on.png'
import plusIcon from '../assets/tab/plus.png'
import './tab-bar.css'

export type TabKey = 'home' | 'agent' | 'publish' | 'profile'

// 工作台（agent）是内部视图：从首页工作台卡进入，不占底部菜单位
const TABS: Array<{
  key: TabKey
  label: string
  icon?: string
  iconOn?: string
  iconLight?: string
  iconLightOn?: string
  glyph?: string
  center?: boolean
}> = [
  { key: 'home', label: 'home', icon: homeIcon, iconOn: homeOn, iconLight: homeLight, iconLightOn: homeLightOn },
  { key: 'publish', label: 'write', icon: plusIcon, iconOn: plusIcon, iconLight: plusIcon, iconLightOn: plusIcon, center: true },
  { key: 'profile', label: 'me', icon: meIcon, iconOn: meOn, iconLight: meLight, iconLightOn: meLightOn },
]

export default function TabBar({
  active,
  onSelect,
  theme,
  showPublish,
}: {
  active: TabKey
  onSelect: (t: TabKey) => void
  theme: 'dark' | 'light'
  // 发布入口可见性：review 模式全藏；full 模式仅站主可见（见 src/config/release.ts）
  showPublish?: boolean
}) {
  const light = theme === 'light'
  const tabs = showPublish ? TABS : TABS.filter((t) => !t.center)
  return (
    <View className={`tab-bar ${light ? 'theme-light' : ''}`}>
      {tabs.map((t) => {
        const on = active === t.key
        const src = t.icon ? (light ? (on ? t.iconLightOn : t.iconLight) : on ? t.iconOn : t.icon) : ''
        return (
          <View key={t.key} className={`tab ${on ? 'active' : ''}`} onClick={() => onSelect(t.key)}>
            {t.center ? (
              <View className="plus">
                <Image className="plus-ico" src={src} mode="aspectFit" />
              </View>
            ) : t.glyph ? (
              <Text className={`ico glyph ${on ? 'on' : ''}`}>{t.glyph}</Text>
            ) : (
              <Image className="ico" src={src} mode="aspectFit" />
            )}
            <Text className="lbl">{t.label}</Text>
          </View>
        )
      })}
    </View>
  )
}
