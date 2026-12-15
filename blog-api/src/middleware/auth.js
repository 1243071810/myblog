// 【中间件】JWT 校验：从 Authorization: Bearer <token> 解出用户挂到 req.user，失败返回 401。
// 用法：router.post('/', auth, handler) —— 请求先过 auth，通过了才进 handler，
//        handler 里直接用 req.user（{id, username}），不用再解析 token。
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function auth(req, res, next) {
    const header = req.headers.authorization || '';   // 格式：Bearer xxxxx
    const token = header.replace('Bearer ', '');
    if (!token) return res.status(401).json({ message: '请先登录' });

    try {
        // verify 干三件事：验签名（票没被涂改）→ 验有效期（exp）→ 解出 payload
        // 任何一步失败都抛异常，落进 catch
        req.user = jwt.verify(token, JWT_SECRET);
        next();   // 放行给下一个中间件/路由处理函数
    } catch {
        res.status(401).json({ message: '登录已过期，请重新登录' });
    }
}

// 可选登录：有 token 就解出 req.user，没有/过期就当游客继续——公开列表的「我的」筛选用
function optionalAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.replace('Bearer ', '');
    if (token) {
        try { req.user = jwt.verify(token, JWT_SECRET); } catch { /* 过期就当没登录 */ }
    }
    next();
}

module.exports = { auth, optionalAuth, JWT_SECRET };
