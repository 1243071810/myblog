// 【组件】TIL 迷你卡：首页文章流里穿插的短笔记条（橙色左边框）。用在：首页第 1 页、置顶卡之后。
// 备注：一条写死的演示数据，阶段③接真实 TIL API。
export default function TilMini() {
  return (
    <a
      href="#"
      className="mb-4 flex items-start gap-3.5 rounded-md border border-dashed border-line border-l-[3px] border-l-orange bg-orange/5 p-[14px_18px] transition-[border-color,transform] hover:translate-x-1 hover:border-orange"
    >
      <span className="text-base leading-[1.4]">⚡</span>
      <div className="min-w-0 flex-1">
        <div className="mb-[3px] flex gap-2.5 font-mono text-[10.5px] text-muted-foreground">
          <b className="font-medium text-purple">#CSS</b>
          <span>12-08</span>
          <span>♡ 42</span>
        </div>
        <h4 className="text-[14.5px] font-semibold leading-[1.5]">
          TIL · text-wrap: balance 让标题换行更好看
        </h4>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          多行标题不再出现最后一行只剩一个字的情况，Chrome 114+ / Safari 17.5+ 都支持。
        </p>
      </div>
      <span className="shrink-0 self-center rounded-full border border-orange/40 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-orange">
        TIL →
      </span>
    </a>
  )
}
