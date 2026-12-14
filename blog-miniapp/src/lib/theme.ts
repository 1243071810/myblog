// 【工具】明暗主题：默认暗色，.theme-light 挂在页面根节点上翻转 CSS 变量。
// 原生导航栏/窗口背景不吃 CSS 变量，切主题时用 API 单独换。
import { useEffect } from 'react'
import Taro from '@tarojs/taro'

export type Theme = 'dark' | 'light'

export function getTheme(): Theme {
  return Taro.getStorageSync('theme') === 'light' ? 'light' : 'dark'
}

/** 页面根节点的 className 后缀（配合 app.css 的 .theme-light） */
export function themeClass(): string {
  return getTheme() === 'light' ? 'theme-light' : ''
}

/** 在页面里调用：返回主题 class，并让原生导航/窗口背景跟上 */
export function useTheme(): string {
  const cls = themeClass()
  useEffect(() => {
    applyNative(getTheme())
  }, [])
  return cls
}

export function setTheme(t: Theme) {
  Taro.setStorageSync('theme', t)
  applyNative(t)
  // 自定义 tabBar 是独立组件，用事件通知它重绘
  Taro.eventCenter.trigger('theme-change', t)
}

// 原生 chrome（导航栏、下拉背景）用 API 换色
function applyNative(t: Theme) {
  const light = t === 'light'
  try {
    Taro.setNavigationBarColor({
      frontColor: light ? '#000000' : '#ffffff',
      backgroundColor: light ? '#ffffff' : '#0d1117',
    })
    // 类型里可能没有 setBackgroundColor，运行时 weapp 有
    ;(Taro as { setBackgroundColor?: (o: unknown) => void }).setBackgroundColor?.({
      backgroundColor: light ? '#f6f8fa' : '#0d1117',
      backgroundColorTop: light ? '#f6f8fa' : '#0d1117',
      backgroundColorBottom: light ? '#f6f8fa' : '#0d1117',
    })
  } catch {
    /* 个别环境不支持就只换 CSS 部分 */
  }
}
