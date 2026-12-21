// 【页面】我的（tab me）：未登录 → 站点落地卡（简介 + 数据）+ 登录卡；已登录 → 用户卡 + 我的统计 + 菜单。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { currentUser, fetchMe, login, logout, wechatLogin, setPassword as apiSetPassword, isOwnerSync, type CurrentUser } from '../api/auth'
import { fetchPosts, fetchMyPosts } from '../api/posts'
import { fetchMyTils, fetchTils } from '../api/tils'
import { fetchProfile } from '../api/profile'
import { AI_ENTRY_ENABLED, canUsePublish } from '../config/release'
import './profile.css'

export default function Profile() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [wxBusy, setWxBusy] = useState(false)
  const [pwdVisible, setPwdVisible] = useState(false) // 设置/修改密码面板
  const [hasPwd, setHasPwd] = useState(false) // 已有真实密码 → 面板多旧密码框，后端也验旧
  const [pwdOld, setPwdOld] = useState('')
  const [pwd1, setPwd1] = useState('')
  const [pwd2, setPwd2] = useState('')
  const [pwdBusy, setPwdBusy] = useState(false)
  const [profileTip, setProfileTip] = useState(false) // 站主资料未完善 → 引导横幅
  const [postTotal, setPostTotal] = useState(0) // 全站文章数（落地卡 posts）
  const [tilTotal, setTilTotal] = useState(0) // 全站 TIL 数（和 posts 一起算 commits）
  const [viewsTotal, setViewsTotal] = useState<number | null>(null) // 全站阅读量（落地卡 views，真实累计）
  const [postCount, setPostCount] = useState(0) // 我的长文数（登录后）
  const [tilCount, setTilCount] = useState(0) // 我的 TIL 数（登录后）
  const [draftCount, setDraftCount] = useState(0) // 我的草稿数（长文中 status=draft）

  useEffect(() => {
    setUser(currentUser())
    // 落地卡的 posts / views / commits 用全站真实数据（commits = 文章 + TIL）
    fetchPosts(1, 1).then((d) => {
      setPostTotal(d.total)
      setViewsTotal(d.views_total ?? 0)
    }).catch(() => {})
    fetchTils(1, 1).then((d) => setTilTotal(d.total)).catch(() => {})
  }, [])

  // 「我的」数量：登录后从 /mine 拉真实计数，退出即归零（别拿全站数糊弄）
  useEffect(() => {
    if (!user) {
      setPostCount(0)
      setTilCount(0)
      setDraftCount(0)
      setHasPwd(false)
      return
    }
    fetchMyPosts().then((d) => {
      setPostCount(d.list.length)
      setDraftCount(d.list.filter((p) => p.status === 'draft').length)
    }).catch(() => {})
    fetchMyTils().then((d) => setTilCount(d.list.length)).catch(() => {})
    fetchMe().then((d) => setHasPwd(d.has_password)).catch(() => {})
  }, [user])

  // 自己的资料没保存过（filled=false）→ 显示引导横幅；登录后才查（GET /profile 要登录），设置页保存后事件再查
  useEffect(() => {
    if (!user) {
      setProfileTip(false)
      return
    }
    const check = () =>
      fetchProfile()
        .then((d) => setProfileTip(!d.filled))
        .catch(() => {})
    check()
    Taro.eventCenter.on('site-updated', check)
    return () => Taro.eventCenter.off('site-updated', check)
  }, [user])

  // 设置页改名后刷新头像卡（token 已换，重新解出用户）
  useEffect(() => {
    const onUser = () => setUser(currentUser())
    Taro.eventCenter.on('user-updated', onUser)
    return () => Taro.eventCenter.off('user-updated', onUser)
  }, [])

  const doLogin = async () => {
    if (!username.trim() || !password) {
      Taro.showToast({ title: '请输入用户名和密码', icon: 'none' })
      return
    }
    setBusy(true)
    try {
      await login(username.trim(), password)
      setUser(currentUser())
      Taro.eventCenter.trigger('user-updated') // 壳标题等跟着换
      Taro.showToast({ title: '登录成功', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '登录失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  const doLogout = () => {
    logout()
    setUser(null)
    Taro.eventCenter.trigger('user-updated')
    Taro.showToast({ title: '已退出', icon: 'none' })
  }

  // 微信一键登录：wx.login 拿 code → 后端换 openid 静默签发 JWT（首次自动建号）
  const doWechatLogin = async () => {
    if (wxBusy) return
    setWxBusy(true)
    try {
      const d = await wechatLogin()
      setUser(currentUser()) // token 已存本地，从 JWT 解出新用户
      Taro.eventCenter.trigger('user-updated') // 壳标题等跟着换
      Taro.showToast({ title: d.created ? '登录成功，欢迎！' : '登录成功', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '微信登录失败', icon: 'none' })
    } finally {
      setWxBusy(false)
    }
  }

  // 设置/重置密码：微信首次设密两框；已有密码改密加旧密码验旧
  const openPwdPanel = () => {
    if (!user) {
      Taro.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    setPwdOld('')
    setPwd1('')
    setPwd2('')
    setPwdVisible(true)
    fetchMe()
      .then((d) => setHasPwd(d.has_password))
      .catch(() => setHasPwd(false))
  }

  const doSetPassword = async () => {
    if (hasPwd && !pwdOld) {
      Taro.showToast({ title: '请输入旧密码', icon: 'none' })
      return
    }
    if (pwd1.length < 6 || pwd1.length > 50) {
      Taro.showToast({ title: '密码需 6~50 个字符', icon: 'none' })
      return
    }
    if (pwd1 !== pwd2) {
      Taro.showToast({ title: '两次输入不一致', icon: 'none' })
      return
    }
    setPwdBusy(true)
    try {
      await apiSetPassword(pwd1, hasPwd ? pwdOld : undefined)
      setPwdVisible(false)
      setPwdOld('')
      setPwd1('')
      setPwd2('')
      setHasPwd(true)
      Taro.showToast({ title: hasPwd ? '密码已修改' : '已设置，网页版可登录', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '设置失败', icon: 'none' })
    } finally {
      setPwdBusy(false)
    }
  }

  return (
    <View className="profile-page">
      {/* 用户卡 / 落地卡 + 登录卡。用户卡整块点进设置页（改名/资料都在那） */}
      {user ? (
        <View className="hero user-card" onClick={() => Taro.navigateTo({ url: '/pages/settings/index' })}>
          <Text className="kicker">● contributor · 撰稿人</Text>
          <View className="user">
            <View className="avatar">{user.username.slice(0, 1).toUpperCase()}</View>
            <View className="user-meta">
              <View className="name-row">
                <Text className="name">{user.username}</Text>
                <Text className="pencil">编辑 ›</Text>
              </View>
              <Text className="bio">FULL-STACK × AI LEARNER</Text>
            </View>
          </View>
        </View>
      ) : (
        <View>
          {/* 站点落地卡：先让访客感知到站点本身，而不是「你没登录」 */}
          <View className="hero land">
            <Text className="land-title">
              {canUsePublish(isOwnerSync()) ? (
                <>登录后即可<Text className="grad">写文章</Text>与管理。</>
              ) : (
                <>登录后即可<Text className="grad">点赞收藏</Text>与互动。</>
              )}
            </Text>
            <Text className="land-intro">
              {canUsePublish(isOwnerSync())
                ? "xxx's notes 是个人独立编辑的技术笔记站点，前端 / AI / 全栈都写。注册后可发布与修改自己的文章。不设广告，不作推送，唯愿文字被认真对待。"
                : "xxx's notes 是个人独立编辑的技术笔记站点，前端 / AI / 全栈都写。登录后可以点赞、收藏喜欢的文章。不设广告，不作推送，唯愿文字被认真对待。"}
            </Text>
            <View className="land-stats">
              <View className="ls">
                <Text className="ls-num">{postTotal || '…'}</Text>
                <Text className="ls-lbl">posts</Text>
              </View>
              <View className="ls">
                <Text className="ls-num">{viewsTotal ?? '…'}</Text>
                <Text className="ls-lbl">views</Text>
              </View>
              <View className="ls">
                <Text className="ls-num">{postTotal + tilTotal || '…'}</Text>
                <Text className="ls-lbl">commits</Text>
              </View>
            </View>
          </View>

          {/* 登录卡：微信一键为主，账密备用 */}
          <View className="hero login-card">
            <Text className="kicker">● auth.sh · 登录后开始写作</Text>
            <View className="login-form">
              {/* 主路径：微信一键登录（小程序里的天然习惯，放最上） */}
              <View className={`wx-btn ${wxBusy ? 'busy' : ''}`} onClick={() => !wxBusy && doWechatLogin()}>
                <Text>{wxBusy ? '…' : '微信一键登录'}</Text>
              </View>
              <View className="or-row">
                <View className="or-line" />
                <Text className="or-txt">或用账号密码</Text>
                <View className="or-line" />
              </View>
              {/* 备用路径：账密登录 */}
              <Input
                className="pf-input"
                value={username}
                placeholder="用户名"
                placeholderClass="pf-ph"
                onInput={(e) => setUsername(e.detail.value)}
              />
              <Input
                className="pf-input"
                value={password}
                password
                placeholder="密码"
                placeholderClass="pf-ph"
                onInput={(e) => setPassword(e.detail.value)}
              />
              <View className={`login-btn ${busy ? 'busy' : ''}`} onClick={() => !busy && doLogin()}>
                <Text>{busy ? '…' : '$ sign in'}</Text>
              </View>
              <Text className="legal" onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })}>
                登录即表示同意《用户协议》与《隐私政策》
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* 完善资料引导：登录后站主资料还是默认/缺项时提示（产品化的 onboarding） */}
      {user && profileTip && (
        <View className="profile-tip" onClick={() => Taro.navigateTo({ url: '/pages/settings/index' })}>
          <View className="pt-main">
            <Text className="pt-title">✦ 完善你的资料</Text>
            <Text className="pt-txt">名片、首页 whoami、关于页都会用到——填好保存后不再提示</Text>
          </View>
          <Text className="pt-go">去完善 ›</Text>
        </View>
      )}

      {/* 我的统计（登录后才看得到，退出归零）：三格都是入口，点进去看列表 */}
      {user && (
        <View className="stats-row">
          <View className="stat" onClick={() => Taro.navigateTo({ url: '/pages/my/index?tab=post' })}>
            <Text className="stat-icon">文</Text>
            <Text className="num">{postCount}</Text>
            <Text className="lbl">posts · 长文 ›</Text>
          </View>
          <View className="stat" onClick={() => Taro.navigateTo({ url: '/pages/my/index?tab=til' })}>
            <Text className="stat-icon">⚡</Text>
            <Text className="num">{tilCount}</Text>
            <Text className="lbl">til · 短笔记 ›</Text>
          </View>
          <View className="stat draft" onClick={() => Taro.navigateTo({ url: '/pages/my/index?tab=post&draft=1' })}>
            <Text className="stat-icon">✎</Text>
            <Text className="num">{draftCount}</Text>
            <Text className="lbl">草稿箱 ›</Text>
          </View>
        </View>
      )}

      {/* 菜单：内容（文章/短笔记已并入上面统计格，只剩收藏/点赞回顾） */}
      <View className="menu-group">
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/my/index?tab=fav' })}>
          <Text className="mi">★</Text>
          <Text className="mtxt">我的收藏</Text>
          <Text className="arrow">以后要读 ›</Text>
        </View>
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/my/index?tab=like' })}>
          <Text className="mi">♥</Text>
          <Text className="mtxt">我的点赞</Text>
          <Text className="arrow">读完说好 ›</Text>
        </View>
        {canUsePublish(isOwnerSync()) && (
          <View
            className="menu-item"
            onClick={() => {
              if (!user) {
                Taro.showToast({ title: '请先登录', icon: 'none' })
                return
              }
              Taro.eventCenter.trigger('switch-tab', { key: 'agent', sec: 'recap' })
            }}
          >
            <Text className="mi">✦</Text>
            <Text className="mtxt">工作台</Text>
            <Text className="arrow">选题 / 复盘 / 待审 ›</Text>
          </View>
        )}
      </View>

      {/* 菜单二：功能（主题切换在导航栏日夜滑块上，不在此重复） */}
      <View className="menu-group">
        {AI_ENTRY_ENABLED && (
          <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/ask/index' })}>
            <Text className="mi purple">✦</Text>
            <Text className="mtxt">问问这个博客</Text>
            <Text className="arrow purple">AI ›</Text>
          </View>
        )}
        <View
          className="menu-item"
          onClick={openPwdPanel}
        >
          <Text className="mi">🔑</Text>
          <Text className="mtxt">{hasPwd ? '修改密码' : '设置密码'}</Text>
          <Text className="arrow">网页登录 ›</Text>
        </View>
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/settings/index' })}>
          <Text className="mi">⚙</Text>
          <Text className="mtxt">设置</Text>
          <Text className="arrow">资料{AI_ENTRY_ENABLED ? ' + AI' : ''} ›</Text>
        </View>
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/about/index' })}>
          <Text className="mi">?</Text>
          <Text className="mtxt">关于本站</Text>
          <Text className="arrow">›</Text>
        </View>
      </View>

      {/* 退出 */}
      {user && (
        <View className="menu-group">
          <View className="menu-item center" onClick={doLogout}>
            <Text className="signout">$ sign out</Text>
          </View>
        </View>
      )}

      <Text className="version">myBlog miniapp · powered by blog-api · v1.0</Text>

      {/* 设置/修改密码面板：首次设密两框；已有密码先验旧 */}
      {pwdVisible && (
        <View className="mask" onClick={() => setPwdVisible(false)}>
          <View className="panel" onClick={(e) => e.stopPropagation()}>
            <Text className="panel-title">{hasPwd ? '🔑 修改密码' : '🔑 设置密码'}</Text>
            <Text className="panel-hint">
              {hasPwd
                ? `修改后仍用「${user?.username} + 新密码」登录网页端。`
                : `微信登录的号没有密码，设一个就能在网页端用「用户名 + 密码」登录。当前用户名：${user?.username}`}
            </Text>
            {hasPwd && (
              <Input
                className="pf-input"
                password
                value={pwdOld}
                placeholder="旧密码"
                placeholderClass="pf-ph"
                onInput={(e) => setPwdOld(e.detail.value)}
              />
            )}
            <Input
              className="pf-input"
              password
              value={pwd1}
              placeholder="新密码（6~50 个字符）"
              placeholderClass="pf-ph"
              onInput={(e) => setPwd1(e.detail.value)}
            />
            <Input
              className="pf-input"
              password
              value={pwd2}
              placeholder="再输一遍"
              placeholderClass="pf-ph"
              onInput={(e) => setPwd2(e.detail.value)}
            />
            <View className={`panel-btn ${pwdBusy ? 'busy' : ''}`} onClick={() => !pwdBusy && doSetPassword()}>
              <Text>{pwdBusy ? '…' : hasPwd ? '确认修改' : '保存密码'}</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
