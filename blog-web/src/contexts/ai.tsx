// 【Context】AI 问答浮层的开关：全站任意地方都能拉起（顶栏 ✦ AI、文章尾"读完可以问"）。
// open(question?, postId?) —— 带问题进来就直接问；postId 会把那篇文章当核心资料。
// 未登录点开：toast 提示先登录，不打开浮层（产品决策：AI 问答是登录功能）。
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { useToast } from './toast'

interface AiContextValue {
  isOpen: boolean
  /** 打开浮层（可带初始问题和文章 id） */
  open: (question?: string, postId?: number) => void
  close: () => void
  /** 当前这次打开的初始参数（overlay 据此自动提问；round 自增保证重复打开同一问题也会重问） */
  session: { question?: string; postId?: number; round: number }
}

const AiContext = createContext<AiContextValue | null>(null)

export function AiProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [session, setSession] = useState<{ question?: string; postId?: number; round: number }>({ round: 0 })
  const { user } = useAuth()
  const { show } = useToast()

  const open = useCallback(
    (question?: string, postId?: number) => {
      // 登录门禁：未登录给提示（Element 风格 toast），不进浮层
      if (!user) {
        show('请先登录后再使用 AI 问答', 'error')
        return
      }
      setSession((s) => ({ question, postId, round: s.round + 1 }))
      setIsOpen(true)
    },
    [user, show],
  )

  const close = useCallback(() => setIsOpen(false), [])

  return <AiContext.Provider value={{ isOpen, open, close, session }}>{children}</AiContext.Provider>
}

export function useAi() {
  const ctx = useContext(AiContext)
  if (!ctx) throw new Error('useAi 必须在 AiProvider 内使用')
  return ctx
}
