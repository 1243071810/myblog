// 【工具】文章分类：筛选与归档用的粗粒度维度（四选一），和技术标签（tags，≤3）是两套东西。
// 后端 posts.js 有同一份白名单做校验，两边保持一致。
export const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering'] as const

export type Category = (typeof CATEGORIES)[number]

export function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v)
}
