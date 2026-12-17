// 【阶段⑥】模拟「跑一半断电」+ 看状态。用法（在 blog-api 目录）：
//   node scripts\simulate-crash.js            # 砍所有 run 的后两节点
//   node scripts\simulate-crash.js <run_id>   # 只砍指定 run
// 砍完会打印 agent_runs 状态；再用同一 run_id POST /agent/runs 应看到 resumed_from。
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))

const { cpdb } = require('../src/agent/checkpoint')
const { db } = require('../src/db')

const RUN_ID = process.argv[2]

function dump(label) {
  console.log(label)
  const runs = db.prepare('SELECT run_id, status, post_id FROM agent_runs ORDER BY created_at DESC, rowid DESC LIMIT 10').all()
  if (runs.length === 0) console.log('  （agent_runs 空——先 POST /agent/runs）')
  for (const r of runs) console.log(`  run=${r.run_id}  status=${r.status}  post_id=${r.post_id}`)
  const cps = cpdb.prepare('SELECT thread_id, node FROM node_checkpoints ORDER BY thread_id, node').all()
  console.log('  checkpoints:')
  if (cps.length === 0) console.log('    （空）')
  for (const c of cps) console.log(`    ${c.thread_id} → ${c.node}`)
}

if (RUN_ID) {
  const info = db.prepare('SELECT run_id, status, post_id FROM agent_runs WHERE run_id = ?').get(RUN_ID)
  console.log('砍之前的 run：', info || '（不存在）')
  const del = cpdb.prepare("DELETE FROM node_checkpoints WHERE thread_id = ? AND node IN ('write_draft','save_draft')").run(RUN_ID)
  const upd = db.prepare("UPDATE agent_runs SET status = 'running' WHERE run_id = ?").run(RUN_ID)
  console.log(`已删 checkpoint ${del.changes} 行，status 更新 ${upd.changes} 行`)
} else {
  const del = cpdb.prepare("DELETE FROM node_checkpoints WHERE node IN ('write_draft','save_draft')").run()
  const upd = db.prepare("UPDATE agent_runs SET status = 'running' WHERE status = 'done'").run()
  console.log(`已删 checkpoint ${del.changes} 行，status 更新 ${upd.changes} 行`)
}

dump('当前状态：')
console.log('\n下一步：POST /agent/runs 带上同一 run_id，看 resumed_from 是否非 null')
