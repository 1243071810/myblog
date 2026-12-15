// 【工具】极简 Markdown → 小程序 rich-text 数据。小程序没有 DOM/innerHTML，
// 把文章拆成"块"（标题/段落/列表/代码/提示块），行内语法（粗体/行内代码/链接）转 rich-text 节点。
// 够渲染博客正文；表格等复杂语法按原样文字显示。

export interface MdBlock {
  type: 'p' | 'h2' | 'h3' | 'pre' | 'li' | 'callout'
  text?: string // 标题/段落/列表的富文本；pre 时是语言名
  code?: string // pre 的代码内容
  // 提示块（:::tip / :::warn / :::bug）：内容再解析成子块，渲染时套三色容器
  calloutType?: 'tip' | 'warn' | 'bug'
  children?: MdBlock[]
}

// 解析块级结构（对照 blog-web 的 markdown-view：# / ## / ### / - / > / ```围栏 / :::提示块）
export function parseMarkdown(src: string): MdBlock[] {
  const blocks: MdBlock[] = []
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    // 提示块：:::tip / :::warn / :::bug 开头，::: 单独一行结束（和 web 版同方言）
    const callout = line.match(/^:::(tip|warn|bug)\s*$/)
    if (callout) {
      const buf: string[] = []
      i++
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) {
        buf.push(lines[i])
        i++
      }
      i++ // 跳过结束的 :::
      blocks.push({ type: 'callout', calloutType: callout[1] as 'tip' | 'warn' | 'bug', children: parseMarkdown(buf.join('\n')) })
      continue
    }
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      const buf: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i])
        i++
      }
      i++
      blocks.push({ type: 'pre', text: lang, code: buf.join('\n') })
      continue
    }
    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', text: line.slice(4) })
      i++
      continue
    }
    if (line.startsWith('## ')) {
      blocks.push({ type: 'h2', text: line.slice(3) })
      i++
      continue
    }
    if (line.startsWith('# ')) {
      blocks.push({ type: 'h2', text: line.slice(2) })
      i++
      continue
    }
    if (/^[-*] /.test(line)) {
      blocks.push({ type: 'li', text: line.slice(2) })
      i++
      continue
    }
    if (line.startsWith('> ')) {
      blocks.push({ type: 'p', text: line.slice(2) })
      i++
      continue
    }
    blocks.push({ type: 'p', text: line })
    i++
  }
  return blocks
}

// 行内语法 → rich-text 节点：**加粗** / `行内代码` / [文字](链接)
export function inlineNodes(text: string): any[] {
  const nodes: any[] = []
  const re = /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\))/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push({ type: 'text', text: text.slice(last, m.index) })
    if (m[2]) nodes.push({ type: 'strong', children: [{ type: 'text', text: m[2] }] })
    else if (m[3]) nodes.push({ type: 'code', children: [{ type: 'text', text: m[3] }] })
    else nodes.push({ type: 'a', attrs: { href: m[5] }, children: [{ type: 'text', text: m[4] }] })
    last = m.index + m[0].length
  }
  if (last < text.length) nodes.push({ type: 'text', text: text.slice(last) })
  return nodes
}
