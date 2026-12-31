// 【测试基建】DOM 断言补丁 + 每个用例后清理组件（不清理会串场，后面的用例会撞到上一个的 DOM）
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})
