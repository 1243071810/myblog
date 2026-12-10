const express = require('express');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 文章列表（公开，支持分页）  GET /api/posts?page=1&size=10
router.get('/', (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const size = Math.min(50, parseInt(req.query.size) || 10);

    const list = db.prepare(`
        SELECT p.id, p.title, p.summary, p.reading_minutes, p.created_at, u.username AS author
        FROM posts p JOIN users u ON p.author_id = u.id
        ORDER BY p.id DESC LIMIT ? OFFSET ?
    `).all(size, (page - 1) * size);
    const { total } = db.prepare('SELECT COUNT(*) AS total FROM posts').get();

    res.json({ list, total, page, size });
});

// 文章详情（公开）
router.get('/:id', (req, res) => {
    const post = db.prepare(`
        SELECT p.*, u.username AS author
        FROM posts p JOIN users u ON p.author_id = u.id
        WHERE p.id = ?
    `).get(req.params.id);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    res.json(post);
});

// 发布文章（需登录）
router.post('/', auth, (req, res) => {
    const { title, content, summary, reading_minutes } = req.body || {};
    if (!title || !content) return res.status(400).json({ message: '标题和内容不能为空' });

    // 不传阅读时长就按正文字数估算：约 400 字/分钟
    const minutes = reading_minutes ?? Math.max(1, Math.ceil(content.length / 400));
    const result = db.prepare('INSERT INTO posts (title, content, summary, reading_minutes, author_id) VALUES (?, ?, ?, ?, ?)')
        .run(title, content, summary ?? null, minutes, req.user.id);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// 查文章并校验是不是作者本人
function findOwnPost(req, res) {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
    if (!post) { res.status(404).json({ message: '文章不存在' }); return null; }
    if (post.author_id !== req.user.id) { res.status(403).json({ message: '只能操作自己的文章' }); return null; }
    return post;
}

// 修改文章（需登录 + 本人）
router.put('/:id', auth, (req, res) => {
    const post = findOwnPost(req, res);
    if (!post) return;
    const { title = post.title, content = post.content, summary = post.summary, reading_minutes = post.reading_minutes } = req.body || {};
    db.prepare("UPDATE posts SET title = ?, content = ?, summary = ?, reading_minutes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(title, content, summary, reading_minutes, post.id);
    res.json({ message: '修改成功' });
});

// 删除文章（需登录 + 本人）
router.delete('/:id', auth, (req, res) => {
    const post = findOwnPost(req, res);
    if (!post) return;
    db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
    res.json({ message: '删除成功' });
});

module.exports = router;
