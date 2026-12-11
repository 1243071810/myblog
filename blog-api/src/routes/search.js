// 【路由】全文搜索：GET /api/search?q=关键词&type=all|post|til
// 检索范围：已发布文章 + 全部 TIL（都在 search_docs 影子表里，见 db.js）。
//
// 中文检索的取舍（为什么不是纯 FTS5）：
//   FTS5 的 trigram 分词按 3 字滑窗切词，中文子串搜得到，但查询词必须 ≥3 字符；
//   而「JWT」「Vue」「AI」这类短词恰恰是高频搜索词。
//   所以：长词走 FTS5 MATCH（快、准），短词降级 LIKE '%q%' 全表扫（个人博客体量下毫秒级）。
const express = require('express');
const { db } = require('../db');

const router = express.Router();

// 截一段围绕命中词的正文做摘要：命中处前 40 字到后 80 字
function makeExcerpt(body, q) {
    const text = (body || '').replace(/\s+/g, ' ').trim();
    const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (i < 0) return text.slice(0, 120) + (text.length > 120 ? '…' : '');
    const start = Math.max(0, i - 40);
    const end = Math.min(text.length, i + q.length + 80);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

// FTS5 的 MATCH 参数要当"短语"包起来，否则查询里的 . - " 等字符会变成检索语法导致报错
function phrase(q) {
    return '"' + q.replace(/"/g, '""') + '"';
}

router.get('/', (req, res) => {
    const q = String(req.query.q ?? '').trim();
    // type 只认 post/til；不传或乱传 → 全部类型
    const type = ['post', 'til'].includes(req.query.type) ? req.query.type : null;

    if (!q) return res.json({ q: '', list: [], total: 0 });

    // kind 是 UNINDEXED 列：不能进 MATCH，但可以走普通 WHERE 过滤（类型筛选就靠它）
    let rows;
    if (q.length >= 3) {
        rows = db.prepare(`
            SELECT kind, ref_id AS id, title, body, created_at
            FROM search_docs
            WHERE search_docs MATCH ? AND (? IS NULL OR kind = ?)
            ORDER BY rank
            LIMIT 50
        `).all(phrase(q), type, type);
    } else {
        // 短词：LIKE 兜底。先 lower() 再比，不依赖 SQLite 的大小写折叠编译选项
        const like = `%${q.toLowerCase()}%`;
        rows = db.prepare(`
            SELECT kind, ref_id AS id, title, body, created_at
            FROM search_docs
            WHERE (lower(title) LIKE ? OR lower(body) LIKE ?) AND (? IS NULL OR kind = ?)
            ORDER BY created_at DESC
            LIMIT 50
        `).all(like, like, type, type);
    }

    const list = rows.map((r) => ({
        kind: r.kind,
        id: r.id,
        title: r.title,
        excerpt: makeExcerpt(r.body, q),
        created_at: r.created_at,
    }));

    res.json({ q, list, total: list.length });
});

module.exports = router;
