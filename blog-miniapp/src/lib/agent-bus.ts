// 【小程序】Agent 轻量状态总线：出卡进行中跨页面共享 + 完成后广播刷新。
// Taro 页面栈跳转会卸载/重挂视图，模块级变量比组件 state 更稳。
type Listener = (busy: boolean) => void

let topicsBusy = false
let topicsFlash = false
const listeners = new Set<Listener>()

export function isTopicsBusy() {
  return topicsBusy
}

export function setTopicsBusy(busy: boolean) {
  if (topicsBusy === busy) return
  topicsBusy = busy
  if (!busy) {
    topicsFlash = true
    setTimeout(() => {
      topicsFlash = false
      listeners.forEach((fn) => fn(topicsBusy))
    }, 6000)
  }
  listeners.forEach((fn) => fn(busy))
}

/** 选/弃/出卡后通知首页等刷新角标（不表示「出卡中」） */
export function notifyTopicsChanged() {
  listeners.forEach((fn) => fn(topicsBusy))
}

/** 首页角标：刚出完一批时闪 6 秒 */
export function isTopicsFlash() {
  return topicsFlash
}

export function onTopicsBusy(fn: Listener) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
