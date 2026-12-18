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

/** 复盘报表：选题/产稿/质量/流水线聚合（服务自己） */
export interface AgentReport {
  topics: { total: number; picked: number; rejected: number; pending: number; pick_rate: number }
  posts: { total: number; drafts: number; published: number }
  quality: { avg_citations: number; avg_draft_chars: number; llm_write_rate: number }
  pipeline: {
    avg_total_ms: number
    resume_count: number
    save_draft_ok: number
    search_cache_hits: number
    search_errors: number
  }
}

export function fetchAgentReport() {
  return api<AgentReport>('/agent/metrics/report')
}

/** 今日简报：待办聚合（先看再决定做不做） */
export interface AgentBrief {
  date: string
  items: Array<{ type: string; count: number; label: string; go: string }>
  growth?: Array<{ type: string; text: string; go: string; target?: { route: string; id?: number } }>
  tip_target?: { route: string; id?: number } | null
  focus?: Array<{
    id: string
    kind: string
    title: string
    subtitle?: string
    tier?: number
    tier_label?: string
    tier_bar?: string
    est_min?: number
    focus?: boolean
    target?: { route: string; params?: Record<string, string> }
    actions?: Array<{ key: string; label: string; target?: Record<string, unknown> }>
  }>
  tip: string
}

export function fetchAgentBrief() {
  return api<AgentBrief>('/agent/brief')
}

export function startPractice(assetId: number | string) {
  return api<{ questions: string[]; title: string; cached?: boolean }>(
    `/agent/growth/practice/${assetId}`,
    { method: 'POST', data: {} },
  )
}

export function answerPractice(assetId: number | string, question_idx: number, answer?: string, skip?: boolean) {
  return api<{ message: string }>(`/agent/growth/practice/${assetId}/answer`, {
    method: 'POST',
    data: { question_idx, answer, skip },
  })
}

export function finishPractice(assetId: number | string) {
  return api<{ message: string; post: { id: number; practiced_at: string } }>(
    `/agent/growth/practice/${assetId}/finish`,
    { method: 'POST', data: {} },
  )
}

export interface PracticeSummary {
  id: number
  title: string
  practiced_at: string | null
  questions: string[]
  answered_count: number
}

export function fetchPracticeSummary() {
  return api<{ list: PracticeSummary[] }>('/agent/practice/summary')
}
