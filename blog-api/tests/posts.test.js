// 【测试】文章主链路 6 用例：注册→登录→发文→列表→越权改→删除。
// 守"核心功能坏"的风险区——这是用户从进门到干成事的完整路径。
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import app from '../src/app.js'

let server, base
let token
let postId

beforeAll(async () => {
  server = app.listen(0)
  base = `http://127.0.0.1:${server.address().port}`
})
afterAll(() => new Promise((r) => server.close(r)))

describe('文章主链路', () => {
  it('注册应该 201', async () => {
    const r = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testowner', password: 'secret123' }),
    })
    expect(r.status).toBe(201)
    const body = await r.json()
    expect(body.username).toBe('testowner')
  })

  it('登录应该拿到 token', async () => {
    const r = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testowner', password: 'secret123' }),
    })
    expect(r.status).toBe(200)
    const body = await r.json()
    expect(typeof body.token).toBe('string')
    token = body.token
  })

  it('发文应该 201', async () => {
    const r = await fetch(`${base}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: '测试文章', content: '正文内容', category: 'backend' }),
    })
    expect(r.status).toBe(201)
    postId = (await r.json()).id
    expect(typeof postId).toBe('number')
  })

  it('列表应该能查到刚发的文章', async () => {
    const r = await fetch(`${base}/api/posts?page=1&size=10`)
    expect(r.status).toBe(200)
    const body = await r.json()
    expect(body.list.some((p) => p.id === postId)).toBe(true)
  })

  it('改别人的文章应该 403', async () => {
    // 注册并登录一个"别人"
    await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'intruder', password: 'hack1234' }),
    })
    const login = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'intruder', password: 'hack1234' }),
    })
    const otherToken = (await login.json()).token

    const r = await fetch(`${base}/api/posts/${postId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otherToken}` },
      body: JSON.stringify({ title: '我要篡改' }),
    })
    expect(r.status).toBe(403)
  })

  it('删除自己的文章应该成功，再查应该 404', async () => {
    const del = await fetch(`${base}/api/posts/${postId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(del.status).toBe(200)
    expect((await del.json()).message).toBe('删除成功')

    const again = await fetch(`${base}/api/posts/${postId}`)
    expect(again.status).toBe(404)
  })
})
