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
      '用 Node 内置的 node:sqlite 就不用装数据库了，数据保存在 blog.db 文件里，首次启动自动建表。',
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
]

for (const post of samples) {
  const res = await fetch(`${base}/posts`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify(post),
  })
  console.log(res.status, post.title)
}
