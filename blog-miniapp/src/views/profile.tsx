// 【页面】我的（tab me）：未登录 → 站点落地卡（简介 + 数据）+ 登录卡；已登录 → 用户卡 + 我的统计 + 菜单。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { currentUser, login, logout, wechatLogin, rename, setPassword as apiSetPassword, type CurrentUser } from '../api/auth'
import { fetchPosts, fetchMyPosts } from '../api/posts'
import { fetchMyTils } from '../api/tils'
import LlmSettings from '../components/llm-settings'
import './profile.css'

export default function Profile() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [wxBusy, setWxBusy] = useState(false)
  const [editing, setEditing] = useState(false) // 改名模式：点名字进入
  const [newName, setNewName] = useState('')
  const [settingsVisible, setSettingsVisible] = useState(false) // BYOK 设置面板
  const [pwdVisible, setPwdVisible] = useState(false) // 设置密码面板
  const [pwd1, setPwd1] = useState('')
  const [pwd2, setPwd2] = useState('')
  const [pwdBusy, setPwdBusy] = useState(false)
  const [postTotal, setPostTotal] = useState(0) // 全站文章数（落地卡 posts）
  const [postCount, setPostCount] = useState(0) // 我的长文数（登录后）
  const [tilCount, setTilCount] = useState(0) // 我的 TIL 数（登录后）

  useEffect(() => {
    setUser(currentUser())
    // 落地卡的 posts 用全站真实总数；views / commits 是设计稿的装饰数
    fetchPosts(1, 1).then((d) => setPostTotal(d.total)).catch(() => {})
  }, [])

  // 「我的」数量：登录后从 /mine 拉真实计数，退出即归零（别拿全站数糊弄）
  useEffect(() => {
    if (!user) {
      setPostCount(0)
      setTilCount(0)
      return
    }
    fetchMyPosts().then((d) => setPostCount(d.list.length)).catch(() => {})
    fetchMyTils().then((d) => setTilCount(d.list.length)).catch(() => {})
  }, [user])

  const doLogin = async () => {
    if (!username.trim() || !password) {
      Taro.showToast({ title: '请输入用户名和密码', icon: 'none' })
      return
    }
    setBusy(true)
    try {
      await login(username.trim(), password)
      setUser(currentUser())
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
    Taro.showToast({ title: '已退出', icon: 'none' })
  }

  // 微信一键登录：wx.login 拿 code → 后端换 openid 静默签发 JWT（首次自动建号）
  const doWechatLogin = async () => {
    if (wxBusy) return
    setWxBusy(true)
    try {
      const d = await wechatLogin()
      setUser(currentUser()) // token 已存本地，从 JWT 解出新用户
      Taro.showToast({ title: d.created ? '登录成功，欢迎！' : '登录成功', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '微信登录失败', icon: 'none' })
    } finally {
      setWxBusy(false)
    }
  }

  // 点名字 → 行内改名（新 token 带新用户名，存回本地后刷新显示）
  const startEdit = () => {
    setNewName(user?.username || '')
    setEditing(true)
  }

  const doRename = async () => {
    const name = newName.trim()
    if (name.length < 2 || name.length > 20) {
      Taro.showToast({ title: '用户名需 2~20 个字', icon: 'none' })
      return
    }
    if (name === user?.username) {
      setEditing(false)
      return
    }
    try {
      await rename(name)
      setUser(currentUser())
      setEditing(false)
      Taro.showToast({ title: '已改名', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '改名失败', icon: 'none' })
    }
  }

  // 设置/重置密码：微信登录的号设完密码，网页端可用「用户名 + 密码」登录
  const doSetPassword = async () => {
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
      await apiSetPassword(pwd1)
      setPwdVisible(false)
      setPwd1('')
      setPwd2('')
      Taro.showToast({ title: '已设置，网页版可登录', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '设置失败', icon: 'none' })
    } finally {
      setPwdBusy(false)
    }
  }

  // 菜单里还没实现的统一提示
  const todo = () => Taro.showToast({ title: '规划中', icon: 'none' })

  return (
    <View className="page">
      {/* 用户卡 / 落地卡 + 登录卡 */}
      {user ? (
        <View className="hero">
          <Text className="kicker">● contributor · 撰稿人</Text>
          <View className="user">
            <View className="avatar">{user.username.slice(0, 1).toUpperCase()}</View>
            <View className="user-meta">
              {editing ? (
                <View className="rename-row">
                  <Input
                    className="input rename-input"
                    value={newName}
                    placeholder="新用户名（2~20 字）"
                    placeholderClass="ph"
                    focus
                    maxlength={20}
                    onInput={(e) => setNewName(e.detail.value)}
                    onConfirm={doRename}
                  />
                  <View className="rn-btn ok" onClick={doRename}><Text>✓</Text></View>
                  <View className="rn-btn" onClick={() => setEditing(false)}><Text>✕</Text></View>
                </View>
              ) : (
                <View className="name-row" onClick={startEdit}>
                  <Text className="name">{user.username}</Text>
                  <Text className="pencil">✎</Text>
                </View>
              )}
              <Text className="bio">FULL-STACK × AI LEARNER</Text>
            </View>
          </View>
        </View>
      ) : (
        <View>
          {/* 站点落地卡：先让访客感知到站点本身，而不是「你没登录」 */}
          <View className="hero land">
            <Text className="land-title">
              登录后即可<Text className="grad">写文章</Text>与管理。
            </Text>
            <Text className="land-intro">
              xxx&apos;s notes 是个人独立编辑的技术笔记站点，前端 / AI / 全栈都写。注册后可发布与修改自己的文章。不设广告，不作推送，唯愿文字被认真对待。
            </Text>
            <View className="land-stats">
              <View className="ls">
                <Text className="ls-num">{postTotal || '…'}</Text>
                <Text className="ls-lbl">posts</Text>
              </View>
              <View className="ls">
                <Text className="ls-num">1.2k</Text>
                <Text className="ls-lbl">views</Text>
              </View>
              <View className="ls">
                <Text className="ls-num">328</Text>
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
                className="input"
                value={username}
                placeholder="用户名"
                placeholderClass="ph"
                onInput={(e) => setUsername(e.detail.value)}
              />
              <Input
                className="input"
                value={password}
                password
                placeholder="密码"
                placeholderClass="ph"
                onInput={(e) => setPassword(e.detail.value)}
              />
              <View className={`login-btn ${busy ? 'busy' : ''}`} onClick={() => !busy && doLogin()}>
                <Text>{busy ? '…' : '$ sign in'}</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 我的统计（登录后才看得到，退出归零；未登录时上面的落地卡数据条顶着） */}
      {user && (
        <View className="stats-row">
          <View className="stat">
            <Text className="num">{postCount}</Text>
            <Text className="lbl">posts · 长文</Text>
          </View>
          <View className="stat">
            <Text className="num">{tilCount}</Text>
            <Text className="lbl">til · 短笔记</Text>
          </View>
        </View>
      )}

      {/* 菜单一：内容 */}
      <View className="menu-group">
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/my/index' })}>
          <Text className="mi">文</Text>
          <Text className="mtxt">我的文章</Text>
          <Text className="arrow">{user ? postCount : 0} ›</Text>
        </View>
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/my/index' })}>
          <Text className="mi">⚡</Text>
          <Text className="mtxt">我的 TIL</Text>
          <Text className="arrow">{user ? tilCount : 0} ›</Text>
        </View>
        <View className="menu-item" onClick={todo}>
          <Text className="mi">★</Text>
          <Text className="mtxt">我的收藏</Text>
          <Text className="arrow">›</Text>
        </View>
      </View>

      {/* 菜单二：功能（主题切换在导航栏日夜滑块上，不在此重复） */}
      <View className="menu-group">
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/ask/index' })}>
          <Text className="mi purple">✦</Text>
          <Text className="mtxt">问问这个博客</Text>
          <Text className="arrow purple">AI ›</Text>
        </View>
        <View
          className="menu-item"
          onClick={() => {
            if (!user) {
              Taro.showToast({ title: '请先登录', icon: 'none' })
              return
            }
            setPwd1('')
            setPwd2('')
            setPwdVisible(true)
          }}
        >
          <Text className="mi">🔑</Text>
          <Text className="mtxt">设置密码</Text>
          <Text className="arrow">网页登录 ›</Text>
        </View>
        <View className="menu-item" onClick={() => setSettingsVisible(true)}>
          <Text className="mi">⚙</Text>
          <Text className="mtxt">设置</Text>
          <Text className="arrow">AI ›</Text>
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

      {/* BYOK 设置面板（AI 问答用的小米 MiMo / OpenAI 兼容配置） */}
      <LlmSettings visible={settingsVisible} onClose={() => setSettingsVisible(false)} />

      {/* 设置密码面板：给微信账号绑定/重置密码，打通网页端账密登录 */}
      {pwdVisible && (
        <View className="mask" onClick={() => setPwdVisible(false)}>
          <View className="panel" onClick={(e) => e.stopPropagation()}>
            <Text className="panel-title">🔑 设置密码</Text>
            <Text className="panel-hint">
              微信登录的号没有密码，设一个就能在网页端用「用户名 + 密码」登录。当前用户名：{user?.username}
            </Text>
            <Input
              className="input"
              password
              value={pwd1}
              placeholder="新密码（6~50 个字符）"
              placeholderClass="ph"
              onInput={(e) => setPwd1(e.detail.value)}
            />
            <Input
              className="input"
              password
              value={pwd2}
              placeholder="再输一遍"
              placeholderClass="ph"
              onInput={(e) => setPwd2(e.detail.value)}
            />
            <View className={`panel-btn ${pwdBusy ? 'busy' : ''}`} onClick={() => !pwdBusy && doSetPassword()}>
              <Text>{pwdBusy ? '…' : '保存密码'}</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
