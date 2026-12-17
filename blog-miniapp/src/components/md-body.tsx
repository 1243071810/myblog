// 【组件】Markdown 正文块（detail / til-viewer 共用）：标题/段落/列表/代码块/提示块渲染，
// 代码块带 copy 按钮；链接可点（小程序 RichText 的 a 点不动，改自定义 Text → 弹窗复制）。
import Taro from '@tarojs/taro'
import { useMemo, type ReactNode } from 'react'
import { View, Text } from '@tarojs/components'
import { parseMarkdown, headingIds, type MdBlock } from '../lib/markdown'
import './md-body.css'

function copyCode(code: string) {
  Taro.setClipboardData({ data: code })
  Taro.showToast({ title: '代码已复制', icon: 'none' })
}

/** 外链：优先内置 web-view 打开（需微信业务域名）；取消=复制。小程序调不了系统 Safari。 */
function openLink(url: string) {
  Taro.showModal({
    title: '参考链接',
    content: url,
    confirmText: '打开',
    cancelText: '复制',
    success: (r) => {
      if (r.confirm) {
        Taro.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(url)}` })
      } else {
        Taro.setClipboardData({ data: url })
        Taro.showToast({ title: '链接已复制', icon: 'none' })
      }
    },
  })
}

/** 行内：普通字 + **粗体** + [文字](链接)，链接可点 */
function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\[([^\]]+)\]\(([^)]+)\))|(\*\*([^*]+)\*\*)|([^[]+)/g
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m[1]) {
      const label = m[2]
      const url = m[3]
      out.push(
        <Text key={k++} className="md-link" onClick={() => openLink(url)}>
          {label}
        </Text>,
      )
    } else if (m[4]) {
      out.push(
        <Text key={k++} className="md-strong">
          {m[5]}
        </Text>,
      )
    } else if (m[6]) {
      out.push(<Text key={k++}>{m[6]}</Text>)
    }
  }
  return out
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
          <Text>{renderInline(b.text ?? '')}</Text>
        </View>
      )
    }
    if (b.type === 'h3') {
      return (
        <View key={i} id={idMap.get(b)} className="h3">
          <Text>{renderInline(b.text ?? '')}</Text>
        </View>
      )
    }
    if (b.type === 'li') {
      return (
        <View key={i} className="li">
          <Text className="li-dot">▸ </Text>
          <Text>{renderInline(b.text ?? '')}</Text>
        </View>
      )
    }
    return (
      <View key={i} className="p">
        <Text>{renderInline(b.text ?? '')}</Text>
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
