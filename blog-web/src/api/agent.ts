// 【接口】Agent 内容生产线（阶段⑥）：选题卡 + run 查询。草稿仍走 posts API。
import { api } from './client'

export interface AgentTopic {
  id: number
  title: string
  angle: string
  audience: string
  keywords: string[]
  why_now: string
  /** 适用领域（后端/AI/架构…）——选卡时看「用在哪」 */
  domain: string
  /** 通俗使用场景：具体例子（导出报表、写周报…），别用抽象词 */
  scenarios: string
  /** 读完能得到什么（提效/避坑/能讲清楚…） */
  payoff: string
  /** 阅读成本，如「约 8 分钟」 */
  takes: string
  status: 'pending' | 'picked' | 'rejected'
  score: number
  run_id: string | null
  created_at: string
  decided_at: string | null
}

export function fetchAgentTopics(status?: string) {
  const q = status ? `?status=${encodeURIComponent(status)}` : ''
  return api<{ list: AgentTopic[] }>(`/agent/topics${q}`)
}

export function generateAgentTopics(n = 3) {
  return api<{ list: AgentTopic[]; total: number }>('/agent/topics', {
    method: 'POST',
    body: JSON.stringify({ n }),
  })
}

export function pickAgentTopic(id: number) {
  return api<{ message: string; run_id?: string; post_id?: number | null; reused?: boolean; topic?: AgentTopic }>(
    `/agent/topics/${id}/pick`,
    { method: 'POST', body: JSON.stringify({}) },
  )
}

export function rejectAgentTopic(id: number) {
  return api<{ message: string; topic: AgentTopic }>(`/agent/topics/${id}/reject`, { method: 'POST' })
}

/** 题库回收：弃掉的重新入列（不烧 LLM） */
export function reviveAgentTopic(id: number) {
  return api<{ message: string; topic: AgentTopic }>(`/agent/topics/${id}/revive`, { method: 'POST' })
}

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

export interface GrowthSkill {
  skill_id: string
  name: string
  weight: number
  excluded?: number
  tier: number
  tier_label: string
  tier_bar: string
}

export function fetchGrowthSkills() {
  return api<{ list: GrowthSkill[] }>('/agent/growth/skills')
}

export function setGoalSkillWeight(skillId: string, weight: number) {
  return api<{ message: string }>(`/agent/growth/goal-skills/${encodeURIComponent(skillId)}`, {
    method: 'PUT',
    body: JSON.stringify({ weight }),
  })
}
