// 【路由】标签接口：GET / 列表（公开，带使用次数）。写操作需要登录。
// 标签本身随文章/TIL 自动创建（见 tags.js upsertTags），这里主要是给前端拿"标签胶囊/筛选按钮"的数据。
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 全部标签 + 使用次数（文章和 TIL 加总）  GET /api/tags
router.get('/', (req, res) => {
    const list = db.prepare(`
        SELECT t.id, t.name,
            (SELECT COUNT(*) FROM post_tags pt WHERE pt.tag_id = t.id)
          + (SELECT COUNT(*) FROM til_tags tt WHERE tt.tag_id = t.id) AS count
        FROM tags t
        ORDER BY count DESC, t.id ASC
    `).all();
    res.json({ list });
});

// 建标签（需登录）。一般用不到——随内容自动建——留作管理接口。
router.post('/', auth, (req, res) => {
    const name = String(req.body?.name ?? '').trim().replace(/^#/, '');
    if (!name) return res.status(400).json({ message: '标签名不能为空' });
    const exists = db.prepare('SELECT id FROM tags WHERE name = ?').get(name);
    if (exists) return res.status(409).json({ message: '标签已存在' });
    const result = db.prepare('INSERT INTO tags (name) VALUES (?)').run(name);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// 改名（需登录）
router.put('/:id', auth, (req, res) => {
    const name = String(req.body?.name ?? '').trim().replace(/^#/, '');
    if (!name) return res.status(400).json({ message: '标签名不能为空' });
    const result = db.prepare('UPDATE tags SET name = ? WHERE id = ?').run(name, req.params.id);
    if (result.changes === 0) return res.status(404).json({ message: '标签不存在' });
    res.json({ message: '修改成功' });
});

// 删除（需登录）。post_tags / til_tags 有 ON DELETE CASCADE，关联会跟着清掉。
router.delete('/:id', auth, (req, res) => {
    const result = db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ message: '标签不存在' });
    res.json({ message: '删除成功' });
});

module.exports = router;
