// 【页面】我的（tab me）：未登录 → 登录表单；已登录 → 用户卡 + 统计 + 菜单（对照设计稿 miniapp/profile.html）。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input, Switch } from '@tarojs/components'
import { currentUser, login, logout, type CurrentUser } from '../../api/auth'
import { fetchPosts } from '../../api/posts'
import { fetchTils } from '../../api/tils'
import { getTheme, setTheme, type Theme } from '../../lib/theme'
import './index.css'

export default function Profile() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [postCount, setPostCount] = useState(0)
  const [tilCount, setTilCount] = useState(0)
  const [theme, setThemeState] = useState<Theme>(getTheme())

  useEffect(() => {
    setUser(currentUser())
    // 统计（公开接口，不用登录）
    fetchPosts(1, 1).then((d) => setPostCount(d.total)).catch(() => {})
    fetchTils(1, 1).then((d) => setTilCount(d.total)).catch(() => {})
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

  // 菜单里还没实现的统一提示
  const todo = () => Taro.showToast({ title: '规划中', icon: 'none' })

  const flipTheme = () => {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    setThemeState(next)
  }

  return (
    <View className={`page ${theme === 'light' ? 'theme-light' : ''}`}>
      {/* 用户卡 / 登录表单 */}
      {user ? (
        <View className="hero">
          <Text className="kicker">● contributor · 撰稿人</Text>
          <View className="user">
            <View className="avatar">{user.username.slice(0, 1).toUpperCase()}</View>
            <View>
              <Text className="name">{user.username}</Text>
              <Text className="bio">FULL-STACK × AI LEARNER</Text>
            </View>
          </View>
        </View>
      ) : (
        <View className="hero">
          <Text className="kicker">● 未登录</Text>
          <View className="login-form">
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
      )}

      {/* 统计 */}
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

      {/* 菜单一：内容 */}
      <View className="menu-group">
        <View className="menu-item" onClick={todo}>
          <Text className="mi">文</Text>
          <Text className="mtxt">我的文章</Text>
          <Text className="arrow">{user ? postCount : 0} ›</Text>
        </View>
        <View className="menu-item" onClick={todo}>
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

      {/* 菜单二：功能 */}
      <View className="menu-group">
        <View className="menu-item">
          <Text className="mi">{theme === 'light' ? '☾' : '☀'}</Text>
          <Text className="mtxt">亮色模式</Text>
          <Switch checked={theme === 'light'} onChange={flipTheme} color="#3fb950" />
        </View>
        <View className="menu-item" onClick={() => Taro.navigateTo({ url: '/pages/ask/index' })}>
          <Text className="mi purple">✦</Text>
          <Text className="mtxt">问问这个博客</Text>
          <Text className="arrow purple">AI ›</Text>
        </View>
        <View className="menu-item" onClick={todo}>
          <Text className="mi">⚙</Text>
          <Text className="mtxt">设置</Text>
          <Text className="arrow">›</Text>
        </View>
        <View className="menu-item" onClick={todo}>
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
    </View>
  )
}
