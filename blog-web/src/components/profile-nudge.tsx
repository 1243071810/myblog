// 【组件】完善资料引导：登录后自己的资料还没保存过（filled=false）时提示去 /settings 补。
// 可关闭（localStorage 记忆）；保存过一次后自动消失。用在：Layout 吸顶导航下方。
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import { useSite } from '@/hooks/use-site'

const OFF_KEY = 'profile-nudge-off'

export default function ProfileNudge() {
  const { user } = useAuth()
  const site = useSite()
  const [off, setOff] = useState(() => localStorage.getItem(OFF_KEY) === '1')

  // filled：接口回的真值（默认 true 兜底——没拉到数据前不乱提示）
  if (!user || off || site.filled) return null

  return (
    <div className="border-b border-purple/40 bg-purple/10">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-6 py-2.5">
        <span className="font-mono text-xs text-purple">✦ 完善你的资料</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">
          名片、首页 whoami、关于页都会用到 —— 填好保存后不再提示
        </span>
        <Link
          to="/settings"
          className="shrink-0 rounded-md border border-purple px-3 py-1 font-mono text-xs text-purple transition-colors hover:bg-purple hover:text-white"
        >
          去完善 →
        </Link>
        <button
          type="button"
          aria-label="关闭提示"
          className="cursor-pointer px-1 font-mono text-xs text-muted-foreground hover:text-foreground"
          onClick={() => {
            localStorage.setItem(OFF_KEY, '1')
            setOff(true)
          }}
        >
          ✕
        </button>
      </div>
    </div>
  )
}
