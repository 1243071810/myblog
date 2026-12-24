// 【组件】Markdown 正文渲染器：标题锚点、行内代码、表格、终端式代码块（行号+copy+语法高亮）、:::tip|warn|bug 提示块。用在：文章详情页。
import { useState } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import rehypeSlug from 'rehype-slug'

interface HastNode {
  type: string
  value?: string
  tagName?: string
  properties?: { className?: string[] }
  children?: HastNode[]
}

function hastText(node: HastNode | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.value ?? ''
  return (node.children ?? []).map(hastText).join('')
}

function CodeBlock({ node, children, ...props }: React.ComponentProps<'pre'> & { node?: HastNode }) {
  const [copied, setCopied] = useState(false)

  const codeNode = node?.children?.find((c) => c.tagName === 'code')
  const lang = codeNode?.properties?.className
    ?.find((c) => c.startsWith('language-'))
    ?.replace('language-', '')
  const raw = hastText(codeNode).replace(/\n$/, '')
  const lineCount = raw.split('\n').length

  const copy = () => {
    navigator.clipboard.writeText(raw).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="my-[22px] overflow-hidden rounded-md border border-line bg-card">
      <div className="flex items-center justify-between border-b border-line bg-card2 px-3.5 py-2 font-mono text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
          <i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
          <i className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
          {lang && (
            <span className="ml-2 rounded border border-line px-1.5">{lang}</span>
          )}
        </div>
        <button
          type="button"
          onClick={copy}
          className={`cursor-pointer rounded-md border px-2.5 py-0.5 transition-colors ${
            copied ? 'border-green text-green' : 'border-line text-muted-foreground hover:text-foreground'
          }`}
        >
          {copied ? '✓ copied' : 'copy'}
        </button>
      </div>
      <div className="flex overflow-x-auto">
        <div className="select-none border-r border-line py-4 text-right font-mono text-[13.5px] leading-[1.7] text-muted-foreground/60">
          {Array.from({ length: lineCount }, (_, i) => (
            <span key={i} className="block px-2.5">
              {i + 1}
            </span>
          ))}
        </div>
        <pre className="flex-1 p-4 font-mono text-[13.5px] leading-[1.7]" {...props}>
          {children}
        </pre>
      </div>
    </div>
  )
}

// 提示块：正文里用 :::tip / :::warn / :::bug 包住一段 Markdown；:::card 是选题卡导语（同详情页 agent_lead 紫卡样式）
const CALLOUTS: Record<string, { label: string; cls: string }> = {
  tip: {
    label: '💡 TIP',
    cls: 'border-green/45 bg-green/8 text-green',
  },
  warn: {
    label: '⚠ WARNING',
    cls: 'border-yellow/45 bg-yellow/8 text-yellow',
  },
  bug: {
    label: '🐞 BUG',
    cls: 'border-pink/45 bg-pink/8 text-pink',
  },
}

const mdComponents: Components = {
  pre: (props) => <CodeBlock {...(props as React.ComponentProps<'pre'> & { node?: HastNode })} />,
  table: ({ children }) => (
    <div className="my-5 overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[520px] border-collapse text-[14.5px]">{children}</table>
    </div>
  ),
  h2: ({ id, children }) => (
    <h2 id={id}>
      <a className="anchor" href={`#${id}`}>
        #
      </a>
      {children}
    </h2>
  ),
  h3: ({ id, children }) => (
    <h3 id={id}>
      <a className="anchor" href={`#${id}`}>
        #
      </a>
      {children}
    </h3>
  ),
}

interface Part {
  kind: 'md' | 'callout'
  type?: string
  body: string
}

function splitCallouts(markdown: string): Part[] {
  const parts: Part[] = []
  const re = /^:::\s*(tip|warn|bug|card)\s*\n([\s\S]*?)\n:::\s*$/gm
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(markdown))) {
    if (m.index > last) parts.push({ kind: 'md', body: markdown.slice(last, m.index) })
    parts.push({ kind: 'callout', type: m[1], body: m[2] })
    last = m.index + m[0].length
  }
  if (last < markdown.length) parts.push({ kind: 'md', body: markdown.slice(last) })
  return parts
}

export default function MarkdownView({ content }: { content: string }) {
  const parts = splitCallouts(content)

  return (
    <article className="article">
      {parts.map((part, i) => {
        if (part.kind === 'md') {
          return (
            <ReactMarkdown
              key={i}
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight, rehypeSlug]}
              components={mdComponents}
            >
              {part.body}
            </ReactMarkdown>
          )
        }
        if (part.type === 'card') {
          // 选题卡导语：和 post-detail 的 agent_lead 同款紫卡（angle 加粗 + 橙/绿标签 + 写给行）
          const lines = part.body
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
          return (
            <div key={i} className="mb-6 rounded-xl border-l-[3px] border-purple bg-purple/8 px-4 py-3.5">
              {lines.map((line, j) => {
                const m = line.match(/^(用在哪|读完能|写给)：([\s\S]*)$/)
                if (m) {
                  if (m[1] === '写给') {
                    return (
                      <p key={j} className="mt-2 font-mono text-[11px] text-muted-foreground">
                        写给：{m[2]}
                      </p>
                    )
                  }
                  return (
                    <p
                      key={j}
                      className={`${m[1] === '读完能' ? 'mt-1' : 'mt-2'} text-[13px] leading-[1.85] text-muted-foreground`}
                    >
                      <span className={`font-mono text-[11px] ${m[1] === '用在哪' ? 'text-orange' : 'text-green'}`}>
                        {m[1]}：
                      </span>
                      {m[2]}
                    </p>
                  )
                }
                return (
                  <p
                    key={j}
                    className={
                      j === 0
                        ? 'text-[14.5px] font-semibold leading-relaxed text-foreground'
                        : 'mt-2 text-[13px] leading-[1.85] text-muted-foreground'
                    }
                  >
                    {line}
                  </p>
                )
              })}
            </div>
          )
        }
        const style = CALLOUTS[part.type ?? 'tip']
        return (
          <div key={i} className={`my-[22px] rounded-md border p-3.5 px-[18px] text-[15px] [&_p]:my-1 ${style.cls}`}>
            <div className="mb-1 font-mono text-[13px] font-bold">{style.label}</div>
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug]} components={mdComponents}>
              {part.body}
            </ReactMarkdown>
          </div>
        )
      })}
    </article>
  )
}
