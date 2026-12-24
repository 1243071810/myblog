// 【路由】文章接口：GET / 列表（公开，仅已发布，支持 ?tag= 标签筛选）、GET /mine 我的（登录，含草稿）、
// GET /:id 详情（草稿仅作者）、POST 发布（登录）、PUT / DELETE 改删（登录 + 本人）。
// 注意 /mine 必须写在 /:id 之前，否则 "mine" 会被当成 id。
const express = require('express');
const jwt = require('jsonwebtoken');
const { db, indexDoc, removeDoc } = require('../db');
const { auth, optionalAuth, ownerOnly, JWT_SECRET } = require('../middleware/auth');
const { normalizeTags, setPostTags, tagNamesFor } = require('../tag-utils');

const router = express.Router();

// 分类白名单（设计稿固定四选一）：frontend / backend / ai / engineering
const CATEGORIES = ['frontend', 'backend', 'ai', 'engineering'];

// 公开列表进程内缓存：首页读多写少，5s 过期即可（发文后 5s 内可见）。
// 只缓存公开列表；「我的」（mine）含用户数据不进缓存。上限 200 条防 key 无限膨胀。
const listCache = new Map();
const LIST_CACHE_TTL = 5000;

// 文章列表（公开，支持分页 + 分类/标签筛选）  GET /api/posts?page=1&size=10&category=backend&tag=React
router.get('/', optionalAuth, (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);   // 页码最小 1
    const size = Math.min(50, parseInt(req.query.size) || 10); // 每页最多 50，防有人要 99999
    const tag = (req.query.tag || '').trim().replace(/^#/, '');
    const category = (req.query.category || '').trim();
    const mine = req.query.mine === '1' || req.query.mine === 'true'; // 「我的」筛选（需登录）

    const cacheKey = `${page}|${size}|${tag}|${category}`;
    if (!mine) {
        const hit = listCache.get(cacheKey);
        if (hit && hit.exp > Date.now()) return res.json(hit.body);
    }

    // 有 tag 筛选就 JOIN post_tags + tags，否则只查 posts。
    // WHERE 1=1 是个方便的写法：后面所有条件都能用 AND 拼接，不用管要不要加 WHERE。
    const where = ["p.status = 'published'"];
    const params = [];
    let join = 'JOIN users u ON p.author_id = u.id';
    if (mine) {
        if (!req.user) return res.status(401).json({ message: '请先登录' });
        where.push('p.author_id = ?');
        params.push(req.user.id);
    }
    if (tag) {
        join += ' JOIN post_tags pt ON pt.post_id = p.id JOIN tags t ON t.id = pt.tag_id';
        where.push('t.name = ?');
        params.push(tag);
    }
    if (category) {
        where.push('p.category = ?');
        params.push(category);
    }

    // JOIN users 是为了带出作者名；分页靠 LIMIT 取几条 + OFFSET 跳过几条
    // （第 2 页每页 5 条 = 跳过前 5 条取 5 条，即 OFFSET (2-1)*5）
    const list = db.prepare(`
        SELECT p.id, p.title, p.summary, p.reading_minutes, p.category, p.created_at, p.views, u.username AS author,
               (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS likes,
               (SELECT COUNT(*) FROM post_favorites pf WHERE pf.post_id = p.id) AS favorites
        FROM posts p ${join}
        WHERE ${where.join(' AND ')}
        ORDER BY p.id DESC LIMIT ? OFFSET ?
    `).all(...params, size, (page - 1) * size);
    // total 是"符合条件的总数"（不含草稿），前端用它算总页数
    const { total } = db.prepare(`
        SELECT COUNT(DISTINCT p.id) AS total
        FROM posts p ${join}
        WHERE ${where.join(' AND ')}
    `).get(...params);
    // 全站已发布阅读量合计（落地卡/登录卡的 views 用）
    const { views_total } = db.prepare(`
        SELECT COALESCE(SUM(views), 0) AS views_total FROM posts WHERE status = 'published'
    `).get();

    // 列表页卡片要显示标签胶囊：批量查一次，挂到每条上
    const tagMap = tagNamesFor('posts', 'post_id', list.map((p) => p.id));
    for (const p of list) p.tags = tagMap[p.id] ?? [];

    const body = { list, total, page, size, views_total };
    if (!mine) {
        if (listCache.size > 200) listCache.clear();
        listCache.set(cacheKey, { body, exp: Date.now() + LIST_CACHE_TTL });
    }
    res.json(body);
});

