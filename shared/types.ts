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
}

export interface Post extends PostListItem {
  content: string
  author_id: number
  updated_at: string
  status: string
  series_id: number | null
  series_order: number | null
}

export interface PostListResponse {
  list: PostListItem[]
  total: number
  page: number
  size: number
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
}

export interface Series {
  id: number
  name: string
  description: string | null
  planned: number
  posts: SeriesPost[]
  count: number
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

/** 站主资料（C 方案）：GET /api/site 公开读 / PUT /api/site 登录后改；小程序设置页编辑，web 端渲染 */
export interface SiteInfo {
  name: string
  avatar: string
  role: string
  intro: string
  bio: string
  /** Hero 终端打字机里那个 me 对象（name 跟着顶层 name 走） */
  whoami: { role: string; stack: string[]; years: number; line1: string; line2: string }
  /** 名片联系方式（空串 = 不显示该项） */
  contacts: { email: string; github: string; rss: string }
}
