// 【Context】全局操作反馈 —— Element UI Message（this.$message）风格：
//   顶部居中浮出消息条，带彩色图标，几秒自动消失，不打断操作（非阻塞）。
//   用法：const { show } = useToast(); show('已删除', 'success'); show('请求失败', 'error')
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type MessageType = 'success' | 'error'

interface Message {
  id: number
  text: string
  type: MessageType
}

interface ToastContextValue {
  show: (text: string, type?: MessageType) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

// Element 风格：图标带颜色，文字正文色
const ICON: Record<MessageType, { glyph: string; cls: string }> = {
  success: { glyph: '✓', cls: 'border-green text-green' },
  error: { glyph: '✕', cls: 'border-pink text-pink' },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([])
  const nextId = useRef(1)

  const show = useCallback((text: string, type: MessageType = 'success') => {
    const id = nextId.current++
    setMessages((list) => [...list, { id, text, type }])
    // 成功 2 秒、错误 3 秒自动消失（Element 默认也是自动关）
    setTimeout(() => {
      setMessages((list) => list.filter((m) => m.id !== id))
    }, type === 'error' ? 3000 : 2000)
  }, [])

  // token 失效自动登出时给一条可见反馈（client.ts 在 401 时广播 auth:expired）
  useEffect(() => {
    const onExpired = () => show('登录已过期，请重新登录', 'error')
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [show])

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {/* 顶部居中消息条，支持多条叠放 */}
      <div className="pointer-events-none fixed left-1/2 top-5 z-[300] flex -translate-x-1/2 flex-col items-center gap-2.5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-center gap-2.5 rounded-lg border bg-card px-4 py-2.5 text-[14px] shadow-[0_8px_28px_rgba(0,0,0,0.25)] ${ICON[m.type].cls}`}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-current text-[11px] font-bold leading-none">
              {ICON[m.type].glyph}
            </span>
            <span className="text-foreground">{m.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast 必须在 ToastProvider 内使用')
  return ctx
}

/** 把接口异常转成一行提示文案 */
export function errText(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}
