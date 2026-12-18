// 【诊断】工作台滚动卡死：量尺寸 + 模拟滑动手势 + 读滚动位置
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  const TOKEN = fs.readFileSync(process.env.TOKEN_FILE || 'C:/Users/o1243/AppData/Local/Temp/token.txt', 'utf-8').trim()
  const out = path.join(__dirname, '../.ui-audit')
  fs.mkdirSync(out, { recursive: true })
  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const scrollTopOf = () =>
    mini.evaluate(
      () =>
        new Promise((resolve) => {
          wx.createSelectorQuery()
            .select('.agent-scroll')
            .scrollOffset()
            .exec((res) => resolve(JSON.stringify(res[0] || null)))
        }),
    )

  const rects = () =>
    mini.evaluate(
      () =>
        new Promise((resolve) => {
          const q = wx.createSelectorQuery()
          q.select('.view.on').boundingClientRect()
          q.select('.page').boundingClientRect()
          q.select('.agent-scroll').boundingClientRect()
          q.select('.agent-inner').boundingClientRect()
          q.selectViewport().boundingClientRect()
          q.exec((res) => {
            const r = (x) => (x ? { t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) } : null)
            resolve(JSON.stringify({ viewOn: r(res[0]), page: r(res[1]), scroll: r(res[2]), inner: r(res[3]), vp: r(res[4]) }))
          })
        }),
    )

  const gesture = async (y1, y2) => {
    // 在 scroll-view 中心竖滑：touchstart → 多步 touchmove → touchend
    const p = await mini.currentPage()
    const el = await p.$('.agent-scroll')
    if (!el) return false
    const s = await el.size()
    const cx = Math.round(parseFloat(s.width) / 2)
    const step = 8
    const n = Math.max(3, Math.floor(Math.abs(y2 - y1) / step))
    await el.touchstart({ touches: [{ pageX: cx, pageY: y1 }], changedTouches: [{ pageX: cx, pageY: y1 }] })
    for (let i = 1; i <= n; i++) {
      const y = Math.round(y1 + ((y2 - y1) * i) / n)
      await el.touchmove({ touches: [{ pageX: cx, pageY: y }], changedTouches: [{ pageX: cx, pageY: y }] })
      await sleep(16)
    }
    await el.touchend({ touches: [], changedTouches: [{ pageX: cx, pageY: y2 }] })
    await sleep(400)
    return true
  }

  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
  } catch {}
  await mini.reLaunch('/pages/main/index?tab=agent&sec=review')
  await sleep(3500)

  const p = await mini.currentPage()
  console.log('path', p.path)
  console.log('rects', await rects())

  const sv = await p.$('.agent-scroll')
  if (sv) {
    console.log('sv size', await sv.size(), 'scrollHeight', await sv.scrollHeight(), 'scrollWidth', await sv.scrollWidth())
  }

  console.log('scrollTop start', await scrollTopOf())
  await mini.screenshot({ path: path.join(out, 'dg-1-top.png') })

  // 手势下滑（内容往上走）：手指从 500 → 150
  const ok1 = await gesture(500, 150)
  console.log('gesture-down1', ok1, 'scrollTop', await scrollTopOf())
  await mini.screenshot({ path: path.join(out, 'dg-2-down1.png') })

  const ok2 = await gesture(500, 150)
  console.log('gesture-down2', ok2, 'scrollTop', await scrollTopOf())

  // 程序化滚到底
  if (sv && sv.scrollTo) {
    await sv.scrollTo(0, 99999)
    await sleep(600)
    console.log('after scrollTo bottom:', await scrollTopOf())
    await mini.screenshot({ path: path.join(out, 'dg-3-bottom.png') })
  }

  // 手势上滑（内容往下走，即回顶方向）：手指从 150 → 500
  const ok3 = await gesture(150, 500)
  console.log('gesture-up1', ok3, 'scrollTop', await scrollTopOf())
  const ok4 = await gesture(150, 500)
  console.log('gesture-up2', ok4, 'scrollTop', await scrollTopOf())
  await mini.screenshot({ path: path.join(out, 'dg-4-up.png') })

  await mini.disconnect()
  console.log('done')
}
main().catch((e) => { console.error('FAIL', e && e.message); process.exit(1) })
