// 【路由】AI 问答：POST /api/ai/ask  流式（SSE）回答 + 引用来源。
//
// RAG 流程（阶段④第一步：关键词打分版，向量检索留给进阶 A 换 PG 后升级）：
//   1) 把问题拆成索引词（英文单词 + 中文 2 字滑窗），对公开文章/TIL 全库打分取前 4 条
//   2) 把命中的正文塞进提示词当"资料"，要求模型只根据资料作答并标注 [n] 出处
//   3) 回答流式吐给前端；每条 SSE 消息一个 JSON：sources / token / done / error
//
// SSE 格式（前端 EventSource 或 fetch+ReadableStream 都能吃）：
//   data: {"type":"sources","sources":[{"n":1,"kind":"post","id":12,"title":"...","excerpt":"..."}]}
//   data: {"type":"token","text":"根据"}
//   data: {"type":"token","text":"资料"}
//   data: {"type":"done"}
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');
const { chat, chatStream, isMock, MODEL } = require('../llm');

const router = express.Router();

// —— 检索：问题 → 资料列表（最多 4 条，正文截断喂给模型，excerpt 给前端做引用卡片）——
//
// 为什么不用 /api/search 那套 FTS5：trigram 的 MATCH 是子串匹配，把整句问题当短语查
// 几乎什么都命中不了（"Express 异步错误怎么处理" 不是任何文章的连续子串）。
// 提问是自然语言，所以这里拆词打分：命中词越多分越高，标题命中加倍。

// 常见疑问词/虚词，进检索只添噪声，剔掉
const STOP = new Set(['什么', '怎么', '如何', '为什么', '这个', '那个', '一下', '可以', '是不是', '有没有', '的', '了', '在', '是', '和', '与', '或']);

// 从问题里抽检索词：英文/数字单词 + 中文连续串的 2 字滑窗
function extractTerms(q) {
    const terms = [];
    const lower = q.toLowerCase();
    for (const w of lower.match(/[a-z][a-z0-9.+-]{1,}/g) || []) terms.push(w);
    for (const run of q.match(/[一-鿿]+/g) || []) {
        if (run.length <= 2) {
            if (!STOP.has(run)) terms.push(run);
            continue;
        }
        for (let i = 0; i + 2 <= run.length; i++) terms.push(run.slice(i, i + 2));
    }
    return [...new Set(terms.filter((t) => !STOP.has(t)))];
}

// 在正文里找命中词最密集的 size 字窗口——别再无脑砍开头 1200 字，
// 答案在文章后半篇时，砍开头等于把答案扔了（答非所问的头号来源）
function bestWindow(body, terms, size = 1400) {
    if (!body || body.length <= size) return body || '';
    let best = body.slice(0, size);
    let bestScore = -1;
    for (let i = 0; i + size <= body.length; i += 300) {
        const win = body.slice(i, i + size).toLowerCase();
        let s = 0;
        for (const t of terms) if (win.includes(t)) s += 1;
        if (s > bestScore) {
            bestScore = s;
            best = body.slice(i, i + size);
        }
    }
    return best;
}

function retrieve(question, postId) {
    const terms = extractTerms(question);

    // 全库候选（公开文章 + 全部 TIL）。个人博客体量：几十条，直接全扫打分
    const posts = db.prepare(`
        SELECT 'post' AS kind, p.id, p.title, p.content AS body, p.summary, p.created_at
        FROM posts p WHERE p.status = 'published'
    `).all();
    const tils = db.prepare(`
        SELECT 'til' AS kind, x.id, x.title, x.content AS body, NULL AS summary, x.created_at
        FROM tils x
    `).all();
    const corpus = [...posts, ...tils];

    // 逐条打分：命中一个词 +1，命中标题再 +1（同一条词只算一次）
    const scored = corpus.map((doc) => {
        const title = doc.title.toLowerCase();
        const body = (doc.body || '').toLowerCase();
        let score = 0;
        for (const t of terms) {
            const inTitle = title.includes(t);
            const inBody = body.includes(t);
            if (inTitle || inBody) score += inTitle ? 2 : 1;
        }
        return { doc, score };
    });

    // 按分排序取前 4；0 分的丢掉（和问题无关）
    scored.sort((a, b) => b.score - a.score);
    const picked = scored.filter((s) => s.score > 0).slice(0, 4).map((s) => s.doc);

    // post_id 传了就把那篇的正文优先放进来（"读完可以问"场景：围绕当前文章问答）
    const focus = postId
        ? db.prepare(`
            SELECT 'post' AS kind, p.id, p.title, p.content AS body, p.summary, p.created_at
            FROM posts p WHERE p.id = ? AND p.status = 'published'
        `).get(postId)
        : null;

    const sources = [];
    if (focus) sources.push(focus);
    for (const doc of picked) {
        if (sources.length >= 4) break;
        if (sources.some((s) => s.kind === doc.kind && s.id === doc.id)) continue;   // 不和 focus 重复
        sources.push(doc);
    }
    return sources.map((s) => ({
        kind: s.kind,
        id: s.id,
        title: s.title,
        // 喂给模型的是"问题相关段落窗口"，不是文章开头——正文长时答案才不会被截掉
        body: postId && s.id === postId ? (s.body || '').slice(0, 2400) : bestWindow(s.body, terms),
        excerpt: (s.summary || s.body || '').replace(/\s+/g, ' ').slice(0, 160),
    }));
}

