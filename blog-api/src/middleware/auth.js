const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function auth(req, res, next) {
    const header = req.headers.authorization || '';   // 格式：Bearer xxxxx
    const token = header.replace('Bearer ', '');
    if (!token) return res.status(401).json({ message: '请先登录' });

    try {
        req.user = jwt.verify(token, JWT_SECRET);       // 解出 { id, username }
        next();
    } catch {
        res.status(401).json({ message: '登录已过期，请重新登录' });
    }
}

module.exports = { auth, JWT_SECRET };
