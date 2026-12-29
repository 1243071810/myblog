// 【Hook】个人资料（按用户隔离）：GET /api/profile（登录后拉自己的）→ 与 config/site.ts 默认值合并。
// 未登录/没拉到前用默认值渲染，骨架不闪；资料改动不频繁，给 5 分钟缓存。
import { useQuery } from '@tanstack/react-query'
import { fetchProfile } from '@/api/catalog'
import { site } from '@/config/site'
import { useAuth } from '@/contexts/auth'

export type SiteConfig = typeof site

export function useSite(): SiteConfig {
  const { user } = useAuth()
  const { data } = useQuery({
    // key 带用户 id：切号后不命中上一个账号的缓存（否则要手动刷新才更新个人信息）
    queryKey: ['profile', user?.id],
    queryFn: fetchProfile,
    enabled: !!user, // 未登录不请求——默认占位就是访客看到的
    staleTime: 5 * 60 * 1000,
  })
  if (!user || !data) return site // 没登录/没拉到 → 用 config/site.ts 默认值渲染（骨架不闪）
  if (!data.filled) return { ...site, filled: false } // 登录了但没存过资料：字段用占位，filled 必须透传——UI 才能不冒充内容、引导条才弹得出来
  return {
    ...site,
    ...data,
    stack: site.stack, // 技术栈清单不在接口里，保持代码里的
    whoami: { ...site.whoami, ...data.whoami },
    contacts: { ...site.contacts, ...data.contacts },
  }
}
