// 【组件】Markdown 正文块（detail / til-viewer 共用）：标题/段落/列表/代码块/提示块渲染，
// 代码块带 copy 按钮；链接可点（小程序 RichText 的 a 点不动，改自定义 Text → 弹窗复制）。
import Taro from '@tarojs/taro'
import { useMemo, type ReactNode } from 'react'
import { View, Text, Image } from '@tarojs/components'
import { parseMarkdown, headingIds, type MdBlock } from '../lib/markdown'
import { isReview } from '../config/release'
import './md-body.css'

// 轻量代码高亮：关键字/字符串/注释/数字（小程序不适合拖 highlight.js 全量）
function highlightCode(code: string) {
  const out: ReactNode[] = []
  const re = new RegExp(
    [
      '(/\\*[\\s\\S]*?\\*/|//[^\\n]*|#[^\\n]*)',
      '(`[^`]*`|"[^"\\n]*"|\'[^\'\\n]*\')',
      '\\b(const|let|var|function|return|if|else|for|while|class|import|from|export|new|await|async|try|catch|typeof|interface|type|extends|default|true|false|null|undefined)\\b',
      '\\b(\\d+(?:\\.\\d+)?)\\b',
    ].join('|'),
    'g',
  )
  let m: RegExpExecArray | null
  let last = 0
  let k = 0
  while ((m = re.exec(code))) {
    if (m.index > last) out.push(<Text key={k++}>{code.slice(last, m.index)}</Text>)
    const cls = m[1] ? 'c-com' : m[2] ? 'c-str' : m[3] ? 'c-kw' : 'c-num'
    out.push(
      <Text key={k++} className={cls}>
        {m[0]}
      </Text>,
    )
    last = m.index + m[0].length
  }
  if (last < code.length) out.push(<Text key={k++}>{code.slice(last)}</Text>)
  return out
}

function copyCode(code: string) {
  Taro.setClipboardData({ data: code })
  Taro.showToast({ title: '代码已复制', icon: 'none' })
}

/** 外链：优先内置 web-view 打开（需微信业务域名）；取消=复制。小程序调不了系统 Safari。
 *  提审版（review）不给「打开」——webview 业务域名未配置，且规避 UGC 审查，只让复制。 */
function openLink(url: string) {
  if (isReview()) {
    Taro.setClipboardData({ data: url })
    Taro.showToast({ title: '链接已复制', icon: 'none' })
    return
  }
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

/** 行内：普通字 + **粗体** + `行内代码` + [文字](链接) + *斜体* + ~~删除线~~ */
function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\[([^\]]+)\]\(([^)]+)\))|(\*\*([^*]+)\*\*)|(`([^`]+)`)|(~~([^~]+)~~)|(\*([^*]+)\*)|(_([^_]+)_)|([^[`*~_]+|[*`~_])/g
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
      out.push(
        <Text key={k++} className="md-code">
          {m[7]}
        </Text>,
      )
    } else if (m[8]) {
      out.push(
        <Text key={k++} className="md-del">
          {m[9]}
        </Text>,
      )
    } else if (m[10]) {
      out.push(
        <Text key={k++} className="md-em">
          {m[11]}
        </Text>,
      )
    } else if (m[12]) {
      out.push(
        <Text key={k++} className="md-em">
          {m[13]}
        </Text>,
      )
    } else if (m[14]) {
      out.push(<Text key={k++}>{m[14]}</Text>)
    }
  }
  return out
}

// 提示块三色（和 web 版 markdown-view 的 CALLOUTS 同款）；card=选题卡导语紫卡
const CALLOUTS: Record<string, { label: string; cls: string }> = {
  tip: { label: '💡 TIP', cls: 'callout-tip' },
  warn: { label: '⚠ WARNING', cls: 'callout-warn' },
  bug: { label: '🐞 BUG', cls: 'callout-bug' },
  card: { label: '', cls: 'callout-card' },
}

function renderBlocks(blocks: MdBlock[], idMap: Map<MdBlock, string>) {
  return blocks.map((b, i) => {
    if (b.type === 'callout') {
      const meta = CALLOUTS[b.calloutType ?? 'tip']
      if (b.calloutType === 'card') {
        // 选题卡导语：angle 加粗 + 用在哪/读完能/写给（对齐 web agent_lead 紫卡）
        const lines = (b.children ?? [])
          .map((c) => (c.text ?? '').trim())
          .filter(Boolean)
        return (
          <View key={i} className={`callout ${meta.cls}`}>
            {lines.map((line, j) => {
              const m = line.match(/^(用在哪|读完能|写给)：([\s\S]*)$/)
              if (m) {
                const lblCls = m[1] === '用在哪' ? 'card-lbl-orange' : m[1] === '读完能' ? 'card-lbl-green' : 'card-lbl-muted'
                const lineCls = m[1] === '写给' ? 'card-write' : 'card-line'
                return (
                  <Text key={j} className={lineCls}>
                    <Text className={lblCls}>{m[1]}：</Text>
                    {m[2]}
                  </Text>
                )
              }
              return (
                <Text key={j} className={j === 0 ? 'card-angle' : 'card-line'}>
                  {line}
                </Text>
              )
            })}
          </View>
        )
      }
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
          <Text className="code-txt">{highlightCode(b.code ?? '')}</Text>
        </View>
      )
    }
    if (b.type === 'h2') {
      return (
        <View key={i} id={idMap.get(b)} className="h2">
          <Text className="h2-txt">{renderInline(b.text ?? '')}</Text>
        </View>
      )
    }
    if (b.type === 'h3') {
      return (
        <View key={i} id={idMap.get(b)} className="h3">
          <Text className="h3-txt">{renderInline(b.text ?? '')}</Text>
        </View>
      )
    }
    if (b.type === 'quote') {
      return (
        <View key={i} className="quote">
          {renderBlocks(b.children ?? [], idMap)}
        </View>
      )
    }
    if (b.type === 'table' && b.table) {
      const { head, rows } = b.table
      return (
        <View key={i} className="md-table">
          <View className="md-tr md-thead">
            {head.map((c, j) => (
              <Text key={j} className="md-th">
                {renderInline(c)}
              </Text>
            ))}
          </View>
          {rows.map((r, ri) => (
            <View key={ri} className={`md-tr${ri === rows.length - 1 ? ' md-tr-last' : ''}`}>
              {r.map((c, j) => (
                <Text key={j} className="md-td">
                  {renderInline(c)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )
    }
    if (b.type === 'ol' && b.ol) {
      return (
        <View key={i}>
          {b.ol.map((it, j) => (
            <View key={j} className="li">
              <Text className="li-num">{j + 1}. </Text>
              <Text className="li-txt">{renderInline(it)}</Text>
            </View>
          ))}
        </View>
      )
    }
    if (b.type === 'img' && b.img) {
      return <Image key={i} className="md-img" src={b.img.src} mode="widthFix" />
    }
    if (b.type === 'hr') {
      return <View key={i} className="md-hr" />
    }
    if (b.type === 'li') {
      return (
        <View key={i} className="li">
          <Text className="li-dot">▸ </Text>
          <Text className="li-txt">{renderInline(b.text ?? '')}</Text>
        </View>
      )
    }
    return (
      <View key={i} className="p">
        <Text className="p-txt">{renderInline(b.text ?? '')}</Text>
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
