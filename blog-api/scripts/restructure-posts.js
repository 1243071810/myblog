// 【一次性】把旧 AI 稿改成「四块」正文结构（核心结论/概念/落到你的开发/面试卡/自测）。
// 只改 posts.content，不动详情 UI。用法：node scripts/restructure-posts.js [post_id]
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))
try { process.loadEnvFile() } catch { /* 用环境变量 */ }

const { db } = require('../src/db')
const { chat, isMock } = require('../src/llm')

const RULES = `请把下面这篇技术短文改写成「能用、能讲」结构。要求：
1) 保留原文事实与代码，不要编造新链接
2) 上半篇仍好读：引用一句 + 「## 先做这 3 步」+「坑/别用」+「## 参考」
3) 下半篇固定四块，顺序不能变：
「## 核心结论」≤3 条
「## 可迁移的概念」1~2 个：**名字** + 定义 + 何时用/何时别用（写通用开发场景，不绑死某仓库）
「## 怎么落到你的开发里」1~2 条：场景+动作+验收（按读者工作/项目通用，不写死本站路径）
「## 面试卡」1~2 张：Q + 一句话答 + 项目例子 + 常见追问
「## 自测」2~3 问
4) 全文中文，言简意赅，少铺垫
只输出 Markdown 正文。`

async function restructureOne(post) {
  if (isMock()) {
    console.log('LLM 未配置，跳过', post.id)
    return false
  }
  const prompt = `${RULES}\n\n---\n标题：${post.title}\n原文：\n${(post.content || '').slice(0, 6000)}`
  const text = await chat([{ role: 'user', content: prompt }])
  const body = text.trim().replace(/^```(?:markdown|md)?\n?/i, '').replace(/\n?```$/, '').trim()
  if (body.length < 150) {
    console.log('输出太短，跳过', post.id)
    return false
  }
  db.prepare('UPDATE posts SET content = ?, updated_at = datetime(\'now\') WHERE id = ?').run(body, post.id)
  return true
}

async function main() {
  const onlyId = Number(process.argv[2])
  const rows = onlyId
    ? db.prepare('SELECT id, title, content FROM posts WHERE id = ?').all(onlyId)
    : db.prepare(`
        SELECT id, title, content FROM posts
        WHERE agent_run_id IS NOT NULL
        ORDER BY id DESC LIMIT 20
      `).all()
  console.log('candidates', rows.length)
  for (const p of rows) {
    if (String(p.content || '').includes('## 核心结论')) {
      console.log('skip already', p.id, p.title.slice(0, 20))
      continue
    }
    try {
      const ok = await restructureOne(p)
      console.log(ok ? 'updated' : 'failed', p.id, p.title.slice(0, 24))
    } catch (e) {
      console.log('err', p.id, e.message)
    }
    await new Promise((r) => setTimeout(r, 300))
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
