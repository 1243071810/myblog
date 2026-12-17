// 【一次性】恢复今天测试误删的选题卡（来自会话里出现过的 LLM 出题结果）。
// 用法：node scripts/restore-topics.js
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))
const { db } = require('../src/db')

const CARDS = [
  {
    title: '接口防重：幂等键该在哪儿生成',
    angle: '键放 Header 还是 Body、存哪里、过期多久',
    audience: '写支付/订单接口、被重复提交坑过的人',
    keywords: ['幂等', '接口', '防重'],
    why_now: '双击扣两次钱是资损级问题',
    domain: '后端',
    scenarios: '双击支付被扣两次；MQ 重投发两张券；弱网重试创建三条订单',
    payoff: '可直接抄的幂等清单：键怎么生成、存哪、过期、哪些接口根本不用做',
    takes: '约 9 分钟',
  },
  {
    title: '日志打了一堆却查不到问题？先统一这三列',
    angle: '没有统一字段的日志等于没有日志',
    audience: '排查线上问题要翻半天日志的人',
    keywords: ['日志', '排查', '可观测'],
    why_now: '5 分钟定位请求是基本功',
    domain: '后端',
    scenarios: '用户投诉说超时，日志里找不到那条请求的完整链路',
    payoff: '三列必填模板 + 中间件写法，任何一行日志 5 分钟定位到请求',
    takes: '约 7 分钟',
  },
  {
    title: '分页别再用 offset 了：游标方案落地笔记',
    angle: 'offset 深分页是慢查询的常见来源',
    audience: '列表接口翻到后面越来越慢的人',
    keywords: ['分页', '游标', 'SQL'],
    why_now: '数据一大就暴露',
    domain: '架构',
    scenarios: '后台翻到第 500 页接口卡 8 秒；导出 10 万行超时',
    payoff: '4 种方案适用判断表 + SQL 改写模板，下个项目直接抄',
    takes: '约 10 分钟',
  },
  {
    title: '别再手写分页了：Cursor 分页在 10 万行数据下的翻车与修复',
    angle: '翻车点比概念更值得写',
    audience: '正在做无限滚动/游标分页的人',
    keywords: ['Cursor', '分页', '性能'],
    why_now: '真实压测数据比教程有用',
    domain: '后端',
    scenarios: '「加载更多」到第 30 次卡住；游标分页要跳回第一页很难',
    payoff: '可粘贴的 Cursor SQL + 接口模板，深翻页从秒级到 100ms 内',
    takes: '约 9 分钟',
  },
  {
    title: '周报生成器：用 LLM 从 Git 提交记录自动写周报的踩坑清单',
    angle: '能跑起来只是第一步',
    audience: '每周要写周报的打工人',
    keywords: ['LLM', 'Git', '效率'],
    why_now: '周五下午最痛',
    domain: 'AI',
    scenarios: '对着 40 条 commit 发呆；生成的周报全是「修复若干 bug」；误带内网域名',
    payoff: 'prompt 模板 + commit 预处理脚本，10 分钟出可粘贴周报，知道哪些字段要脱敏',
    takes: '约 8 分钟',
  },
  {
    title: '订单超时取消别再用定时轮询：延迟队列的三种落地姿势对比',
    angle: '轮询是数据库 CPU 杀手',
    audience: '做过电商/交易系统的人',
    keywords: ['消息队列', '订单', '架构'],
    why_now: '大促前值得过一遍',
    domain: '架构',
    scenarios: '每分钟扫全表找超时订单；死信堆积 10 分钟才取消；延迟消息洪峰打挂消费者',
    payoff: '三种方案选型决策表（数据量/延迟/运维）+ 死信兜底代码',
    takes: '约 9 分钟',
  },
  {
    title: '用 LangGraph 给 Express 装一个可恢复的客服 Agent',
    angle: '状态图 + checkpointer 才叫能上生产',
    audience: '想做 Agent 但怕跑到一半挂掉的人',
    keywords: ['LangGraph', 'Agent', 'Node.js'],
    why_now: 'Agent 工程化的代表作',
    domain: 'AI Agent 工程',
    scenarios: '客服 Bot 跑一半网络挂了；重试又把工单建了两遍',
    payoff: 'Node+LangGraph 状态图骨架，能讲清 checkpointer、interrupt、human-in-the-loop',
    takes: '约 10 分钟',
  },
  {
    title: 'React 表单状态别用 useState 堆了：手写一个 SQLite 本地草稿库',
    angle: '表单状态是本地优先的入门课',
    audience: '表单一多就乱的前端',
    keywords: ['React', 'SQLite', '表单'],
    why_now: '和 blog 写作台场景同构',
    domain: '前端工程化',
    scenarios: '写一半误关页面；localStorage 有大小限制；多标签页互相覆盖',
    payoff: '草稿自动保存 + 版本回滚方案，讲清 localStorage 和 SQLite 边界',
    takes: '约 8 分钟',
  },
  {
    title: '我用 Agent 把每天要翻的 10 个 RSS 源压成一条晨报',
    angle: '效率工具自己用才有说服力',
    audience: '信息过载的开发者',
    keywords: ['Agent', 'RSS', '效率'],
    why_now: '个人效率放飞题，可当工具文',
    domain: '个人效率/工具',
    scenarios: '每天开 10 个网站；重复条目；摘要幻觉',
    payoff: '晨报管道清单（抓取→去重→打分→推送）+ 踩坑',
    takes: '约 7 分钟',
  },
  {
    title: 'TanStack Query 接管博客后台：缓存失效的 5 个坑',
    angle: '从手写 useEffect 迁移的真实账',
    audience: 'React 后台状态乱、缓存不一致的人',
    keywords: ['TanStack Query', 'React', '缓存'],
    why_now: '前后端联调高频痛点',
    domain: '前端工程化',
    scenarios: '改完列表还是旧的；两个页面数据对不上；登录后缓存串号',
    payoff: '失效策略对照 + 5 个坑的修法，迁移 checklist',
    takes: '约 8 分钟',
  },
  {
    title: 'Python 处理百万行 CSV 的 5 种提速实测',
    angle: '先跑基准再谈选型',
    audience: '数据脚本慢、定时任务 OOM 的人',
    keywords: ['Python', 'CSV', '性能'],
    why_now: '一贴实测数据文，面试也能讲',
    domain: '后端',
    scenarios: '百万行 CSV 跑半天；定时任务吃 500MB+ 内存；导出报表超时',
    payoff: 'csv/pandas/分块/Polars/DuckDB 对比 + 可复制代码',
    takes: '约 8 分钟',
  },
  {
    title: '用 Rust 重写 Python 爬虫：什么时候值得，什么时候不值',
    angle: '问题不是语言快，是规模',
    audience: '想拿 Rust 做性能优化的人',
    keywords: ['Rust', '爬虫', '性能'],
    why_now: '重写决策比 hello world 值钱',
    domain: '后端 / 工程化',
    scenarios: 'Python 爬虫 300 页/分跑不动；一个人维护不动 Rust；爬虫吃掉半台服务器',
    payoff: '该不该用 Rust 决策图 + 混合架构（Rust 请求层 + Python 解析）',
    takes: '约 8 分钟',
  },
]

const existing = new Set(db.prepare('SELECT title FROM agent_topics').all().map((r) => r.title))
let n = 0
for (const t of CARDS) {
  if (existing.has(t.title)) continue
  db.prepare(`
    INSERT INTO agent_topics (title, angle, audience, keywords, why_now, domain, scenarios, payoff, takes, status, score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 50)
  `).run(t.title, t.angle, t.audience, JSON.stringify(t.keywords), t.why_now, t.domain, t.scenarios, t.payoff, t.takes)
  n += 1
}
console.log(`已恢复 ${n} 张卡（其余为库里已有）`)
console.log(db.prepare('SELECT id, title, status FROM agent_topics ORDER BY id').all())
