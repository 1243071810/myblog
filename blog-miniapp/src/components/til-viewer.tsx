// 【组件】TIL 全文弹层：首页 TIL 迷你卡点击弹出（对照"要么弹完整的"方案）。
// TIL 是轻量体裁（一两句话 + 一段代码），弹层零跳转看完即关；Markdown 正文完整渲（含代码块）。
import Taro from '@tarojs/taro'
import { View, Text, RichText } from '@tarojs/components'
import type { Til } from '../api/types'
import { parseMarkdown, inlineNodes } from '../lib/markdown'
import './til-viewer.css'

export default function TilViewer({ til, onClose }: { til: Til | null; onClose: () => void }) {
  if (!til) return null

  return (
    <View className="til-mask" onClick={onClose}>
      <View className="til-panel" onClick={(e) => e.stopPropagation()}>
        <View className="til-head">
          <Text className="til-date">⚡ {til.created_at.slice(0, 10)}</Text>
          <Text className="til-close" onClick={onClose}>✕</Text>
        </View>
        <Text className="til-title">{til.title}</Text>
        {til.tags.length > 0 && (
          <View className="til-tags">
            {til.tags.map((t) => (
              <Text key={t} className="til-tag">#{t}</Text>
            ))}
          </View>
        )}
        {/* 正文：和详情页同一套 Markdown 渲染 */}
        <View className="til-body">
          {parseMarkdown(til.content).map((b, i) => {
            if (b.type === 'pre') {
              return (
                <View key={i} className="code-block">
                  {b.text ? <Text className="code-lang">{b.text}</Text> : null}
                  <Text className="code-txt">{b.code}</Text>
                </View>
              )
            }
            if (b.type === 'h2') return <View key={i} className="h2"><RichText nodes={inlineNodes(b.text ?? '')} /></View>
            if (b.type === 'h3') return <View key={i} className="h3"><RichText nodes={inlineNodes(b.text ?? '')} /></View>
            if (b.type === 'li') return <View key={i} className="li"><Text className="li-dot">▸ </Text><RichText nodes={inlineNodes(b.text ?? '')} /></View>
            return <View key={i} className="p"><RichText nodes={inlineNodes(b.text ?? '')} /></View>
          })}
        </View>
        {til.source_url && (
          <Text
            className="til-src"
            onClick={() => {
              Taro.setClipboardData({ data: til.source_url as string })
              Taro.showToast({ title: '来源链接已复制', icon: 'none' })
            }}
          >
            🔗 来源：{til.source_url}（点击复制）
          </Text>
        )}
      </View>
    </View>
  )
}
