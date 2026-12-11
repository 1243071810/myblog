// 【组件】确认弹窗：通用的"确定要删吗"对话框。用在：详情页/我的文章 的删除确认。
interface ConfirmModalProps {
  open: boolean
  title: string
  description: string
  confirmText?: string
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmModal({
  open,
  title,
  description,
  confirmText = '确认删除',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center bg-black/55 backdrop-blur-[4px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div className="w-[380px] max-w-[calc(100vw-32px)] rounded-xl border border-line bg-card p-6 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <h3 className="mb-2.5 flex items-center gap-2 text-base font-bold">⚠ {title}</h3>
        <p className="mb-5 text-[13px] leading-[1.9] text-muted-foreground">{description}</p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-md border border-line bg-card px-3.5 py-2 font-mono text-xs transition-[filter] hover:brightness-110"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer rounded-md border border-pink bg-pink px-3.5 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
