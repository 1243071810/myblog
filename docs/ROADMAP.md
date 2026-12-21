# xxx(用户名)博客 · 开发路线图

> 技术栈定稿（2026-12-09）：
> 网页端 **React + Vite + TypeScript + TanStack Query + shadcn/ui + Tailwind CSS**；
> 小程序端 **Taro**（React 语法）；
> 后端先用现有 **Express 5 + SQLite + JWT**，进阶章节用 NestJS + PostgreSQL 重写。
> 工程组织：总项目 `myblog`（myBlog，Git 仓库根）下三目录并列（blog-api / blog-web / blog-miniapp），后期可迁 monorepo。
>
> 求职定位：全栈 + AI 差异化。TypeScript 全程；每个阶段的产出都是博客素材。

## 总览

```
① 阅读主线      ② 账号+写作台      ③ 内容体系      ④ AI 问答      ⑤ 小程序+发布      ⑥ AI 内容生产线
(3-5天)          (4-6天)           (5-8天)         (5-7天)        (5-8天)            (5-8天)
   │                │                │               │              │                  │
现有接口就够      现有接口就够      补后端接口       补 AI 接口     复用全部接口       LangGraph.js 编排
   └────────────────┴────────────────┴───────────────┴──────────────┴──────────────────┘
                                            主线：blog-web（React）

        进阶 A：NestJS + PostgreSQL 重写（3-5天）→ 进阶 B：Redis 可选（1天）
```

> 进度（2026-12-17）：①②③④⑤ 完成（⑤剩发布链路等域名 + push/README）→ 下一步 **⑥ AI 内容生产线（LangGraph.js 毕业作）**

---

## 阶段① 工程骨架 + 文章阅读（3–5 天）

**目标**：跑通「React + 取数 + 渲染」主干，看到真实数据。

**做什么**：

- [x] 建 `blog-web`：Vite + React + TS + Tailwind + shadcn/ui，目录结构（`src/pages`、`src/components`、`src/api`、`src/hooks`）
- [x] 设计稿 `tokens.css` 色板 → Tailwind 主题（暗色默认、亮色切换）
- [x] 封装 API 层（fetch + TanStack Query），Vite 代理打通后端
- [x] 首页（对应 `index.html`）：文章列表、分页、置顶卡、技术标签胶囊、侧栏
- [x] 详情页（对应 `post.html`）：正文渲染、代码高亮、阅读进度条、自动目录、相关文章
- [x] 明暗切换 + 响应式布局 + 404 页

**练 React**：组件拆分、props、列表渲染、useState/useEffect/useMemo、路由参数、TanStack Query（useQuery 加载态/缓存）

**顺手做**：

- [x] 修后端 bug：畸形 JSON / 缺字段返回 500 → 400
- [x] posts 表加 `summary`、`reading_minutes` 字段

**验收**：真实文章渲染成 GitHub 风格列表，分页能翻，详情代码块高亮，明暗主题切换正常

---

## 阶段② 账号 + 写作台（4–6 天）

**目标**：闭环「写文章」全流程，练表单和登录态。

**做什么**：

- [x] 登录/注册页（对应 `login.html`）：表单校验、错误提示
- [x] 写作台（对应 `write.html`）：Markdown 编辑 + 实时预览、发布/存草稿
- [x] token 存取（localStorage）、请求头自动带 Bearer、路由守卫（未登录跳登录页）
- [x] 我的文章管理：改（PUT）/删（DELETE）自己的文章
- [x] 退出登录、登录态全局管理
- [x] 站主资料后台化（C 方案）：站主资料迁数据库（site_settings + /api/site），小程序设置页 + web /settings 编辑，登录后完善资料引导

**练 React**：受控表单、Context/轻量状态库管登录态、路由守卫、useRef、防抖（预览联动）

**后端**：现有接口全够（register / login / posts CRUD）

**验收**：注册 → 登录 → 写一篇 → 发布 → 列表可见 → 改/删自己的文章，全流程通

---

## 阶段③ 内容体系补齐（5–8 天）

**目标**：把设计稿剩下的内容页立起来，这一阶段开始补后端。

**做什么**：

