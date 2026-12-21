// 【路由】个人资料（按用户隔离）：GET /api/profile 读自己 / PUT /api/profile 改自己（都需登录）。
// user_profiles 一行一用户——各改各的，互不覆盖；name 不在这里存，用 users.username（改名走 /api/auth/me）。
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 新用户没存过资料 = 各字段为空（不垫演示默认值——注册完就该是空的）。
// 展示端（Hero/侧栏/关于）自己有 config/site.ts 默认值兜底，见 blog-web/src/hooks/use-site.ts。
const EMPTY = {
    role: '',
    intro: '',
    bio: '',
    whoami: { role: '', stack: [], years: 0, line1: '', line2: '' },
    contacts: { email: '', github: '', rss: '' },
};

function load(userId) {
    const row = db.prepare('SELECT data FROM user_profiles WHERE user_id = ?').get(userId);
    let saved = {};
    if (row) {
        try { saved = JSON.parse(row.data); } catch { /* 坏数据就当没存过 */ }
    }
    return {
        ...EMPTY,
        ...saved,
        whoami: { ...EMPTY.whoami, ...(saved.whoami || {}) },
        contacts: { ...EMPTY.contacts, ...(saved.contacts || {}) },
        // 有行 = 保存过 = 资料已完善（引导横幅收起）；没行 = 新用户/没填过
        filled: Boolean(row),
    };
}

function str(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : undefined;
}

// 读自己的资料（名字直接回填 username——前端不需要第二个名字源）
router.get('/', auth, (req, res) => {
    res.json({ ...load(req.user.id), name: req.user.username });
});

// 改自己的资料：各改各的，别人看不见也覆盖不到
router.put('/', auth, (req, res) => {
    const b = req.body || {};
    const cur = load(req.user.id);
    const next = { ...cur };

    const r = str(b.role, 40); if (r !== undefined) next.role = r;
    const intro = str(b.intro, 200); if (intro !== undefined) next.intro = intro;
    const bio = str(b.bio, 200); if (bio !== undefined) next.bio = bio;

    if (b.whoami && typeof b.whoami === 'object') {
        const w = { ...next.whoami };
        const wr = str(b.whoami.role, 40); if (wr !== undefined) w.role = wr;
        const y = Number(b.whoami.years); if (Number.isFinite(y)) w.years = Math.max(0, Math.min(99, Math.round(y)));
        const l1 = str(b.whoami.line1, 60); if (l1 !== undefined) w.line1 = l1;
        const l2 = str(b.whoami.line2, 60); if (l2 !== undefined) w.line2 = l2;
        if (Array.isArray(b.whoami.stack)) {
            w.stack = b.whoami.stack.map((x) => String(x).trim().slice(0, 20)).filter(Boolean).slice(0, 8);
        }
        next.whoami = w;
    }

    if (b.contacts && typeof b.contacts === 'object') {
        const c = { ...next.contacts };
        const em = str(b.contacts.email, 60); if (em !== undefined) c.email = em;
        const gh = str(b.contacts.github, 120); if (gh !== undefined) c.github = gh;
        const rs = str(b.contacts.rss, 120); if (rs !== undefined) c.rss = rs;
        next.contacts = c;
    }

    const data = { ...next, filled: true };
    db.prepare('INSERT INTO user_profiles (user_id, data) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data')
        .run(req.user.id, JSON.stringify(data));
    res.json({ ...data, name: req.user.username });
});

module.exports = router;
