// 【接口】Agent 轻后台（小程序只做决定 + 只读，改稿发布回 Web）
import { api } from './client'

export interface AgentTopic {
  id: number
  title: string
  angle: string
  audience: string
  keywords: string[]
  domain: string
  scenarios: string
  payoff: string
  takes: string
  status: 'pending' | 'picked' | 'rejected'
  /** 选中后绑定的 run_id，可用来对上待审稿 */
  run_id: string | null
}

export function fetchAgentTopics(status = 'pending') {
  return api<{ list: AgentTopic[] }>(`/agent/topics?status=${status}`)
}

export function generateAgentTopics(n = 3) {
  return api<{ list: AgentTopic[]; source?: string }>('/agent/topics', {
    method: 'POST',
    data: { n },
  })
}

export function pickAgentTopic(id: number) {
  return api<{ message: string; post_id?: number; reused?: boolean }>(`/agent/topics/${id}/pick`, {
    method: 'POST',
    data: {},
  })
}

export function rejectAgentTopic(id: number) {
  return api<{ message: string }>(`/agent/topics/${id}/reject`, { method: 'POST' })
}

/** 题库回收：弃掉的重新入列（不烧 LLM） */
export function reviveAgentTopic(id: number) {
  return api<{ message: string }>(`/agent/topics/${id}/revive`, { method: 'POST' })
}