- [x] TIL 页（`til.html`）：瀑布流/时间线/紧凑三种排版切换、标签筛选、连续记录热力图
- [x] 系列专栏（`series.html`）：系列大卡、进度格、系列内目录
- [x] 项目集（`projects.html`）：项目卡、状态徽章、技术标签
- [x] 搜索页（`search.html`）：关键词搜索
- [x] 关于页（`about.html`）：时间线、侧栏统计
- [x] 后端新接口：`tags` / `tils` / `series` / `projects` 四组 CRUD + `GET /api/til/heatmap`（按天计数）+ `GET /api/search`（SQLite FTS5 全文搜索）
- [x] 首页"布景"接真数据：标签胶囊、📌 置顶、筛选按钮 ← tags；侧栏热力图 / TIL 卡 ← tils+heatmap 接口（现在是前端写死的演示数据）
- [x] 写作台双模式：文章 / TIL（TIL 模式：标签 ≤2、来源链接、280 字建议）

**练 React**：组件复用与组合、自定义 hooks、URL 参数与筛选状态同步、缓存失效策略

**验收**：TIL 三排版切换顺滑、热力图按记录点亮、系列进度格正确、搜索能出结果

---

## 阶段④ AI 问答（5–7 天）⭐ 简历亮点

**目标**：「问问这个博客」RAG 问答做成真功能。

**做什么**：

- [x] 后端：`POST /api/ai/ask` 流式接口（SSE）；RAG 检索层——关键词打分检索做「引用来源」（提问是自然语言，FTS5 trigram 整句匹配命中不了，拆词打分更合适），预留向量检索接口（进阶 A 换 PG 后升级）
- [x] 前端浮层（对应 `ai-overlay.js` 设计）：流式打字机回答、引用来源卡片（可跳原文）、推荐问题
- [x] 文章尾部「读完可以问」预设问题
- [x] 中断请求（AbortController）、Markdown 流式渲染

**练 React**：流式状态更新、复杂交互组件、动画性能、错误/加载态设计

**验收**：提问 → 流式回答逐字出现 → 引用来源可点击跳到文章对应位置（已达成；真实模型待 .env 填入 LLM_API_KEY，未配 key 时走 mock 流）

---

## 阶段⑤ Taro 小程序 + 发布（5–8 天）

**目标**：React 语法迁小程序，走通完整微信发布链路。

**做什么**：

- [x] 注册微信小程序账号（个人主体）→ 拿 AppID → 装微信开发者工具
- [x] 建 `blog-miniapp`（Taro + React + TS），五个页面对着 `miniapp/` 设计稿做：home / detail / publish / profile / ask
- [x] 复用 API 层和 TS 类型定义（顺手把共享类型抽进公共包，为 monorepo 做铺垫）——`shared/types.ts` 两端转发
- [x] 工程化收尾：单页壳架构（tab=视图切换，根治白闪）+ 自定义导航（含日夜滑块）+ 明暗主题系统 + BYOK 设置面板 + TIL 全文弹层 + Markdown 共用组件（代码块 copy）
- [x] 微信一键登录 UI（profile 微信一键登录按钮 + 点名字行内改名；后端 /api/auth/wechat + /api/auth/me 已验；AppSecret 已填 .env）
- [x] 页面补齐：我的文章/TIL 管理页（改/删）+ 发布视图编辑模式 + 关于页 + 搜索页 + 设置密码（微信号→网页端账密登录）
- [ ] 发布链路：Taro 构建 → 开发者工具导入 → 真机预览 → 上传体验版 → 提交审核 → 发布；体验版勾「不校验合法域名」联调。**执行手册：`docs/LAUNCH.md`（2026-12-18 定稿：体验版当天 / 备案部署关键路径 / 提审版合规改造三线并行）**

### 阶段⑤收尾杂项（2026-12-15 盘点，12-17 大部分收官）

