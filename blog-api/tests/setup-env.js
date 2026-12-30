// 【测试基建】在任何被测模块加载前布置环境：测试密钥 + 白名单 + 独立临时数据库。
// 注意：这些赋值必须发生在 require 之前——auth 中间件在模块加载瞬间就读 JWT_SECRET。
import os from 'os'
import path from 'path'

process.env.JWT_SECRET = 'test-secret-for-unit-tests'
process.env.OWNER_USERNAMES = 'testowner'
// 用 os.tmpdir()（跨平台）而不是写死 /tmp——Windows 上 /tmp 根本不存在
process.env.BLOG_DB_PATH = path.join(os.tmpdir(), `blog-test-${process.pid}.db`)
