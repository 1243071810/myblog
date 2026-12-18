// 详情页白屏排查：注入 token → 打开文章 → 抓 console/错误
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  const outDir = path.join(__dirname, '../.ui-audit')
  fs.mkdirSync(outDir, { recursive: true })
  const TOKEN = (process.env.TOKEN || '').trim()
  const PID = process.env.PID || '106'

  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  console.log('connected')
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  mini.on('console', (msg) => {
    console.log('[console]', msg.type, msg.text)
  })

  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
    console.log('login ok')
  } catch (e) {
    console.log('login skip', e.message)
  }

  await mini.reLaunch(`/pages/detail/index?id=${PID}`)
  await sleep(5000)
  await mini.screenshot({ path: path.join(outDir, 'detail.png') })
  console.log('shot detail')

  const page = await mini.currentPage()
  console.log('page path', page && page.path)
  try {
    const wxml = await page.wxml()
    console.log('wxml len', (wxml || '').length)
    console.log((wxml || '').slice(0, 800))
  } catch (e) {
    console.log('wxml err', e.message)
  }

  await mini.disconnect()
}

main().catch((e) => {
  console.error('FAIL', e)
  process.exit(1)
})
