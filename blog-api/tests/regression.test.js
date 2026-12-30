// 【测试】防复发疫苗 2 用例：每个都对应今天真实事故——测的不是功能，是"教训"。
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import app from '../src/app.js'

let server, base, token

beforeAll(async () => {
  server = app.listen(0)
  base = `http://127.0.0.1:${server.address().port}`
  await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'testowner', password: 'secret123' }),
  })
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'testowner', password: 'secret123' }),
  })
  token = (await login.json()).token
})
afterAll(() => new Promise((r) => server.close(r)))

describe('防复发疫苗', () => {
  it('/api/health 必须存在且返回 ok:true（曾整个缺失，验收无从谈起）', async () => {
    const r = await fetch(`${base}/api/health`)
    expect(r.status).toBe(200)
    expect((await r.json()).ok).toBe(true)
  })

  it('107KB 正文必须能发布（曾因默认 100KB 上限直接 500）', async () => {
    const r = await fetch(`${base}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: '长文', content: 'x'.repeat(107 * 1024) }),
    })
    expect(r.status).toBe(201)
  })
})
