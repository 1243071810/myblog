// 【一次性】导入「在学课程表」为学习路径（series + series_lessons）。
// 用法：node scripts/seed-courses.js
// 状态：done=已学完，todo=待看；进度靠 lessons 统计，不占用文章表。
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))
try { process.loadEnvFile() } catch { /* optional */ }
const { db } = require('../src/db')
const { linkAsset } = require('../src/agent/growth')

// 规范化课程：name / skill 多个 / lessons:[title, status]
const COURSES = [
  {
    name: '前端 Agent 零基础入门到实战',
    skills: ['agent', 'langgraph', 'ai'],
    lessons: [
      ['01 AI Agent 启蒙与超级工具', 'done'],
      ['02 低代码平台实战 + 产品化分布', 'done'],
      ['03 TS 环境搭建与 LangGraph.js', 'done'],
      ['04 Zod Skills（工具）与 RAG 原理剖析', 'done'],
      ['05 实战：联网研究员 Agent', 'done'],
      ['06 实战：专属领域知识库客服', 'done'],
      ['07 实战：BI 数据可视化分析 Agent', 'done'],
      ['08 实战：竞品情报周报系统', 'done'],
      ['09 实战：生产级工程化调优与面试通关', 'done'],
    ],
  },
  {
    name: '生成式 UI Agent 实战',
    skills: ['agent', 'ai', 'typescript'],
    lessons: [
      ['10 基石篇：AI 工程化必备基础', 'done'],
      ['11 协议篇：MCP（模型上下文协议）', 'done'],
      ['12 架构篇：主流 AI 智能体架构', 'done'],
      ['13 核心方向：生成式 UI 与 A2UI 协议', 'done'],
      ['14 工程化与服务建', 'done'],
      ['15 Few-shot Prompt 调试', 'done'],
      ['16 MCP 集成', 'done'],
      ['17 A2UI-Client 实现', 'done'],
      ['18 Web Agent 整合与落地', 'todo'],
    ],
  },
  {
    name: 'JavaScript 高级内功',
    skills: ['javascript', 'react'],
    lessons: [
      ['19 this/指针/闭包/作用域', 'done'],
      ['20 面向对象 / 原型与原型链', 'done'],
      ['21 前端分步编程规范', 'done'],
      ['22 浏览器事件详解', 'done'],
      ['23 JS 模块化详解', 'done'],
      ['24 垃圾回收 & 运行机制', 'done'],
      ['25 函数式编程', 'done'],
    ],
  },
  {
    name: 'TypeScript 与 ECMAScript 进阶',
    skills: ['typescript', 'javascript'],
    lessons: [
      ['26 ES6 & ESNext 规范及编译工具', 'done'],
      ['27 TypeScript', 'done'],
      ['28 ES6 项目实战', 'done'],
    ],
  },
  {
    name: 'Vue 源码与进阶',
    skills: ['vue'],
    lessons: [
      ['29 Vue2 高级用法', 'done'],
      ['30 Vue3 新特性', 'done'],
      ['31 状态管理 & Vue CLI', 'done'],
      ['32 Vue Router & SSR', 'done'],
      ['33 Vue2 核心模块源码解析', 'done'],
      ['34 Vue3 核心模块源码解析（上）', 'done'],
      ['35 Vue3 核心模块源码解析（下）', 'done'],
    ],
  },
  {
    name: 'React 源码与进阶',
    skills: ['react', 'typescript'],
    lessons: [
      ['36 React 入门', 'done'],
      ['37 React 高级用法', 'done'],
      ['38 状态管理 & CRA', 'done'],
      ['39 React Router & SSR', 'done'],
      ['40 React 核心源码解析（上）', 'done'],
      ['41 React 核心源码解析（下）', 'done'],
    ],
  },
  {
    name: '工程化实战',
    skills: ['engineering', 'javascript'],
    lessons: [
      ['42 前端 AST', 'done'],
      ['43 工程化详解 & 包管理', 'done'],
      ['44 模块化开发 & Webpack', 'done'],
      ['45 新一代打包工具', 'done'],
      ['46 自动化构建', 'done'],
      ['47 自动化测试 & 自动化部署', 'done'],
      ['48 微前端', 'done'],
    ],
  },
  {
    name: '性能调优',
    skills: ['react', 'vue', 'engineering'],
    lessons: [
      ['49 React 性能优化实战', 'done'],
      ['50 Vue 性能优化实战', 'todo'],
    ],
  },
  {
    name: '设计模式 / 数据结构 / 算法',
    skills: ['algorithm', 'javascript'],
    lessons: [
      ['51 设计模式', 'todo'],
      ['52 常见数据结构', 'todo'],
      ['53 前端高频算法面试', 'todo'],
      ['54 大厂算法真题（上）', 'todo'],
      ['55 大厂算法真题（下）', 'todo'],
    ],
  },
  {
    name: '前端框架生态库源码',
    skills: ['vue', 'react', 'javascript'],
    lessons: [
      ['56 Vue CLI 源码解析', 'todo'],
      ['57 Vue Router 源码解析', 'todo'],
      ['58 Redux 源码解析', 'todo'],
      ['59 React SSR 源码解析', 'todo'],
    ],
  },
  {
    name: 'Node 实战与进阶',
    skills: ['node', 'backend', 'express'],
    lessons: [
      ['60 Node 基础及原理', 'done'],
      ['61 Node 网络详解', 'done'],
      ['62 Node 缓存、安全与鉴权', 'todo'],
      ['63 Http 缓存 & 本地缓存优化', 'todo'],
      ['64 Node 实战', 'todo'],
      ['65 NestJS', 'todo'],
      ['66 Express & Koa', 'todo'],
    ],
  },
  {
    name: '多端开发实战',
    skills: ['miniprogram', 'taro'],
    lessons: [
      ['67 Electron 入门与原理', 'done'],
      ['68 Flutter/Dart 入门与原理', 'done'],
      ['69 React Native', 'done'],
      ['70 Hybrid 开发与原理', 'done'],
      ['71 Taro 多端开发', 'done'],
      ['72 uni-app 多端开发', 'done'],
      ['73 微信小程序详解', 'done'],
    ],
  },
  {
    name: '项目：低代码可视化架构',
    skills: ['vue', 'engineering'],
    lessons: [
      ['74 无代码可视化（一）项目评审与架构设计', 'done'],
      ['75 （二）基础框架开发', 'done'],
      ['76 （三）物料与图表渲染器', 'done'],
      ['77 （四）预览器、调优与发布', 'done'],
      ['78 （五）Vue-action-patch（上）', 'done'],
      ['79 （六）Vue-action-patch（下）', 'todo'],
    ],
  },
  {
    name: '项目：企业级 AI 智能助手架构',
    skills: ['vue', 'ai', 'agent'],
    lessons: [
      ['80 （一）项目评审与架构设计', 'done'],
      ['81 （二）ChatGPT 调用和开发', 'done'],
      ['82 （三）AI Code Review', 'done'],
      ['83 （四）多种 LLM 集成封装', 'done'],
      ['84 （五）Vue3 场景最佳实践', 'todo'],
    ],
  },
  {
    name: '项目：前端编码规范工程化',
    skills: ['engineering', 'node'],
    lessons: [
      ['85 实现一键扫描、一键修复', 'todo'],
      ['86 搭建 Node 脚手架', 'todo'],
      ['87 完善 rule', 'todo'],
      ['88 搭建项目基本框架', 'todo'],
    ],
  },
  {
    name: '项目：前端稳定性监控',
    skills: ['engineering', 'javascript'],
    lessons: [
      ['89 完整流程解析', 'todo'],
      ['90 错误日志完整上报流程', 'todo'],
      ['91 搭建项目基本框架', 'todo'],
      ['92 梳理基础知识', 'todo'],
    ],
  },
  {
    name: '企业级大模型应用实战',
    skills: ['ai', 'agent', 'langgraph', 'llm'],
    lessons: [
      ['LLM 实战：实现 GPT2（上）', 'todo'],
      ['LLM 实战：实现 GPT2（下）', 'todo'],
      ['大模型 Agent 趋势与 Function Calling', 'todo'],
      ['ReAct Agent 与 OpenAI Assistant API', 'todo'],
      ['OpenAI Assistant API 进阶', 'todo'],
      ['LangGraph 原理与应用入门', 'todo'],
      ['State 状态模式与 LangSmith', 'todo'],
      ['单代理复杂图应用', 'todo'],
      ['ReAct Agent 与事件流', 'todo'],
      ['长短期记忆机制', 'todo'],
      ['Human-in-the-loop', 'todo'],
      ['Multi-Agent 与 GraphRAG', 'todo'],
      ['Prompt 工程', 'todo'],
      ['LLM+RAG：私有领域专家', 'todo'],
    ],
  },
  {
    name: 'Java 大厂架构训练营（选修）',
    skills: ['backend', 'java'],
    lessons: [
      ['并发编程与 JMM', 'todo'],
      ['线程池 / CAS / 锁 / 并发容器', 'todo'],
      ['Mysql 事务与锁', 'todo'],
      ['Spring IOC/AOP / Boot 实战', 'todo'],
      ['JVM 与调优', 'todo'],
      ['Nacos / 负载均衡 / Seata', 'todo'],
      ['Gateway / OAuth / 秒杀', 'todo'],
      ['Redis / Kafka / RocketMQ', 'todo'],
    ],
  },
]

