// 【路由】文章接口：GET / 列表（公开，仅已发布）、GET /mine 我的（登录，含草稿）、GET /:id 详情（草稿仅作者）、
// POST 发布（登录）、PUT / DELETE 改删（登录 + 本人）。注意 /mine 必须写在 /:id 之前。
const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { auth, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// 文章列表（公开，支持分页）  GET /api/posts?page=1&size=10
router.get('/', (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);   // 页码最小 1
    const size = Math.min(50, parseInt(req.query.size) || 10); // 每页最多 50，防有人要 99999

    // JOIN users 是为了带出作者名；分页靠 LIMIT 取几条 + OFFSET 跳过几条
    // （第 2 页每页 5 条 = 跳过前 5 条取 5 条，即 OFFSET (2-1)*5）
    const list = db.prepare(`
        SELECT p.id, p.title, p.summary, p.reading_minutes, p.created_at, u.username AS author
        FROM posts p JOIN users u ON p.author_id = u.id
        WHERE p.status = 'published'
        ORDER BY p.id DESC LIMIT ? OFFSET ?
    `).all(size, (page - 1) * size);
    // total 是"符合条件的总数"（不含草稿），前端用它算总页数
    const { total } = db.prepare("SELECT COUNT(*) AS total FROM posts WHERE status = 'published'").get();

    res.json({ list, total, page, size });
});

// 我的文章（含草稿，需登录）  GET /api/posts/mine
// 注意：必须放在 /:id 之前，否则 "mine" 会被当成 id
router.get('/mine', auth, (req, res) => {
    const list = db.prepare(`
        SELECT id, title, summary, status, reading_minutes, created_at, updated_at
        FROM posts WHERE author_id = ? ORDER BY id DESC
    `).all(req.user.id);
    res.json({ list });
});

// 文章详情（公开）
router.get('/:id', (req, res) => {
    const post = db.prepare(`
        SELECT p.*, u.username AS author
        FROM posts p JOIN users u ON p.author_id = u.id
        WHERE p.id = ?
    `).get(req.params.id);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    if (post.status === 'draft') {
        // 草稿不公开，这里做"可选鉴权"：有 token 就验一下是不是作者本人，没 token/不是本人一律 404
        // （故意返回 404 而不是 403——不暴露"这篇草稿存在"的信息）
        const token = (req.headers.authorization || '').replace('Bearer ', '');
        try {
            const user = jwt.verify(token, JWT_SECRET);   // 票不对/过期 → 抛错 → 落进 catch
            if (user.id !== post.author_id) throw new Error('not author');  // 是别人的草稿 → 也当不存在
        } catch {
            return res.status(404).json({ message: '文章不存在' });
        }
    }
    res.json(post);
});

// 发布文章（需登录）
router.post('/', auth, (req, res) => {
    const { title, content, summary, reading_minutes, status } = req.body || {};
    if (!title || !content) return res.status(400).json({ message: '标题和内容不能为空' });

    // ?? 是"空值合并"：reading_minutes 没传（null/undefined）才用后面的估算值，传了 0 也尊重
    const minutes = reading_minutes ?? Math.max(1, Math.ceil(content.length / 400));
    // status 只认 'draft'，传了别的（包括不传）一律按已发布处理
    const postStatus = status === 'draft' ? 'draft' : 'published';
    const result = db.prepare('INSERT INTO posts (title, content, summary, reading_minutes, status, author_id) VALUES (?, ?, ?, ?, ?, ?)')
        .run(title, content, summary ?? null, minutes, postStatus, req.user.id);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// 查文章并校验是不是作者本人。改/删都要先过这一关，抽成函数共用。
// 出错时直接把 404/403 写回响应并返回 null —— 调用方看到 null 就 return，不再往下走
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
    // 解构时给默认值 = "请求里没传这个字段就沿用数据库里的旧值"（只改标题时正文不动）
    const { title = post.title, content = post.content, summary = post.summary, reading_minutes, status } = req.body || {};
    const minutes = reading_minutes ?? Math.max(1, Math.ceil(content.length / 400));
    // status 只在明确传了 draft/published 时才改，防止乱传值把状态搞坏
    const postStatus = status === 'draft' || status === 'published' ? status : post.status;
    db.prepare("UPDATE posts SET title = ?, content = ?, summary = ?, reading_minutes = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(title, content, summary ?? null, minutes, postStatus, post.id);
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
