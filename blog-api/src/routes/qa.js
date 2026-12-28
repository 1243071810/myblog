// 【路由】题库接口：GET / 题集列表（含题数）、GET /:id 题集详情（面试卡列表）、
// POST / 建题集、POST /:id/items 加题、DELETE /:id 删题集（全部走站主白名单——题库是站主私有备考库）。
// 面试卡字段：question / answer（一句话答）/ example（项目例子）/ followups（追问，换行分隔）。
const express = require('express');
const { db } = require('../db');
const { auth, ownerOnly } = require('../middleware/auth');

const router = express.Router();

function shapeSet(row) {
    return { ...row };
}

function shapeItem(row) {
    return { ...row, followups: (row.followups || '').split('\n').map((s) => s.trim()).filter(Boolean) };
}

// 题集列表（站主）：按 sort、id 排，带题数
router.get('/', auth, ownerOnly, (req, res) => {
    const list = db.prepare(`
        SELECT s.*, (SELECT COUNT(*) FROM qa_items i WHERE i.set_id = s.id) AS item_count
        FROM qa_sets s ORDER BY s.sort ASC, s.id ASC
    `).all().map(shapeSet);
    res.json({ list });
});

// 题集详情（站主）：导语 + 全部面试卡
router.get('/:id', auth, ownerOnly, (req, res) => {
    const set = db.prepare('SELECT * FROM qa_sets WHERE id = ?').get(req.params.id);
    if (!set) return res.status(404).json({ message: '题集不存在' });
    const items = db.prepare('SELECT * FROM qa_items WHERE set_id = ? ORDER BY sort ASC, id ASC')
        .all(set.id).map(shapeItem);
    res.json({ ...shapeSet(set), items });
});

// 建题集（站主）：{ title, intro?, category?, sort? }
router.post('/', auth, ownerOnly, (req, res) => {
    const { title, intro, category, sort } = req.body || {};
    if (!title) return res.status(400).json({ message: '标题不能为空' });
    const r = db.prepare('INSERT INTO qa_sets (title, intro, category, sort) VALUES (?, ?, ?, ?)')
        .run(title, intro ?? null, category ?? null, sort ?? 0);
    res.status(201).json({ id: Number(r.lastInsertRowid) });
});

// 往题集加题（站主）：{ question, answer?, example?, followups?（数组或字符串）, sort? }
router.post('/:id/items', auth, ownerOnly, (req, res) => {
    const set = db.prepare('SELECT id FROM qa_sets WHERE id = ?').get(req.params.id);
    if (!set) return res.status(404).json({ message: '题集不存在' });
    const { question, answer, example, followups, sort } = req.body || {};
    if (!question) return res.status(400).json({ message: '题目不能为空' });
    const fu = Array.isArray(followups) ? followups.join('\n') : (followups ?? null);
    const r = db.prepare('INSERT INTO qa_items (set_id, question, answer, example, followups, sort) VALUES (?, ?, ?, ?, ?, ?)')
        .run(set.id, question, answer ?? null, example ?? null, fu, sort ?? 0);
    res.status(201).json({ id: Number(r.lastInsertRowid) });
});

// 删题集（站主）：连题一起删
router.delete('/:id', auth, ownerOnly, (req, res) => {
    const set = db.prepare('SELECT id FROM qa_sets WHERE id = ?').get(req.params.id);
    if (!set) return res.status(404).json({ message: '题集不存在' });
    db.prepare('DELETE FROM qa_items WHERE set_id = ?').run(set.id);
    db.prepare('DELETE FROM qa_sets WHERE id = ?').run(set.id);
    res.json({ message: '已删除' });
});

module.exports = router;