// 资料 + 问题 → 提示词。模型只许按资料回答、标注 [n]，资料不够就说不知道
function buildMessages(question, sources) {
    const context = sources
        .map((s, i) => `[${i + 1}] 《${s.title}》\n${s.body}`)
        .join('\n\n');

    const system = `你是这个技术博客站内的问答助手。回答要像**面试现场的口播答题**——求职者讲自己的理解，不是在写文档：
- 第一人称口语表达："我的理解是…""我项目里的做法是…"——像跟面试官聊，忌教科书腔、忌罗列定义
- 先直接给结论（一两句），再展开要点；资料里有实践/项目内容时，用"我项目里…"的口吻带一句实例，讲出"自己真用过"的感觉
- 只根据资料回答，不编造；引用标注编号，如 [1]、[2]
- 资料不足以回答时，直说"这块我了解不多"，可以补一句"我一般会怎么查/怎么做"，别硬编
- 长度控制在口播 30~60 秒（200 字上下）：要点在、细节不堆；技术名词保留英文`;

    const user = sources.length
        ? `资料：\n${context}\n\n问题：${question}`
        : `（站内没有检索到相关资料）\n\n问题：${question}`;

    return [
        { role: 'system', content: system },
        { role: 'user', content: user },
    ];
}

// GET /api/ai/context?q=&post_id=  → { sources, messages }
// BYOK 模式专用：只做 RAG 检索 + 提示词拼装，**不调模型、不碰任何 key**——
// 用户自己的 key 存在客户端，由浏览器/小程序直连模型服务商（CORS 已验证放行）。
router.get('/context', (req, res) => {
    const q = String(req.query.q ?? '').trim()
    if (!q) return res.status(400).json({ message: '问题不能为空' })
    const sources = retrieve(q, req.query.post_id ? Number(req.query.post_id) : undefined)
    res.json({
        sources: sources.map((s, i) => ({
            n: i + 1,
            kind: s.kind,
            id: s.id,
            title: s.title,
            excerpt: s.excerpt,
        })),
        messages: buildMessages(q, sources),
    })
})

// 流式问答  POST /api/ai/ask  { question: string, post_id?: number }
// 需登录（产品决策：AI 问答是登录功能，未登录一律 401——大模型调用要花钱，不对匿名开放）
router.post('/ask', auth, async (req, res) => {
    const { question, post_id } = req.body || {};
    if (!question || !String(question).trim()) {
        return res.status(400).json({ message: '问题不能为空' });
    }
    if (String(question).length > 500) {
        return res.status(400).json({ message: '问题最多 500 字' });
    }

    const sources = retrieve(String(question), post_id ? Number(post_id) : undefined);

    // SSE 响应头：text/event-stream + 禁缓冲
    res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',   // 万一前面挂了 nginx，别让它缓冲住流
    });
    const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

    // 先把引用来源发出去，前端立刻渲染来源卡片（不用等回答）
    send({
        type: 'sources',
        mock: isMock(),
        model: MODEL(),
        sources: sources.map((s, i) => ({
            n: i + 1,
            kind: s.kind,
            id: s.id,
            title: s.title,
            excerpt: s.excerpt,
        })),
    });

    // 客户端中途关页面 → abort 上游大模型请求，别白烧 token。
    // 注意是 res 的 close + writableEnded 判断：req 的 'close' 在请求体读完时就会触发，
    // 拿它当"客户端断开"会把刚发出去的模型请求误杀（真实模型 0 token 就断，mock 看不出来）
    const ctrl = new AbortController();
    res.on('close', () => {
        if (!res.writableEnded) ctrl.abort();
    });

    try {
        for await (const text of chatStream(buildMessages(String(question), sources), ctrl.signal)) {
            send({ type: 'token', text });
        }
        send({ type: 'done' });
    } catch (err) {
        // abort 是正常断开，不算错误
        if (err?.name !== 'AbortError') {
            send({ type: 'error', message: err instanceof Error ? err.message : '回答失败' });
        }
    }
    res.end();
});