- [x] push 到 Gitee（12-21 全部本地提交已推，历史实参扫描干净）
- [x] README / 架构图随阶段刷新（12-21 根目录 README.md 新建：架构图 + 三端一览 + 快速开始 + 文档索引）
- [x] web 搜索「打字即弹」下拉联想（12-17 补做）：防抖 250ms + 标题/标签 8 条 + ↑↓/Enter/Esc + 最近搜索
- [x] TIL 点赞（**只赞不藏**）：`til_likes` + `POST /api/til/:id/like`，web TilCard / 小程序全文弹层可赞
- [x] 「修改密码」验旧：`users.has_password`，已设密改密必须验旧；微信首次设密仍两框
- [x] 1.2k views 装饰数改真实阅读量（轻量版）：`posts.views` 详情非作者 +1，列表带 `views_total`
- [x] 「我的点赞」列表：`GET /posts|til/likes/mine`，web 四栏 tab + 小程序菜单（和收藏分开）
- [x] 后端练习接口收口：TIL `length`、`likes/clear`、`likes/stats`、`views/reset`、`:id/publish` + test.http 自测清单

**练 React**：同一套语法跨端、条件编译、小程序生命周期差异

**验收**：真机扫码能用，体验版发给朋友，审核提交流程走通

> 注：小程序正式发布要求接口域名 HTTPS + 已备案；开发/体验版不受限。想上线需准备备案域名。

---

## 阶段⑥ AI 内容生产线 · LangGraph.js（5–8 天）⭐ 毕业作

> 定稿（2026-12-15）。定位：可恢复、可审核的研究写作编排实验，**不是生产刚需**（删掉它博客照常跑；刚需是数据不丢、内容能管、权限安全、站点能跑、发布可控）。
> 架构分工（拍板）：**Agent 全放 Web 后台异步跑**，小程序只做读者端 + 轻通知——不碰调研写作、不同步请求、不轮询。
> 顺序（拍板）：当毕业作优先开工，与 ⑤ 收尾（发布链路等域名）并行，互不阻塞。

**一句话**：LangGraph.js 编排「选题 → 联网调研 → 大纲 → 草稿 → 进现有 posts 草稿箱（status=draft）→ /my 展示 → 人工审核发布」，表现数据回流下一轮选题。

**现状约束**：node:sqlite 不动、不引 PostgreSQL、不新做后台页（草稿走现有 posts 接口 → /my 展示）；checkpointer 用 SQLite 版**独立 `.db` 文件**（不和业务库共用，各拿各的写锁）；自托管没 cron 用 node-cron；搜索 API（Tavily/Serper 等）另申请，**调试先用 mock/缓存跑通再烧额度**；阅读量未就绪时「表现异常」缺口诚实返回"暂不诊断"。

**核心架构**（五节点）：选题 → 联网调研 → 大纲 → 草稿 → 存入写作台草稿箱。编排哲学：可检查、可中断、可重试（早期示例 clarify → plan → research → synthesize → write 同构）。
**技术**：StateGraph、Annotation.Root、条件边、Send 并行扇出、reducer 归约、checkpointer + thread_id、interrupt 人工审批、Store 长期记忆、webhook 通知、node-cron 定时。

**做什么**：

