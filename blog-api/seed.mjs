// blog-api/seed.mjs — 灌开发用样例数据（Node 发送，UTF-8 不会乱码）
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
    content:
      '用 Node 内置的 node:sqlite 就不用装数据库了，数据保存在 blog.db 文件里，首次启动自动建表。Express 5 的路由和中间件写起来也很顺手。',
    reading_minutes: 3,
  },
  {
    title: 'React 练习：TanStack Query 取数',
    summary: 'useQuery 管加载态和缓存，告别手写 useEffect',
    content: 'useQuery 帮我们管加载态、错误态和缓存，组件里只写「要什么数据」。',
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
