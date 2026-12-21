// 【路由】项目集接口：GET / 列表（公开）、GET /:id 详情、POST / PUT / DELETE 增改删（登录）。
// tech 存 JSON 字符串（'["Node.js","Express"]'），出口统一解析成数组给前端。
const express = require('express');
const { db } = require('../db');
const { auth, ownerOnly } = require('../middleware/auth');

const router = express.Router();

// 出口整形：tech 的 JSON 字符串 → 数组（脏数据兜底成空数组）
function shape(row) {
    let tech = [];
    try { tech = JSON.parse(row.tech || '[]'); } catch { tech = []; }
    return { ...row, tech: Array.isArray(tech) ? tech : [] };
}

// 项目列表  GET /api/projects
router.get('/', (req, res) => {
    const list = db.prepare('SELECT * FROM projects ORDER BY sort ASC, id ASC').all();
    res.json({ list: list.map(shape) });
});

// 项目详情  GET /api/projects/:id
router.get('/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ message: '项目不存在' });
    res.json(shape(row));
});

// 建项目（需登录 + 站主白名单）
router.post('/', auth, ownerOnly, (req, res) => {
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ message: '项目名不能为空' });
    // status 只认 live/wip/lab 三个（设计稿的状态徽章），别的按 lab 处理
    const status = ['live', 'wip', 'lab'].includes(b.status) ? b.status : 'lab';
    const result = db.prepare(`
        INSERT INTO projects (name, icon, description, status, tech, code_url, docs_url, demo_url, article_url, notes_url, stars, sort)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        b.name, b.icon ?? '📦', b.description ?? null, status,
        JSON.stringify(Array.isArray(b.tech) ? b.tech : []),
        b.code_url ?? null, b.docs_url ?? null, b.demo_url ?? null, b.article_url ?? null, b.notes_url ?? null,
        Math.max(0, parseInt(b.stars) || 0), Math.max(0, parseInt(b.sort) || 0),
    );
    res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// 改项目（需登录）。没传的字段沿用旧值。
router.put('/:id', auth, ownerOnly, (req, res) => {
    const old = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!old) return res.status(404).json({ message: '项目不存在' });
    const b = req.body || {};
    const status = ['live', 'wip', 'lab'].includes(b.status) ? b.status : old.status;
    db.prepare(`
        UPDATE projects SET name = ?, icon = ?, description = ?, status = ?, tech = ?,
            code_url = ?, docs_url = ?, demo_url = ?, article_url = ?, notes_url = ?, stars = ?, sort = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(
        b.name ?? old.name, b.icon ?? old.icon, b.description ?? old.description, status,
        b.tech !== undefined ? JSON.stringify(Array.isArray(b.tech) ? b.tech : []) : old.tech,
        b.code_url ?? old.code_url, b.docs_url ?? old.docs_url, b.demo_url ?? old.demo_url,
        b.article_url ?? old.article_url, b.notes_url ?? old.notes_url,
        b.stars !== undefined ? Math.max(0, parseInt(b.stars) || 0) : old.stars,
        b.sort !== undefined ? Math.max(0, parseInt(b.sort) || 0) : old.sort,
        old.id,
    );
    res.json({ message: '修改成功' });
});

// 删项目（需登录）
router.delete('/:id', auth, ownerOnly, (req, res) => {
    const result = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ message: '项目不存在' });
    res.json({ message: '删除成功' });
});

module.exports = router;
