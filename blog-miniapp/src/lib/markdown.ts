// 【工具】极简 Markdown → 小程序 rich-text 数据。小程序没有 DOM/innerHTML，
// 把文章拆成"块"（标题/段落/列表/代码/提示块），行内语法（粗体/行内代码/链接）转 rich-text 节点。
// 够渲染博客正文；表格等复杂语法按原样文字显示。

export interface MdBlock {
  type: 'p' | 'h2' | 'h3' | 'pre' | 'li' | 'callout' | 'quote' | 'table' | 'ol' | 'img' | 'hr'
  text?: string // 标题/段落/列表的富文本；pre 时是语言名
  code?: string // pre 的代码内容
  // 提示块（:::tip / :::warn / :::bug）：内容再解析成子块，渲染时套三色容器
  calloutType?: 'tip' | 'warn' | 'bug' | 'card'
  // 表格：| 表头 | 表头 | + 分隔行 + 数据行；单元格文本仍走行内渲染
  table?: { head: string[]; rows: string[][] }
  // 有序列表：连续 1. 2. 行合并
  ol?: string[]
  // 图片：![alt](url)
  img?: { src: string; alt: string }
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
    // 提示块：:::tip / :::warn / :::bug / :::card 开头，::: 单独一行结束（和 web 版同方言；card=选题卡导语）
    const callout = line.match(/^:::\s*(tip|warn|bug|card)\s*$/)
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
    // 水平分隔线：整行 --- / *** / ___
    if (/^([-*_])\1{2,}$/.test(line.trim())) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }
    // 图片：独立一行的 ![alt](url)
    const imgM = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
    if (imgM) {
      blocks.push({ type: 'img', img: { src: imgM[2], alt: imgM[1] } })
      i++
      continue
    }
    // 有序列表：连续 1. 2. 3. 行合并成一个 ol 块
    if (/^\d+\. /.test(line)) {
      const items: string[] = [line.replace(/^\d+\. /, '')]
      i++
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\. /, ''))
        i++
      }
      blocks.push({ type: 'ol', ol: items })
      continue
    }
    if (/^[-*] /.test(line)) {
      blocks.push({ type: 'li', text: line.slice(2) })
      i++
      continue
    }
    // 表格：| 表头 | 表头 | + 分隔行 |---|---| + 若干数据行
    if (/^\|.*\|$/.test(line.trim()) && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const cells = (s: string) => s.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const head = cells(line)
      const rows: string[][] = []
      i += 2 // 跳过表头和分隔行
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        rows.push(cells(lines[i]))
        i++
      }
      blocks.push({ type: 'table', table: { head, rows } })
      continue
    }
    if (line.startsWith('> ')) {
      // 连续引用行合并成一个 quote 块（内部可含列表/段落，和 web blockquote 同构）
      const buf: string[] = [line.slice(2)]
      i++
      while (i < lines.length && lines[i].startsWith('> ')) {
        buf.push(lines[i].slice(2))
        i++
      }
      blocks.push({ type: 'quote', children: parseMarkdown(buf.join('\n')) })
      continue
    }
    blocks.push({ type: 'p', text: line })
    i++
  }
  return blocks
}

// 给 h2/h3 发锚点 id（按渲染顺序编号，提示块内的标题也计入）——md-body 渲染和大纲跳转共用同一套 id
export function headingIds(blocks: MdBlock[], prefix = 'md'): Map<MdBlock, string> {
  const map = new Map<MdBlock, string>()
  let n = 0
  const walk = (bs: MdBlock[]) => {
    for (const b of bs) {
      if (b.type === 'h2' || b.type === 'h3') map.set(b, `${prefix}-h${n++}`)
      else if (b.children) walk(b.children)
    }
  }
  walk(blocks)
  return map
}

// 全文大纲：按渲染顺序抽出标题（id 和 md-body 的锚点一致），供点击跳转
export function extractHeadings(src: string, prefix = 'md'): Array<{ id: string; text: string; level: 'h2' | 'h3' }> {
  const blocks = parseMarkdown(src)
  const map = headingIds(blocks, prefix)
  const out: Array<{ id: string; text: string; level: 'h2' | 'h3' }> = []
  const walk = (bs: MdBlock[]) => {
    for (const b of bs) {
      if ((b.type === 'h2' || b.type === 'h3') && map.has(b)) {
        out.push({ id: map.get(b)!, text: (b.text ?? '').replace(/[*`_~#]/g, ''), level: b.type })
      } else if (b.children) walk(b.children)
    }
  }
  walk(blocks)
  return out
}

// 行内语法 → rich-text 节点：**加粗** / `行内代码` / [文字](链接)
// 注意：rich-text 元素节点用 name（tag 名），type 只有 'text' 一种——
// 早先写成 type:'strong' 会被微信整块丢弃，表现为「加粗/代码里的文字被吞」。
export function inlineNodes(text: string): any[] {
  const nodes: any[] = []
  const re = /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\))/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push({ type: 'text', text: text.slice(last, m.index) })
    if (m[2]) nodes.push({ name: 'strong', children: [{ type: 'text', text: m[2] }] })
    else if (m[3]) nodes.push({ name: 'code', children: [{ type: 'text', text: m[3] }] })
    else nodes.push({ name: 'a', attrs: { href: m[5] }, children: [{ type: 'text', text: m[4] }] })
    last = m.index + m[0].length
  }
  if (last < text.length) nodes.push({ type: 'text', text: text.slice(last) })
  return nodes
}