function upsertSeries(name, description, skills) {
  const row = db.prepare('SELECT id FROM series WHERE name = ?').get(name)
  let id
  if (row) {
    id = row.id
    db.prepare('UPDATE series SET description = COALESCE(description, ?) WHERE id = ?')
      .run(description, id)
  } else {
    const info = db.prepare('INSERT INTO series (name, description, planned) VALUES (?, ?, ?)')
      .run(name, description, skills.length ? 0 : 0)
    id = Number(info.lastInsertRowid)
  }
  for (const s of skills) {
    if (!db.prepare('SELECT 1 AS x FROM skills WHERE id = ?').get(s)) {
      db.prepare('INSERT INTO skills (id, name, aliases) VALUES (?, ?, ?)')
        .run(s, s, '[]')
    }
    linkAsset(s, 'series', String(id))
  }
  return id
}

function seed() {
  let seriesCount = 0
  let lessonCount = 0
  for (const c of COURSES) {
    const sid = upsertSeries(c.name, '学习路径（课程）', c.skills)
    db.prepare('UPDATE series SET planned = ? WHERE id = ?').run(c.lessons.length, sid)
    // 重建课节（幂等）
    db.prepare('DELETE FROM series_lessons WHERE series_id = ?').run(sid)
    c.lessons.forEach(([title, status], i) => {
      db.prepare('INSERT INTO series_lessons (series_id, sort, title, status) VALUES (?, ?, ?, ?)')
        .run(sid, i + 1, title, status)
      lessonCount += 1
    })
    seriesCount += 1
    console.log(sid, c.name, c.lessons.length, '节')
  }
  console.log('series', seriesCount, 'lessons', lessonCount)
}

seed()
