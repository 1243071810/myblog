// 【工具】灌开发用样例数据（Node 发送，UTF-8 不会乱码；curl 在 Windows 终端发中文会乱码）。
// 用法：先启动后端 node src/app.js，再在 blog-api/ 目录运行：node seed.mjs
//
// 会清掉什么（只动样例，不碰你自己的数据）：
//   - demo 开头的用户 + 他们的文章和 TIL（历史灌数据留下的）
//   - 全部 series / projects（站点目录类样例，重灌一份）
//   - 用剩下的空标签
// 你自己账号写的文章 / TIL 一律保留。
import { DatabaseSync } from 'node:sqlite'

const base = 'http://localhost:3000/api'
const headers = { 'Content-Type': 'application/json' }

const db = new DatabaseSync(new URL('./blog.db', import.meta.url))
// 先清 demo 账号的旧样例（posts / tils 有外键，按顺序删）
db.exec(`DELETE FROM post_tags WHERE post_id IN (SELECT id FROM posts WHERE author_id IN (SELECT id FROM users WHERE username LIKE 'demo%'))`)
db.exec(`DELETE FROM til_tags WHERE til_id IN (SELECT id FROM tils WHERE author_id IN (SELECT id FROM users WHERE username LIKE 'demo%'))`)
db.exec(`DELETE FROM posts WHERE author_id IN (SELECT id FROM users WHERE username LIKE 'demo%')`)
db.exec(`DELETE FROM tils WHERE author_id IN (SELECT id FROM users WHERE username LIKE 'demo%')`)
db.exec(`DELETE FROM users WHERE username LIKE 'demo%'`)
db.exec('DELETE FROM series')
db.exec('DELETE FROM projects')
db.exec('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM post_tags) AND id NOT IN (SELECT tag_id FROM til_tags)')
// 上面是直接 SQL 删的，没走接口，搜索影子表会留下孤儿索引 → 搜索结果重复。顺手清掉。
db.exec(`DELETE FROM search_docs WHERE kind = 'post' AND ref_id NOT IN (SELECT id FROM posts)`)
db.exec(`DELETE FROM search_docs WHERE kind = 'til' AND ref_id NOT IN (SELECT id FROM tils)`)
console.log('已清空 demo 样例（你自己账号的内容保留）')

const username = 'demo' + Date.now()
await fetch(`${base}/auth/register`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ username, password: 'pass123' }),
})
const login = await (
  await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ username, password: 'pass123' }),
  })
).json()
const auth = { ...headers, Authorization: 'Bearer ' + login.token }

