// 【配置】Vitest：测试环境用临时库（setup-env.js），串行跑避免共库互踩
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    setupFiles: ['./tests/setup-env.js'],
    fileParallelism: false, // 共享临时库，串行——20 个用例几秒跑完，不值得并行
    environment: 'node',
  },
})
