// 【工具】灌开发用样例数据（Node 发送，UTF-8 不会乱码；curl 在 Windows 终端发中文会乱码）。
// 用法：先启动后端 node src/app.js，再在 blog-api/ 目录运行：node seed.mjs
import { DatabaseSync } from 'node:sqlite'

const base = 'http://localhost:3000/api'
const headers = { 'Content-Type': 'application/json' }

const db = new DatabaseSync(new URL('./blog.db', import.meta.url))
db.exec('DELETE FROM posts')
console.log('已清空 posts（users 保留）')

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
    reading_minutes: 8,
  },
  {
    title: 'React 练习：TanStack Query 取数',
    summary: 'useQuery 管加载态和缓存，告别手写 useEffect',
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
    content: '把设计稿的色板令牌映射成 Tailwind 工具类，明暗主题只靠 CSS 变量切换。',
    reading_minutes: 2,
  },
  {
    title: 'JWT 鉴权实践：Token 该存在哪里？',
    summary: 'localStorage、Cookie、内存三种方案的 XSS / CSRF 风险对比',
    content: '三种存储方案各有权衡，个人项目里最终的取舍，附刷新 Token 的简单实现。',
    reading_minutes: 5,
  },
  {
    title: 'TypeScript 泛型入门：从 any 到类型安全',
    summary: '把 any 换成泛型，编译器开始真正帮你干活',
    content: '泛型是 TypeScript 里最值得先学透的特性之一，写工具函数时尤其明显。',
    reading_minutes: 4,
  },
  {
    title: 'React 19 新特性速览：Actions 与 useOptimistic',
    summary: '表单提交和乐观更新变得更顺手了',
    content: 'React 19 把表单异步流程收进了 Actions，乐观更新也有官方 Hook 了。',
    reading_minutes: 4,
  },
  {
    title: 'Express 中间件是怎么一层层跑起来的',
    summary: '洋葱模型图解：req/res 如何穿过中间件链',
    content: '理解 next() 的执行顺序，很多「中间件不生效」的问题一眼就能看穿。',
    reading_minutes: 3,
  },
  {
    title: 'Vue 3 组合式 API 对照 React Hooks',
    summary: '同一套思维，两种写法：ref 对 useState，watch 对 useEffect',
    content: '从 React 转 Vue 或反过来，先搞清这三组对应关系就够了。',
    reading_minutes: 6,
  },
]

for (const post of samples) {
  const res = await fetch(`${base}/posts`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(post),
  })
  console.log(res.status, post.title)
}
