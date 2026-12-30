// 【测试】auth 中间件 5 用例：守的是"越权=最疼"的风险区。
// 思路：直接调中间件（不起服务器），验四种 token 状态 + 白名单判定。
import { describe, it, expect } from 'vitest'
import jwt from 'jsonwebtoken'
import { auth, ownerOnly } from '../src/middleware/auth.js'

// 最小 req/res 桩：只实现中间件用到的 status/json
function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this },
    json(b) { this.body = b; return this },
  }
}

function runAuth(token) {
  const req = { headers: token ? { authorization: `Bearer ${token}` } : {} }
  const res = mockRes()
  let nextCalled = false
  auth(req, res, () => { nextCalled = true })
  return { req, res, nextCalled }
}

describe('auth 中间件', () => {
  it('没带 token 应该 401', () => {
    const { res, nextCalled } = runAuth('')
    expect(res.statusCode).toBe(401)
    expect(res.body.message).toBe('请先登录')
    expect(nextCalled).toBe(false)
  })

  it('乱七八糟的 token 应该 401', () => {
    const { res, nextCalled } = runAuth('不是token是垃圾')
    expect(res.statusCode).toBe(401)
    expect(nextCalled).toBe(false)
  })

  it('过期 token 应该 401', () => {
    // 签一个 1 秒前就过期的票
    const expired = jwt.sign({ id: 1, username: 'testowner' }, 'test-secret-for-unit-tests', { expiresIn: '-1s' })
    const { res, nextCalled } = runAuth(expired)
    expect(res.statusCode).toBe(401)
    expect(nextCalled).toBe(false)
  })

  it('有效 token 应该放行并带上用户信息', () => {
    const token = jwt.sign({ id: 42, username: 'testowner' }, 'test-secret-for-unit-tests', { expiresIn: '1h' })
    const { req, res, nextCalled } = runAuth(token)
    expect(nextCalled).toBe(true)
    expect(req.user.id).toBe(42)
    expect(req.user.username).toBe('testowner')
    expect(res.statusCode).toBe(200)
  })

  it('ownerOnly：白名单外的用户应该 403，白名单内放行', () => {
    // 拦截：req.user.username 不在 OWNER_USERNAMES（testowner）里
    const reqOut = { user: { id: 2, username: '路人甲' } }
    const resOut = mockRes()
    let passed = false
    ownerOnly(reqOut, resOut, () => { passed = true })
    expect(resOut.statusCode).toBe(403)
    expect(passed).toBe(false)

    // 放行：白名单用户
    const reqIn = { user: { id: 1, username: 'testowner' } }
    const resIn = mockRes()
    let passedIn = false
    ownerOnly(reqIn, resIn, () => { passedIn = true })
    expect(passedIn).toBe(true)
    expect(resIn.statusCode).toBe(200)
  })
})
