// 【测试】边界与错误 4 用例：bug 的老家——空值、越界、坏格式、超限各来一针。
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

function postReq(body) {
  return fetch(`${base}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('边界与错误', () => {
  it('空标题发文应该 400', async () => {
    const r = await postReq({ content: '只有正文' })
    expect(r.status).toBe(400)
    expect((await r.json()).message).toBe('标题和内容不能为空')
  })

  it('非法分类应该 400', async () => {
    const r = await postReq({ title: '标题', content: '内容', category: '不存在的分类' })
    expect(r.status).toBe(400)
  })

  it('非法 JSON 请求体应该 400', async () => {
    const r = await postReq('{这不是JSON')
    expect(r.status).toBe(400)
    expect((await r.json()).message).toBe('JSON 格式不对')
  })

  it('超过 2MB 的请求体应该 413（不是 500）', async () => {
    const r = await postReq({ title: '巨型文', content: 'x'.repeat(3 * 1024 * 1024) })
    expect(r.status).toBe(413)
  })
})
