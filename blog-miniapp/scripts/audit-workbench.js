// 【巡检】工作台：进入、切 tab、滚动，截图
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  const out = path.join(__dirname, '../.ui-audit')
  fs.mkdirSync(out, { recursive: true })
  const TOKEN = (process.env.TOKEN || '').trim()

  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  console.log('connected')
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const snap = async (n) => {
    await mini.screenshot({ path: path.join(out, `${n}.png`) })
    console.log('shot', n)
  }

  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
    console.log('login ok')
  } catch (e) {
    console.log('login', e.message)
  }

  await mini.reLaunch('/pages/main/index')
  await sleep(2500)
  await snap('ws-01-home')

  // 进工作台
  const p0 = await mini.currentPage()
  const hub = await p0.xpath('//text[contains(@text, "工作台")]')
  const hubEl = Array.isArray(hub) ? hub[0] : hub
  if (hubEl) {
    await hubEl.tap()
    console.log('tapped 工作台')
  }
  await sleep(1500)
  await snap('ws-02-recap')

  // 切 tab
  for (const [name, tab] of [['topics','选题'],['review','待审'],['lib','题库']]) {
    const p = await mini.currentPage()
    const el = await p.xpath(`//text[contains(@text, "${tab}")]`)
    const node = Array.isArray(el) ? el[0] : el
    if (node) {
      await node.tap()
      console.log('tap', name)
    } else console.log('miss', name)
    await sleep(1000)
    await snap(`ws-03-${name}`)
  }

  // 回复盘并向下滚，看底部
  const p2 = await mini.currentPage()
  const recap = await p2.xpath('//text[contains(@text, "复盘")]')
  const recapEl = Array.isArray(recap) ? recap[0] : recap
  if (recapEl) await recapEl.tap()
  await sleep(800)

  // 滚动
  try {
    await mini.evaluate(() => {
      // 尝试页级滚动
      wx.pageScrollTo({ scrollTop: 2000, duration: 200 })
    })
  } catch (e) {
    console.log('scroll', e.message)
  }
  await sleep(600)
  await snap('ws-04-scrolled')

  // 量 ScrollView 尺寸
  try {
    const size = await mini.evaluate(() => {
      const q = wx.createSelectorQuery()
      return new Promise((resolve) => {
        q.selectAll('.agent-scroll').boundingClientRect()
        q.selectViewport().scrollOffset()
        q.exec((res) => resolve(JSON.stringify({ scroll: res[0], vp: res[1] })))
      })
    })
    console.log('layout', size)
  } catch (e) {
    console.log('measure', e.message)
  }

  await mini.disconnect()
  console.log('done')
}

main().catch((e) => {
  console.error('FAIL', e)
  process.exit(1)
})