- [ ] 最小闭环（先 2–3 天试金石）：手动触发 → 出选题卡/草稿 → 写现有 posts 接口 status=draft → /my 展示 → 人工发布
- [ ] interrupt 人工审批：人选卡后才跑贵的调研写作
- [x] node-cron 定时只跑便宜选题节点（每周一 09:30 出 3 张，CRON_TOPIC 可调）+ 随时手动种子
- [ ] 数据驱动选题：画像/覆盖度/缺口/历史表现先算成 JSON → LLM 成卡 → 规则打分 → overlap_check → 人拍板。**overlap_check 顺序**：①tags/category 重叠（零成本）→ ②ai.js 拆词打分扫标题摘要 → ③LLM 语义比对（最后做）——别用 FTS5 MATCH（trigram 子串匹配整句命中不了，阶段④踩过）
- [ ] 选题卡最小字段：title、angle、audience、keywords、why_now、evidence_needed、overlap_check、status、source_signal、related_posts（每张卡回答：写给谁、为什么现在写、拿什么证据写、和旧文什么关系）
- [ ] **run_id 幂等键**（必做，防重复草稿）：interrupt/resume 会重跑节点函数、节点副作用执行两次——写草稿前先按 run_id 查存在则跳过；draft、checkpoint、指标记录全带 run_id
- [ ] **指标埋点从第 1 步就加**：人工修改率/引用覆盖率/恢复成功率/token 成本的原始记录第一天就落表（哪怕只 insert），第 6 步做的是聚合报表——后补没有基线
- [ ] 缺口诊断**先做覆盖度和时效两类**，系列断层/证据结构随后；「表现异常」等阅读量数据就绪再开 → 缺口卡（evidence + confidence），低置信不推，缺口是建议不是判决
- [ ] **诊断服务博主自己**（2026-12-17 拍板）：帮自己涨本事、攒面试素材，不是流量运营。输出像学习教练（短板 / 可讲的代表作 / 建议补的一篇）；面试视角单独一栏（主题聚类 → 能讲 5 分钟的 vs 经不起追问的）；只和上周的自己比。点赞/阅读只是证据
- [ ] 记忆分层：短期 checkpointer + thread_id（run 内中断恢复，**checkpointer 独立 `.db` 文件**，不和业务库抢写锁）；长期 Store/DB（倾向 SQLite 表）存画像、表现、选题历史、人工反馈（拒绝/修改也是记忆）；要摘要、过期、可删，不无限堆
- [ ] 生产链路进 Web 后台队列：贵活（调研写作）后台跑完用订阅消息/邮件推「草稿好了 / 3 张新卡待选」；小程序只读 + 轻通知 + 点一下触发，不阻塞不轮询
- [ ] SQLite 写锁：checkpointer 独立 `.db` 文件与业务库分开（根治抢锁）；Agent 写业务草稿放低峰、批量小、超时重试
- [ ] 旧文建议更新入口（后台）：90 天未更新 / 补证据缺口 / 读者提问反哺

**开工顺序**（6 步，先跑通再加糖）：

| 步骤 | 内容 | 验收 |
|---|---|---|
| 1 | 手动触发 + mock 调研 + 写 draft（**指标表同步建，run_id 幂等**） | /my 看到带 run_id 的草稿 |
| 2 | 接入真实搜索 API（先 mock/缓存跑通），串起五节点 | 五节点能跑通 |
| 3 | 加 checkpointer（独立 `.db` 文件） | 中途 kill 后能恢复 |
| 4 | interrupt 人工选卡 | 选卡前不触发调研 |
| 5 | node-cron 定时选题 | 每周出候选卡 | ✅ |
| 6 | 指标聚合报表 + 一篇真实发布 | 有数据可写进博客 |

> 「每日简报」排在第 4 步（最小闭环 + 审批）跑通之后做，不挡主线。

**每日使用优化**（让人天天打开的三件事：打开有东西看、三分钟完成一次操作、用得越久越值钱）：

- [ ] **今日简报**：每天首次打开写作台顶部一张卡「3 个缺口待补 · 2 张卡待选 · 1 篇旧文 90 天未更新 · 1 条提问未回」，每条可点进去处理——先"看"再决定"做不做"，不给空白输入框
- [ ] **单次操作 ≤3 分钟**：默认只跑便宜节点（选题卡/缺口诊断/旧文检查，秒级）；贵活后台队列 + 通知；每卡只给 1–3 个动作（选 / 弃 / 再想一个）
- [ ] **轻量胜利感**：存着、加更新备注、回提问、补证据、「今天 3 张都不选」都算今天用过了——不逼发布，不制造"今天又没写"焦虑
- [ ] **积累可见**：拒掉的卡不再重复提；改过的标题/角度下次更贴近口味；每周一页周报（选了几张/发了几篇/拒了几张及原因）；证据包复用提示（「3 个月前存过 5 个来源」）
- [ ] **每日节奏**：早上推简报（≤3 条不刷屏）→ 白天随手 3 分钟一条 → 周末一页周报；频率可调，推送是简报不是催稿
- [ ] **反模式清单（避免）**：打开先填长表单 / 每次等长任务 / 推送变催更 / 拒绝没被记住 / 只有发布才算成功
- [ ] **最小每日界面**：今日简报 + 待选卡（选/弃/再想一个）+ 缺口（去补/先记着）+ 后台队列进度

**关键决策**：

