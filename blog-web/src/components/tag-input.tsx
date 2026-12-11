// 【组件】标签输入：输入后回车/逗号添加，点 × 删除，最多 max 个（文章 3 / TIL 2）。
// 用在：写作台底部栏。受控组件——tags 和 onChange 都由父级管。
import { useState, type KeyboardEvent } from 'react'
import { tagClass } from '@/lib/tag-colors'

interface TagInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
  max: number
}

export default function TagInput({ tags, onChange, max }: TagInputProps) {
  const [draft, setDraft] = useState('')

  const add = () => {
    const name = draft.trim().replace(/^#/, '')
    if (name && tags.length < max && !tags.includes(name)) {
      onChange([...tags, name])
    }
    setDraft('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 回车 / 逗号 / 中文逗号 都能提交，但先拦掉默认行为（避免表单提交）
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault()
      add()
    }
    // 退格删最后一个：输入框空的时候按退格 = 删标签
    if (e.key === 'Backspace' && !draft && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${tagClass(tag)}`}
        >
          {tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            className="cursor-pointer border-none bg-transparent p-0 text-[13px] leading-none opacity-60 hover:opacity-100"
          >
            ×
          </button>
        </span>
      ))}
      {tags.length < max && (
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={add}
          placeholder={tags.length === 0 ? `标签（≤${max}）` : ''}
          className="w-[92px] bg-transparent font-mono text-[11px] text-foreground outline-none placeholder:text-muted-foreground"
        />
      )}
    </div>
  )
}
