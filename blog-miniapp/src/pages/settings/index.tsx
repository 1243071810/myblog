// 【页面】设置（栈页）：AI 配置（BYOK）+ 个人资料编辑（写入 /api/profile，按用户隔离）。
// 名字 = 用户名（上面的 username 区改），资料各改各的互不影响。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input, Textarea } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import LlmSettings from '../../components/llm-settings'
import { currentUser, rename, isOwnerSync } from '../../api/auth'
import { fetchProfile, updateProfile } from '../../api/profile'
import { fetchTags } from '../../api/tags'
import { api } from '../../api/client'
import { AI_ENTRY_ENABLED } from '../../config/release'
import { useTheme } from '../../lib/theme'
import './index.css'

export default function Settings() {
  const theme = useTheme()
  const [user, setUser] = useState(currentUser())
  const [llmVisible, setLlmVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  // 用户名（改名走 /api/auth/me，新 token 带新名字）
  const [username, setUsername] = useState('')
  const [renameBusy, setRenameBusy] = useState(false)

  // 个人资料表单（平铺字段，whoami/contacts 子对象保存时拼回去；name 不在这存 = 用户名）
  const [role, setRole] = useState('')
  const [intro, setIntro] = useState('')
  const [bio, setBio] = useState('')
  const [wRole, setWRole] = useState('')
  const [wStack, setWStack] = useState('')
  const [tagPool, setTagPool] = useState<string[]>([])
  const [goalSkills, setGoalSkills] = useState<Array<{ skill_id: string; name: string; weight: number; tier_label: string }>>([])
  const [wYears, setWYears] = useState('')
  const [wLine1, setWLine1] = useState('')
  const [wLine2, setWLine2] = useState('')
  const [email, setEmail] = useState('')
  const [github, setGithub] = useState('')
  const [rss, setRss] = useState('')

  useEffect(() => {
    if (!user) return // 未登录不拉资料——表单不给看（内容是个人隐私，能看不能改也没意义）
    setUsername(currentUser()?.username ?? '')
    fetchProfile()
      .then((d) => {
        setRole(d.role)
        setIntro(d.intro)
        setBio(d.bio)
        setWRole(d.whoami.role)
        setWStack(d.whoami.stack.join(', '))
        setWYears(String(d.whoami.years))
        setWLine1(d.whoami.line1)
        setWLine2(d.whoami.line2)
        setEmail(d.contacts.email)
        setGithub(d.contacts.github)
        setRss(d.contacts.rss)
      })
      .catch((e) => Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' }))
      .finally(() => setLoaded(true))
    fetchTags()
      .then((d) => setTagPool(d.list.map((t) => t.name)))
      .catch(() => {})
    api<{ list: typeof goalSkills }>('/agent/growth/skills')
      .then((d) => setGoalSkills(d.list))
      .catch(() => {})
  }, [])

  // 技术栈标签点选：写进 whoami.stack（终端卡片 + 选题画像同源）
  const toggleStackTag = (name: string) => {
    const cur = wStack.split(/[,，、]/).map((s) => s.trim()).filter(Boolean)
    const next = cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name]
    if (!cur.includes(name) && next.length >= 10) {
      Taro.showToast({ title: '最多 10 个', icon: 'none' })
      return
    }
    setWStack(next.join(', '))
  }

  // 改名：成功后新 token 已存本地，广播给 me 页刷新显示
  const doRename = async () => {
    const name = username.trim()
    if (name.length < 2 || name.length > 20) {
      Taro.showToast({ title: '用户名需 2~20 个字', icon: 'none' })
      return
    }
    if (name === user?.username) {
      Taro.showToast({ title: '用户名没变化', icon: 'none' })
      return
    }
    setRenameBusy(true)
    try {
      await rename(name)
      setUser(currentUser())
      Taro.eventCenter.trigger('user-updated') // me 页头像卡听了会刷新
      Taro.showToast({ title: '已改名', icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '改名失败', icon: 'none' })
    } finally {
      setRenameBusy(false)
    }
  }

  const save = async () => {
    if (!user) {
      Taro.showToast({ title: '请先登录再保存', icon: 'none' })
      return
    }
    setBusy(true)
    try {
      await updateProfile({
        role: role.trim(),
        intro: intro.trim(),
        bio: bio.trim(),
        whoami: {
          role: wRole.trim(),
          stack: wStack.split(/[,,、]/).map((s) => s.trim()).filter(Boolean),
          years: Math.max(0, Math.min(99, Number(wYears) || 0)),
          line1: wLine1.trim(),
          line2: wLine2.trim(),
        },
        contacts: { email: email.trim(), github: github.trim(), rss: rss.trim() },
      })
      Taro.showToast({ title: '已保存', icon: 'success' })
      Taro.eventCenter.trigger('site-updated') // me 页的完善资料横幅听了会消失
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '保存失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/settings" onBack={() => Taro.navigateBack()} />

      {/* 未登录：只给登录引导，资料表单不渲染（和 my 页同款空态） */}
      {!user ? (
        <View className="empty">
          <Text className="empty-txt">未登录 · 登录后才能编辑资料与设置</Text>
          <View className="login-cta" onClick={() => Taro.navigateBack()}>
            <Text>$ 去登录</Text>
          </View>
        </View>
      ) : (
        <>
      {/* 用户名：登录名 / 显示名（改名后网页端 ~/xxx 也跟着变） */}
      <Text className="sec-title">$ username · 用户名</Text>
      <View className="rename-row">
        <Input
          className="input"
          value={username}
          placeholderClass="ph"
          placeholder="2~20 个字"
          maxlength={20}
          onInput={(e) => setUsername(e.detail.value)}
          onConfirm={doRename}
        />
        <View className={`rename-btn ${renameBusy ? 'busy' : ''}`} onClick={() => !renameBusy && doRename()}>
          <Text>{renameBusy ? '…' : '保存'}</Text>
        </View>
      </View>
      <Text className="sec-hint">登录名也是显示名，网页端「~/名字」和 whoami 卡片都用它。</Text>

      {/* AI 配置（BYOK）：AI 定稿不上小程序，配置入口常关（src/config/release.ts） */}
      {AI_ENTRY_ENABLED && (
        <>
          <Text className="sec-title">$ ai config · BYOK</Text>
          <View className="card">
            <Text className="card-txt">自带 API Key，只存本机，提问时直连模型服务商。</Text>
            <View className="btn" onClick={() => setLlmVisible(true)}>
              <Text>⚙ 打开 AI 配置</Text>
            </View>
          </View>
        </>
      )}

      {/* 站主资料 */}
      <Text className="sec-title">$ site profile · 站主资料</Text>
      <Text className="sec-hint">web 端 Hero / 名片 / 关于页都渲染这份数据。</Text>

      {loaded && (
        <View className="form">
          <Text className="label">name · 用户名（在上面 username 区改）</Text>
          <Input className="input" value={username} placeholderClass="ph" placeholder="随账号走" disabled />

          <Text className="label">role · 名片头衔</Text>
          <Input className="input" value={role} placeholderClass="ph" placeholder="前端开发 × AI · 4 年经验" onInput={(e) => setRole(e.detail.value)} />

          <Text className="label">bio · 一句话介绍</Text>
          <Textarea className="textarea" value={bio} placeholderClass="ph" placeholder="名片下方的自述" maxlength={200} onInput={(e) => setBio(e.detail.value)} />

          <Text className="label">intro · 首页简介</Text>
          <Textarea className="textarea" value={intro} placeholderClass="ph" placeholder="Hero 大标题下的段落" maxlength={200} onInput={(e) => setIntro(e.detail.value)} />

          <Text className="label">whoami · 终端卡片</Text>
          <Input className="input" value={wRole} placeholderClass="ph" placeholder="role，如 Front-end × AI" onInput={(e) => setWRole(e.detail.value)} />
          <Input className="input" value={wStack} placeholderClass="ph" placeholder="stack，逗号分隔：React, TypeScript, LLM" onInput={(e) => setWStack(e.detail.value)} />
          {tagPool.length > 0 && (
            <View className="stack-tags">
              {tagPool.map((name) => {
                const on = wStack.split(/[,，、]/).some((s) => s.trim() === name)
                return (
                  <Text
                    key={name}
                    className={`tchip ${on ? 'on' : ''}`}
                    onClick={() => toggleStackTag(name)}
                  >
                    #{name}
                  </Text>
                )
              })}
            </View>
          )}
          <Text className="sec-hint" style={{ marginBottom: 12 }}>
            点选标签即写入终端卡片技术栈，Agent 出题按这些偏主航道
          </Text>

          {/* 成长目标技能权重：Agent 工作台配套，仅站主可调（后端接口也是站主白名单） */}
          {isOwnerSync() && (
          <>
          <Text className="label">成长目标 · 技能权重（越大越先推）</Text>
          {goalSkills.map((g) => (
            <View className="stack-tags" key={g.skill_id} style={{ marginBottom: 8 }}>
              <Text className="tchip on">{g.name}</Text>
              <Text className="sec-hint" style={{ margin: 0 }}>{g.tier_label}</Text>
              {([0.3, 0.5, 0.7, 0.9] as const).map((w) => (
                <Text
                  key={w}
                  className={`tchip ${Math.abs(g.weight - w) < 0.05 ? 'on' : ''}`}
                  onClick={() => {
                    api(`/agent/growth/goal-skills/${g.skill_id}`, {
                      method: 'PUT',
                      data: { weight: w },
                    })
                      .then(() => {
                        setGoalSkills((list) =>
                          list.map((x) => (x.skill_id === g.skill_id ? { ...x, weight: w } : x)),
                        )
                        Taro.showToast({ title: '权重已保存', icon: 'none' })
                      })
                      .catch((e) =>
                        Taro.showToast({ title: (e as Error)?.message || '保存失败', icon: 'none' }),
                      )
                  }}
                >
                  {w}
                </Text>
              ))}
            </View>
          ))}
          </>
          )}
          <Input className="input" value={wYears} type="number" placeholderClass="ph" placeholder="years，如 4" onInput={(e) => setWYears(e.detail.value)} />
          <Input className="input" value={wLine1} placeholderClass="ph" placeholder="第一句 yield" onInput={(e) => setWLine1(e.detail.value)} />
          <Input className="input" value={wLine2} placeholderClass="ph" placeholder="第二句 yield" onInput={(e) => setWLine2(e.detail.value)} />

          <Text className="label">contacts · 联系方式（留空不显示）</Text>
          <Input className="input" value={email} placeholderClass="ph" placeholder="Email" onInput={(e) => setEmail(e.detail.value)} />
          <Input className="input" value={github} placeholderClass="ph" placeholder="GitHub 链接" onInput={(e) => setGithub(e.detail.value)} />
          <Input className="input" value={rss} placeholderClass="ph" placeholder="RSS 链接" onInput={(e) => setRss(e.detail.value)} />
        </View>
      )}

      <View className={`save ${busy ? 'busy' : ''}`} onClick={() => !busy && save()}>
        <Text>{busy ? '…' : '$ save profile'}</Text>
      </View>
        </>
      )}

      <View className="legal-links" onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })}>
        <Text>隐私政策 · 用户协议</Text>
      </View>

      <LlmSettings visible={llmVisible} onClose={() => setLlmVisible(false)} />
    </View>
  )
}
