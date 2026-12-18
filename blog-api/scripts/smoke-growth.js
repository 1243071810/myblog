// 【验收】成长/演练关键路径 API 冒烟（不依赖微信自动化）。
// 用法：node scripts/smoke-growth.js
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))
try { process.loadEnvFile() } catch { /* env */ }

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000/api'

async function req(method, p, token, body) {
  const r = await fetch(`${BASE}${p}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* raw */ }
  return { status: r.status, json, text }
}

function ok(name, cond, extra = '') {
  console.log(`${cond ? 'OK ' : 'FAIL'} ${name}${extra ? ' · ' + extra : ''}`)
  if (!cond) process.exitCode = 1
}

async function main() {
  const { db } = require(path.join(__dirname, '../src/db'))
  const jwt = require(path.join(__dirname, '../node_modules/jsonwebtoken'))
  const { JWT_SECRET } = require(path.join(__dirname, '../src/middleware/auth'))
  const u = db.prepare('SELECT id, username FROM users ORDER BY id LIMIT 1').get()
  const token = jwt.sign({ id: u.id, username: u.username }, JWT_SECRET, { expiresIn: '1h' })

  // 1 有文章可练
  const mine = await req('GET', '/posts/mine', token)
  const post = (mine.json?.list || []).find((p) => p.status === 'published') || mine.json?.list?.[0]
  ok('有文章', !!post, post && post.title)
  if (!post) return

  // 2 演练状态/生成
  let pr = await req('GET', `/agent/growth/practice/${post.id}`, token)
  if (pr.status !== 200 || !(pr.json?.questions || []).length) {
    pr = await req('POST', `/agent/growth/practice/${post.id}`, token, {})
  }
  ok('演练 5 问', (pr.json?.questions || []).length >= 5, `n=${(pr.json?.questions||[]).length}`)

  // 3 答一题 + 完成
  const ans = await req('POST', `/agent/growth/practice/${post.id}/answer`, token, {
    question_idx: 0,
    answer: '冒烟测试：一句话答',
    skip: false,
  })
  ok('作答', ans.status === 200)

  const fin = await req('POST', `/agent/growth/practice/${post.id}/finish`, token, {})
  ok('完成演练', fin.status === 200, fin.json?.post?.practiced_at || '')

  // 4 回读 answers
  const again = await req('GET', `/agent/growth/practice/${post.id}`, token)
  const a0 = (again.json?.answers || []).find((x) => x.question_idx === 0)
  ok('回读答案', a0 && (a0.status === 'answered' || a0.status === 'skipped'), a0 && a0.status)

  // 5 summary 含该文 + 题目
  const sum = await req('GET', '/agent/practice/summary', token)
  const hit = (sum.json?.list || []).find((x) => x.id === post.id)
  ok('复盘 summary', !!hit, hit && `${hit.answered_count} answered`)

  // 6 brief / growth skills
  const brief = await req('GET', '/agent/brief', token)
  ok('brief', brief.status === 200)
  const skills = await req('GET', '/agent/growth/skills', token)
  ok('skills', (skills.json?.list || []).length > 0)

  // 7 选题可出（允许 409 出卡中）
  const tp = await req('POST', '/agent/topics', token, { n: 1 })
  ok('出卡或 409', tp.status === 201 || tp.status === 409, String(tp.status))

  console.log(process.exitCode ? 'SMOKE FAIL' : 'SMOKE PASS')
}

main().catch((e) => {
  console.error('SMOKE CRASH', e)
  process.exit(1)
})
