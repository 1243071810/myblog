// 【入口】启动服务：解析 JSON 请求体、挂载 /api 路由、统一 404 与错误处理。启动：npm run dev
const express = require('express');
const authRouter = require('./routes/auth');
const postsRouter = require('./routes/posts');

const app = express();
app.use(express.json());                 // 解析 JSON 请求体，否则 req.body 是 undefined

app.use('/api/auth', authRouter);
app.use('/api/posts', postsRouter);

app.use((req, res) => res.status(404).json({ message: '接口不存在' }));
app.use((err, req, res, next) => {       // 统一错误处理：4 个参数
    if (err.type === 'entity.parse.failed') {       // 请求体不是合法 JSON，是调用方的锅
        return res.status(400).json({ message: 'JSON 格式不对' });
    }
    console.error(err);
    res.status(500).json({ message: '服务器出错了' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`blog后端已启动：http://localhost:${PORT}`));
