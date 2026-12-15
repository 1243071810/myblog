// 【页面】关于本站（栈页）：自我介绍、现在在学、时间线、怎么找我。
// 名字/头衔/自述走个人资料（/api/profile，按用户隔离）——登录看自己的，未登录是默认占位。
import { useEffect, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import NavBar from '../../components/nav-bar'
import { currentUser } from '../../api/auth'
import { fetchProfile } from '../../api/profile'
import { useTheme } from '../../lib/theme'
import './index.css'

const NOW = [
  '把 blog-api 做成真正能上线的项目（限流、日志、部署）',
  '大模型应用的前端工程化：流式、Agent、成本控制',
  'React 19 Server Components 在真实项目里的取舍',
  '系统补计算机基础（网络、操作系统、数据库）',
]

const FALLBACK = {
  name: 'xxx',
  role: '前端开发 × AI · 4 年经验',
  bio: '4 年前端开发，从 Vue 到 React，正在把 AI 能力做进真实产品。用文字对抗遗忘，偶尔给开源项目提 PR。',
}

export default function About() {
  const theme = useTheme()
  const [me, setMe] = useState(FALLBACK)

  useEffect(() => {
    if (!currentUser()) return // 未登录：默认占位
    fetchProfile()
      .then((d) => setMe({ name: d.name, role: d.role, bio: d.bio }))
      .catch(() => {})
  }, [])

  const TIMELINE = [
    { when: '现在', text: `搭建 ${me.name} 的笔记站，开始持续输出；blog-api 上线，TIL 系统投入使用` },
    { when: '去年 · 秋', text: '系统学习 Express / Node.js 后端，完成 Express 5 实战系列' },
    { when: '去年 · 夏', text: '开始接触 AI 应用开发，手写流式对话组件' },
    { when: '前年', text: '前端入门，从 React 基础到第一个真实项目' },
  ]

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/about" onBack={() => Taro.navigateBack()} />

      <Text className="head">$ cat about.md · 关于我</Text>

      <Text className="para">
        你好，我是 {me.name}，{me.role}。{me.bio} 这个站点是我的公开学习笔记：只写自己真正跑通过的东西。写长文（posts）梳理体系，记短笔记（TIL）捕捉灵感，做项目（projects）验证想法。
      </Text>

      <Text className="sec">01 / 现在在学</Text>
      {NOW.map((item) => (
        <View className="learn-row" key={item}>
          <Text className="tri">▸</Text>
          <Text className="learn-txt">{item}</Text>
        </View>
      ))}

      <Text className="sec">02 / 走过的时间线</Text>
      <View className="timeline">
        {TIMELINE.map((t) => (
          <View className="tl-item" key={t.when}>
            <View className="tl-dot" />
            <Text className="tl-when">{t.when}</Text>
            <Text className="tl-txt">{t.text}</Text>
          </View>
        ))}
      </View>

      <Text className="sec">03 / 怎么找我</Text>
      <Text className="para">
        邮件回得最快；GitHub 上能看到我最近在折腾什么；RSS 适合不想被打扰的读者。
      </Text>
      <View className="chips-row">
        <Text className="chip">✉ Email</Text>
        <Text className="chip">⌥ GitHub</Text>
        <Text className="chip">📡 RSS</Text>
      </View>
    </View>
  )
}
