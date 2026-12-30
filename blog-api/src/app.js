// 【入口】启动服务：解析 JSON 请求体、挂载 /api 路由、统一 404 与错误处理。启动：npm run dev
// 载入 .env 必须在所有 require 之前：中间件在模块加载瞬间读 env（如 JWT_SECRET 的模块级 const），
// 顺序反了会拿到兜底值，生产密钥形同虚设。文件不存在就跳过——变量也可以由外部环境注入。
try { process.loadEnvFile(); } catch { /* 没有 .env 就用环境变量/默认值 */ }

const express = require('express');
const authRouter = require('./routes/auth');
const postsRouter = require('./routes/posts');
const tagsRouter = require('./routes/tags');
const tilsRouter = require('./routes/tils');
const seriesRouter = require('./routes/series');
const projectsRouter = require('./routes/projects');
const searchRouter = require('./routes/search');
const aiRouter = require('./routes/ai');
const profileRouter = require('./routes/profile');
const agentRouter = require('./routes/agent');
const qaRouter = require('./routes/qa');
const { startScheduler } = require('./agent/scheduler');

const app = express();
app.use(express.json({ limit: '2mb' }));    // 解析 JSON 请求体（默认 100KB 太小，长文会 413）

app.use('/api/auth', authRouter);
app.use('/api/posts', postsRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/til', tilsRouter);
app.use('/api/series', seriesRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/search', searchRouter);
app.use('/api/ai', aiRouter);
app.use('/api/profile', profileRouter);
app.use('/api/agent', agentRouter);
app.use('/api/qa', qaRouter);

app.get('/api/health', (req, res) => res.json({ ok: true })); // 探活：监控、部署验收用，不查库秒回

app.use((req, res) => res.status(404).json({ message: '接口不存在' }));
app.use((err, req, res, next) => {       // 统一错误处理：4 个参数
    if (err.type === 'entity.parse.failed') {       // 请求体不是合法 JSON，是调用方的锅
        return res.status(400).json({ message: 'JSON 格式不对' });
    }
    if (err.type === 'entity.too.large') {          // 正文超过 limit（2MB），给明确提示别丢 500
        return res.status(413).json({ message: '内容太大了，超过 2MB' });
    }
    console.error(err);
    res.status(500).json({ message: '服务器出错了' });
});

const PORT = process.env.PORT || 3000;
// 直接运行才监听端口/启动定时器；被测试 require 时只导出 app（测试自己决定监听与否）
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`blog后端已启动：http://localhost:${PORT}`);
        startScheduler(); // 定时只出选题卡，不自动写稿
    });
}
module.exports = app;
