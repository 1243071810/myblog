// 【路由】Agent 内容生产线（阶段⑥）：
//   POST /api/agent/runs        手动触发一条 run（mock 流水线，写 draft）
//   GET  /api/agent/runs        run 列表
//   GET  /api/agent/runs/:id    run 详情 + 指标
//   POST /api/agent/topics      出选题卡（便宜，不写稿）
//   GET  /api/agent/topics      选题卡列表
//   POST /api/agent/topics/:id/pick    人选卡 → 才跑调研写作
//   POST /api/agent/topics/:id/reject  弃卡（记住，下次别再出）
// 草稿不直接发布——只进 status=draft，走 /my 人工审。
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');
const { runOnce } = require('../agent/pipeline');
const { generateTopics, generateTopicsAsync, listTopics, getTopic, rejectTopic, reviveTopic, pickTopic } = require('../agent/topics');

const router = express.Router();

function topicToState(t) {
    return {
        title: t.title,
        angle: t.angle,
        audience: t.audience,
        keywords: t.keywords,
        why_now: t.why_now,
        queries: [t.title, ...(t.keywords || [])],
    };
}

// 手动触发（需登录）：body 可带 run_id 重复调用以验证幂等；带 topic_id 则用已选卡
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

// —— 选题卡（人工审批）——

// 出卡进行中：按用户各锁一个（A 出卡不影响 B）
const topicsGeneratingBy = new Set();

// 出候选卡（需登录）：优先按「个人资料 + 职业主航道」LLM 成卡（烧 MiMo），失败回退模板池；不触发调研
router.post('/topics', auth, async (req, res) => {
    const uid = req.user.id;
    if (topicsGeneratingBy.has(uid)) {
        return res.status(409).json({ message: '正在出题中，请稍候', busy: true });
    }
    topicsGeneratingBy.add(uid);
    const n = Math.min(5, Math.max(1, parseInt(req.body?.n) || 3));
    try {
        const { list, source } = await generateTopicsAsync(n, '', uid);
        res.status(201).json({ list, total: list.length, source });
    } catch (e) {
        res.status(500).json({ message: '出卡失败', error: String(e?.message || e) });
    } finally {
        topicsGeneratingBy.delete(uid);
    }
});

// 查询自己是否在出卡中（前端回页恢复状态用）
router.get('/topics/status', auth, (req, res) => {
    res.json({ generating: topicsGeneratingBy.has(req.user.id) });
});

router.get('/topics', auth, (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    res.json({ list: listTopics(status) });
});

// 选卡 → 跑调研写作（需登录）。pending 才能选；已选直接返回，不重复跑
router.post('/topics/:id/pick', auth, async (req, res) => {
    const picked = pickTopic(Number(req.params.id), req.body?.run_id ? String(req.body.run_id) : undefined);
    if (!picked) return res.status(404).json({ message: '选题卡不存在' });
    if (picked.blocked) {
        return res.status(400).json({ message: `这张卡是 ${picked.blocked}，不能选`, topic: picked.topic });
    }
    if (picked.already) {
        return res.json({ message: '已选过，不重复跑', run_id: picked.run_id, topic: picked.topic, reused: true });
    }
    try {
        const result = await runOnce({
            authorId: req.user.id,
            runId: picked.run_id,
            topic: topicToState(picked.topic),
        });
        res.status(201).json({ message: '已选，稿子写好了（草稿）', ...result });
    } catch (e) {
        res.status(500).json({ message: '选了但跑失败', run_id: picked.run_id, error: String(e?.message || e) });
    }
});

// 弃卡（需登录）
router.post('/topics/:id/reject', auth, (req, res) => {
    const t = rejectTopic(Number(req.params.id));
    if (!t) return res.status(404).json({ message: '选题卡不存在' });
    res.json({ message: t.changed ? '已丢弃，下次不再出' : `已处理过（${t.status}）`, topic: t });
});

// 题库回收（需登录）：弃掉的重新入列 pending，不烧 LLM
router.post('/topics/:id/revive', auth, (req, res) => {
    const t = reviveTopic(Number(req.params.id));
    if (!t) return res.status(404).json({ message: '选题卡不存在' });
    if (t.blocked) return res.status(400).json({ message: t.blocked, topic: t });
    res.json({ message: t.changed ? '已重新入列' : '本就在待选', topic: t });
});

module.exports = router;
