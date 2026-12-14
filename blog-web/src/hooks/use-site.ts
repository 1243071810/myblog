// 【Hook】站主资料：GET /api/site（数据库真源，小程序设置页可改）→ 与 config/site.ts 默认值合并。
// 没拿到接口数据前先用默认值渲染，避免骨架闪烁；资料改动不频繁，给 5 分钟缓存。
import { useQuery } from '@tanstack/react-query'
import { fetchSite } from '@/api/catalog'
import { site } from '@/config/site'

export type SiteConfig = typeof site

export function useSite(): SiteConfig {
  const { data } = useQuery({ queryKey: ['site'], queryFn: fetchSite, staleTime: 5 * 60 * 1000 })
  if (!data) return site
  return {
    ...site,
    ...data,
    stack: site.stack, // 技术栈清单不在接口里，保持代码里的
    whoami: { ...site.whoami, ...data.whoami },
    contacts: { ...site.contacts, ...data.contacts },
  }
}
