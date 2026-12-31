// 【路由】账号接口：注册 / 登录（用户名密码）、微信一键登录（openid 静默换 JWT）、改名。
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimitModule = require('express-rate-limit');
const { db } = require('../db');
const { auth, isOwner, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// 登录限流：同一 IP 15 分钟最多 10 次尝试——防 API 慢速爆破（fail2ban 管不到这层）
const rateLimit = rateLimitModule.rateLimit || rateLimitModule;
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: '尝试太频繁，请 15 分钟后再试' },
});

// —— 微信登录的用户名：自动生成「轻快的雪松」式中文名，撞名重摇，实在不行加后缀 ——
const ADJ = ['轻快', '安静', '明亮', '悠然', '清澈', '灵动', '温暖', '飒爽', '和煦', '深邃', '从容', '明朗'];
const NOUN = ['雪松', '海浪', '晨雾', '星光', '青川', '白鹿', '流云', '岩泉', '麦田', '风铃', '灯塔', '远山'];

function genUsername() {
    for (let i = 0; i < 20; i++) {
        const name = ADJ[Math.floor(Math.random() * ADJ.length)] + '的' + NOUN[Math.floor(Math.random() * NOUN.length)];
        if (!db.prepare('SELECT id FROM users WHERE username = ?').get(name)) return name;
    }
    return 'wx_' + Date.now().toString(36); // 理论上到不了这里的兜底
}

function signToken(user) {
    return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
}

// 注册
router.post('/register', (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ message: '用户名和密码不能为空' });

    // 用户名唯一：先查后插。409 = "资源冲突"（用户名被占了）
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists) return res.status(409).json({ message: '用户名已存在' });

    // bcrypt 是单向加密：明文进、哈希出，无法反推。10 是"算几轮"，越慢越难暴力破解
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (username, password, has_password) VALUES (?, ?, 1)').run(username, hash);
    res.status(201).json({ id: Number(result.lastInsertRowid), username });
});

// 登录
router.post('/login', loginLimiter, (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ message: '用户名和密码不能为空' });
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    // compareSync(明文, 库里的哈希)：把明文现算一遍哈希再比对，不需要"解密"原密码
    // 用户不存在/密码错，统一返回同一个 401 提示——不告诉对方"用户名存不存在"，防撞库
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ message: '用户名或密码错误' });
    }
    // 登录成功签发 JWT：payload 里放 id/用户名（前端可解出用来显示），7 天过期
    res.json({ token: signToken(user), is_owner: isOwner(user) });
});

// 微信一键登录（静默，无授权弹窗）：POST /api/auth/wechat  { code }
// 流程：小程序 wx.login() 拿临时 code → 这里用 code 换 openid（微信官方 jscode2Session）→
// openid 映射本站账号（首次自动建号并起随机名）→ 签发我们自己的 JWT。后续鉴权完全复用现有体系。
router.post('/wechat', async (req, res) => {
    const { code } = req.body || {};
    if (!code) return res.status(400).json({ message: '缺少 code' });

    const appid = process.env.WECHAT_APPID || '';
    const secret = process.env.WECHAT_APPSECRET || '';
    if (!appid || !secret || secret === 'xxx') {
        return res.status(503).json({ message: '微信登录未配置（.env 缺 WECHAT_APPID / WECHAT_APPSECRET）' });
    }

    // code 换 openid：微信官方接口，appid+secret 只在服务端使用
    let data;
    try {
        const r = await fetch(`https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${encodeURIComponent(code)}&grant_type=authorization_code`);
        data = await r.json();
    } catch {
        return res.status(502).json({ message: '微信登录服务暂不可用' });
    }
    if (!data.openid) {
        return res.status(400).json({ message: data.errmsg || '微信登录失败' });
    }

    // 已有账号（按 openid 认人）→ 直接签发；没有 → 自动建号
    let user = db.prepare('SELECT * FROM users WHERE wechat_openid = ?').get(data.openid);
    let created = false;
    if (!user) {
        const username = genUsername();
        // 微信用户没有密码，写入随机哈希占位（永远走 openid 登录，密码登录对它无效）
        const hash = bcrypt.hashSync(data.openid + Date.now(), 10);
        const result = db.prepare('INSERT INTO users (username, password, wechat_openid, has_password) VALUES (?, ?, ?, 0)')
            .run(username, hash, data.openid);
        user = { id: Number(result.lastInsertRowid), username };
        created = true;
    }
    res.json({ token: signToken(user), id: user.id, username: user.username, created, is_owner: isOwner(user) });
});

// 改名：PUT /api/auth/me  { username }  （登录后，用户名唯一；成功返回新 token——JWT 里带用户名）
router.put('/me', auth, (req, res) => {
    const username = String(req.body?.username ?? '').trim();
    if (username.length < 2 || username.length > 20) {
        return res.status(400).json({ message: '用户名需 2~20 个字' });
    }
    const exists = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, req.user.id);
    if (exists) return res.status(409).json({ message: '用户名已被占用' });
    db.prepare('UPDATE users SET username = ? WHERE id = ?').run(username, req.user.id);
    res.json({ token: signToken({ id: req.user.id, username }), username, is_owner: isOwner({ id: req.user.id, username }) });
});

// 读当前账号：GET /api/auth/me  （登录后，给前端判断「首次设密」还是「改密要验旧」）
router.get('/me', auth, (req, res) => {
    const user = db.prepare('SELECT id, username, has_password FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ message: '用户不存在' });
    res.json({ id: user.id, username: user.username, has_password: !!user.has_password, is_owner: isOwner(user) });
});

// 设置/重置密码：PUT /api/auth/password  { password, oldPassword? }  （登录后）
// 微信登录的号本来没有密码（随机哈希占位），设完密码就能在网页端用「用户名 + 密码」登录；
// 已有真实密码的号改密必须带旧密码（token 被拿走也改不掉）。
router.put('/password', auth, (req, res) => {
    const password = String(req.body?.password ?? '');
    const oldPassword = String(req.body?.oldPassword ?? '');
    if (password.length < 6 || password.length > 50) {
        return res.status(400).json({ message: '密码需 6~50 个字符' });
    }
    const user = db.prepare('SELECT password, has_password FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ message: '用户不存在' });
    if (user.has_password) {
        if (!oldPassword) return res.status(400).json({ message: '请输入旧密码' });
        if (!bcrypt.compareSync(oldPassword, user.password)) {
            return res.status(401).json({ message: '旧密码不正确' });
        }
    }
    db.prepare('UPDATE users SET password = ?, has_password = 1 WHERE id = ?')
        .run(bcrypt.hashSync(password, 10), req.user.id);
    res.json({ message: user.has_password ? '密码已修改' : '密码已设置', has_password: true });
});

module.exports = router;
