// 【验证】工作台滚动修复：几何对齐 + scrollTo 到底/回顶 + 截图
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  // token 文件首行是「id 用户名」元数据，JWT 在最后一行
  const TOKEN = fs.readFileSync(process.env.TOKEN_FILE || 'C:/Users/o1243/AppData/Local/Temp/token.txt', 'utf-8').trim().split(/\r?\n/).pop().trim()
  const out = path.join(__dirname, '../.ui-audit')
  fs.mkdirSync(out, { recursive: true })
  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const geom = (sel) =>
    mini.evaluate(
      (s) =>
        new Promise((resolve) => {
          const q = wx.createSelectorQuery()
          q.select('.view.on').boundingClientRect()
          q.select('.agent-page').boundingClientRect()
          q.select('.agent-scroll').boundingClientRect()
          q.select('.agent-inner').boundingClientRect()
          q.select(s || '.agent-scroll').scrollOffset()
          q.exec((res) => {
            const r = (x) => (x ? { t: Math.round(x.top), b: Math.round(x.bottom), h: Math.round(x.height) } : null)
            resolve(JSON.stringify({
              viewOn: r(res[0]), page: r(res[1]), scroll: r(res[2]), inner: r(res[3]),
              offset: res[4] ? { top: Math.round(res[4].scrollTop), sh: res[4].scrollHeight } : null,
            }))
          })
        }),
      sel,
    )

  const scrollTo = async (y, sel = '.agent-scroll') => {
    const p = await mini.currentPage()
    const el = await p.$(sel)
    if (el && el.scrollTo) {
      await el.scrollTo(0, y)
      await sleep(500)
      return true
    }
    return false
  }

  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
  } catch {}

  // —— 选题区：卡片+按钮多，验证底部按钮可达 ——
  await mini.reLaunch('/pages/main/index?tab=agent&sec=topics')
  await sleep(3500)
  console.log('TOPICS top', await geom())
  await mini.screenshot({ path: path.join(out, 'vr2-topics-top.png') })

  await scrollTo(99999)
  console.log('TOPICS bottom', await geom())
  await mini.screenshot({ path: path.join(out, 'vr2-topics-bottom.png') })

  await scrollTo(0)
  console.log('TOPICS back', await geom())
  await mini.screenshot({ path: path.join(out, 'vr2-topics-back.png') })

  // —— 复盘区 ——
  await mini.reLaunch('/pages/main/index?tab=agent&sec=recap')
  await sleep(3500)
  console.log('RECAP top', await geom())
  await scrollTo(99999)
  console.log('RECAP bottom', await geom())
  await mini.screenshot({ path: path.join(out, 'vr2-recap-bottom.png') })
  await scrollTo(0)
  console.log('RECAP back', await geom())

  // —— home 不回归 ——
  await mini.reLaunch('/pages/main/index')
  await sleep(3500)
  console.log('HOME', await mini.evaluate(() => new Promise((resolve) => {
    const q = wx.createSelectorQuery()
    q.select('.view.on').boundingClientRect()
    q.select('.home-page').boundingClientRect()
    q.select('.list-scroll').boundingClientRect()
    q.select('.list-scroll').scrollOffset()
    q.exec((res) => {
      const r = (x) => (x ? { t: Math.round(x.top), b: Math.round(x.bottom), h: Math.round(x.height) } : null)
      resolve(JSON.stringify({ viewOn: r(res[0]), home: r(res[1]), list: r(res[2]), offset: res[3] ? { top: Math.round(res[3].scrollTop), sh: res[3].scrollHeight } : null }))
    })
  })))
  const ok = await scrollTo(600, '.list-scroll')
  console.log('home scrollTo(600)', ok, await mini.evaluate(() => new Promise((resolve) => {
    wx.createSelectorQuery().select('.list-scroll').scrollOffset().exec((res) => resolve((res[0] && res[0].scrollTop) || 0))
  })))
  await scrollTo(0, '.list-scroll')

  await mini.disconnect()
  console.log('done')
}
main().catch((e) => { console.error('FAIL', e && e.message); process.exit(1) })