// 我的文章（含草稿，需登录）  GET /api/posts/mine
// 注意：必须放在 /:id 之前，否则 "mine" 会被当成 id
router.get('/mine', auth, (req, res) => {
    const list = db.prepare(`
        SELECT id, title, summary, status, reading_minutes, created_at, updated_at, agent_run_id
        FROM posts WHERE author_id = ? ORDER BY id DESC
    `).all(req.user.id);
    res.json({ list });
});

// 我的收藏（需登录）  GET /api/posts/favorites/mine —— 同样必须在 /:id 之前
router.get('/favorites/mine', auth, (req, res) => {
    const list = db.prepare(`
        SELECT p.id, p.title, p.summary, p.reading_minutes, p.category, p.created_at, u.username AS author,
               (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS likes,
               (SELECT COUNT(*) FROM post_favorites pf WHERE pf.post_id = p.id) AS favorites
        FROM posts p
        JOIN post_favorites f ON f.post_id = p.id AND f.user_id = ?
        JOIN users u ON p.author_id = u.id
        WHERE p.status = 'published'
        ORDER BY f.created_at DESC
    `).all(req.user.id);
    const tagMap = tagNamesFor('posts', 'post_id', list.map((p) => p.id));
    for (const p of list) p.tags = tagMap[p.id] ?? [];
    res.json({ list });
});

// 我的点赞（需登录）  GET /api/posts/likes/mine —— 和收藏对称，按点赞时间倒序
router.get('/likes/mine', auth, (req, res) => {
    const list = db.prepare(`
        SELECT p.id, p.title, p.summary, p.reading_minutes, p.category, p.created_at, u.username AS author,
               (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS likes,
               (SELECT COUNT(*) FROM post_favorites pf WHERE pf.post_id = p.id) AS favorites
        FROM posts p
        JOIN post_likes l ON l.post_id = p.id AND l.user_id = ?
        JOIN users u ON p.author_id = u.id
        WHERE p.status = 'published'
        ORDER BY l.created_at DESC
    `).all(req.user.id);
    const tagMap = tagNamesFor('posts', 'post_id', list.map((p) => p.id));
    for (const p of list) p.tags = tagMap[p.id] ?? [];
    res.json({ list });
});
// 清空我的全部点赞（需登录）  POST /api/posts/likes/clear
router.post('/likes/clear', auth, (req, res) => {
    const result = db.prepare('DELETE FROM post_likes WHERE user_id = ?').run(req.user.id);
    res.json({ message: '已清空', deleted: result.changes })
});

// 本周我赞了几条（文章 + TIL）（需登录）  GET /api/posts/likes/stats
router.get('/likes/stats', auth, (req, res) => {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const row = db.prepare(`
        SELECT
          (SELECT COUNT(*) FROM post_likes WHERE user_id = ? AND created_at >= ?)
        + (SELECT COUNT(*) FROM til_likes  WHERE user_id = ? AND created_at >= ?)
        AS count
    `).get(req.user.id, oneWeekAgo, req.user.id, oneWeekAgo)
    res.json({ count: row.count })
});

// 清零自己文章的阅读量（需登录 + 本人）  POST /api/posts/:id/views/reset
router.post('/:id/views/reset', auth, (req, res) => {
    const post = db.prepare('SELECT id, title, author_id, views FROM posts WHERE id = ?').get(req.params.id)
    if (!post) return res.status(404).json({ message: '文章不存在' })
    if (post.author_id !== req.user.id) return res.status(403).json({ message: '无权限，只能改自己的文章！' })
    db.prepare('UPDATE posts SET views = 0 WHERE id = ? AND author_id = ?').run(req.params.id, req.user.id)
    res.json({
        message: '已清零',
        post: { id: post.id, title: post.title, views: 0 },
        user: { id: req.user.id, username: req.user.username },
    })
});

