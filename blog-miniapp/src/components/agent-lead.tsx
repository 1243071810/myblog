// 【组件】选题卡导语紫卡：详情页 / 发布页共用（数据来自 agent_topic 字段，不在正文里）。
// 正文里的 :::card 走 md-body 渲染，本组件只管库字段那份——两处样式保持一致。
import { View, Text } from '@tarojs/components'
import './agent-lead.css'

export interface LeadTopic {
  angle?: string | null
  scenarios?: string | null
  payoff?: string | null
  audience?: string | null
  keywords?: string[] | null
}

export default function AgentLead({ topic }: { topic: LeadTopic }) {
  return (
    <View className="agent-lead">
      {topic.angle ? <Text className="lead-angle">{topic.angle}</Text> : null}
      {topic.scenarios ? <Text className="lead-line">用在哪：{topic.scenarios}</Text> : null}
      {topic.payoff ? <Text className="lead-line">读完能：{topic.payoff}</Text> : null}
      {topic.audience || topic.keywords?.length ? (
        <Text className="lead-meta">
          写给：{topic.audience || '开发者'}
          {topic.keywords?.length ? ` · ${topic.keywords.map((k) => `#${k}`).join(' ')}` : ''}
        </Text>
      ) : null}
    </View>
  )
}
