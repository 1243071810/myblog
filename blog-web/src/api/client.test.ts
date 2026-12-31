// 【测试】api 封装 5 用例：守"登录态与错误处理"的风险区——这是全站请求的必经之路。
// fetch 用桩替换（vi.stubGlobal），每个用例验证一个约定：带票、解票、丢票、不误伤。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { api, ApiError } from './client'
import { setToken, getToken, clearToken } from '@/lib/auth'

function mockFetch(impl: (url: string, init?: RequestInit) => { status: number; body?: unknown }) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const { status, body } = impl(url, init)
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body ?? null,
    } as Response
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => {
  localStorage.clear()
  clearToken()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api() 封装', () => {
  it('没登录时不带 Authorization 头', async () => {
    const fn = mockFetch(() => ({ status: 200, body: { list: [] } }))
    await api('/posts')
    const headers = (fn.mock.calls[0][1]?.headers ?? {}) as Record<string, string>
    expect(headers.Authorization).toBeUndefined()
  })

  it('有 token 时自动带 Bearer 头', async () => {
    setToken('假token')
    const fn = mockFetch(() => ({ status: 200, body: {} }))
    await api('/posts')
    const headers = (fn.mock.calls[0][1]?.headers ?? {}) as Record<string, string>
    expect(headers.Authorization).toBe('Bearer 假token')
  })

  it('401（非登录接口）应该清 token 并广播"已登出"', async () => {
    setToken('快过期的票')
    let broadcast = false
    window.addEventListener('auth:expired', () => (broadcast = true))
    mockFetch(() => ({ status: 401, body: { message: '登录已过期' } }))

    await expect(api('/posts')).rejects.toThrow(ApiError)
    expect(getToken()).toBeNull() // token 已清
    expect(broadcast).toBe(true) // 登录态已广播
  })

  it('登录接口自己的 401（密码错）不触发登出', async () => {
    setToken('还有效的票')
    let broadcast = false
    window.addEventListener('auth:expired', () => (broadcast = true))
    mockFetch(() => ({ status: 401, body: { message: '用户名或密码错误' } }))

    await expect(api('/auth/login', { method: 'POST', body: '{}' })).rejects.toThrow(ApiError)
    expect(getToken()).toBe('还有效的票') // 票还在
    expect(broadcast).toBe(false) // 没误伤登录态
  })

  it('错误信息应该解包成人话（后端 message 原样透传）', async () => {
    mockFetch(() => ({ status: 400, body: { message: '标题和内容不能为空' } }))
    await expect(api('/posts', { method: 'POST', body: '{}' })).rejects.toThrow('标题和内容不能为空')
  })
})
