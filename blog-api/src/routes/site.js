// 【路由】站主资料（C 方案）：GET /api/site 公开读 / PUT /api/site 登录后改。
// 单行 JSON 存 site_settings，代码里的 DEFAULTS 是兜底默认（没存过/缺字段都拿它补）。
// 小程序设置页编辑这份数据，web 端渲染（Hero whoami / 名片 / 联系方式）从这里取。
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

const DEFAULTS = {
    name: 'xxx',
    avatar: 'Z',
    role: '前端开发 × AI · 4 年经验',
    intro: '一个前端工程师的 AI 工程笔记。前端 / AI 应用 / 全栈实战 —— React、TypeScript、大模型与 Agent，只写自己真正跑通过的东西。',
    bio: '4 年前端开发，从 Vue 到 React，正在把 AI 能力做进真实产品。用文字对抗遗忘，偶尔给开源项目提 PR。',
    // Hero 终端打字机里那个 me 对象（name 跟着顶层 name 走）
    whoami: { role: 'Front-end × AI', stack: ['React', 'TypeScript', 'LLM'], years: 4, line1: 'Build the Stack.', line2: 'Ship with AI.' },
    // 名片底部联系方式（空串 = 前端不显示该项）
    contacts: { email: '', github: '', rss: '' },
    // 保存过一次就置 true——「完善资料」引导横幅看它（没保存过 = 资料未完善）
    filled: false,
};

function load() {
    const row = db.prepare('SELECT data FROM site_settings WHERE id = 1').get();
    let saved = {};
    if (row) {
        try { saved = JSON.parse(row.data); } catch { /* 坏数据就当没存过 */ }
    }
    return {
        ...DEFAULTS,
        ...saved,
        whoami: { ...DEFAULTS.whoami, ...(saved.whoami || {}) },
        contacts: { ...DEFAULTS.contacts, ...(saved.contacts || {}) },
    };
}

function str(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : undefined;
}

// 公开读：谁都能看到站主资料（渲染站点用）
router.get('/', (req, res) => {
    res.json(load());
});

// 登录后改：个人站先不做角色细分——登录即可编辑，要收紧再加 owner 判断
router.put('/', auth, (req, res) => {
    const b = req.body || {};
    const cur = load();
    const next = { ...cur };

    const s = str(b.name, 20); if (s !== undefined) next.name = s;
    const av = str(b.avatar, 2); if (av !== undefined) next.avatar = av;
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

    db.prepare('INSERT INTO site_settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data')
        .run(JSON.stringify({ ...next, filled: true })); // 保存过 = 资料已完善，引导横幅收起
    res.json({ ...next, filled: true });
});

module.exports = router;
