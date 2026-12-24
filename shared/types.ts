// 【类型】后端接口的 TS 类型：文章 / 标签 / TIL / 系列 / 项目 / 搜索结果。
// 放在仓库根 shared/：blog-web 和 blog-miniapp 共用一份（monorepo 公共包的雏形），
// 两边都只做类型导入（import type），编译期即擦除，不产生任何运行时依赖。
export interface PostListItem {
  id: number
  title: string
  summary: string | null
  reading_minutes: number | null
  category: string | null
  created_at: string
  author: string
  tags: string[]
  likes: number
  favorites: number
  /** 轻量阅读量（详情被非作者打开就 +1） */
  views: number
}

export interface Post extends PostListItem {
  content: string
  author_id: number
  updated_at: string
  status: string
  series_id: number | null
  series_order: number | null
  /** 系列内角色：main=课后主篇（一槽一篇）/ extra=扩展篇（同槽可挂多篇） */
  series_role?: 'main' | 'extra' | null
  /** 我赞过/藏过（未登录恒 false） */
  liked: boolean
  favorited: boolean
  /** Agent 稿附带的选题卡导语（详情开头展示） */
  agent_topic?: {
    title: string
    angle?: string | null
    audience?: string | null
    keywords: string[]
    domain?: string | null
    scenarios?: string | null
    payoff?: string | null
    takes?: string | null
  } | null
}

/** 点赞/收藏的开关结果 */
export interface InteractionState {
  liked?: boolean
  favorited?: boolean
  likes: number
  favorites: number
}

export interface PostListResponse {
  list: PostListItem[]
  total: number
  page: number
  size: number
  /** 全站已发布文章的阅读量合计（落地卡 views） */
  views_total: number
}

export interface TagItem {
  id: number
  name: string
  count: number
}

export interface Til {
  id: number
  title: string
  content: string
  source_url: string | null
  created_at: string
  author: string
  tags: string[]
  /** TIL 只赞不藏 */
  likes: number
  liked: boolean
}

export interface TilListResponse {
  list: Til[]
  total: number
  page: number
  size: number
}

/** 热力图：日期（YYYY-MM-DD）→ 当天条数 */
export interface TilHeatmap {
  days: Record<string, number>
}

export interface SeriesPost {
  id: number
  title: string
  reading_minutes: number | null
  created_at: string
  series_order: number | null
  /** 系列内角色：main=课后主篇（一槽一篇）/ extra=扩展篇 */
  series_role?: 'main' | 'extra' | null
}

export interface Series {
  id: number
  name: string
  description: string | null
  planned: number
  posts: SeriesPost[]
  count: number
  /** 挂到的成长技能（学习路径）；空 = 纯专栏 */
  skills?: Array<{ skill_id: string; name: string; weight: number; tier?: number; tier_label?: string; tier_bar?: string }>
  max_weight?: number
  /** 学习路径课节（课程） */
  lessons?: Array<{ id: number; sort: number; title: string; status: string; note?: string | null }>
  done_count?: number
}

export interface Project {
  id: number
  name: string
  icon: string
  description: string | null
  status: 'live' | 'wip' | 'lab'
  tech: string[]
  code_url: string | null
  docs_url: string | null
  demo_url: string | null
  article_url: string | null
  notes_url: string | null
  stars: number
  updated_at: string
}

export interface SearchHit {
  kind: 'post' | 'til'
  id: number
  title: string
  excerpt: string
  created_at: string
}

export interface SearchResponse {
  q: string
  list: SearchHit[]
  total: number
}

/** AI 问答的引用来源卡片（/api/ai/ask 的 sources 事件） */
export interface AiSource {
  n: number
  kind: 'post' | 'til'
  id: number
  title: string
  excerpt: string
}

/** 个人资料（按用户隔离）：GET/PUT /api/profile（登录后读写自己的）；name 回填用户名，不可写 */
export interface UserProfile {
  name: string
  role: string
  intro: string
  bio: string
  /** Hero 终端打字机里那个 me 对象（name 跟着顶层 name 走） */
  whoami: { role: string; stack: string[]; years: number; line1: string; line2: string }
  /** 名片联系方式（空串 = 不显示该项） */
  contacts: { email: string; github: string; rss: string }
  /** 保存过一次 = true，「完善资料」引导横幅看它 */
  filled: boolean
}
