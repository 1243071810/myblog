// 【页面】演练练习（web）：5 道追问，可答可跳；完成写 practiced_at。带已答回顾。
// 对应小程序 growth/practice，接口同一套 /agent/growth/practice/*。
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  answerPractice,
  fetchPractice,
  finishPractice,
  startPractice,
  type PracticeAnswer,
} from '@/api/agent'

export default function Practice() {
  const { id = '' } = useParams()
  const [title, setTitle] = useState('')
  const [questions, setQuestions] = useState<string[]>([])
  const [answers, setAnswers] = useState<PracticeAnswer[]>([])
  const [idx, setIdx] = useState(0)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')

  const load = async (assetId: string) => {
    setBusy(true)
    setErr('')
    try {
      let d = await fetchPractice(assetId)
      if (!d.questions?.length) {
        // 还没生成过：走生成（有缓存会直接返回 5 问）
        d = await startPractice(assetId)
      }
      setQuestions(d.questions || [])
      setTitle(d.title || '')
      const answersArr = d.answers || []
      setAnswers(answersArr)
      const firstUn = answersArr.find((a) => a.status === 'question')
      if (!firstUn && answersArr.length > 0) {
        // 全答完/跳过：直接进回顾
        setDone(true)
        setIdx(Math.max(0, answersArr.length - 1))
      } else {
        setIdx(firstUn ? firstUn.question_idx : 0)
      }
    } catch (e) {
      setErr((e as Error)?.message || '加载失败')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (id) void load(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const submit = async (skip: boolean) => {
    if (!id || idx >= questions.length) return
    setBusy(true)
    const qtext = questions[idx]
    try {
      await answerPractice(id, idx, answer, skip)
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
        await finishPractice(id)
        setDone(true)
      } else {
        setIdx(idx + 1)
        setAnswer('')
      }
    } catch (e) {
      setErr((e as Error)?.message || '提交失败')
    } finally {
      setBusy(false)
    }
  }

  const answered = answers.filter((a) => a.status !== 'question')
  const total = questions.length
  const current = Math.min(idx + 1, total)
  const pct = Math.round(((done ? total : idx) / Math.max(1, total)) * 100)

  return (
    <div className="mx-auto max-w-[820px] px-6 py-12">
      <p className="font-mono text-sm text-muted-foreground">
        <Link to="/" className="transition-colors hover:text-blue">
          ~/posts
        </Link>{' '}
        <span className="text-green">/</span> practice-{id}.md
      </p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{title || '演练'}</h1>
      <p className="mt-2 font-mono text-sm text-muted-foreground">
        {done ? '本轮完成' : `第 ${current} / ${total || '…'} 题`} · 用面试口吻答，讲得出来才算你的
      </p>

      {/* 进度条 */}
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-card2">
        <div
          className="h-full rounded-full bg-linear-to-r from-blue to-purple transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {err && (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-card px-4 py-3 text-[13px] text-pink">
          {err}
        </div>
      )}

      {busy && total === 0 && !done ? (
        <p className="mt-10 font-mono text-sm text-muted-foreground">生成追问中…</p>
      ) : total === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-line bg-card p-10 text-center">
          <p className="text-[13px] text-muted-foreground">没有题目。先从文章详情点「演练」。</p>
          <Link
            to={`/posts/${id}`}
            className="mt-4 inline-block rounded-md border border-line px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-blue hover:text-blue"
          >
            看原文
          </Link>
        </div>
      ) : done ? (
        <>
          <div className="mt-8">
            <p className="font-mono text-sm text-green">演练完成 ✓</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              《{title}》已记为可讲。下面是你刚才的答案，可回看。
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-3">
            {answers
              .slice()
              .sort((a, b) => a.question_idx - b.question_idx)
              .map((a) => (
                <div key={a.question_idx} className="rounded-xl border border-line bg-card px-4 py-3.5">
                  <p className="font-mono text-[12px] text-muted-foreground">
                    Q{a.question_idx + 1}. {a.question}
                  </p>
                  <p className={`mt-2 text-[14px] leading-relaxed ${a.status === 'skipped' ? 'text-muted-foreground' : 'text-foreground'}`}>
                    {a.status === 'skipped' ? '（跳过）' : a.answer || '（空）'}
                  </p>
                </div>
              ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to="/my"
              className="rounded-md border border-green bg-green px-4 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110"
            >
              去复盘
            </Link>
            <Link
              to={`/posts/${id}`}
              className="rounded-md border border-line px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-blue hover:text-blue"
            >
              看原文
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="mt-8 text-[18px] font-semibold leading-relaxed">{questions[idx]}</p>
          <textarea
            className="mt-4 min-h-[140px] w-full resize-y rounded-xl border border-line bg-card px-4 py-3 text-[14px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground focus:border-blue"
            value={answer}
            placeholder="用自己的话答（面试口吻）…"
            onChange={(e) => setAnswer(e.target.value)}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => !busy && submit(true)}
              className="cursor-pointer rounded-md border border-line px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-blue hover:text-blue disabled:opacity-50"
            >
              跳过
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => !busy && submit(false)}
              className="cursor-pointer rounded-md border border-green bg-green px-4 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
            >
              {busy ? '…' : idx + 1 >= total ? '完成演练' : '下一题'}
            </button>
          </div>

          {answered.length > 0 && (
            <div className="mt-10">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-green">已答 {answered.length} 题</p>
              <div className="mt-3 flex flex-col gap-3">
                {answered
                  .slice()
                  .sort((a, b) => a.question_idx - b.question_idx)
                  .map((a) => (
                    <div key={a.question_idx} className="rounded-xl border border-line bg-card px-4 py-3">
                      <p className="font-mono text-[12px] text-muted-foreground">
                        Q{a.question_idx + 1}. {a.question}
                      </p>
                      <p className={`mt-1.5 text-[13px] leading-relaxed ${a.status === 'skipped' ? 'text-muted-foreground' : 'text-foreground'}`}>
                        {a.status === 'skipped' ? '（跳过）' : a.answer || '（空）'}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <p className="mt-8 text-[12px] text-muted-foreground">答不完也能结束，只是档位不变。</p>
        </>
      )}
    </div>
  )
}
