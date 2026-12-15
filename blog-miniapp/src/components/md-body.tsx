// 【组件】Markdown 正文块（detail / til-viewer 共用）：标题/段落/列表/代码块/提示块渲染，
// 代码块带 copy 按钮（点按复制到剪贴板——对照 web 版 markdown-view 的 copy）。
import Taro from '@tarojs/taro'
import { useMemo } from 'react'
import { View, Text, RichText } from '@tarojs/components'
import { parseMarkdown, inlineNodes, headingIds, type MdBlock } from '../lib/markdown'
import './md-body.css'

function copyCode(code: string) {
  Taro.setClipboardData({ data: code })
  Taro.showToast({ title: '代码已复制', icon: 'none' })
}

// 提示块三色（和 web 版 markdown-view 的 CALLOUTS 同款）
const CALLOUTS: Record<string, { label: string; cls: string }> = {
  tip: { label: '💡 TIP', cls: 'callout-tip' },
  warn: { label: '⚠ WARNING', cls: 'callout-warn' },
  bug: { label: '🐞 BUG', cls: 'callout-bug' },
}

function renderBlocks(blocks: MdBlock[], idMap: Map<MdBlock, string>) {
  return blocks.map((b, i) => {
    if (b.type === 'callout') {
      const meta = CALLOUTS[b.calloutType ?? 'tip']
      return (
        <View key={i} className={`callout ${meta.cls}`}>
          <Text className="callout-label">{meta.label}</Text>
          {renderBlocks(b.children ?? [], idMap)}
        </View>
      )
    }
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
        <View key={i} id={idMap.get(b)} className="h2">
          <RichText nodes={inlineNodes(b.text ?? '')} />
        </View>
      )
    }
    if (b.type === 'h3') {
      return (
        <View key={i} id={idMap.get(b)} className="h3">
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
  })
}

export default function MdBody({ content, idPrefix = 'md' }: { content: string; idPrefix?: string }) {
  // 解析一次 + 发锚点 id（大纲跳转用；id 与 extractHeadings 同规则）
  const { blocks, idMap } = useMemo(() => {
    const bs = parseMarkdown(content)
    return { blocks: bs, idMap: headingIds(bs, idPrefix) }
  }, [content, idPrefix])
  return <>{renderBlocks(blocks, idMap)}</>
}
