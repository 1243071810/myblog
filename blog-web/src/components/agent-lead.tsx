// 【组件】选题卡导语紫卡：详情页 / 编辑台共用（同一套样式，避免各处漂移）。
// 数据来自 agent_topic（Agent 成文稿）或正文 :::card（AI 起草稿走 markdown 渲染，不用本组件）。
export interface LeadTopic {
  angle?: string | null
  scenarios?: string | null
  payoff?: string | null
  audience?: string | null
  keywords?: string[]
}

export default function AgentLead({ topic }: { topic: LeadTopic }) {
  return (
    <div className="mb-6 rounded-xl border-l-[3px] border-purple bg-purple/8 px-4 py-3.5">
      {topic.angle && (
        <p className="text-[14.5px] font-semibold leading-relaxed text-foreground">{topic.angle}</p>
      )}
      {topic.scenarios && (
        <p className="mt-2 text-[13px] leading-[1.85] text-muted-foreground">
          <span className="font-mono text-[11px] text-orange">用在哪：</span>
          {topic.scenarios}
        </p>
      )}
      {topic.payoff && (
        <p className="mt-1 text-[13px] leading-[1.85] text-muted-foreground">
          <span className="font-mono text-[11px] text-green">读完能：</span>
          {topic.payoff}
        </p>
      )}
      <p className="mt-2 font-mono text-[11px] text-muted-foreground">
        写给：{topic.audience || '开发者'}
        {topic.keywords?.length ? ` · ${topic.keywords.map((k) => `#${k}`).join(' ')}` : ''}
      </p>
    </div>
  )
}
