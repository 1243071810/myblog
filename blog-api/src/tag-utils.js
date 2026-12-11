// 【工具】标签读写：按名字取或建（upsert）、替换文章/TIL 的标签关联、批量取标签。
// posts.js 和 tils.js 都要用，抽出来放这里，路由文件只管 HTTP。
const { db } = require('./db');

// 规范化标签名：去空白、去 # 前缀、去重、限量。names 传空/不传 → 返回 []
function normalizeTags(names, max) {
    if (!Array.isArray(names)) return [];
    const out = [];
    for (const raw of names) {
        const name = String(raw ?? '').trim().replace(/^#/, '');
        if (!name || out.includes(name)) continue;
        out.push(name);
        if (out.length >= max) break;
    }
    return out;
}

// 按名字取标签 id，不存在就建。返回 id 列表（顺序与 names 一致）
function upsertTags(names) {
    const find = db.prepare('SELECT id FROM tags WHERE name = ?');
    const insert = db.prepare('INSERT INTO tags (name) VALUES (?)');
    return names.map((name) => {
        const row = find.get(name);
        if (row) return row.id;
        return Number(insert.run(name).lastInsertRowid);
    });
}

// 整体替换某篇文章/某条 TIL 的标签关联（先清后插，等价于"设置"而不是"追加"）
function setPostTags(postId, tagNames) {
    db.prepare('DELETE FROM post_tags WHERE post_id = ?').run(postId);
    for (const tagId of upsertTags(tagNames)) {
        db.prepare('INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)').run(postId, tagId);
    }
}

function setTilTags(tilId, tagNames) {
    db.prepare('DELETE FROM til_tags WHERE til_id = ?').run(tilId);
    for (const tagId of upsertTags(tagNames)) {
        db.prepare('INSERT INTO til_tags (til_id, tag_id) VALUES (?, ?)').run(tilId, tagId);
    }
}

// 批量取标签名：给一组 id（文章或 TIL）配好标签，返回 { [id]: ['CSS','JS'] }
function tagNamesFor(table, column, ids) {
    if (ids.length === 0) return {};
    const joinTable = table === 'posts' ? 'post_tags' : 'til_tags';
    const rows = db.prepare(`
        SELECT x.${column} AS id, t.name AS name
        FROM ${joinTable} x JOIN tags t ON x.tag_id = t.id
        WHERE x.${column} IN (${ids.map(() => '?').join(',')})
        ORDER BY t.id
    `).all(...ids);
    const map = {};
    for (const r of rows) {
        (map[r.id] ??= []).push(r.name);
    }
    return map;
}

module.exports = { normalizeTags, upsertTags, setPostTags, setTilTags, tagNamesFor };
