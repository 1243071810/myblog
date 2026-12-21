// 【配置】发布模式开关（构建时由 RELEASE_MODE 环境变量注入，见 config/index.ts defineConstants）：
//   review 提审版：游客视角纯净——发布/工作台/外链跳转全藏，AI 入口不放（个人主体提审要求，见 docs/LAUNCH.md）
//   full  完整版：发布/工作台仅站主（is_owner）可见；AI 入口按定稿仍不放（BYOK 资质风险，留 web 端）
export const RELEASE_MODE: 'review' | 'full' =
  process.env.RELEASE_MODE === 'full' ? 'full' : 'review'

export const isReview = () => RELEASE_MODE === 'review'
export const isFull = () => RELEASE_MODE === 'full'

// AI 入口（首页 ✦、详情「读完可以问」、设置页 BYOK 配置、profile AI 菜单）：
// 定稿不上小程序（BYOK 资质审核风险）。日后要放：改 true + 重新评估下架风险。
export const AI_ENTRY_ENABLED = false

// 发布/工作台入口可见性：full 模式 + 站主账号（is_owner 存 storage，登录时写入）
export const canUsePublish = (isOwner: boolean) => isFull() && isOwner