- 定时只跑便宜选题节点（3–5 张卡）；贵的调研写作由人选卡后触发，后台异步
- 草稿只进 draft，**发布必须人工审核**；Agent 入口在博主后台（写作台新建 / 选题卡列表 / 草稿详情补调研 / 旧文建议更新），不在读者端
- 不用于：紧急热点、强观点原创评论、涉密/未公开信息、纯个人经历文

**边界**：不保证爆款/质量上限；不自动发布；不替代人的观点和审核；数据不足诚实降级；缺口诊断可解释、可点回依据；别把"缺口"变成催更焦虑。

**练什么**：LangGraph.js 状态图编排、条件边/Send 扇出/reducer 归约、checkpointer 中断恢复、interrupt 人工审批、Store 长期记忆、与现有 Express/SQLite 集成

**验收**：草稿箱新增 draft 含 run_id、checkpoint_thread_id、来源、claim 映射；中断可恢复；至少一篇人工审核发布；指标有数可看（引用覆盖率、人工修改率、恢复成功率、token 成本、来源数）。面试说法："自动出草稿普通循环也能做；我用 LangGraph 换的是可观测、可中断、可恢复"。

**可借鉴**：Python——DeerFlow、Open Deep Research、AI Research Assistant、research-agent、seele-scholar-agent；JS/TS——llm-content-creator（持久化/异步）、blog-writing-agent（Send+Reducer）、Ghost Writer（人工确认发布）、Agentic Starter。

---

## 部署上线（约 1–2 天，阶段⑤要 HTTPS 域名时动手）

- [ ] 买便宜云服务器（学生价）+ 备案域名（小程序正式发布前置）
- [ ] nvm 装 Node ≥ 22.13（项目用到 node:sqlite，别用旧版 Node）
- [ ] pm2 挂 blog-api（进程守护 + 开机自启 + 日志）
- [ ] nginx 反代 + certbot 免费 SSL（笔记外必学的两件事）
- [ ] 写成博客：《从 0 部署上线》

---

## 进阶 A：NestJS + PostgreSQL 重写（3–5 天，主线完成后）

- [ ] 学 NestJS 三件套（模块/依赖注入/装饰器）+ Prisma 或 TypeORM
- [ ] 后端整体重写，SQLite → PostgreSQL，**对外接口保持不变**（前端零改动）
- [ ] 顺手升级：搜索 FTS5 → PG 全文检索，RAG 可升级 pgvector 向量检索
- [ ] 产出：博客系列「Express → NestJS 迁移记」

## 进阶 B（可选，1 天）

- [ ] Redis 阅读量计数器，或写「为什么这个项目不上 Redis」——面试聊起来更专业
- [ ] blog-web highlight.js 代码分割（当前 bundle 722KB，代码块高亮按需加载）
- [ ] JWT 登录加固：短时 access token + refresh token（服务端可撤销），改密码/封号时拉黑旧 token——开放注册或上线前做，配合 Redis 黑名单

## 进阶 C（远期）：Java/Spring 补课

> 背景：公司是 Java 后端 + Vue 前端。定案「先 Node 出作品、后补 Java」——REST/JWT/SQL 内功可迁移，转 Spring 只是换框架语法。

- [ ] Spring Boot 把 blog-api 用 Java 重写一遍（接口不变，前端零改动）
- [ ] 对应技术栈：Spring Boot + MyBatis/JPA + MySQL + Flyway（迁移「两本账」概念原样套用）
- [ ] 产出：博客系列「Node → Spring 同一个 API 的两种写法」

---

## 贯穿全程

| 事项 | 说明 |
|---|---|
| TypeScript | 全程，前端/小程序/进阶后端都是 |
| 博客素材 | 每个阶段至少一篇文章——项目做完，博客内容也有了 |
| Git | 中文 Conventional Commits 提交 |
| README | 每阶段更新架构图和接口文档 |
| 简历节奏 | 阶段④结束后可开始投递——「全栈 + AI 问答」的故事已成立 |

**总工期估计**：主线 ①–⑤ 约 22–34 个工作日（每天 1–2 小时约 4–6 周）；进阶 A/B 再加 1–2 周。
