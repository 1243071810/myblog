// 【页面】文章详情：进度条 + 文章头 + Markdown 正文（rich-text）+ 读完可以问 + 底部操作栏（赞/藏/问AI）。
// 对照设计稿 miniapp/detail.html。用在：首页/搜索点文章进入（navigateTo，带 ?id=）
import { useState } from 'react'
import Taro, { useLoad, usePageScroll, useShareAppMessage } from '@tarojs/taro'
import { View, Text, RichText, Input } from '@tarojs/components'
import { fetchPost } from '../../api/posts'
import type { Post } from '../../api/types'
import { parseMarkdown, inlineNodes } from '../../lib/markdown'
import './index.css'

export default function Detail() {
  const [id, setId] = useState(0)
  const [post, setPost] = useState<Post | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [errMsg, setErrMsg] = useState('')
  const [progress, setProgress] = useState(0)
  const [liked, setLiked] = useState(false)
  const [starred, setStarred] = useState(false)
  const [askText, setAskText] = useState('')

  useLoad((options) => {
    const pid = Number(options?.id ?? 0)
    setId(pid)
    fetchPost(pid)
      .then((p) => {
        setPost(p)
        setState('ok')
        Taro.setNavigationBarTitle({ title: p.title.slice(0, 12) })
      })
      .catch((e) => {
        setErrMsg((e as Error)?.message || '文章加载失败')
        setState('error')
      })
  })

  // 顶部阅读进度条（对照设计稿 #progress）
  usePageScroll((e) => {
    // scrollHeight 运行时有、类型没声明
    const h = ((e as { scrollHeight?: number }).scrollHeight || 1) - (Taro.getSystemInfoSync().windowHeight || 1)
    setProgress(h > 0 ? Math.min(100, Math.round((e.scrollTop / h) * 100)) : 0)
  })

  useShareAppMessage(() => ({ title: post?.title ?? "xxx's notes", path: `/pages/detail/index?id=${id}` }))

  const ask = () => {
    if (!askText.trim()) return
    // 简化：把问题带到 AI 问答页（阶段⑤ ask 页接入流式后承接）
    Taro.navigateTo({ url: `/pages/ask/index?q=${encodeURIComponent(askText.trim())}` })
  }

  return (
    <View className="page">
      {/* 阅读进度条 */}
      <View className="progress" style={{ width: `${progress}%` }} />

      {state === 'loading' && (
        <View className="state-box">
          <Text className="state-txt">loading…</Text>
        </View>
      )}
      {state === 'error' && (
        <View className="state-box">
          <Text className="state-txt err">加载失败：{errMsg}</Text>
          <Text className="retry" onClick={() => Taro.navigateBack()}>← 返回</Text>
        </View>
      )}

      {post && (
        <View>
          {/* 文章头 */}
          <View className="head">
            <Text className="title">{post.title}</Text>
            <View className="meta">
              <Text>{post.created_at.slice(0, 10)}</Text>
              {post.reading_minutes != null && <Text>⏱ {post.reading_minutes} min</Text>}
              {post.category && <Text className="cat">📁 {post.category}</Text>}
            </View>
            {post.tags.length > 0 && (
              <View className="tags">
                {post.tags.map((t) => (
                  <Text key={t} className="tag">{t}</Text>
                ))}
              </View>
            )}
          </View>

          {/* Markdown 正文 → rich-text */}
          <View className="article">
            {parseMarkdown(post.content).map((b, i) => {
              if (b.type === 'pre') {
                return (
                  <View key={i} className="code-block">
                    {b.text ? <Text className="code-lang">{b.text}</Text> : null}
                    <Text className="code-txt">{b.code}</Text>
                  </View>
                )
              }
              if (b.type === 'h2') return <View key={i} className="h2"><RichText nodes={inlineNodes(b.text ?? '')} /></View>
              if (b.type === 'h3') return <View key={i} className="h3"><RichText nodes={inlineNodes(b.text ?? '')} /></View>
              if (b.type === 'li') return <View key={i} className="li"><Text className="li-dot">▸ </Text><RichText nodes={inlineNodes(b.text ?? '')} /></View>
              return <View key={i} className="p"><RichText nodes={inlineNodes(b.text ?? '')} /></View>
            })}
          </View>

          {/* 读完可以问 */}
          <View className="ask-box">
            <Text className="ask-title">✦ 读完可以问</Text>
            <View className="ask-row">
              <Input
                className="ask-input"
                value={askText}
                placeholder="问问 AI 这篇文章的要点…"
                placeholderClass="ph"
                confirmType="send"
                onInput={(e) => setAskText(e.detail.value)}
                onConfirm={ask}
              />
              <Text className="ask-btn" onClick={ask}>问 AI</Text>
            </View>
          </View>

          {/* 底部操作栏 */}
          <View className="action-bar">
            <Text className={`act ${liked ? 'on' : ''}`} onClick={() => setLiked(!liked)}>
              {liked ? '♥' : '♡'}
            </Text>
            <Text className={`act ${starred ? 'on' : ''}`} onClick={() => setStarred(!starred)}>
              {starred ? '★' : '☆'}
            </Text>
            <Text className="act" onClick={() => Taro.navigateTo({ url: `/pages/ask/index?q=${encodeURIComponent(post.title)}` })}>💬</Text>
            <Text className="act" onClick={() => Taro.showToast({ title: '点右上角可分享', icon: 'none' })}>↗</Text>
          </View>
        </View>
      )}
    </View>
  )
}
