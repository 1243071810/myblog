// 【页面】问问这个博客（对照设计稿 miniapp/ask.html）：流式打字机回答 + 引用来源 + 推荐问题。
// 流式用 enableChunked 按字节收 SSE（见 api/ai.ts）；带 ?q= 进来会自动问那句。
import { useEffect, useRef, useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Input, ScrollView } from '@tarojs/components'
import { askStream } from '../../api/ai'
import { fetchTil } from '../../api/tils'
import { getLlmConfig } from '../../api/llm'
import { currentUser } from '../../api/auth'
import LlmSettings from '../../components/llm-settings'
import TilViewer from '../../components/til-viewer'
import type { AiSource, Til } from '../../api/types'
import { useTheme } from '../../lib/theme'
import NavBar from '../../components/nav-bar'
import './index.css'

interface Msg {
  role: 'user' | 'ai'
  text: string
  sources?: AiSource[]
  streaming?: boolean
  error?: boolean
}

const SUGGEST = [
  '这个博客最近在写什么？',
  'Express 5 的异步错误怎么处理的？',
  'JWT 存在哪里比较安全？',
]

export default function Ask() {
  const theme = useTheme()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [settingsVisible, setSettingsVisible] = useState(false)
  const [openTil, setOpenTil] = useState<Til | null>(null)
  const abortRef = useRef<null | (() => void)>(null)
  // 从文章详情带过来的 post_id：RAG 会把该文当核心资料
  const postIdRef = useRef<number | undefined>(undefined)

  useLoad((options) => {
    postIdRef.current = options?.post_id ? Number(options.post_id) : undefined
    const q = decodeURIComponent(options?.q ?? '')
    if (q) setTimeout(() => ask(q), 200)
  })

  // 页面卸载中断流
  useEffect(() => () => abortRef.current?.(), [])

  const ask = (question: string) => {
    const q = question.trim()
    if (!q) return
    if (!currentUser()) {
      Taro.showToast({ title: '请先在「我的」登录', icon: 'none' })
      return
    }
    // BYOK：没配自己的 key 就先弹设置（key 只存本机，直连服务商）
    if (!getLlmConfig()) {
      setSettingsVisible(true)
      return
    }
    setInput('')
    abortRef.current?.()

    setMsgs((m) => [...m, { role: 'user', text: q }, { role: 'ai', text: '', streaming: true }])
    const patch = (fn: (m: Msg) => Msg) =>
      setMsgs((list) => list.map((m, i) => (i === list.length - 1 && m.role === 'ai' ? fn(m) : m)))

    abortRef.current = askStream(q, postIdRef.current, {
      onSources: (sources) => patch((m) => ({ ...m, sources })),
      onToken: (text) => patch((m) => ({ ...m, text: m.text + text })),
      onDone: () => patch((m) => ({ ...m, streaming: false })),
      onError: (message) => patch((m) => ({ ...m, text: message, streaming: false, error: true })),
    })
  }

  const stop = () => {
    abortRef.current?.()
    abortRef.current = null
    setMsgs((list) => list.map((m) => (m.streaming ? { ...m, streaming: false } : m)))
  }

  // TIL 引用：按 id 取全文弹层展示（引用里只有摘要）
  const openTilCite = async (id: number) => {
    Taro.showLoading({ title: '加载中' })
    try {
      setOpenTil(await fetchTil(id))
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || 'TIL 加载失败', icon: 'none' })
    } finally {
      Taro.hideLoading()
    }
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="✦ 问问这个博客" onBack={() => Taro.navigateBack()} />
      {/* 顶栏说明 */}
      <View className="ai-bar">
        <Text className="dot">●</Text>
        <Text>myBlog AI · RAG 检索问答</Text>
        <View
          className={`gear ${getLlmConfig() ? '' : 'warn'}`}
          onClick={() => setSettingsVisible(true)}
        >
          <Text className="gear-ico">⚙</Text>
          <Text className="gear-lbl">{getLlmConfig() ? '模型设置' : '配置 API Key'}</Text>
        </View>
      </View>

      {/* 消息区 */}
      <ScrollView scrollY className="msgs">
        {msgs.length === 0 && (
          <View className="msg a">
            你好 👋 我读过站内全部文章和 TIL，可以问我前端 / 后端 / AI 相关的问题，回答会附上出处。
          </View>
        )}
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <View key={i} className="msg q">{m.text}</View>
          ) : (
            <View key={i} className={`msg a ${m.error ? 'err' : ''}`}>
              <Text>
                {m.text}
                {m.streaming && m.text !== '' ? ' ▌' : ''}
              </Text>
              {m.streaming && m.text === '' && <Text className="pending">检索站内资料中…</Text>}
              {m.sources && m.sources.length > 0 && (
                <View className="cites">
                  {m.sources.map((s) => (
                    <View
                      key={`${s.kind}-${s.id}`}
                      className="cite"
                      onClick={() =>
                        s.kind === 'post'
                          ? Taro.navigateTo({ url: `/pages/detail/index?id=${s.id}` })
                          : openTilCite(s.id)
                      }
                    >
                      <Text>{s.kind === 'til' ? '⚡' : '📄'}</Text>
                      <Text className="cite-t">{s.title}</Text>
                      <Text className="cite-n">引用 {s.n}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ),
        )}
      </ScrollView>

      {/* 推荐问题 */}
      {msgs.length === 0 && (
        <View className="suggest">
          {SUGGEST.map((s) => (
            <Text key={s} className="sug" onClick={() => ask(s)}>✦ {s}</Text>
          ))}
        </View>
      )}

      {/* 输入行 */}
      <View className="input-row">
        <Input
          className="q-input"
          value={input}
          placeholder="问问这个博客…"
          placeholderClass="ph"
          confirmType="send"
          onInput={(e) => setInput(e.detail.value)}
          onConfirm={() => ask(input)}
        />
        {msgs.some((m) => m.streaming) ? (
          <Text className="send stop" onClick={stop}>■</Text>
        ) : (
          <Text className="send" onClick={() => ask(input)}>↑</Text>
        )}
      </View>

      {/* BYOK 设置：填自己的 key（只存本机，直连服务商） */}
      <LlmSettings visible={settingsVisible} onClose={() => setSettingsVisible(false)} />
      <TilViewer til={openTil} onClose={() => setOpenTil(null)} />
    </View>
  )
}
