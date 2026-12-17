// 【页面】内置浏览器打开外链。微信不能调系统 Safari；web-view 受「业务域名」白名单限制，
// 没配会白屏——所以打开失败时给出复制兜底。页面上只能放 web-view（微信规定）。
import { View, Text, WebView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'

export default function WebviewPage() {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)

  Taro.useDidShow(() => {
    const u = Taro.getCurrentInstance()?.router?.params?.url ?? ''
    setUrl(decodeURIComponent(u || ''))
  })

  if (!url) return <View style={{ padding: 24 }}>缺少链接</View>

  if (failed) {
    return (
      <View style={{ padding: 32 }}>
        <Text style={{ fontSize: 26, lineHeight: 1.6 }}>
          无法内置打开（该域名未加微信「业务域名」）。
        </Text>
        <Text
          style={{
            display: 'block',
            marginTop: 24,
            padding: '16px 0',
            textAlign: 'center',
            background: 'var(--green)',
            color: '#fff',
            borderRadius: 12,
            fontSize: 22,
          }}
          onClick={() => {
            Taro.setClipboardData({ data: url })
            Taro.showToast({ title: '链接已复制', icon: 'none' })
          }}
        >
          复制链接
        </Text>
      </View>
    )
  }

  return <WebView src={url} onError={() => setFailed(true)} />
}
