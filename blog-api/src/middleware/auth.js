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

// 【中间件】站主白名单：只放行 OWNER_USERNAMES（.env，逗号分隔）里列出的账号。
// 合规用途：个人主体小程序允许登录互动（点赞/收藏），但只有站主能发文/管理内容。
// 未配置时一律拒绝（fail-closed），防止上线后漏配导致写权限全开。
function isOwner(user) {
    const list = (process.env.OWNER_USERNAMES || '').split(',').map((s) => s.trim()).filter(Boolean);
    return list.length > 0 && !!user && list.includes(user.username);
}

function ownerOnly(req, res, next) {
    if (isOwner(req.user)) return next();
    const configured = (process.env.OWNER_USERNAMES || '').split(',').map((s) => s.trim()).filter(Boolean).length > 0;
    return res.status(403).json({ message: configured ? '仅站主可发布内容' : '服务端未配置站主白名单（OWNER_USERNAMES）' });
}

module.exports = { auth, optionalAuth, ownerOnly, isOwner, JWT_SECRET };
