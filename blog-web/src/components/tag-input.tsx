// 【组件】标签输入（设计稿 .tchip 胶囊样式）：已有标签渲染成可点选的胶囊，新标签用末尾小输入框回车添加。
// 文章最多 3 个 / TIL 最多 2 个。用在：写作台分类条。
import { useState, type KeyboardEvent } from 'react'

interface TagInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
  max: number
  /** 已有标签（一般来自 GET /api/tags），渲染成可点选的胶囊 */
  suggestions?: string[]
}

export default function TagInput({ tags, onChange, max, suggestions = [] }: TagInputProps) {
  const [draft, setDraft] = useState('')

  // 展示顺序：已选的排前面，其余建议跟在后面；去掉重复
  const shown = [...tags, ...suggestions.filter((s) => !tags.includes(s))]

  const toggle = (name: string) => {
    if (tags.includes(name)) {
      onChange(tags.filter((t) => t !== name))
    } else if (tags.length < max) {
      onChange([...tags, name])
    }
  }

  const add = () => {
    const name = draft.trim().replace(/^#/, '')
    if (name && tags.length < max && !tags.includes(name)) {
      onChange([...tags, name])
    }
    setDraft('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault()
      add()
    }
  }

  return (
    <>
      {shown.map((name) => {
        const on = tags.includes(name)
        return (
          <button
            key={name}
            type="button"
            onClick={() => toggle(name)}
            className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
              on
                ? 'border-purple bg-purple/12 text-purple'
                : 'border-line bg-transparent text-muted-foreground hover:border-purple hover:text-purple'
            }`}
          >
            #{name}
          </button>
        )
      })}
      {tags.length < max && (
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={add}
          placeholder="+ 新标签"
          className="w-[72px] rounded-full border border-dashed border-line bg-transparent px-2.5 py-0.5 font-mono text-[11px] text-foreground outline-none placeholder:text-muted-foreground focus:border-purple"
        />
      )}
    </>
  )
}
