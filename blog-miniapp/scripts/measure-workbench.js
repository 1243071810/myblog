const path = require('node:path')
const fs = require('node:fs')
async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  const TOKEN = (process.env.TOKEN || '').trim()
  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const out = path.join(__dirname, '../.ui-audit')
  fs.mkdirSync(out, { recursive: true })
  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
  } catch {}
  await mini.reLaunch('/pages/main/index')
  await sleep(2500)
  await mini.reLaunch('/pages/agent/index')
  await sleep(2500)
  const p = await mini.currentPage()
  console.log('path', p.path)
  await mini.screenshot({ path: path.join(out, 'wb2-agent.png') })

  const info = await mini.evaluate(() => {
    return new Promise((resolve) => {
      const q = wx.createSelectorQuery()
      q.selectAll('.page').boundingClientRect()
      q.selectAll('.agent-scroll').boundingClientRect()
      q.selectAll('.agent-inner').boundingClientRect()
      q.exec((res) => {
        const pack = (r) => (r || []).map((x) => ({ w: Math.round(x.width), h: Math.round(x.height) }))
        resolve(JSON.stringify({ page: pack(res[0]), scroll: pack(res[1]), inner: pack(res[2]) }))
      })
    })
  })
  console.log('rects', info)
  await mini.disconnect()
}
main().catch((e) => { console.error('FAIL', e.message); process.exit(1) })
