// 【页面】发布（tab write）：长文 / TIL 双模式表单（对照设计稿 miniapp/publish.html）。
// 长文：分类 + 标签≤3 + 发布状态；TIL：标签≤2 + 建议 280 字。登录后才能发（token 在「我的」登录）。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input, Textarea, Switch } from '@tarojs/components'
import MdBody from '../components/md-body'
import AgentLead, { type LeadTopic } from '../components/agent-lead'
import { createPost, fetchPost, updatePost } from '../api/posts'
import { createTil, fetchTil, updateTil } from '../api/tils'
import { fetchTags } from '../api/tags'
import { currentUser } from '../api/auth'
import { getLlmConfig, llmDraftStream } from '../api/llm'
import './publish.css'

const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering']

export default function Publish() {
  const [mode, setMode] = useState<'post' | 'til'>('post')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [preview, setPreview] = useState(false) // 正文编辑/预览切换（MdBody 渲染）
  const [lead, setLead] = useState<LeadTopic | null>(null) // Agent 稿的选题卡导语（库字段，编辑时载入）
  const [category, setCategory] = useState<string | null>(null)
  const [tagText, setTagText] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [publishNow, setPublishNow] = useState(true)
  const [busy, setBusy] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  // 已有标签（GET /api/tags）渲染成可点选胶囊，和 web 写作台同款
  const [allTags, setAllTags] = useState<string[]>([])
  // 编辑模式：管理页点「改」→ Taro.eventCenter 投递 edit-request（发布视图常驻壳内，事件直达）
  const [edit, setEdit] = useState<{ mode: 'post' | 'til'; id: number } | null>(null)

  const isTil = mode === 'til'
  const maxTags = isTil ? 2 : 3

  useEffect(() => {
    fetchTags()
      .then((d) => setAllTags(d.list.map((t) => t.name)))
      .catch(() => {})
  }, [])

  // 编辑请求：拉详情填进表单（草稿仅作者可见，token 由 client 自动带）
  useEffect(() => {
    const onEdit = async (e: { mode: 'post' | 'til'; id: number }) => {
      setEdit(e)
      setMode(e.mode)
      try {
        if (e.mode === 'post') {
          const p = await fetchPost(e.id)
          setTitle(p.title)
          setContent(p.content)
          setCategory(p.category)
          setTags(p.tags ?? [])
          setPublishNow(p.status !== 'draft')
          setLead(p.agent_topic ?? null)
        } else {
          const t = await fetchTil(e.id)
          setTitle(t.title)
          setContent(t.content)
          setTags(t.tags ?? [])
          setLead(null)
        }
        Taro.showToast({ title: '已载入，可修改', icon: 'none' })
      } catch (err) {
        Taro.showToast({ title: (err as Error)?.message || '载入失败', icon: 'none' })
        setEdit(null)
      }
    }
    Taro.eventCenter.on('edit-request', onEdit)
    return () => Taro.eventCenter.off('edit-request', onEdit)
  }, [])

  // 手动切模式 = 放弃当前编辑
  const switchMode = (m: 'post' | 'til') => {
    if (m !== mode) {
      setMode(m)
      setEdit(null)
    }
  }

  const cancelEdit = () => {
    setEdit(null)
    setTitle('')
    setContent('')
    setCategory(null)
    setTags([])
    setTagText('')
    Taro.showToast({ title: '已退出编辑', icon: 'none' })
  }

  const toggleTag = (t: string) => {
    if (tags.includes(t)) setTags(tags.filter((x) => x !== t))
    else if (tags.length < maxTags) setTags([...tags, t])
  }

  const addTag = () => {
    const t = tagText.trim().replace(/^#/, '')
    if (t && !tags.includes(t) && tags.length < maxTags) setTags([...tags, t])
    setTagText('')
  }

  // AI 起草（流式打字机）：标题+正文当提示词；标题一出即填，正文逐字流入替换提示词
  const aiDraft = async () => {
    const cfg = getLlmConfig()
    if (!cfg) {
      Taro.showModal({
        title: '需要 API Key',
        content: '配置自己的 API Key 后才能 AI 起草（直连模型，不经过服务器）',
        confirmText: '去设置',
        success: (r) => {
          if (r.confirm) Taro.navigateTo({ url: '/pages/settings/index' })
        },
      })
      return
    }
    const hint = `${title}\n${content}`.trim()
    if (!hint) {
      Taro.showToast({ title: '先写两句你想记什么，AI 才有提示词', icon: 'none' })
      return
    }
    setAiBusy(true)
    let started = false // 正文首段到了才替换提示词（失败时提示词还在）
    try {
      await llmDraftStream(cfg, mode, hint, {
        onTitle: (t) => setTitle(t),
        onTags: (ts) => setTags(ts.slice(0, isTil ? 2 : 3)),
        onContent: (d) => {
          if (!started) {
            started = true
            setContent(d)
          } else {
            setContent((c) => c + d)
          }
        },
      })
      Taro.showToast({ title: '草稿已生成，继续编辑即可', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '生成失败', icon: 'none' })
    } finally {
      setAiBusy(false)
    }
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
      if (edit) {
        // 编辑保存：PUT（字段没传就沿用旧值）
        if (edit.mode === 'til') {
          await updateTil(edit.id, { title: title.trim(), content, tags })
        } else {
          await updatePost(edit.id, {
            title: title.trim(),
            content,
            category,
            tags,
            status: publishNow ? 'published' : 'draft',
          })
        }
        setEdit(null)
        Taro.showToast({ title: '已保存修改', icon: 'success' })
      } else if (isTil) {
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
      Taro.showToast({ title: (e as Error)?.message || (edit ? '保存失败' : '发布失败'), icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="page">
      {/* 模式切换 */}
      <View className="chips-row">
        <Text className={`chip ${!isTil ? 'on' : ''}`} onClick={() => switchMode('post')}>📝 长文</Text>
        <Text className={`chip ${isTil ? 'on' : ''}`} onClick={() => switchMode('til')}>⚡ TIL 短笔记</Text>
        {isTil && <Text className="chip dashed">建议 280 字内</Text>}
      </View>

      {/* 编辑模式横幅：从管理页点「改」进来时显示 */}
      {edit && (
        <View className="edit-banner">
          <Text className="eb-txt">✎ 正在编辑{edit.mode === 'til' ? ' TIL' : '文章'} #{edit.id}</Text>
          <Text className="eb-cancel" onClick={cancelEdit}>取消</Text>
        </View>
      )}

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

        {/* Agent 稿的选题卡导语（库字段不在正文里）——编辑时显示，和详情页同款紫卡 */}
        {lead && <AgentLead topic={lead} />}

        <View className="field">
          <View className="label-row">
            <Text className="label">content · markdown</Text>
            <Text className="preview-toggle" onClick={() => setPreview((v) => !v)}>
              {preview ? '✎ 继续编辑' : '👁 预览'}
            </Text>
            <Text
              className={`ai-draft ${aiBusy ? 'busy' : ''}`}
              onClick={() => !aiBusy && aiDraft()}
            >
              {aiBusy ? '✦ 起草中…' : '✦ AI 起草'}
            </Text>
          </View>
          {preview ? (
            <View className="md-preview">
              <MdBody content={content || '（空）'} />
            </View>
          ) : (
          <Textarea
            className="textarea"
            value={content}
            placeholder="用 Markdown 开始写…"
            placeholderClass="ph"
            maxlength={-1}
            onInput={(e) => setContent(e.detail.value)}
          />
          )}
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
      </View>

      {/* 底部固定操作栏：发布状态 + 发布/保存按钮 */}
      <View className="bottom-bar">
        {!isTil && (
          <View className="bar-status">
            <Text className="bar-label">{publishNow ? '立即发布' : '存为草稿'}</Text>
            <Switch checked={publishNow} onChange={(e) => setPublishNow(!!e.detail.value)} color="#3fb950" />
          </View>
        )}
        <View className={`cta ${busy ? 'busy' : ''}`} onClick={() => !busy && submit()}>
          <Text>{busy ? '…' : edit ? '$ save changes' : isTil ? '$ write til' : publishNow ? '$ publish' : '$ save draft'}</Text>
        </View>
      </View>
    </View>
  )
}
