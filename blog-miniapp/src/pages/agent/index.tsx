// 【页面】Agent 深链壳：创作已升为主壳 tab，用 query 落地（事件在 main 未挂载时会丢）
import Taro from '@tarojs/taro'
import { View } from '@tarojs/components'

export default function AgentDeepLink() {
  Taro.useDidShow(() => {
    const sec = Taro.getCurrentInstance()?.router?.params?.sec ?? ''
    const filter = Taro.getCurrentInstance()?.router?.params?.filter ?? ''
    const q = new URLSearchParams()
    if (sec) q.set('sec', sec)
    if (filter) q.set('filter', filter)
    const qs = q.toString()
    Taro.reLaunch({ url: `/pages/main/index${qs ? `?${qs}` : ''}` })
  })
  return <View />
}
