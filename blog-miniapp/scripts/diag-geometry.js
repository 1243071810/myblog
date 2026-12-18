// 【诊断】对比 home / agent 两个视图的几何：壳视图区 vs 页面 vs 滚动区
const path = require('node:path')
const fs = require('node:fs')

async function main() {
  const mp = require(path.join(__dirname, '../node_modules/miniprogram-automator'))
  const TOKEN = fs.readFileSync(process.env.TOKEN_FILE || 'C:/Users/o1243/AppData/Local/Temp/token.txt', 'utf-8').trim().split(/\r?\n/).pop().trim()
  const mini = await mp.connect({ wsEndpoint: 'ws://127.0.0.1:9222' })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const rects = () =>
    mini.evaluate(
      () =>
        new Promise((resolve) => {
          const q = wx.createSelectorQuery()
          q.select('.view.on').boundingClientRect()
          q.select('.home-page').boundingClientRect()
          q.select('.list-scroll').boundingClientRect()
          q.select('.page').boundingClientRect()
          q.select('.agent-scroll').boundingClientRect()
          q.select('.agent-inner').boundingClientRect()
          q.selectViewport().boundingClientRect()
          q.exec((res) => {
            const r = (x) => (x ? { t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) } : null)
            resolve(JSON.stringify({ viewOn: r(res[0]), home: r(res[1]), listScroll: r(res[2]), page: r(res[3]), agentScroll: r(res[4]), agentInner: r(res[5]), vp: r(res[6]) }))
          })
        }),
    )

  try {
    await mini.evaluate((tk) => { wx.setStorageSync('token', tk); return 'ok' }, TOKEN)
  } catch {}

  await mini.reLaunch('/pages/main/index')
  await sleep(3500)
  console.log('HOME', await rects())

  await mini.reLaunch('/pages/main/index?tab=agent&sec=topics')
  await sleep(3500)
  console.log('AGENT-topics', await rects())

  await mini.reLaunch('/pages/main/index?tab=agent&sec=review')
  await sleep(3500)
  console.log('AGENT-review', await rects())

  await mini.disconnect()
  console.log('done')
}
main().catch((e) => { console.error('FAIL', e && e.message); process.exit(1) })