// 发布我的草稿（需登录 + 站主白名单 + 本人）  POST /api/posts/:id/publish
router.post('/:id/publish', auth, ownerOnly, (req, res) => {
    const post = db.prepare('SELECT id, title, status, author_id FROM posts WHERE id = ?')
        .get(req.params.id)
    if (!post) return res.status(404).json({ message: '文章不存在' })
    if (post.author_id !== req.user.id) return res.status(403).json({ message: '只能发布自己的文章' })
    if (post.status !== 'draft') return res.status(400).json({ message: '只有草稿才能发布' })
    db.prepare("UPDATE posts SET status = 'published', updated_at = ? WHERE id = ? AND author_id = ?")
        .run(new Date().toISOString(), req.params.id, req.user.id)
    res.json({
        message: `《${post.title}》已发布`,
        id: post.id,
        title: post.title,
        status: 'published',
    })
})
// 点赞开关（需登录）  POST /api/posts/:id/like —— 已赞则取消，返回最新状态和计数
router.post('/:id/like', auth, (req, res) => {
    const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    const hit = db.prepare('SELECT 1 FROM post_likes WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id);
    if (hit) db.prepare('DELETE FROM post_likes WHERE user_id = ? AND post_id = ?').run(req.user.id, post.id);
    else db.prepare('INSERT INTO post_likes (user_id, post_id) VALUES (?, ?)').run(req.user.id, post.id);
    const { likes } = db.prepare('SELECT COUNT(*) AS likes FROM post_likes WHERE post_id = ?').get(post.id);
    res.json({ liked: !hit, likes });
});

// 收藏开关（需登录）  POST /api/posts/:id/favorite —— 同上
router.post('/:id/favorite', auth, (req, res) => {
    const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    const hit = db.prepare('SELECT 1 FROM post_favorites WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id);
    if (hit) db.prepare('DELETE FROM post_favorites WHERE user_id = ? AND post_id = ?').run(req.user.id, post.id);
    else db.prepare('INSERT INTO post_favorites (user_id, post_id) VALUES (?, ?)').run(req.user.id, post.id);
    const { favorites } = db.prepare('SELECT COUNT(*) AS favorites FROM post_favorites WHERE post_id = ?').get(post.id);
    res.json({ favorited: !hit, favorites });
});

// 文章的互动状态（可选登录：计数公开，liked/favorited 只对登录用户有意义）  GET /api/posts/:id/interactions
router.get('/:id/interactions', optionalAuth, (req, res) => {
    const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    const { likes } = db.prepare('SELECT COUNT(*) AS likes FROM post_likes WHERE post_id = ?').get(post.id);
    const { favorites } = db.prepare('SELECT COUNT(*) AS favorites FROM post_favorites WHERE post_id = ?').get(post.id);
    let liked = false;
    let favorited = false;
    if (req.user) {
        liked = !!db.prepare('SELECT 1 FROM post_likes WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id);
        favorited = !!db.prepare('SELECT 1 FROM post_favorites WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id);
    }
    res.json({ likes, favorites, liked, favorited });
});

// 文章详情（公开）
router.get('/:id', optionalAuth, (req, res) => {
    const post = db.prepare(`
        SELECT p.*, u.username AS author,
               (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS likes,
               (SELECT COUNT(*) FROM post_favorites pf WHERE pf.post_id = p.id) AS favorites
        FROM posts p JOIN users u ON p.author_id = u.id
        WHERE p.id = ?
    `).get(req.params.id);
    if (!post) return res.status(404).json({ message: '文章不存在' });
    if (post.status === 'draft') {
        // 草稿不公开，这里做"可选鉴权"：有 token 就验一下是不是作者本人，没 token/不是本人一律 404
        // （故意返回 404 而不是 403——不暴露"这篇草稿存在"的信息）
        if (!req.user || req.user.id !== post.author_id) {
            return res.status(404).json({ message: '文章不存在' });
        }
    }
    // 互动状态：我赞过/藏过没（没登录都是 false）
    post.liked = req.user
        ? !!db.prepare('SELECT 1 FROM post_likes WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id)
        : false;
    post.favorited = req.user
        ? !!db.prepare('SELECT 1 FROM post_favorites WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id)
        : false;
    // 阅读量 +1：只记公开已发布、且不是作者本人在看（刷新会累加，个人博客轻量够用）
    if (post.status === 'published' && (!req.user || req.user.id !== post.author_id)) {
        db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(post.id);
        post.views = (post.views ?? 0) + 1;
    }
    post.tags = tagNamesFor('posts', 'post_id', [post.id])[post.id] ?? [];
    // Agent 稿：带上选题卡字段（用在哪/读完能/写给），详情开头当导语
    if (post.agent_run_id) {
        const t = db.prepare(`
            SELECT title, angle, audience, keywords, domain, scenarios, payoff, takes
            FROM agent_topics WHERE run_id = ?
        `).get(post.agent_run_id);
        if (t) {
            let keywords = [];
            try { keywords = JSON.parse(t.keywords || '[]'); } catch { keywords = []; }
            post.agent_topic = {
                title: t.title,
                angle: t.angle,
                audience: t.audience,
                keywords,
                domain: t.domain,
                scenarios: t.scenarios,
                payoff: t.payoff,
                takes: t.takes,
            };
        }
    }
    res.json(post);
});

// 发布文章（需登录 + 站主白名单）
router.post('/', auth, ownerOnly, (req, res) => {
    const { title, content, summary, reading_minutes, status, tags, category, series_id, series_order, series_role } = req.body || {};
    if (!title || !content) return res.status(400).json({ message: '标题和内容不能为空' });
    // 分类只认白名单里的四个；传了别的 → 400 提醒，不静默丢弃
    if (category != null && !CATEGORIES.includes(category)) {
        return res.status(400).json({ message: '分类只能是 frontend / backend / ai / engineering' });
    }

    // ?? 是"空值合并"：reading_minutes 没传（null/undefined）才用后面的估算值，传了 0 也尊重
    const minutes = reading_minutes ?? Math.max(1, Math.ceil(content.length / 400));
    // status 只认 'draft'，传了别的（包括不传）一律按已发布处理
    const postStatus = status === 'draft' ? 'draft' : 'published';
    const result = db.prepare("INSERT INTO posts (title, content, summary, reading_minutes, status, category, author_id, series_id, series_order, series_role) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, 'main'))")
        .run(title, content, summary ?? null, minutes, postStatus, category ?? null, req.user.id, series_id ?? null, series_order ?? null, series_role ?? null);
    const id = Number(result.lastInsertRowid);

    setPostTags(id, normalizeTags(tags, 3));   // 标签 ≤ 3（设计稿约定）
    if (postStatus === 'published') indexDoc('post', id, title, `${summary ?? ''} ${content} ${(tags ?? []).join(' ')}`, new Date().toISOString());
    res.status(201).json({ id });
});

// 查文章并校验是不是作者本人。改/删都要先过这一关，抽成函数共用。
// 出错时直接把 404/403 写回响应并返回 null —— 调用方看到 null 就 return，不再往下走
function findOwnPost(req, res) {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
    if (!post) { res.status(404).json({ message: '文章不存在' }); return null; }
    if (post.author_id !== req.user.id) { res.status(403).json({ message: '只能操作自己的文章' }); return null; }
    return post;
}

// 修改文章（需登录 + 站主白名单 + 本人）
router.put('/:id', auth, ownerOnly, (req, res) => {
    const post = findOwnPost(req, res);
    if (!post) return;
    if (req.body?.category != null && !CATEGORIES.includes(req.body.category)) {
        return res.status(400).json({ message: '分类只能是 frontend / backend / ai / engineering' });
    }
    // 解构时给默认值 = "请求里没传这个字段就沿用数据库里的旧值"（只改标题时正文不动）
    const { title = post.title, content = post.content, summary = post.summary, reading_minutes, status, tags, category, series_id, series_order, series_role } = req.body || {};
    const minutes = reading_minutes ?? Math.max(1, Math.ceil(content.length / 400));
    // status 只在明确传了 draft/published 时才改，防止乱传值把状态搞坏
    const postStatus = status === 'draft' || status === 'published' ? status : post.status;
    // series_id/series_order/category 同理：没传就沿用旧值（undefined 时取旧值；显式传 null 可清空）
    const sid = series_id === undefined ? post.series_id : series_id;
    const sorder = series_order === undefined ? post.series_order : series_order;
    const srole = series_role === undefined ? post.series_role : series_role;
    const cat = category === undefined ? post.category : category;
    // ai_questions 一并清空：文章改了，旧的出题缓存就过时了（下次点出题重新生成）
    db.prepare("UPDATE posts SET title = ?, content = ?, summary = ?, reading_minutes = ?, status = ?, category = ?, series_id = ?, series_order = ?, series_role = ?, ai_questions = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(title, content, summary ?? null, minutes, postStatus, cat ?? null, sid ?? null, sorder ?? null, srole ?? 'main', post.id);

    if (tags !== undefined) setPostTags(post.id, normalizeTags(tags, 3));
    // 搜索索引跟着状态走：发布了才进索引，改回草稿就撤出来
    const tagNames = tags !== undefined ? normalizeTags(tags, 3) : (tagNamesFor('posts', 'post_id', [post.id])[post.id] ?? []);
    if (postStatus === 'published') indexDoc('post', post.id, title, `${summary ?? ''} ${content} ${tagNames.join(' ')}`, post.created_at);
    else removeDoc('post', post.id);
    res.json({ message: '修改成功' });
});

// 删除文章（需登录 + 站主白名单 + 本人）
router.delete('/:id', auth, ownerOnly, (req, res) => {
    const post = findOwnPost(req, res);
    if (!post) return;
    db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
    removeDoc('post', post.id);
    res.json({ message: '删除成功' });
});

module.exports = router;
