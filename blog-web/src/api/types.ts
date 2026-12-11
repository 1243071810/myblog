// 【类型】后端接口的 TS 类型：PostListItem（列表项）/ Post（详情）/ PostListResponse（分页响应）。
export interface PostListItem {
  id: number
  title: string
  summary: string | null
  reading_minutes: number | null
  created_at: string
  author: string
}

export interface Post extends PostListItem {
  content: string
  author_id: number
  updated_at: string
  status: string
}

export interface PostListResponse {
  list: PostListItem[]
  total: number
  page: number
  size: number
}
