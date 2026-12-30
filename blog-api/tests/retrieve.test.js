// 【测试】RAG 检索 3 用例：守"AI 答非所问"的风险区。
// 走 /api/ai/context（只检索拼提示词、不调模型）——真实链路、零 LLM 成本。
// 第 3 个用例是今天 bestWindow 修复的防复发疫苗：关键词埋长文尾部，必须进提示词。
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import app from '../src/app.js'
import { db } from '../src/db.js'

let server, base
let uid // 资料作者（posts.author_id 有外键，先造个真用户）

beforeAll(async () => {
  server = app.listen(0)
  base = `http://127.0.0.1:${server.address().port}`
  uid = Number(db.prepare("INSERT INTO users (username, password) VALUES ('retriever', 'x')").run().lastInsertRowid)
  // 造两条测试资料
  const ins = db.prepare(
    "INSERT INTO posts (title, content, summary, status, author_id) VALUES (?, ?, ?, 'published', ?)",
  )
  ins.run('Docker 镜像构建入门', '讲 docker build 的基础知识。', 'docker 入门', uid)
  ins.run('Redis 缓存实践', '讲缓存的通用知识。', 'redis 入门', uid)
})
afterAll(() => new Promise((r) => server.close(r)))

describe('RAG 检索（/api/ai/context）', () => {
  it('返回结构应该合法：sources 数组 + messages 数组', async () => {
    const r = await fetch(`${base}/api/ai/context?q=Docker%20镜像`)
    expect(r.status).toBe(200)
    const body = await r.json()
    expect(Array.isArray(body.sources)).toBe(true)
    expect(Array.isArray(body.messages)).toBe(true)
    expect(body.messages[0].role).toBe('system')
  })

  it('标题命中的资料应该排最前', async () => {
    const r = await fetch(`${base}/api/ai/context?q=Docker%20镜像怎么构建`)
    const body = await r.json()
    expect(body.sources[0].title).toBe('Docker 镜像构建入门')
  })

  it('防复发：关键词埋在长文尾部也必须进提示词（段落窗口生效）', async () => {
    // 造一篇 2500 字的长文，独一无二的词埋在最尾部——老 bug 是"只砍开头 1200 字"，尾部会被扔掉
    const longBody = '填充段落。'.repeat(400) + ' 结论关键词 unicornzebra 在此。'
    db.prepare(
      "INSERT INTO posts (title, content, status, author_id) VALUES (?, ?, 'published', ?)",
    ).run('超长文档测试', longBody, uid)

    const r = await fetch(`${base}/api/ai/context?q=unicornzebra%20是什么`)
    const body = await r.json()
    const userMsg = body.messages.find((m) => m.role === 'user').content
    // 窗口截取生效 = 尾部关键词出现在喂给模型的提示词里
    expect(userMsg).toContain('unicornzebra')
  })
})
