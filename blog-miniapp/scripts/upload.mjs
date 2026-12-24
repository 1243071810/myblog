// 【脚本】小程序代码上传：node scripts/upload.js [版本号] [描述] [review|full]
//   npm run upload:weapp -- 0.2.0 "本次改动描述"        → full 完整包上传
//   npm run upload:weapp -- 0.2.0 "提审包" review       → review 提审包上传
// 流程：先按模式构建 dist → miniprogram-ci 上传为「开发版本」→ mp 后台设体验版/提审。
// 前置（一次性）：mp 后台「开发管理 → 开发设置 → 小程序代码上传密钥」下载私钥，
//   存到 blog-miniapp/private.key（已被 .gitignore 挡住，永不进 git）。
// 注意：账号同时只有一把有效上传密钥，重新生成会让旧的作废。
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const version = process.argv[2] || '0.0.1'
const desc = process.argv[3] || `upload ${new Date().toISOString().slice(0, 10)}`
const mode = process.argv[4] === 'review' ? 'review' : 'full'

const keyPath = join(ROOT, 'private.key')
if (!existsSync(keyPath)) {
  console.error('[upload] 缺少 private.key')
  console.error('  去 mp.weixin.qq.com → 开发管理 → 开发设置 → 小程序代码上传密钥 → 生成并下载')
  console.error('  然后把私钥文件放到 blog-miniapp/private.key 再跑本脚本')
  process.exit(1)
}

// 1. 构建（复用 build.mjs，模式语义一致）
console.log(`[upload] 构建 ${mode} 包…`)
const args = [join(ROOT, 'scripts', 'build.mjs')]
if (mode === 'full') args.push('full')
const build = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: ROOT })
if (build.status !== 0) process.exit(build.status ?? 1)

// 2. 上传（appid 从 project.config.json 读，不硬编码）
const appid = JSON.parse(readFileSync(join(ROOT, 'project.config.json'), 'utf8')).appid
const ci = await import('miniprogram-ci')
const project = new ci.Project({
  appid,
  type: 'miniProgram',
  projectPath: ROOT,
  privateKeyPath: keyPath,
  ignores: ['node_modules/**/*', 'scripts/**/*'],
})

console.log(`[upload] 上传 v${version}（${mode}）：${desc}`)
// 保活：miniprogram-ci 的上传 promise 在 Node 24 下偶发"事件循环排空提前退出"（unsettled await），
// 用定时器吊住进程；再加 120s 超时兜底，避免无限卡死。
const keepalive = setInterval(() => {}, 1000)
let result
try {
  result = await Promise.race([
    ci.upload({
      project,
      version,
      desc,
      setting: { es6: true, minifyWXML: true, minifyWXSS: true, minifyJS: true },
      onProgressUpdate: (t) => {
        if (t && t._msg) console.log(`  ${t._msg}`)
      },
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('上传超时（120s）')), 120_000)),
  ])
} finally {
  clearInterval(keepalive)
}
console.log('[upload] 完成:', JSON.stringify(result))
console.log('[upload] 下一步：mp 后台「管理 → 版本管理」把开发版本设为体验版，或直接提交审核')
