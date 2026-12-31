// 【测试】BackToTop 组件 3 用例：守"白屏/交互失灵"的风险区——ScrollView 白屏那类 bug 的疫苗。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import BackToTop from './back-to-top'

function setScrollY(y: number) {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true })
  // 必须包 act()：滚动事件触发的 setState 要等 React 刷完视图再断言
  act(() => {
    window.dispatchEvent(new Event('scroll'))
  })
}

beforeEach(() => {
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true })
})

describe('BackToTop 组件', () => {
  it('组件能正常渲染（白屏类 bug 的疫苗）', () => {
    render(<BackToTop />)
    expect(screen.getByTitle('回到顶部')).toBeInTheDocument()
  })

  it('没滚动时隐藏、滚过一屏后浮现', () => {
    render(<BackToTop />)
    const btn = screen.getByTitle('回到顶部')
    expect(btn.className).toContain('opacity-0') // 初始不可见

    setScrollY(500) // 滚过阈值
    expect(btn.className).toContain('opacity-100') // 浮现
  })

  it('点击应该平滑回到顶部', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(<BackToTop />)
    fireEvent.click(screen.getByTitle('回到顶部'))
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })
})
