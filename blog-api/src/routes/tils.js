// 【路由】TIL（Today I Learned 短笔记）接口：
//   GET /            列表（公开，?tag=&page=&size= 标签筛选 + 分页）
//   GET /heatmap     连续记录热力图（公开，按天计数）—— 必须写在 /:id 之前
//   GET /:id         详情（公开）
//   POST /:id/like   点赞开关（登录；只赞不藏，没有收藏）
//   POST /           记一条（登录；title ≤ 60 字、tags ≤ 2，设计稿约定）
//   PUT / DELETE     改删（登录 + 本人）
const express = require('express');
const { db, indexDoc, removeDoc } = require('../db');
const { auth, optionalAuth, ownerOnly } = require('../middleware/auth');
const { normalizeTags, setTilTags, tagNamesFor } = require('../tag-utils');

const router = express.Router();

// TIL 列表  GET /api/til?tag=CSS&page=1&size=10
router.get('/', optionalAuth, (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const size = Math.min(50, parseInt(req.query.size) || 10);
    const tag = (req.query.tag || '').trim().replace(/^#/, '');
    const mine = req.query.mine === '1' || req.query.mine === 'true'; // 「我的」筛选（需登录）

    const where = ['1=1'];
    const params = [];
    let join = '';
    if (mine) {
        if (!req.user) return res.status(401).json({ message: '请先登录' });
        where.push('x.author_id = ?');
        params.push(req.user.id);
    }
    if (tag) {
        join = 'JOIN til_tags tt ON tt.til_id = x.id JOIN tags t ON t.id = tt.tag_id';
        where.push('t.name = ?');
        params.push(tag);
    }

    const list = db.prepare(`
        SELECT x.id, x.title, x.content, LENGTH(x.content) AS length, x.source_url, x.created_at, x.author_id, u.username AS author,
               (SELECT COUNT(*) FROM til_likes tl WHERE tl.til_id = x.id) AS likes
        FROM tils x JOIN users u ON x.author_id = u.id ${join}
        WHERE ${where.join(' AND ')}
        ORDER BY x.created_at DESC, x.id DESC LIMIT ? OFFSET ?
    `).all(...params, size, (page - 1) * size);
    const { total } = db.prepare(`
        SELECT COUNT(DISTINCT x.id) AS total FROM tils x ${join} WHERE ${where.join(' AND ')}
    `).get(...params);

    const tagMap = tagNamesFor('tils', 'til_id', list.map((x) => x.id));
    const likedSet = req.user
        ? new Set(db.prepare('SELECT til_id FROM til_likes WHERE user_id = ?').all(req.user.id).map((r) => r.til_id))
        : new Set();
    for (const x of list) {
        x.tags = tagMap[x.id] ?? [];
        x.liked = likedSet.has(x.id);
    }

    res.json({ list, total, page, size });
});

// 我的 TIL（需登录）  GET /api/til/mine —— 和 GET /api/posts/mine 同套路，给「我的」管理页用。
// 注意：必须放在 /:id 之前，否则 "mine" 会被当成 id。
router.get('/mine', auth, (req, res) => {
    const list = db.prepare(`
        SELECT id, title, content, source_url, created_at
        FROM tils WHERE author_id = ? ORDER BY created_at DESC, id DESC
    `).all(req.user.id);
    const tagMap = tagNamesFor('tils', 'til_id', list.map((x) => x.id));
    for (const x of list) x.tags = tagMap[x.id] ?? [];
    res.json({ list });
});

// 我赞过的 TIL（需登录）  GET /api/til/likes/mine —— 按点赞时间倒序
router.get('/likes/mine', auth, (req, res) => {
    const list = db.prepare(`
        SELECT x.id, x.title, x.content, x.source_url, x.created_at, x.author_id, u.username AS author,
               (SELECT COUNT(*) FROM til_likes tl WHERE tl.til_id = x.id) AS likes
        FROM tils x
        JOIN til_likes l ON l.til_id = x.id AND l.user_id = ?
        JOIN users u ON x.author_id = u.id
        ORDER BY l.created_at DESC
    `).all(req.user.id);
    const tagMap = tagNamesFor('tils', 'til_id', list.map((x) => x.id));
    for (const x of list) {
        x.tags = tagMap[x.id] ?? [];
        x.liked = true;
    }
    res.json({ list });
});

// 连续记录热力图：按天计数（'localtime' 把 UTC 时间戳换算成本地日期再取天）  GET /api/til/heatmap
// 返回 { days: { '2026-12-08': 3, ... } }，连续天数/本月条数由前端算（展示逻辑不值得占接口）
router.get('/heatmap', (req, res) => {
    const rows = db.prepare(`
        SELECT date(created_at, 'localtime') AS day, COUNT(*) AS n
        FROM tils GROUP BY day ORDER BY day
    `).all();
    const days = {};
    for (const r of rows) days[r.day] = r.n;
    res.json({ days });
});

// TIL 详情  GET /api/til/:id
router.get('/:id', optionalAuth, (req, res) => {
    const til = db.prepare(`
        SELECT x.*, u.username AS author,
               (SELECT COUNT(*) FROM til_likes tl WHERE tl.til_id = x.id) AS likes
        FROM tils x JOIN users u ON x.author_id = u.id
        WHERE x.id = ?
    `).get(req.params.id);
    if (!til) return res.status(404).json({ message: 'TIL 不存在' });
    til.tags = tagNamesFor('tils', 'til_id', [til.id])[til.id] ?? [];
    til.liked = req.user
        ? !!db.prepare('SELECT 1 FROM til_likes WHERE user_id = ? AND til_id = ?').get(req.user.id, til.id)
        : false;
    res.json(til);
});

// 点赞开关（需登录）  POST /api/til/:id/like —— 已赞则取消，返回最新状态和计数。TIL 只赞不藏
router.post('/:id/like', auth, (req, res) => {
    const til = db.prepare('SELECT id FROM tils WHERE id = ?').get(req.params.id);
    if (!til) return res.status(404).json({ message: 'TIL 不存在' });
    const hit = db.prepare('SELECT 1 FROM til_likes WHERE user_id = ? AND til_id = ?').get(req.user.id, til.id);
    if (hit) db.prepare('DELETE FROM til_likes WHERE user_id = ? AND til_id = ?').run(req.user.id, til.id);
    else db.prepare('INSERT INTO til_likes (user_id, til_id) VALUES (?, ?)').run(req.user.id, til.id);
    const { likes } = db.prepare('SELECT COUNT(*) AS likes FROM til_likes WHERE til_id = ?').get(til.id);
    res.json({ liked: !hit, likes });
});

// 记一条 TIL（需登录 + 站主白名单）
router.post('/', auth, ownerOnly, (req, res) => {
    const { title, content, source_url, tags, created_at } = req.body || {};
    if (!title || !content) return res.status(400).json({ message: '标题和内容不能为空' });
    if (title.length > 60) return res.status(400).json({ message: '标题最多 60 字' });
    if (content.length > 2000) return res.status(400).json({ message: '内容最多 2000 字' });

    // created_at 可选：补发历史日期（seed / 数据迁移用），前端正常不传
    const result = db.prepare('INSERT INTO tils (title, content, source_url, author_id, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(title, content, source_url || null, req.user.id, created_at || new Date().toISOString());
    const id = Number(result.lastInsertRowid);

    const tagNames = normalizeTags(tags, 2);
    setTilTags(id, tagNames);   // TIL 标签 ≤ 2（设计稿约定）
    indexDoc('til', id, title, `${content} ${tagNames.join(' ')}`, created_at || new Date().toISOString());
    res.status(201).json({ id });
});

// 查 TIL 并校验作者（和 posts.js 的 findOwnPost 同一套路）
function findOwnTil(req, res) {
    const til = db.prepare('SELECT * FROM tils WHERE id = ?').get(req.params.id);
    if (!til) { res.status(404).json({ message: 'TIL 不存在' }); return null; }
    if (til.author_id !== req.user.id) { res.status(403).json({ message: '只能操作自己的 TIL' }); return null; }
    return til;
}

// 修改 TIL（需登录 + 站主白名单 + 本人）
router.put('/:id', auth, ownerOnly, (req, res) => {
    const til = findOwnTil(req, res);
    if (!til) return;
    const { title = til.title, content = til.content, source_url, tags } = req.body || {};
    if (title.length > 60) return res.status(400).json({ message: '标题最多 60 字' });
    if (content.length > 2000) return res.status(400).json({ message: '内容最多 2000 字' });

    db.prepare('UPDATE tils SET title = ?, content = ?, source_url = ? WHERE id = ?')
        .run(title, content, source_url === undefined ? til.source_url : (source_url || null), til.id);
    if (tags !== undefined) setTilTags(til.id, normalizeTags(tags, 2));
    const tagNames = tags !== undefined ? normalizeTags(tags, 2) : (tagNamesFor('tils', 'til_id', [til.id])[til.id] ?? []);
    indexDoc('til', til.id, title, `${content} ${tagNames.join(' ')}`, til.created_at);
    res.json({ message: '修改成功' });
});

// 删除 TIL（需登录 + 站主白名单 + 本人）
router.delete('/:id', auth, ownerOnly, (req, res) => {
    const til = findOwnTil(req, res);
    if (!til) return;
    db.prepare('DELETE FROM tils WHERE id = ?').run(til.id);
    removeDoc('til', til.id);
    res.json({ message: '删除成功' });
});

module.exports = router;
