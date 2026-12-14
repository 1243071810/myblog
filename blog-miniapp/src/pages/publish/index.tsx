// 【页面】发布（tab write）：长文 / TIL 双模式表单（对照设计稿 miniapp/publish.html）。
// 长文：分类 + 标签≤3 + 发布状态；TIL：标签≤2 + 建议 280 字。登录后才能发（token 在「我的」登录）。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input, Textarea, Switch } from '@tarojs/components'
import { createPost } from '../../api/posts'
import { createTil } from '../../api/tils'
import { fetchTags } from '../../api/tags'
import { currentUser } from '../../api/auth'
import { useTheme } from '../../lib/theme'
import './index.css'

const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering']

export default function Publish() {
  const theme = useTheme()
  const [mode, setMode] = useState<'post' | 'til'>('post')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [tagText, setTagText] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [publishNow, setPublishNow] = useState(true)
  const [busy, setBusy] = useState(false)
  // 已有标签（GET /api/tags）渲染成可点选胶囊，和 web 写作台同款
  const [allTags, setAllTags] = useState<string[]>([])

  const isTil = mode === 'til'
  const maxTags = isTil ? 2 : 3

  useEffect(() => {
    fetchTags()
      .then((d) => setAllTags(d.list.map((t) => t.name)))
      .catch(() => {})
  }, [])

  const toggleTag = (t: string) => {
    if (tags.includes(t)) setTags(tags.filter((x) => x !== t))
    else if (tags.length < maxTags) setTags([...tags, t])
  }

  const addTag = () => {
    const t = tagText.trim().replace(/^#/, '')
    if (t && !tags.includes(t) && tags.length < maxTags) setTags([...tags, t])
    setTagText('')
  }

  const submit = async () => {
    if (!currentUser()) {
      Taro.showToast({ title: '请先在「我的」登录', icon: 'none' })
      return
    }
    if (!title.trim() || !content.trim()) {
      Taro.showToast({ title: '标题和正文不能为空', icon: 'none' })
      return
    }
    setBusy(true)
    try {
      if (isTil) {
        await createTil({ title: title.trim(), content, tags })
        Taro.showToast({ title: 'TIL 已发布', icon: 'success' })
      } else {
        await createPost({
          title: title.trim(),
          content,
          category,
          tags,
          status: publishNow ? 'published' : 'draft',
        })
        Taro.showToast({ title: publishNow ? '已发布' : '已存草稿', icon: 'success' })
      }
      setTitle('')
      setContent('')
      setCategory(null)
      setTags([])
      setTagText('')
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '发布失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className={`page ${theme}`}>
      {/* 模式切换 */}
      <View className="chips-row">
        <Text className={`chip ${!isTil ? 'on' : ''}`} onClick={() => setMode('post')}>📝 长文</Text>
        <Text className={`chip ${isTil ? 'on' : ''}`} onClick={() => setMode('til')}>⚡ TIL 短笔记</Text>
        {isTil && <Text className="chip dashed">建议 280 字内</Text>}
      </View>

      <View className="form">
        <View className="field">
          <Text className="label">title · {isTil ? '一句话标题（≤60 字）' : '标题'}</Text>
          <Input
            className="input"
            value={title}
            maxlength={isTil ? 60 : -1}
            placeholder="输入标题…"
            placeholderClass="ph"
            onInput={(e) => setTitle(e.detail.value)}
          />
        </View>

        <View className="field">
          <Text className="label">content · markdown</Text>
          <Textarea
            className="textarea"
            value={content}
            placeholder="用 Markdown 开始写…"
            placeholderClass="ph"
            maxlength={-1}
            onInput={(e) => setContent(e.detail.value)}
          />
        </View>

        {/* 分类（仅长文） */}
        {!isTil && (
          <View className="field">
            <Text className="label">category · 分类（筛选与归档）</Text>
            <View className="chips-row pad0">
              {CATEGORIES.map((c) => (
                <Text key={c} className={`chip ${category === c ? 'on blue' : ''}`} onClick={() => setCategory(category === c ? null : c)}>
                  {c}
                </Text>
              ))}
            </View>
          </View>
        )}

        {/* 标签：已有标签点选（胶囊）+ 新标签输入 */}
        <View className="field">
          <Text className="label">tags · 标签（≤{maxTags}，点选或输入）</Text>
          <View className="chips-row pad0">
            {[...tags, ...allTags.filter((t) => !tags.includes(t))].map((t) => (
              <Text key={t} className={`chip ${tags.includes(t) ? 'on' : ''}`} onClick={() => toggleTag(t)}>
                #{t}{tags.includes(t) ? ' ×' : ''}
              </Text>
            ))}
            {tags.length < maxTags && (
              <View className="tag-add">
                <Input
                  className="mini-input"
                  value={tagText}
                  placeholder="+ 新标签"
                  placeholderClass="ph"
                  onInput={(e) => setTagText(e.detail.value)}
                  onConfirm={addTag}
                />
              </View>
            )}
          </View>
        </View>

        {/* 发布状态（仅长文） */}
        {!isTil && (
          <View className="field row">
            <View>
              <Text className="label">status · 发布状态</Text>
              <Text className="status-txt">{publishNow ? '立即发布' : '存为草稿'}</Text>
            </View>
            <Switch checked={publishNow} onChange={(e) => setPublishNow(!!e.detail.value)} color="#3fb950" />
          </View>
        )}
      </View>

      {/* 发布按钮 */}
      <View className={`cta ${busy ? 'busy' : ''}`} onClick={() => !busy && submit()}>
        <Text>{busy ? '…' : isTil ? '$ write til' : publishNow ? '$ publish' : '$ save draft'}</Text>
      </View>
    </View>
  )
}
