// 【路由】Agent 内容生产线（阶段⑥）：
//   POST /api/agent/runs        手动触发一条 run（mock 流水线，写 draft）
//   GET  /api/agent/runs        run 列表
//   GET  /api/agent/runs/:id    run 详情 + 指标
// 草稿不直接发布——只进 status=draft，走 /my 人工审。
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');
const { runOnce } = require('../agent/pipeline');

const router = express.Router();

// 手动触发（需登录）：body 可带 run_id 重复调用以验证幂等
router.post('/runs', auth, async (req, res) => {
    const runId = req.body?.run_id ? String(req.body.run_id) : undefined;
    try {
        const result = await runOnce({ authorId: req.user.id, runId });
        res.status(result.reused ? 200 : 201).json(result);
    } catch (e) {
        res.status(500).json({ message: 'Agent 跑失败了', error: String(e?.message || e) });
    }
});

// run 列表（需登录）
router.get('/runs', auth, (req, res) => {
    const list = db.prepare(`
        SELECT run_id, status, topic, post_id, error, created_at, finished_at
        FROM agent_runs
        ORDER BY created_at DESC, rowid DESC
        LIMIT 50
    `).all();
    res.json({ list });
});

// run 详情 + 指标（需登录）；:id 必须在 /runs 之后声明才不会被吞
router.get('/runs/:id', auth, (req, res) => {
    const run = db.prepare('SELECT * FROM agent_runs WHERE run_id = ?').get(req.params.id);
    if (!run) return res.status(404).json({ message: 'run 不存在' });
    const metrics = db.prepare('SELECT metric, value, detail, created_at FROM agent_metrics WHERE run_id = ? ORDER BY id')
        .all(run.run_id);
    res.json({ ...run, metrics });
});

module.exports = router;