// 文章尾"读完可以问"的预设问题：**根据这篇文章内容生成** 3 个读者可能问的问题。
// GET /api/ai/suggest?post_id=N[&force=1][&cached=1]  → { questions: ['...', '...', '...'] }
// 需登录（和问答同一道门）。出题结果**按篇存库**（posts.ai_questions）：
//   首次出题后入库，之后再来秒回（零 token）；文章一改即作废（见 posts.js PUT）；
//   force=1（前端「换一批」）强制重新生成并覆盖。生成失败返回空数组，不兜底废话问题。
//   cached=1 只读缓存绝不生成——没配 key 的用户只给看烧过的题，不给烧新的。
router.get('/suggest', auth, async (req, res) => {
    const post = db.prepare(`
        SELECT id, title, summary, content, ai_questions FROM posts
        WHERE id = ? AND status = 'published'
    `).get(req.query.post_id);
    if (!post) return res.status(404).json({ message: '文章不存在' });

    // 库里有且不是「换一批」→ 直接回缓存，一次模型都不调
    const force = req.query.force === '1';
    const cachedOnly = req.query.cached === '1';
    if (!force && post.ai_questions) {
        try {
            return res.json({ questions: JSON.parse(post.ai_questions), cached: true });
        } catch { /* 缓存坏了就当没有，重新生成 */ }
    }
    // cached=1：没缓存也不生成（不烧 token）
    if (cachedOnly) return res.json({ questions: [], cached: true });

    if (isMock()) return res.json({ questions: [] });   // 没配 key：不硬凑问题

    try {
        const answer = await chat([
            {
                role: 'system',
                content: [
                    '你是博客站主的助手。根据下面的文章，生成 3 个读者读完后可能会问的技术问题。',
                    '要求：',
                    '- 针对文章里出现的具体技术点（API、方法、工具、参数、踩坑点），让懂行的人一看就知道出自这篇',
                    '- 禁止「这篇文章讲了什么」「核心观点有哪些」「举个例子」这类放哪都对的问题',
                    '- 每个问题不超过 20 字',
                    '- 只输出 JSON 字符串数组，如 ["问题一","问题二","问题三"]，不要任何解释',
                ].join('\n'),
            },
            {
                role: 'user',
                content: `标题：${post.title}\n\n摘要：${post.summary || '（无）'}\n\n正文：\n${post.content.slice(0, 3000)}`,
            },
        ], AbortSignal.timeout(20000));   // 20 秒出不了题就放弃，别让前端一直转圈

        const questions = parseQuestions(answer).slice(0, 3);
        // 生成成功才入库（空结果不缓存，留给下次重试）
        if (questions.length > 0) {
            db.prepare('UPDATE posts SET ai_questions = ? WHERE id = ?').run(JSON.stringify(questions), post.id);
        }
        res.json({ questions });
    } catch (err) {
        console.error('生成预设问题失败：', err.message);
        res.json({ questions: [], error: '生成失败，请重试' });
    }
});

// 解析模型输出：先按 JSON 数组抠，抠不出再抽引号短句（模型偶尔不听话）
function parseQuestions(answer) {
    const match = answer.match(/\[[\s\S]*\]/);
    if (match) {
        try {
            const arr = JSON.parse(match[0]);
            if (Array.isArray(arr)) return arr.map((q) => String(q).trim()).filter(Boolean);
        } catch { /* 落到宽松抽取 */ }
    }
    const quoted = answer.match(/[「"']([^「"'\n]{4,40})[」"']/g) || [];
    return quoted.map((s) => s.slice(1, -1).trim()).filter(Boolean);
}

module.exports = router;
