# tom's notes · 设计规范

> 面向 blog-api（Express 5 + SQLite + JWT）的网页端 / 小程序端 UI 设计方案。
> 视觉方向：**GitHub 开发者风格（Dev Notes）**——终端质感、等宽字元信息、明暗双主题。
> 高保真稿位于 `web/`、`miniapp/`，设计令牌位于 `shared/tokens.css`。

## 1. 设计定位

个人全栈技术博客（**前端 + 后端 + AI**），气质向开发者工具看齐（GitHub / 终端 / 代码编辑器）：

- 关键词：暗色打底、等宽字、语法色、渐变强调、终端窗口、命令行文案
- 风格：GitHub Dark 色板 + 可切换亮色主题；圆角卡片 8–12px；点阵纹理背景
- 文案说「行话」：`$ cat latest.md`、`./posts`、`// 目录`、`$ publish`
- 交互优先：打字机、热力图、阅读进度、自动目录、代码块复制、明暗切换

## 2. 色彩系统（暗色默认 / 亮色可切换）

| 令牌 | 暗色 | 亮色 | 用途 |
|---|---|---|---|
| `--bg` | `#0D1117` | `#F6F8FA` | 页面底 |
| `--card` | `#161B22` | `#FFFFFF` | 卡片 |
| `--card2` | `#1C232D` | `#F0F3F6` | 卡片头部/斑马 |
| `--text` | `#E6EDF3` | `#1F2328` | 正文 |
| `--muted` | `#8B949E` | `#59636E` | 元信息 |
| `--line` | `#30363D` | `#D1D9E0` | 描边 |
| `--green` | `#3FB950` | `#1A7F37` | 主操作 / 提示 |
| `--blue` | `#58A6FF` | `#0969DA` | 链接 / 选中 |
| `--purple` | `#BC8CFF` | `#8250DF` | 系列 / 强调 |
| `--orange` | `#F0883E` | `#BC4C00` | 置顶 / 警示 |
| `--pink` | `#FF7B72` | `#CF222E` | 行内代码 / 危险 |

渐变强调：`linear-gradient(90deg, blue, purple, pink)`，用于主标题关键词和阅读进度条。

## 3. 字体与排版

```css
--sans: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;  /* 正文 */
--mono: "JetBrains Mono", "Fira Code", Consolas, monospace;           /* 元信息·代码·UI标签 */
```

| 场景 | 规格 |
|---|---|
| Hero 标题 | 50px / 800 / 渐变强调词 |
| 文章标题 | 40px / 800 |
| 章节标题 | 25px / 下边框 1px |
| 正文 | 16.5px / 行高 1.85 |
| 元信息 | mono 12–13px（日期 · 时长 · 阅读数） |
| UI 标签 | mono 11–13px（`$`、`./`、`//` 前缀） |

## 4. 核心组件

| 组件 | 说明 |
|---|---|
| 终端窗口 | 三色圆点 + 文件名标题栏 + 语法高亮 + 打字机效果 |
| 代码块 | 标题栏（文件名/语言徽章/copy 按钮）+ 行号 + highlight.js |
| 提示块 callout | TIP 绿 / WARNING 黄 / BUG 粉，mono 标题 |
| 文章卡片 | 圆角 12 卡片，hover 蓝描边 + 右移 4px；mono 元信息行 |
| 技术标签 | 胶囊描边按技术着色：Node 绿 / Express 紫 / SQLite 橙 / Security 粉 / JWT·TS 蓝 / React 青 / Vue 翠 / AI 粉 |
| 提交热力图 | 18 周 × 7 天方格，GitHub 四级绿（亮色主题配套浅绿） |
| 系列进度 | 紫色圆点进度条 |
| 阅读进度 | 顶部 3px 渐变条 + 目录处百分比 |
| 目录 TOC | 自动生成 + 滚动高亮 + 蓝色左边线 |
| 操作栏 | 左侧悬浮圆钮：赞 / 藏 / 评 / 分享 |
| 筛选器 | mono 胶囊按钮，选中蓝描边蓝底 |
| 明暗切换 | `data-theme="light"` 变量整套切换，代码高亮主题同步 |

## 5. 布局

- 网页首页：Hero 双栏（文案 + 终端窗）→ 列表 1fr + 侧栏 310px
- 文章页：三栏（操作栏 56px + 正文 760px + 目录 260px），响应式逐级收敛
- 小程序：375×812，卡片式列表 + 底部 TabBar（home / write / me）

## 6. 信息架构与 API 对应

| 界面 | 接口 |
|---|---|
| 注册/登录 | `POST /api/auth/register`、`POST /api/auth/login` |
| 文章列表 | `GET /api/posts?page=&size=` |
| 文章详情 | `GET /api/posts/:id` |
| 发布 | `POST /api/posts`（需登录） |
| 编辑/删除 | `PUT/DELETE /api/posts/:id`（仅作者） |
| TIL 列表 | `GET /api/til?tag=&page=` |
| 发布 TIL | `POST /api/til`（需登录，title ≤ 60 字，tags ≤ 2） |
| AI 问答 | `POST /api/ai/ask`（SSE 流式；RAG：文章切块 → 向量检索 3~5 段 → 带出处作答） |

按当前 API 能力取字段（title / content / author / created_at）；summary、cover、分类、标签预留。

## 7. 交互清单（demo 已实现）

- 首页：打字机代码块、热力图生成、筛选切换、明暗切换
- 文章页：阅读进度条、目录滚动高亮、代码块行号/copy、锚点、点赞、复制链接、回顶、明暗切换（同步 highlight.js 主题）
- 登录：Tab 切换、明暗切换
- 写文章：文章 / TIL 双模式（文章模式：分类单选 + 标签≤3；TIL 模式：标签≤2、来源、280 字建议）、双栏实时预览、工具栏、字数统计
- TIL（融入式设计）：前台 `/til` 页（瀑布流·时间线·紧凑三种排版 + 标签筛选 + 连续记录热力图）；首页流内穿插 TIL 迷你卡 + 侧栏 latest til；小程序首页 TIL 卡片、发布页 TIL 模式、个人页「我的 TIL」
- series / projects / about：系列进度格与目录、项目卡（状态徽章/技术标签/星标）、时间线与联系入口；全站导航互通，明暗切换通用
- AI 问答（问问这个博客 · RAG）：网页端 ✨ 浮层对话（流式打字机 + 引用来源卡片可跳原文 + 推荐问题），文章尾部「读完可以问」预设问题；小程序端全屏问答页（首页搜索旁 ✦ / 详情问AI / 我的菜单入口）
- 状态与边界：搜索结果页（骨架屏 → 关键词高亮结果 / 空态可转问 AI）、注册表单（用户名/密码/确认密码独立于登录）、404 页、作者视图（编辑/删除入口 + 删除确认弹窗 + toast）；导航搜索框为真输入，回车进结果页
- 原始 TIL 独立后台参考稿存档于 `fe-ai-til-editor.html`（不参与展示）

## 8. 后续导入 Figma

HTML 稿可通过 **html.to.design** 导入；`shared/tokens.css` 的双主题变量可映射为 Figma Variables 的两组 Mode（Dark / Light）。
