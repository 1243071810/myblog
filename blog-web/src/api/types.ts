/*对着后端接口定义 TS 类型（PostListItem / Post / PostListResponse）*/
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
}

export interface PostListResponse {
  list: PostListItem[]
  total: number
  page: number
  size: number
}