const samples = [
  {
    title: 'Express 5 + SQLite 搭博客后端',
    summary: '不用装数据库，Node 内置的 node:sqlite 一个文件搞定',
    content: `学后端最快的方式不是刷教程，而是**真的把一个能用的服务跑起来**。这篇文章记录我用 Express 5 + node:sqlite + JWT 从零搭建博客后端的完整过程。

## 整体架构与数据流

一次请求经过四层：路由接收参数 → 中间件校验鉴权 → 数据库读写 → 统一格式返回。刻意保持扁平，不做过度分层。

:::tip
本项目不需要另外安装数据库，数据保存在 \`blog.db\` 文件里，首次启动时会自动建表。Node.js ≥ 22.13 即可（需要内置的 \`node:sqlite\` 模块）。
:::

### 项目结构

路由、中间件、数据库各司其职。对于个人博客这种规模，三四个文件就是最好的架构：

\`\`\`bash
blog-api/
├── src/
│   ├── app.js            # 入口：服务 + 中间件 + 路由
│   ├── db.js             # SQLite 连接与建表
│   └── routes/
│       ├── auth.js       # 注册 / 登录
│       └── posts.js      # 文章 CRUD
├── test.http             # 接口测试
└── package.json
\`\`\`

### 数据表设计

只有两张表：\`users\` 和 \`posts\`。\`author_id\` 关联用户，删除文章时只允许作者本人操作：

\`\`\`sql
CREATE TABLE IF NOT EXISTS posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL,
  author_id  INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
\`\`\`

## 核心实现

### JWT 鉴权中间件

登录成功后签发 7 天有效期的 Token，放在请求头 \`Authorization: Bearer <token>\` 里。校验失败返回 401：

\`\`\`js
function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: '请先登录' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: '登录已过期，请重新登录' });
  }
}
\`\`\`

:::warn
默认的 \`JWT_SECRET\` 上线前必须换成随机长字符串，否则等于没加密。最好在启动时检查环境变量，没有配置就直接拒绝启动。
:::

## 踩过的坑

:::bug
Windows 路径写进 SQLite 时，反斜杠会被当转义符，路径直接坏掉。用 \`path.join(__dirname, '../blog.db')\` 生成跨平台路径。
:::

- **列表查询变慢**：文章多了以后按 \`author_id\` 查询明显变卡，加上索引立刻恢复
- **异步错误直接崩服务**：Express 5 会把异步路由抛出的 rejection 自动送进错误中间件

## 总结

> 框架的升级，本质上是把过去的经验固化成默认行为。

主要接口的预期状态码一览：

| 接口 | 方法 | 成功 | 失败 |
|---|---|---|---|
| /auth/register | POST | 201 | 409 用户名已存在 |
| /auth/login | POST | 200 | 401 密码错误 |
| /posts/:id | PUT | 200 | 403 非作者本人 |
| /posts/:id | DELETE | 200 | 404 文章不存在 |`,
    category: 'backend',
    tags: ['Node.js', 'Express', 'SQLite'],
    reading_minutes: 8,
  },
  {
    title: 'React 练习：TanStack Query 取数',
    summary: 'useQuery 管加载态和缓存，告别手写 useEffect',
    category: 'frontend',
    tags: ['React', 'TypeScript'],
    content: `useQuery 帮我们管加载态、错误态和缓存，组件里只写「要什么数据」。

## 一行代码的取数

\`\`\`ts
const { data, isPending, error } = usePosts(page, 5)
\`\`\`

对比手写 useEffect + setState，省掉的不只是行数，还有竞态、缓存和重试这些坑。`,
    reading_minutes: 2,
  },
  {
    title: '设计稿 tokens.css 接进 Tailwind 主题',
    summary: '一套色板变量，暗色默认亮色可切',
    category: 'engineering',
    tags: ['Tailwind', 'TypeScript'],
    content: '把设计稿的色板令牌映射成 Tailwind 工具类，明暗主题只靠 CSS 变量切换。',
    reading_minutes: 2,
  },
  {
    title: 'JWT 鉴权实践：Token 该存在哪里？',
    summary: 'localStorage、Cookie、内存三种方案的 XSS / CSRF 风险对比',
    category: 'backend',
    tags: ['JWT', 'Security', 'Express'],
    content: '三种存储方案各有权衡，个人项目里最终的取舍，附刷新 Token 的简单实现。',
    reading_minutes: 5,
  },
  {
    title: 'TypeScript 泛型入门：从 any 到类型安全',
    summary: '把 any 换成泛型，编译器开始真正帮你干活',
    category: 'frontend',
    tags: ['TypeScript'],
    content: '泛型是 TypeScript 里最值得先学透的特性之一，写工具函数时尤其明显。',
    reading_minutes: 4,
  },
  {
    title: 'React 19 新特性速览：Actions 与 useOptimistic',
    summary: '表单提交和乐观更新变得更顺手了',
    category: 'frontend',
    tags: ['React', 'TypeScript'],
    content: 'React 19 把表单异步流程收进了 Actions，乐观更新也有官方 Hook 了。',
    reading_minutes: 4,
  },
  {
    title: 'Express 中间件是怎么一层层跑起来的',
    summary: '洋葱模型图解：req/res 如何穿过中间件链',
    category: 'backend',
    tags: ['Express', 'Node.js'],
    content: '理解 next() 的执行顺序，很多「中间件不生效」的问题一眼就能看穿。',
    reading_minutes: 3,
  },
  {
    title: 'Vue 3 组合式 API 对照 React Hooks',
    summary: '同一套思维，两种写法：ref 对 useState，watch 对 useEffect',
    category: 'frontend',
    tags: ['Vue', 'React'],
    content: '从 React 转 Vue 或反过来，先搞清这三组对应关系就够了。',
    reading_minutes: 6,
  },
  {
    title: '从零实现一个流式 AI 对话组件',
    summary: 'SSE、Markdown 增量渲染与打字机效果，纯 fetch + ReadableStream',
    category: 'ai',
    tags: ['React', 'AI'],
    content: '用 React + TypeScript 手写 ChatGPT 式的流式对话 UI，解决增量 Markdown 闪烁、代码块未闭合、自动滚动、中断请求等真实问题。不依赖 AI SDK，纯 fetch + ReadableStream 实现。',
    reading_minutes: 6,
  },
]

