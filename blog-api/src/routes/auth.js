// 【路由】账号接口：POST /api/auth/register（注册，用户名唯一）、POST /api/auth/login（登录，返回 JWT）。
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// 注册
router.post('/register', (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ message: '用户名和密码不能为空' });

    // 用户名唯一：先查后插。409 = "资源冲突"（用户名被占了）
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists) return res.status(409).json({ message: '用户名已存在' });

    // bcrypt 是单向加密：明文进、哈希出，无法反推。10 是"算几轮"，越慢越难暴力破解
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hash);
    res.status(201).json({ id: Number(result.lastInsertRowid), username });
});

// 登录
router.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ message: '用户名和密码不能为空' });
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    // compareSync(明文, 库里的哈希)：把明文现算一遍哈希再比对，不需要"解密"原密码
    // 用户不存在/密码错，统一返回同一个 401 提示——不告诉对方"用户名存不存在"，防撞库
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ message: '用户名或密码错误' });
    }
    // 登录成功签发 JWT：payload 里放 id/用户名（前端可解出用来显示），7 天过期
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
});

module.exports = router;
