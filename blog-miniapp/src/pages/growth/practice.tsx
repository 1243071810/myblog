// 【页面】演练练习：5 道追问，可答可跳，完成写 practiced_at（档位→可讲）
import { useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Textarea } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { api } from '../../api/client'
import { useTheme } from '../../lib/theme'
import './practice.css'

export default function GrowthPractice() {
  const theme = useTheme()
  const [assetId, setAssetId] = useState('')
  const [title, setTitle] = useState('')
  const [questions, setQuestions] = useState<string[]>([])
  const [idx, setIdx] = useState(0)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  Taro.useDidShow(() => {
    const id = Taro.getCurrentInstance()?.router?.params?.assetId ?? ''
    setAssetId(id)
    if (!id) return
    setBusy(true)
    api<{ questions: string[]; title: string }>(`/agent/growth/practice/${id}`, {
      method: 'POST',
      data: {},
    })
      .then((d) => {
        setQuestions(d.questions || [])
        setTitle(d.title || '')
      })
      .catch((e) => Taro.showToast({ title: (e as Error)?.message || '生成失败', icon: 'none' }))
      .finally(() => setBusy(false))
  })

  const submit = async (skip: boolean) => {
    if (!assetId || idx >= questions.length) return
    setBusy(true)
    try {
      await api(`/agent/growth/practice/${assetId}/answer`, {
        method: 'POST',
        data: { question_idx: idx, answer, skip },
      })
      if (idx + 1 >= questions.length) {
        await api(`/agent/growth/practice/${assetId}/finish`, { method: 'POST', data: {} })
        setDone(true)
      } else {
        setIdx(idx + 1)
        setAnswer('')
      }
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/practice" onBack={() => Taro.navigateBack()} />
      {done ? (
        <View>
          <Text className="q">演练完成 ✓</Text>
          <Text className="hint">
            《{title}》已记为演练过，档位升为「可讲」。去复盘看看进度。
          </Text>
          <View className="btn-row">
            <View
              className="btn ok"
              onClick={() => {
                Taro.eventCenter.trigger('switch-tab', { key: 'agent', sec: 'recap' })
                Taro.navigateBack()
              }}
            >
              去复盘
            </View>
          </View>
        </View>
      ) : busy && questions.length === 0 ? (
        <Text className="hint">生成追问中…</Text>
      ) : questions.length === 0 ? (
        <Text className="hint">没有题目。先从成长详情进入有文章的技能。</Text>
      ) : (
        <View>
          <Text className="prog">
            {idx + 1} / {questions.length} · {title}
          </Text>
          <Text className="q">{questions[idx]}</Text>
          <Textarea
            className="ta"
            value={answer}
            placeholder="用自己的话答（面试口吻）…"
            placeholderClass="hint"
            onInput={(e) => setAnswer(e.detail.value)}
          />
          <View className="btn-row">
            <View className="btn" onClick={() => !busy && submit(true)}>
              跳过
            </View>
            <View className={`btn ok ${busy ? 'busy' : ''}`} onClick={() => !busy && submit(false)}>
              {idx + 1 >= questions.length ? '完成演练' : '下一题'}
            </View>
          </View>
          <Text className="hint">答不完也能结束，只是档位不变。</Text>
        </View>
      )}
    </View>
  )
}