// —— 1. 文章（带标签；按 samples 顺序记下 id，后面挂系列用） ——
const postIds = []
for (const post of samples) {
  const res = await fetch(`${base}/posts`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(post),
  })
  const body = await res.json()
  postIds.push(body.id)
  console.log(res.status, post.title)
}
// samples 顺序与 postIds 一一对应：0:Express5 1:TanStack 2:tokens 3:JWT 4:泛型 5:React19 6:中间件 7:Vue3 8:流式AI

// —— 2. 系列（post_ids 数组顺序 = 系列内顺序；planned 是进度格总数，可以大于实际篇数） ——
const seriesSamples = [
  {
    name: 'Express 5 实战',
    description: '用一个博客后端串起 Express 5 的全部新特性：路由、鉴权、数据库、部署，边做边学。',
    planned: 4,
    post_ids: [postIds[0], postIds[6], postIds[3]],
  },
  {
    name: 'React 实战',
    description: '渲染性能、状态管理、Server Components —— 用真实项目里遇到的问题驱动学习。',
    planned: 5,
    post_ids: [postIds[1], postIds[5], postIds[4], postIds[7]],
  },
  {
    name: 'AI 应用前端工程',
    description: '从流式对话 UI 到 Function Calling Agent，把大模型接进真实前端产品要解决的工程问题。',
    planned: 8,
    post_ids: [postIds[8], postIds[2]],
  },
]
for (const s of seriesSamples) {
  const res = await fetch(`${base}/series`, { method: 'POST', headers: auth, body: JSON.stringify(s) })
  console.log(res.status, 'series:', s.name)
}

// —— 3. 项目集 ——
const projectSamples = [
  {
    name: 'blog-api', icon: '📝', status: 'live',
    tech: ['Node.js', 'Express', 'SQLite', 'JWT'],
    description: '本站的后端。Express 5 + node:sqlite + JWT，零外部数据库依赖，一个 blog.db 文件跑起来。支持文章 CRUD、分页与作者权限校验。',
    code_url: 'https://gitee.com/shenyeyouwo666/myblog',
    stars: 12,
  },
  {
    name: 'stream-chat', icon: '💬', status: 'live',
    tech: ['React', 'TypeScript', 'LLM', 'SSE'],
    description: '流式 AI 对话组件：SSE 解析、Markdown 增量渲染、打字机光标、中断与重试。不依赖 AI SDK，纯 fetch + ReadableStream 实现。',
    stars: 38,
  },
  {
    name: 'til-notes', icon: '⚡', status: 'wip',
    tech: ['Node.js', 'Express'],
    description: '短笔记（TIL）的记录与展示系统：快速记录、标签归档、瀑布流/时间线排版，发布即双端可见。就是你现在看到的 /til。',
    stars: 7,
  },
  {
    name: 'webgpu-summary', icon: '🧪', status: 'lab',
    tech: ['WebGPU', 'Transformers.js', 'on-device'],
    description: '浏览器本地跑小模型做文本摘要：不调 API、不上服务器。实测首 token 延迟、显存占用与模型缓存策略的实验仓库。',
    stars: 21,
  },
]
for (const p of projectSamples) {
  const res = await fetch(`${base}/projects`, { method: 'POST', headers: auth, body: JSON.stringify(p) })
  console.log(res.status, 'project:', p.name)
}

