// 【页面】单页壳（tab 容器）：home / 创作 / write / me 同页视图切换——
// 点 tab 不销毁重建，零白闪；创作（Agent）常驻，滚动和选题状态都留着。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View } from '@tarojs/components'
import HomeView from '../../views/home'
import AgentView from '../../views/agent'
import PublishView from '../../views/publish'
import ProfileView from '../../views/profile'
import TabBar, { type TabKey } from '../../components/tab-bar'
import NavBar from '../../components/nav-bar'
import { currentUser, fetchMe, isOwnerSync } from '../../api/auth'
import { canUsePublish, isFull } from '../../config/release'
import { getTheme, type Theme } from '../../lib/theme'
import './index.css'

export default function Main() {
  const [tab, setTab] = useState<TabKey>('home')
  const [theme, setThemeState] = useState<Theme>(getTheme())
  const [user, setUser] = useState(currentUser())
  const [pfEpoch, setPfEpoch] = useState(0) // me 视图重挂载计数（登录/退出后滚动回顶）

  // 发布/工作台入口：review 模式全关；full 模式仅站主（is_owner 本地标记）。
  // 注意：事件/回调里不能用这里的 workbenchAllowed 常量——它们只在首屏注册一次，
  // 捕获的是登录当时的值，登录/登出后判断就过期了，必须现算 isFull() && isOwnerSync()。
  const showPublish = canUsePublish(isOwnerSync())

  // 标题跟登录用户走：home 标签登录后是 ~/用户名（和 web 顶栏一致），未登录回落站名
  const TITLES: Record<TabKey, string> = {
    home: user ? `~/${user.username}` : "~/xxx's notes",
    agent: '~/工作台',
    publish: 'new post',
    profile: '~/me',
  }

  // 主题切换（可能在 profile 视图里触发）→ 壳和菜单即时换色
  useEffect(() => {
    const onTheme = (t: Theme) => setThemeState(t)
    Taro.eventCenter.on('theme-change', onTheme)
    return () => Taro.eventCenter.off('theme-change', onTheme)
  }, [])

  // 登录/退出/改名 → 标题跟着换；me 视图换 key 重挂载（滚动位置回顶、统计重新拉）；
  // 退出后若停在发布/工作台，退回 home（入口已不可见）
  useEffect(() => {
    const onUser = () => {
      setUser(currentUser())
      setPfEpoch((e) => e + 1)
      setTab((t) => {
        if (t === 'publish' && !(canUsePublish(isOwnerSync()) && currentUser())) return 'home'
        if (t === 'agent' && !(isFull() && isOwnerSync() && currentUser())) return 'home'
        return t
      })
    }
    Taro.eventCenter.on('user-updated', onUser)
    return () => Taro.eventCenter.off('user-updated', onUser)
  }, [])

  // 启动对账：本地 is_owner 标记可能过期（服务端名单变更/重新登录过别的号），
  // 每次启动登录态存在时都问一次服务端刷新（fetchMe 会写回 storage），保证显隐跟白名单一致
  useEffect(() => {
    if (!currentUser()) return
    fetchMe()
      .then(() => Taro.eventCenter.trigger('user-updated'))
      .catch(() => {})
  }, [])

  // 管理页点「改」→ 切到发布视图（发布视图自己监听 edit-request 载入稿件）
  useEffect(() => {
    const onEdit = () => {
      if (!canUsePublish(isOwnerSync())) return
      setTab('publish')
    }
    Taro.eventCenter.on('edit-request', onEdit)
    return () => Taro.eventCenter.off('edit-request', onEdit)
  }, [])

  // 首页/我的 → 工作台：支持 { key, sec } 定位到复盘/选题/待审
  useEffect(() => {
    const onSwitch = (p: unknown) => {
      const k = typeof p === 'string' ? p : (p as { key?: string })?.key
      if (k === 'home' || k === 'agent' || k === 'publish' || k === 'profile') {
        if ((k === 'agent' || k === 'publish') && !currentUser()) {
          Taro.showToast({ title: '请先登录', icon: 'none' })
          return
        }
        if (k === 'publish' && !canUsePublish(isOwnerSync())) {
          Taro.showToast({ title: '发布仅白名单用户可用', icon: 'none' })
          return
        }
        if (k === 'agent' && !(isFull() && isOwnerSync())) {
          Taro.showToast({ title: '工作台仅白名单用户可用', icon: 'none' })
          return
        }
        setTab(k as TabKey)
        if (k === 'agent') {
          // 原样转发 { sec, filter }，避免只传 sec 字符串丢掉 filter
          const payload = typeof p === 'string' ? { sec: p } : (p as Record<string, unknown>)
          if (payload?.sec || payload?.filter) {
            Taro.eventCenter.trigger('agent-sec', payload)
          }
        }
      }
    }
    Taro.eventCenter.on('switch-tab', onSwitch)
    return () => Taro.eventCenter.off('switch-tab', onSwitch)
  }, [])

  // 深链 ?tab=agent&sec=xxx 落地（比 eventCenter 稳）。
  // 只能放 useLoad（首次加载吃一次）：放 useDidShow 的话，router.params 里残留的
  // ?tab=xxx 会在每次从详情页返回时被重新套用，tab 被莫名拽回启动时那个。
  Taro.useLoad(() => {
    const p = Taro.getCurrentInstance()?.router?.params ?? {}
    const tabKey = p.tab
    if (tabKey === 'agent' || tabKey === 'publish' || tabKey === 'profile' || tabKey === 'home') {
      if ((tabKey === 'agent' || tabKey === 'publish') && !currentUser()) {
        Taro.showToast({ title: '请先登录', icon: 'none' })
        return
      }
      if (tabKey === 'publish' && !canUsePublish(isOwnerSync())) {
        Taro.showToast({ title: '发布仅白名单用户可用', icon: 'none' })
        return
      }
      if (tabKey === 'agent' && !(isFull() && isOwnerSync())) {
        Taro.showToast({ title: '工作台仅白名单用户可用', icon: 'none' })
        return
      }
      setTab(tabKey)
      if (tabKey === 'agent' && p.sec) {
        Taro.eventCenter.trigger('agent-sec', p.filter ? { sec: p.sec, filter: p.filter } : p.sec)
      }
    }
  })

  // 导航栏标题跟着视图走
  useEffect(() => {
    Taro.setNavigationBarTitle({ title: TITLES[tab] })
  }, [tab])

  return (
    <View className={`shell ${theme === 'light' ? 'theme-light' : ''}`}>
      <NavBar title={TITLES[tab]} onBack={tab === 'agent' ? () => setTab('home') : undefined} />
      <View className={`view ${tab === 'home' ? 'on' : ''}`}>
        <HomeView />
      </View>
      <View className={`view ${tab === 'agent' ? 'on' : ''}`}>
        <AgentView />
      </View>
      <View className={`view outer-scroll ${tab === 'publish' ? 'on' : ''}`}>
        <PublishView />
      </View>
      <View className={`view outer-scroll ${tab === 'profile' ? 'on' : ''}`} key={`pf-${pfEpoch}`}>
        <ProfileView />
      </View>
      <TabBar active={tab} onSelect={setTab} theme={theme} showPublish={showPublish} />
    </View>
  )
}
