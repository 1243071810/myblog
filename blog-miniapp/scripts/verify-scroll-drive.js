// 【验证】滚动能力：home 列表有真实内容时，scrollTo/手势能否驱动 scrollTop
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  const TOKEN = fs.readFileSync(process.env.TOKEN_FILE || 'C:/Users/o1243/AppData/Local/Temp/token.txt', 'utf-8').trim().split(/\r?\n/).pop().trim()
  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const info = (sel) =>
    mini.evaluate(
      (s) =>
        new Promise((resolve) => {
          const q = wx.createSelectorQuery()
          q.select(s).boundingClientRect()
          q.select(s).scrollOffset()
          q.exec((res) => {
            const a = res[0], b = res[1]
            resolve(JSON.stringify({
              h: a && Math.round(a.height),
              sh: b && b.scrollHeight,
              top: b && Math.round(b.scrollTop),
            }))
          })
        }),
      sel,
    )

  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
  } catch {}
  await mini.reLaunch('/pages/main/index')
  await sleep(3500)

  console.log('home list-scroll', await info('.list-scroll'))
  const p = await mini.currentPage()
  const el = await p.$('.list-scroll')
  if (el && el.scrollHeight) {
    console.log('sv scrollHeight()', await el.scrollHeight(), 'scrollWidth()', await el.scrollWidth())
  }

  // 程序化滚到 300
  if (el && el.scrollTo) {
    await el.scrollTo(0, 300)
    await sleep(600)
    console.log('after scrollTo(0,300)', await info('.list-scroll'))
  }

  // 手势滑
  const gesture = async (y1, y2, node) => {
    const cx = 180
    const n = 10
    await node.touchstart({ touches: [{ pageX: cx, pageY: y1 }], changedTouches: [{ pageX: cx, pageY: y1 }] })
    for (let i = 1; i <= n; i++) {
      const y = Math.round(y1 + ((y2 - y1) * i) / n)
      await node.touchmove({ touches: [{ pageX: cx, pageY: y }], changedTouches: [{ pageX: cx, pageY: y }] })
      await sleep(16)
    }
    await node.touchend({ touches: [], changedTouches: [{ pageX: cx, pageY: y2 }] })
    await sleep(500)
  }
  if (el) {
    await gesture(520, 120, el)
    console.log('after gesture-down', await info('.list-scroll'))
    await gesture(120, 520, el)
    console.log('after gesture-up', await info('.list-scroll'))
  }

  // 内容条数
  const counts = await mini.evaluate(() => {
    const q = wx.createSelectorQuery()
    return new Promise((resolve) => {
      q.selectAll('.mp-post').boundingClientRect()
      q.selectAll('.mp-til').boundingClientRect()
      q.exec((res) => resolve(JSON.stringify({ posts: (res[0] || []).length, tils: (res[1] || []).length })))
    })
  })
  console.log('home items', counts)

  await mini.disconnect()
}
main().catch((e) => { console.error('FAIL', e && e.message); process.exit(1) })