// —— 4. TIL 短笔记（created_at 补发历史日期，热力图才有得亮） ——
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString()
const tilSamples = [
  { title: 'text-wrap: balance 让标题换行更好看', tags: ['CSS'], days: 0, content: '多行标题不再出现最后一行只剩一个字的情况，Chrome 114+ / Safari 17.5+ 都支持。\n\n```css\nh1, h2 { text-wrap: balance; }\n```' },
  { title: 'Promise.withResolvers()', tags: ['JS'], days: 1, content: '不用再在外面声明 resolve 变量了，ES2024 已全面可用。\n\n```js\nconst { promise, resolve } = Promise.withResolvers();\n```' },
  { title: '让模型稳定输出 JSON 的小技巧', tags: ['LLM'], days: 2, content: '开启 Structured Outputs 并传 JSON Schema，比在 Prompt 里写「请输出 JSON」可靠得多，解析失败率从约 3% 降到 0。' },
  { title: 'useDeferredValue 做搜索防抖', tags: ['React'], days: 3, content: '比 setTimeout 防抖更自然：输入不卡，列表延后渲染。\n\n```js\nconst dq = useDeferredValue(query);\n```' },
  { title: 'Chrome 可以直接覆盖接口响应', tags: ['DevTools'], days: 5, content: 'Network 面板右键 → Override content，不用改后端就能 mock 数据，刷新后依然生效。' },
  { title: 'View Transitions 做页面切换动画', tags: ['CSS', 'JS'], days: 6, content: '一行代码实现 SPA 页面切换的淡入淡出。\n\n```js\ndocument.startViewTransition(() => render());\n```' },
  { title: 'Token 计数别用字符数估算', tags: ['AI'], days: 8, content: '中文 1 个字大约 1～2 个 token，用 tiktoken 的 WASM 版在前端精确计算，避免超出上下文窗口。' },
  { title: '小程序里也能流式输出', tags: ['小程序', 'LLM'], days: 9, content: 'wx.request 开启 enableChunked，监听 onChunkReceived 即可，需基础库 2.20.2+。' },
  { title: 'SQLite FTS5 的 trigram 分词', tags: ['SQLite'], days: 12, content: '中文全文检索别用默认分词。trigram 按 3 字滑窗切，子串搜得到；短词（<3 字）还得 LIKE 兜底。' },
  { title: 'Vite 的 proxy 配置别忘了 changeOrigin', tags: ['Vite'], days: 15, content: '本地开发代理到后端 3000 端口时，changeOrigin: true 不写，Host 头还是前端的，某些后端会 404。' },
  { title: 'Express 5 异步错误自动进错误中间件', tags: ['Express'], days: 20, content: '路由处理函数返回的 Promise reject 会被 Express 5 自动送进错误中间件，不用再手写 try/catch 包一层。' },
  { title: 'git reset 提交前先解除 VSCode 的预暂存', tags: ['Git'], days: 26, content: 'VSCode 会预暂存所有改动，git commit 会一锅端。提交前先 git reset 再按文件分组 add。' },
]
for (const t of tilSamples) {
  const res = await fetch(`${base}/til`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({
      title: t.title,
      content: t.content,
      tags: t.tags,
      created_at: daysAgo(t.days),
    }),
  })
  console.log(res.status, 'til:', t.title)
}

console.log('样例数据灌完：' + postIds.length + ' 篇文章 / ' + seriesSamples.length + ' 个系列 / ' + projectSamples.length + ' 个项目 / ' + tilSamples.length + ' 条 TIL')
