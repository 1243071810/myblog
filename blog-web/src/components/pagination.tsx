// 【组件】分页条：‹ PREV / 页码（01 02）/ NEXT ›，首尾禁用。用在：首页文章列表下方。
interface PaginationProps {
  page: number
  totalPages: number
  onChange: (page: number) => void
}

const BTN =
  'rounded-md border border-line bg-card px-3.5 py-2 font-mono text-xs text-muted-foreground transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 hover:border-blue hover:text-blue'

export default function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) return null

  return (
    <div className="mt-6 flex flex-wrap gap-2">
      <button type="button" className={BTN} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹ PREV
      </button>

      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          className={`${BTN} ${n === page ? 'border-blue bg-blue/10 text-blue' : ''}`}
          onClick={() => onChange(n)}
        >
          {String(n).padStart(2, '0')}
        </button>
      ))}

      <button
        type="button"
        className={BTN}
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        NEXT ›
      </button>
    </div>
  )
}
