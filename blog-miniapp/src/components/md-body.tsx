// 【组件】Markdown 正文块（detail / til-viewer 共用）：标题/段落/列表/代码块渲染，
// 代码块带 copy 按钮（点按复制到剪贴板——对照 web 版 markdown-view 的 copy）。
import Taro from '@tarojs/taro'
import { View, Text, RichText } from '@tarojs/components'
import { parseMarkdown, inlineNodes } from '../lib/markdown'
import './md-body.css'

function copyCode(code: string) {
  Taro.setClipboardData({ data: code })
  Taro.showToast({ title: '代码已复制', icon: 'none' })
}

export default function MdBody({ content }: { content: string }) {
  return (
    <>
      {parseMarkdown(content).map((b, i) => {
        if (b.type === 'pre') {
          return (
            <View key={i} className="code-block">
              <View className="code-head">
                <Text className="code-lang">{b.text || 'code'}</Text>
                <Text className="code-copy" onClick={() => copyCode(b.code ?? '')}>
                  copy
                </Text>
              </View>
              <Text className="code-txt">{b.code}</Text>
            </View>
          )
        }
        if (b.type === 'h2') {
          return (
            <View key={i} className="h2">
              <RichText nodes={inlineNodes(b.text ?? '')} />
            </View>
          )
        }
        if (b.type === 'h3') {
          return (
            <View key={i} className="h3">
              <RichText nodes={inlineNodes(b.text ?? '')} />
            </View>
          )
        }
        if (b.type === 'li') {
          return (
            <View key={i} className="li">
              <Text className="li-dot">▸ </Text>
              <RichText nodes={inlineNodes(b.text ?? '')} />
            </View>
          )
        }
        return (
          <View key={i} className="p">
            <RichText nodes={inlineNodes(b.text ?? '')} />
          </View>
        )
      })}
    </>
  )
}
