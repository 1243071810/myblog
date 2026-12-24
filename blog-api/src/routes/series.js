// 【路由】系列专栏接口：
//   GET /        全部系列（含系列内文章列表和进度，公开）
//   GET /:id     单个系列（公开）
//   POST /       建系列（登录；可带 post_ids 挂文章，数组顺序 = 系列内顺序）
//   PUT /:id     改系列（登录；同样用 post_ids 整体设置系列成员）
//   DELETE /:id  删系列（登录；系列内文章退回"无系列"）
const express = require('express');
const { db } = require('../db');
const { auth, ownerOnly } = require('../middleware/auth');

const router = express.Router();

// 系列内的文章（已发布），按系列顺序排。series_order 为空的按发表时间兜底。
const POSTS_SQL = `
    SELECT p.id, p.title, p.reading_minutes, p.created_at, p.series_order, p.series_role
    FROM posts p
    WHERE p.series_id = ? AND p.status = 'published'
    ORDER BY (p.series_order IS NULL), p.series_order, (p.series_role = 'main') DESC, p.created_at
`;

// 给一组系列配好文章 + 算进度（n / planned 的进度格）
// 系列相关技能（权重高在前）：成长详情可当「学习路径」
function seriesSkills(seriesId) {
    try {
        const { skillsForSeries } = require('../agent/growth');
        return skillsForSeries(seriesId);
    } catch {
        return [];
    }
}

function decorate(seriesRows) {
    return seriesRows.map((s) => {
        const posts = db.prepare(POSTS_SQL).all(s.id);
        const skills = seriesSkills(s.id);
        let lessons = [];
        try {
            lessons = db.prepare(`
                SELECT id, sort, title, status, note FROM series_lessons
                WHERE series_id = ? ORDER BY sort
            `).all(s.id);
        } catch { lessons = []; }
        const lessonDone = lessons.filter((x) => x.status === 'done').length;
        return {
            ...s,
            posts,
            count: posts.length,
            // 进度格：有课节用课节，否则用文章
            planned: lessons.length || s.planned || posts.length,
            done_count: lessons.length ? lessonDone : posts.length,
            lessons,
            skills,
            max_weight: skills.length ? skills[0].weight : 0,
        };
    });
}

// 全部系列  GET /api/series
// 有技能的系列按权重从高到低（学习路径优先），没挂技能的排后面（纯专栏）
router.get('/', (req, res) => {
    const rows = db.prepare('SELECT * FROM series').all();
    const list = decorate(rows).sort((a, b) => (b.max_weight || 0) - (a.max_weight || 0) || a.id - b.id);
    res.json({ list });
});

// 单个系列  GET /api/series/:id
router.get('/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM series WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ message: '系列不存在' });
    res.json(decorate([row])[0]);
});

// 用 post_ids 设置系列成员：数组顺序即系列内顺序；原来在系列里、这次没传的文章退回无系列
function setSeriesPosts(seriesId, postIds) {
    // 先把本系列所有文章挪出去（"整体设置"语义，防止残留）
    db.prepare('UPDATE posts SET series_id = NULL, series_order = NULL WHERE series_id = ?').run(seriesId);
    if (!Array.isArray(postIds)) return;
    const stmt = db.prepare('UPDATE posts SET series_id = ?, series_order = ? WHERE id = ?');
    postIds.forEach((id, i) => stmt.run(seriesId, i + 1, id));
}

// 建系列（需登录）
router.post('/', auth, ownerOnly, (req, res) => {
    const { name, description, planned, post_ids } = req.body || {};
    if (!name) return res.status(400).json({ message: '系列名不能为空' });
    const result = db.prepare('INSERT INTO series (name, description, planned) VALUES (?, ?, ?)')
        .run(name, description ?? null, Math.max(0, parseInt(planned) || 0));
    const id = Number(result.lastInsertRowid);
    setSeriesPosts(id, post_ids);
    res.status(201).json({ id });
});

// 改系列（需登录）
router.put('/:id', auth, ownerOnly, (req, res) => {
    const series = db.prepare('SELECT * FROM series WHERE id = ?').get(req.params.id);
    if (!series) return res.status(404).json({ message: '系列不存在' });
    const { name = series.name, description = series.description, planned = series.planned, post_ids } = req.body || {};
    db.prepare('UPDATE series SET name = ?, description = ?, planned = ? WHERE id = ?')
        .run(name, description ?? null, Math.max(0, parseInt(planned) || 0), series.id);
    if (post_ids !== undefined) setSeriesPosts(series.id, post_ids);
    res.json({ message: '修改成功' });
});

// 删系列（需登录）。系列内的文章保留，只解除归属。
router.delete('/:id', auth, ownerOnly, (req, res) => {
    const result = db.prepare('DELETE FROM series WHERE id = ?').run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ message: '系列不存在' });
    db.prepare('UPDATE posts SET series_id = NULL, series_order = NULL WHERE series_id = ?').run(req.params.id);
    res.json({ message: '删除成功' });
});

module.exports = router;
