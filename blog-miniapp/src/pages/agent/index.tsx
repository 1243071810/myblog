// 【页面】Agent 深链壳：创作已升为主壳 tab，这里只做跳转兼容（?sec= 丢给主壳）
import Taro from '@tarojs/taro'
import { View } from '@tarojs/components'

export default function AgentDeepLink() {
  Taro.useDidShow(() => {
    Taro.eventCenter.trigger('switch-tab', 'agent')
    Taro.navigateBack({ delta: 1, fail: () => Taro.reLaunch({ url: '/pages/main/index' }) })
  })
  return <View />
}
