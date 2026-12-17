// 【组件】TIL 全文弹层：首页 TIL 迷你卡点击弹出（对照"要么弹完整的"方案）。
// TIL 是轻量体裁（一两句话 + 一段代码），弹层零跳转看完即关；Markdown 正文完整渲（含代码块）。
// 只赞不藏：底部一个点赞按钮，没有收藏。
import Taro from '@tarojs/taro'
import { useEffect, useState } from 'react'
import { View, Text } from '@tarojs/components'
import type { Til } from '../api/types'
import { toggleTilLike } from '../api/tils'
import { currentUser } from '../api/auth'
import MdBody from './md-body'
import './til-viewer.css'

export default function TilViewer({
  til,
  onClose,
  onLike,
}: {
  til: Til | null
  onClose: () => void
  onLike?: (id: number, liked: boolean, likes: number) => void
}) {
  const [likes, setLikes] = useState(til?.likes ?? 0)
  const [liked, setLiked] = useState(til?.liked ?? false)
  const [busy, setBusy] = useState(false)

  // 换了一条 TIL 就重置点赞态（否则会把上一条的状态带过来）
  useEffect(() => {
    setLikes(til?.likes ?? 0)
    setLiked(til?.liked ?? false)
  }, [til?.id, til?.likes, til?.liked])

  if (!til) return null

  const doLike = async () => {
    if (!currentUser()) {
      Taro.showToast({ title: '请先登录再点赞', icon: 'none' })
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const r = await toggleTilLike(til.id)
      setLiked(!!r.liked)
      setLikes(r.likes)
      onLike?.(til.id, !!r.liked, r.likes)
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '操作失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="til-mask" onClick={onClose}>
      <View className="til-panel" onClick={(e) => e.stopPropagation()}>
        <View className="til-head">
          <Text className="til-date">⚡ {til.created_at.slice(0, 10)} · @{til.author}</Text>
          <Text className="til-close" onClick={(e) => { e.stopPropagation?.(); onClose() }}>✕</Text>
        </View>
        <Text className="til-title">{til.title}</Text>
        {til.tags.length > 0 && (
          <View className="til-tags">
            {til.tags.map((t) => (
              <Text key={t} className="til-tag">#{t}</Text>
            ))}
          </View>
        )}
        {/* 正文：和详情页同一套 Markdown 渲染 */}
        <MdBody content={til.content} />
        {til.source_url && (
          <Text
            className="til-src"
            onClick={() => {
              Taro.setClipboardData({ data: til.source_url as string })
              Taro.showToast({ title: '来源链接已复制', icon: 'none' })
            }}
          >
            🔗 来源：{til.source_url}（点击复制）
          </Text>
        )}
        <View className={`til-like ${liked ? 'on' : ''}`} onClick={(e) => { e.stopPropagation?.(); doLike() }}>
          <Text className="til-like-icon">{liked ? '♥' : '♡'}</Text>
          <Text className="til-like-txt">{likes > 0 ? `${likes} 赞` : '点赞'}</Text>
        </View>
      </View>
    </View>
  )
}
