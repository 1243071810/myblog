// 【页面】写作台：Markdown 编辑 + 实时预览（防抖）+ 快捷工具条 + 发布/存草稿；带 /write/:id 编辑模式。用在：路由 /write、/write/:id（登录后）
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPost, updatePost } from '@/api/posts'
import { usePost } from '@/hooks/use-posts'
import MarkdownView from '@/components/markdown-view'
import { errText, useToast } from '@/contexts/toast'
import { site } from '@/config/site'

const TOOLS: Array<{ title: string; label: string; before: string; after: string; ph: string }> = [
  { title: '加粗', label: 'B', before: '**', after: '**', ph: '加粗文字' },
  { title: '斜体', label: 'I', before: '*', after: '*', ph: '斜体文字' },
  { title: '标题', label: 'H', before: '\n## ', after: '\n', ph: '小节标题' },
  { title: '引用', label: '❯', before: '\n> ', after: '\n', ph: '引文' },
  { title: '代码', label: '{ }', before: '\n```js\n', after: '\n```\n', ph: '// 代码' },
  { title: '图片', label: 'img', before: '![', after: '](https://)', ph: '图片说明' },
  { title: '列表', label: '≡', before: '\n- ', after: '\n', ph: '列表项' },
  { title: '链接', label: '⌘', before: '[', after: '](https://)', ph: '链接文字' },
]

export default function Write() {
  const { id } = useParams()
  const postId = Number(id)
  const isEdit = Number.isFinite(postId) && postId > 0

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [preview, setPreview] = useState('')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const navigate = useNavigate()
  const { show } = useToast()

  const { data: postData, isPending: loadingPost } = usePost(isEdit ? postId : 0)

  // 编辑模式：载入旧文回填
  useEffect(() => {
    if (postData) {
      setTitle(postData.title)
      setContent(postData.content)
    }
  }, [postData])

  // 实时预览：300ms 防抖，避免每敲一个字都渲染
  useEffect(() => {
    const id2 = setTimeout(() => setPreview(content), 300)
    return () => clearTimeout(id2)
  }, [content])

  const wrap = (before: string, after: string, ph: string) => {
    const ta = taRef.current
    if (!ta) return
    const s = ta.selectionStart
    const e = ta.selectionEnd
    const txt = ta.value.slice(s, e) || ph
    ta.setRangeText(before + txt + after, s, e, 'select')
    setContent(ta.value)
    ta.focus()
  }

  const save = async (status: 'draft' | 'published') => {
    if (!title.trim() || !content.trim()) {
      setError('标题和正文不能为空')
      return
    }
    setPending(true)
    setError('')
    try {
      const input = { title: title.trim(), content, status }
      if (isEdit) {
        await updatePost(postId, input)
        if (status === 'published') {
          navigate(`/posts/${postId}`)
          return
        }
      } else {
        const { id: newId } = await createPost(input)
        if (status === 'published') {
          navigate(`/posts/${newId}`)
          return
        }
      }
      setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }))
      show('已存草稿', 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
      show(errText(err), 'error')
    } finally {
      setPending(false)
    }
  }

  const publishedSaved = postData?.status === 'published'

  return (
    <div className="flex h-screen flex-col">
      {/* 顶栏 */}
      <div className="flex items-center gap-4 border-b border-line bg-card px-5 py-3">
        <Link to="/" className="shrink-0 font-mono text-[15px] font-bold">
          <span className="text-green">~/</span>
          {site.name}
        </Link>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="输入文章标题…"
          className="min-w-0 flex-1 bg-transparent text-[19px] font-bold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground"
        />
        <span className="shrink-0 rounded-full border border-green/45 bg-green/10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-green">
          ●{' '}
          {savedAt
            ? `draft saved ${savedAt}`
            : isEdit
              ? publishedSaved
                ? 'editing · published'
                : 'editing · draft'
              : 'new draft'}
        </span>
        {(!isEdit || !publishedSaved) && (
          <button
            type="button"
            disabled={pending}
            onClick={() => save('draft')}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-line bg-card px-3.5 py-2 font-mono text-xs transition-[filter] hover:brightness-110 disabled:opacity-60"
          >
            存草稿
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => save('published')}
          className="shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-green bg-green px-3.5 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-60"
        >
          {pending ? '…' : isEdit && publishedSaved ? '保存修改' : '$ publish'}
        </button>
      </div>

      {/* 双栏：编辑 / 预览 */}
      <div className="grid min-h-0 flex-1 grid-cols-1 min-[880px]:grid-cols-2">
        <div className="flex min-h-0 flex-col border-line min-[880px]:border-r">
          <div className="flex items-center justify-between border-b border-line bg-card2 px-3.5 py-2 font-mono text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
              <span className="ml-2">draft.md</span>
            </div>
            <span>markdown</span>
          </div>
          <textarea
            ref={taRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
            placeholder="用 Markdown 开始写…（支持 :::tip / :::warn / :::bug 提示块）"
            className="min-h-0 flex-1 resize-none bg-background p-5 font-mono text-[13.5px] leading-[1.9] text-foreground outline-none"
            style={{
              backgroundImage: 'radial-gradient(var(--line) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
        </div>

        <div className="hidden min-h-0 flex-col min-[880px]:flex">
          <div className="flex items-center justify-between border-b border-line bg-card2 px-3.5 py-2 font-mono text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
              <span className="ml-2">preview</span>
            </div>
            <span className="flex items-center gap-1.5 text-green">
              <i className="h-[7px] w-[7px] rounded-full bg-green shadow-[0_0_8px_var(--green)]" />
              live preview
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-background px-7 py-5">
            {preview.trim() ? (
              <MarkdownView content={preview} />
            ) : (
              <p className="font-mono text-sm text-muted-foreground">在左侧输入内容，这里实时预览。</p>
            )}
          </div>
        </div>
      </div>

      {/* 底栏 */}
      <div className="flex h-[52px] items-center gap-4 border-t border-line bg-card px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
        <div className="flex overflow-hidden rounded-md border border-line">
          {TOOLS.map((t) => (
            <button
              key={t.title}
              type="button"
              title={t.title}
              onClick={() => wrap(t.before, t.after, t.ph)}
              className="h-8 w-[34px] cursor-pointer border-r border-line bg-card text-xs last:border-r-0 hover:bg-blue hover:text-white"
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="normal-case tracking-normal">
          {isEdit && loadingPost
            ? '载入旧文…'
            : `${content.length} 字 · 约 ${Math.max(1, Math.ceil(content.length / 400))} 分钟${savedAt ? ` · auto-saved ${savedAt}` : ''}`}
        </span>
        {error && <span className="normal-case tracking-normal text-pink">ERR · {error}</span>}
      </div>
    </div>
  )
}
