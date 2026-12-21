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
const { auth, ownerOnly } = require('../middleware/auth');
const { runOnce } = require('../agent/pipeline');
const { buildBriefItems, seedFromProfile, dayKey, getGoalSkills, skillTier, TIER_LABEL, TIER_BAR, getSkills, setGoalSkill, syncTagLinks, skillDetail, listPractice, savePractice, finishPractice } = require('../agent/growth');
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

// 手动触发（需登录 + 站主白名单）：body 可带 run_id 重复调用以验证幂等；带 topic_id 则用已选卡
router.post('/runs', auth, ownerOnly, async (req, res) => {
    const runId = req.body?.run_id ? String(req.body.run_id) : undefined;
    try {
        const result = await runOnce({ authorId: req.user.id, runId });
        res.status(result.reused ? 200 : 201).json(result);
    } catch (e) {
        res.status(500).json({ message: 'Agent 跑失败了', error: String(e?.message || e) });
    }
});

// 复盘报表（需登录）：Agent 产稿质量/成本聚合——服务博主自己，不是流量榜
router.get('/metrics/report', auth, (req, res) => {
    const one = (sql, ...a) => db.prepare(sql).get(...a);
    const agg = (metric) =>
        one('SELECT COUNT(*) n, AVG(value) avg, SUM(value) sum FROM agent_metrics WHERE metric = ?', metric) ||
        { n: 0, avg: 0, sum: 0 };

    const topics = one(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status='picked' THEN 1 ELSE 0 END) AS picked,
          SUM(CASE WHEN status='rejected' THEN 1 ELSE 0 END) AS rejected,
          SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending
        FROM agent_topics
    `);
    const posts = one(`
        SELECT
          COUNT(*) AS agent_total,
          SUM(CASE WHEN status='draft' THEN 1 ELSE 0 END) AS drafts,
          SUM(CASE WHEN status='published' THEN 1 ELSE 0 END) AS published
        FROM posts WHERE agent_run_id IS NOT NULL
    `);
    const resume = agg('resume_from');
    const writes = agg('write_llm');
    const cites = agg('citation_count');
    const chars = agg('draft_chars');
    const totalMs = agg('total_ms');
    const cacheHits = agg('search_cache_hits');
    const searchErr = agg('search_error');
    const saveOk = agg('save_draft');

    res.json({
        topics: {
            total: topics.total || 0,
            picked: topics.picked || 0,
            rejected: topics.rejected || 0,
            pending: topics.pending || 0,
            pick_rate: topics.total ? Math.round((topics.picked / topics.total) * 100) : 0,
        },
        posts: {
            total: posts.agent_total || 0,
            drafts: posts.drafts || 0,
            published: posts.published || 0,
        },
        quality: {
            avg_citations: Math.round(cites.avg || 0),
            avg_draft_chars: Math.round(chars.avg || 0),
            llm_write_rate: writes.n ? Math.round((writes.sum / writes.n) * 100) : 0,
        },
        pipeline: {
            avg_total_ms: Math.round(totalMs.avg || 0),
            resume_count: resume.sum || 0,
            save_draft_ok: saveOk.sum || 0,
            search_cache_hits: cacheHits.sum || 0,
            search_errors: searchErr.sum || 0,
        },
    })
});

// 今日简报（需登录）：工作台顶栏一张卡——先「看」再决定做不做，不逼发布
router.get('/brief', auth, (req, res) => {
    const userId = req.user.id;
    const count = (sql, ...a) => db.prepare(sql).get(...a).c || 0;

    const pendingTopics = count("SELECT COUNT(*) c FROM agent_topics WHERE status = 'pending'");
    const reviewDrafts = count(
        "SELECT COUNT(*) c FROM posts WHERE author_id = ? AND status = 'draft'",
        userId,
    );
    // 旧文：已发布且 90 天没更新
    const stale = count(
        `SELECT COUNT(*) c FROM posts
         WHERE author_id = ? AND status = 'published'
           AND (updated_at < datetime('now', '-90 days') OR updated_at IS NULL)`,
        userId,
    );
    const published = count(
        "SELECT COUNT(*) c FROM posts WHERE author_id = ? AND status = 'published'",
        userId,
    );
    const lastPick = db.prepare(`
        SELECT title, decided_at, run_id FROM agent_topics
        WHERE status = 'picked' AND decided_at IS NOT NULL
        ORDER BY decided_at DESC LIMIT 1
    `).get();
    const lastPost = lastPick?.run_id
        ? db.prepare('SELECT id FROM posts WHERE agent_run_id = ?').get(lastPick.run_id)
        : null;

    const items = [];
    if (pendingTopics > 0) {
        items.push({ type: 'topics', count: pendingTopics, label: '张卡待选', go: 'topics' });
    }
    if (reviewDrafts > 0) {
        items.push({ type: 'review', count: reviewDrafts, label: '篇草稿待审', go: 'review' });
    }
    if (stale > 0) {
        items.push({ type: 'stale', count: stale, label: '篇文 90 天未更新', go: 'posts' });
    }
    if (items.length === 0 && published > 0) {
        items.push({ type: 'ok', count: published, label: '篇已发布，今天不用赶', go: 'recap' });
    }

    // —— 个人成长定制：技术栈缺口、代表作、下一步（服务面试/涨本事，不是流量）——
    let profile = {};
    try {
        const row = db.prepare('SELECT data FROM user_profiles WHERE user_id = ?').get(userId);
        if (row) profile = JSON.parse(row.data);
    } catch { profile = {}; }
    const stack = (profile?.whoami?.stack || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 8);
    const role = profile?.role || profile?.whoami?.role || '';

    // 技术栈里还没写过专文的词（标签命中才算覆盖）
    const haveTags = new Set(
        db.prepare(`
            SELECT t.name AS n FROM post_tags pt
            JOIN tags t ON t.id = pt.tag_id
            JOIN posts p ON p.id = pt.post_id
            WHERE p.author_id = ? AND p.status = 'published'
        `).all(userId).map((r) => r.n.toLowerCase()),
    );
    const gaps = stack.filter((s) => !haveTags.has(s.toLowerCase())).slice(0, 3);

    // 代表作候选：已发布、尽量新，作为「面试能讲」
    const flagship = db.prepare(`
        SELECT id, title FROM posts
        WHERE author_id = ? AND status = 'published'
        ORDER BY updated_at DESC LIMIT 1
    `).get(userId);

    const growth = [];
    if (gaps.length > 0) {
        growth.push({
            type: 'gap',
            text: `技术栈还没专文：${gaps.join('、')}——选一张相关卡，写成「能讲 5 分钟」的`,
            go: 'topics',
            target: { route: 'topics' },
        });
    }
    if (flagship) {
        growth.push({
            type: 'flagship',
            text: `可讲代表作：《${flagship.title}》——面试前过一遍结构和数据`,
            go: 'recap',
            target: { route: 'detail', id: flagship.id },
        });
    }
    if (role) {
        growth.push({
            type: 'role',
            text: `目标：${role}——本周只推进一件最贴目标的事即可`,
            go: 'recap',
            target: { route: 'recap' },
        });
    }

    // 成长主焦点：技能档位 + 记分选取（确定性）
    try { seedFromProfile(userId); } catch { /* 无资料不挡 */ }
    let focusItems = [];
    try { focusItems = buildBriefItems(); } catch { focusItems = []; }

    // 「每日一次」：当天已推送过就不再 stamp shown（避免刷新页面把 7 天去重打满）
    const day = dayKey();
    const alreadyShown = db.prepare(`
        SELECT 1 AS x FROM brief_events WHERE day = ? AND action = 'shown' LIMIT 1
    `).get(day);
    if (!alreadyShown) {
        for (const it of focusItems) {
            db.prepare(`
                INSERT INTO brief_events (day, item_id, action, created_at)
                VALUES (?, ?, 'shown', datetime('now'))
            `).run(day, it.id);
        }
    }

    res.json({
        date: day,
        items,
        growth,
        focus: focusItems,
        tip: lastPick
            ? `最近入选：${lastPick.title}`
            : focusItems.length
                ? `主焦点：${focusItems[0].title}`
                : '今天可以只看一眼就关掉——用过就算数',
        tip_target: lastPost
            ? { route: 'detail', id: lastPost.id }
            : lastPick
                ? { route: 'topics' }
                : null,
    });
});

// 简报行为：opened | done | ignore | dismiss
router.post('/brief/events', auth, ownerOnly, (req, res) => {
    const { item_id, action } = req.body || {};
    const ok = ['shown', 'opened', 'done', 'ignore', 'dismiss'];
    if (!item_id || !ok.includes(action)) {
        return res.status(400).json({ message: 'item_id / action 不合法' });
    }
    db.prepare(`
        INSERT INTO brief_events (day, item_id, action, created_at)
        VALUES (?, ?, ?, datetime('now'))
    `).run(dayKey(), String(item_id), action);
    res.json({ message: 'ok' });
});

// 目标技能列表 + 档位
router.get('/growth/skills', auth, (req, res) => {
    try { seedFromProfile(req.user.id); syncTagLinks(); } catch { /* ignore */ }
    const goals = getGoalSkills();
    const list = goals.map((g) => {
        const tier = skillTier(g.skill_id);
        return {
            skill_id: g.skill_id,
            name: g.name || g.skill_id,
            weight: g.weight,
            excluded: g.excluded,
            tier,
            tier_label: TIER_LABEL[tier],
            tier_bar: TIER_BAR[tier],
        };
    });
    res.json({ list });
});

// 单技能成长详情：素材 / 相关选题卡 / 档位
router.get('/growth/skills/:id', auth, (req, res) => {
    const d = skillDetail(String(req.params.id));
    if (!d) return res.status(404).json({ message: '技能不存在' });
    res.json(d);
});

// 演练汇总（需登录）：练过的文章 + 题目，复盘用
router.get('/practice/summary', auth, (req, res) => {
    const posts = db.prepare(`
        SELECT id, title, practiced_at FROM posts
        WHERE author_id = ? AND practiced_at IS NOT NULL
        ORDER BY practiced_at DESC LIMIT 12
    `).all(req.user.id);
    const list = posts.map((p) => {
        const qs = db.prepare(`
            SELECT answer AS q, status FROM practice_runs
            WHERE asset_id = ? AND status = 'question'
            ORDER BY question_idx
        `).all(String(p.id)).map((r) => r.q).filter(Boolean);
        const answered = db.prepare(`
            SELECT COUNT(*) AS c FROM practice_runs
            WHERE asset_id = ? AND status IN ('answered','skipped')
        `).get(String(p.id)).c || 0;
        return {
            id: p.id,
            title: p.title,
            practiced_at: p.practiced_at,
            questions: qs,
            answered_count: answered,
        };
    });
    res.json({ list });
});

// 查询演练状态：题目 + 已答/跳过（详情回顾用）
// practice_runs 同题号可能多行（question 行存题面，answered/skipped 行存作答）；归并成一题一答
function mergePracticeRows(rows) {
    const byIdx = new Map();
    for (const r of rows) {
        const cur = byIdx.get(r.question_idx) || { question_idx: r.question_idx, question: '', answer: '', status: 'question' };
        if (r.status === 'question') cur.question = r.answer || cur.question;
        else { cur.answer = r.answer ?? ''; cur.status = r.status; }
        byIdx.set(r.question_idx, cur);
    }
    return [...byIdx.values()].filter((q) => q.question).sort((a, b) => a.question_idx - b.question_idx);
}

router.get('/growth/practice/:assetId', auth, (req, res) => {
    const assetId = String(req.params.assetId);
    const post = db.prepare('SELECT id, title, practiced_at FROM posts WHERE id = ?').get(assetId);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    // 同一 question_idx 可能因重复生成/多次演练插多行，按题号归并再出 5 问（后写覆盖先写）
    const merged = mergePracticeRows(listPractice(assetId));
    res.json({
        asset_id: assetId,
        title: post.title,
        practiced_at: post.practiced_at,
        questions: merged.map((q) => q.question),
        answers: merged.map((q) => ({
            question_idx: q.question_idx,
            question: q.question,
            answer: q.answer,
            status: q.status,
        })),
    });
});

// 生成 5 道追问（LLM，失败退模板）；结果缓存在 practice_runs
router.post('/growth/practice/:assetId', auth, ownerOnly, async (req, res) => {
    const assetId = String(req.params.assetId);
    const post = db.prepare('SELECT id, title, content FROM posts WHERE id = ?').get(assetId);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    const existing = listPractice(assetId);
    // 重复生成会留下多条同题号 question 行；归并后按去重题数判断是否已有缓存
    const mergedQ = mergePracticeRows(existing);
    if (mergedQ.length >= 5) {
        return res.json({
            asset_id: assetId,
            title: post.title,
            questions: mergedQ.slice(0, 5).map((q) => q.question),
            cached: true,
        });
    }
    let questions = [];
    try {
        const { chat, isMock } = require('../llm');
        if (!isMock()) {
            const text = await chat([{
                role: 'user',
                content: `下面是文章标题和摘要，请出 5 道面试向追问（考察是否真懂，不要复述原文）。
标题：${post.title}
摘要：${(post.content || '').slice(0, 500)}
只要 JSON 数组，5 个字符串问题。`,
            }]);
            const m = text.match(/\[[\s\S]*\]/);
            const arr = m ? JSON.parse(m[0]) : [];
            if (Array.isArray(arr) && arr.length >= 3) {
                questions = arr.map(String).slice(0, 5);
            }
        }
    } catch { /* 模板兜底 */ }
    if (questions.length < 5) {
        questions = [
            `用一句话说清《${post.title}》解决的核心问题是什么？`,
            '你在实现时最大的坑是什么？后来怎么解？',
            '如果数据量 / 并发翻 10 倍，哪里会先炸？',
            '跟常见做法比，你的方案多付出了什么代价？',
            '面试官追问「为什么不用 X」时，你怎么答？',
        ];
    }
    for (let i = 0; i < questions.length; i++) {
        // 问题写在 answer 列（status=question），作答另记
        savePractice(assetId, i, questions[i], 'question');
    }
    res.json({ asset_id: assetId, title: post.title, questions, cached: false });
});

// 单题作答或跳过
router.post('/growth/practice/:assetId/answer', auth, ownerOnly, (req, res) => {
    const assetId = String(req.params.assetId);
    const { question_idx, answer, skip } = req.body || {};
    const idx = Number(question_idx);
    if (!Number.isFinite(idx)) return res.status(400).json({ message: 'question_idx 必填' });
    savePractice(assetId, idx, skip ? null : String(answer ?? ''), skip ? 'skipped' : 'answered');
    res.json({ message: 'ok' });
});

// 完成演练：写 practiced_at，档位可升到 3
router.post('/growth/practice/:assetId/finish', auth, ownerOnly, (req, res) => {
    const row = finishPractice(String(req.params.assetId));
    if (!row) return res.status(404).json({ message: '文章不存在' });
    res.json({ message: '已记为演练过', post: row });
});

router.put('/growth/goal-skills/:skillId', auth, ownerOnly, (req, res) => {
    const id = req.params.skillId;
    const { weight, excluded, sort } = req.body || {};
    setGoalSkill(id, { weight, excluded, sort });
    res.json({ message: '已保存', skill_id: id });
});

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
router.post('/topics', auth, ownerOnly, async (req, res) => {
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
router.post('/topics/:id/pick', auth, ownerOnly, async (req, res) => {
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
router.post('/topics/:id/reject', auth, ownerOnly, (req, res) => {
    const t = rejectTopic(Number(req.params.id));
    if (!t) return res.status(404).json({ message: '选题卡不存在' });
    res.json({ message: t.changed ? '已丢弃，下次不再出' : `已处理过（${t.status}）`, topic: t });
});

// 题库回收（需登录）：弃掉的重新入列 pending，不烧 LLM
router.post('/topics/:id/revive', auth, ownerOnly, (req, res) => {
    const t = reviveTopic(Number(req.params.id));
    if (!t) return res.status(404).json({ message: '选题卡不存在' });
    if (t.blocked) return res.status(400).json({ message: t.blocked, topic: t });
    res.json({ message: t.changed ? '已重新入列' : '本就在待选', topic: t });
});

module.exports = router;
