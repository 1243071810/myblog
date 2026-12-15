// 【路由】个人资料（按用户隔离）：GET /api/profile 读自己 / PUT /api/profile 改自己（都需登录）。
// user_profiles 一行一用户——各改各的，互不覆盖；name 不在这里存，用 users.username（改名走 /api/auth/me）。
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

const DEFAULTS = {
    role: '前端开发 × AI · 4 年经验',
    intro: '一个前端工程师的 AI 工程笔记。前端 / AI 应用 / 全栈实战 —— React、TypeScript、大模型与 Agent，只写自己真正跑通过的东西。',
    bio: '4 年前端开发，从 Vue 到 React，正在把 AI 能力做进真实产品。用文字对抗遗忘，偶尔给开源项目提 PR。',
    // Hero 终端打字机里那个 me 对象（name 用用户名，接口回填）
    whoami: { role: 'Front-end × AI', stack: ['React', 'TypeScript', 'LLM'], years: 4, line1: 'Build the Stack.', line2: 'Ship with AI.' },
    // 名片联系方式（空串 = 前端不显示该项）
    contacts: { email: '', github: '', rss: '' },
};

function load(userId) {
    const row = db.prepare('SELECT data FROM user_profiles WHERE user_id = ?').get(userId);
    let saved = {};
    if (row) {
        try { saved = JSON.parse(row.data); } catch { /* 坏数据就当没存过 */ }
    }
    return {
        ...DEFAULTS,
        ...saved,
        whoami: { ...DEFAULTS.whoami, ...(saved.whoami || {}) },
        contacts: { ...DEFAULTS.contacts, ...(saved.contacts || {}) },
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
