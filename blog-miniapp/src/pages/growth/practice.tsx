// 【页面】演练练习：5 道追问，可答可跳；完成写 practiced_at。带已答回顾。
import { useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Textarea, ScrollView } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { api } from '../../api/client'
import { useTheme } from '../../lib/theme'
import './practice.css'

type AnswerItem = {
  question_idx: number
  question: string
  answer: string
  status: 'question' | 'answered' | 'skipped'
}

export default function GrowthPractice() {
  const theme = useTheme()
  const [assetId, setAssetId] = useState('')
  const [title, setTitle] = useState('')
  const [questions, setQuestions] = useState<string[]>([])
  const [answers, setAnswers] = useState<AnswerItem[]>([])
  const [idx, setIdx] = useState(0)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const load = async (id: string) => {
    setBusy(true)
    try {
      let d = await api<{ questions: string[]; title: string; answers?: AnswerItem[] }>(
        `/agent/growth/practice/${id}`,
      )
      if (!d.questions?.length) {
        // 还没生成过：走生成（有缓存会直接返回 5 问）
        d = await api(`/agent/growth/practice/${id}`, { method: 'POST', data: {} })
      }
      setQuestions(d.questions || [])
      setTitle(d.title || '')
      setAnswers((d as { answers?: AnswerItem[] }).answers || [])
      const answersArr = (d as { answers?: AnswerItem[] }).answers || []
      const firstUn = answersArr.find((a) => a.status === 'question')
      if (!firstUn && answersArr.length > 0) {
        // 全答完/跳过：直接进回顾
        setDone(true)
        setIdx(Math.max(0, answersArr.length - 1))
      } else {
        setIdx(firstUn ? firstUn.question_idx : 0)
      }
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  // 页面显示时再读 params（useEffect 里经常还没就绪，assetId 为空 → 接口不打）
  Taro.useDidShow(() => {
    const id = Taro.getCurrentInstance()?.router?.params?.assetId ?? ''
    if (!id) {
      Taro.showToast({ title: '缺少文章 id', icon: 'none' })
      return
    }
    if (id !== assetId) {
      setAssetId(id)
      setDone(false)
      void load(id)
    }
  })

  const submit = async (skip: boolean) => {
    if (!assetId || idx >= questions.length) return
    setBusy(true)
    const qtext = questions[idx]
    try {
      await api(`/agent/growth/practice/${assetId}/answer`, {
        method: 'POST',
        data: { question_idx: idx, answer, skip },
      })
      setAnswers((prev) => [
        ...prev.filter((x) => x.question_idx !== idx),
        {
          question_idx: idx,
          question: qtext,
          answer: skip ? '' : answer,
          status: skip ? 'skipped' : 'answered',
        },
      ])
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

  const answered = answers.filter((a) => a.status !== 'question')

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/practice" onBack={() => Taro.navigateBack()} />

      <View className="head">
        <Text className="head-title">{title || '演练'}</Text>
        <Text className="head-sub">
          {done ? '本轮完成' : `第 ${Math.min(idx + 1, questions.length)} / ${questions.length} 题`}
        </Text>
        <View className="bar">
          <View
            className="bar-fill"
            style={{
              width: `${Math.round(((done ? questions.length : idx) / Math.max(1, questions.length)) * 100)}%`,
            }}
          />
        </View>
      </View>

      {busy && questions.length === 0 ? (
        <Text className="hint">生成追问中…</Text>
      ) : questions.length === 0 ? (
        <Text className="hint">没有题目。先从文章详情点「演练」。</Text>
      ) : done ? (
        <ScrollView scrollY className="review">
          <Text className="q done-title">演练完成 ✓</Text>
          <Text className="hint">《{title}》已记为可讲。下面是你刚才的答案，可回看。</Text>
          {answers
            .slice()
            .sort((a, b) => a.question_idx - b.question_idx)
            .map((a) => (
              <View className="qa-card" key={a.question_idx}>
                <Text className="qa-q">
                  Q{a.question_idx + 1}. {a.question}
                </Text>
                {a.status === 'skipped' ? (
                  <Text className="qa-a skip">（跳过）</Text>
                ) : (
                  <Text className="qa-a">{a.answer || '（空）'}</Text>
                )}
              </View>
            ))}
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
            <View
              className="btn"
              onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${assetId}` })}
            >
              看原文
            </View>
          </View>
        </ScrollView>
      ) : (
        <View>
          <Text className="q">{questions[idx]}</Text>
          <Textarea
            className="ta"
            value={answer}
            placeholder="用自己的话答（面试口吻）…"
            placeholderClass="ph"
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

          {answered.length > 0 && (
            <View className="review">
              <Text className="sec">已答 {answered.length} 题</Text>
              {answered
                .slice()
                .sort((a, b) => a.question_idx - b.question_idx)
                .map((a) => (
                  <View className="qa-card" key={a.question_idx}>
                    <Text className="qa-q">
                      Q{a.question_idx + 1}. {a.question}
                    </Text>
                    <Text className={`qa-a ${a.status === 'skipped' ? 'skip' : ''}`}>
                      {a.status === 'skipped' ? '（跳过）' : a.answer || '（空）'}
                    </Text>
                  </View>
                ))}
            </View>
          )}

          <Text className="hint">答不完也能结束，只是档位不变。</Text>
        </View>
      )}
    </View>
  )
}
