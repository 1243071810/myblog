// 【阶段⑥】选题卡：先出便宜候选，人 pick 之后才跑贵的调研写作（对应 interrupt 人工审批）。
// 卡片最小字段：title / angle / audience / keywords / why_now / status / score
// 拒过的 title 不再入池（简单口味记忆）；pick 写回 run_id，和 posts.agent_run_id 串起来。
const { randomUUID } = require('node:crypto');
const { db } = require('../db');
const { lessonProgress, getGoalSkills } = require('./growth');
const { markNodeDone } = require('./checkpoint');
const { chat, isMock } = require('../llm');

// 和 pipeline 共用的 mock 选题池（下一步再换成数据驱动 + LLM 成卡）
const TOPIC_POOL = [
    {
        title: '把长任务拆成可恢复的节点：状态机式异步流程',
        angle: '从「一条大 promise」改成「图 + 状态 + 幂等键」',
        audience: '写过后端异步任务、被「跑到一半失败」坑过的人',
        keywords: ['状态机', '幂等', '异步'],
        why_now: '个人博客正在做 Agent 流水线，正好拿真实场景练手',
        domain: '后端 / 工程化',
        scenarios: '导出大报表、批量发货、定时备份、视频转码这类「跑很久」的任务',
        payoff: '任务能中断恢复，不重复扣费、不写重稿',
        takes: '约 8 分钟 · 有一段 Node/SQL 概念即可',
    },
    {
        title: '草稿为什么必须人工发布：自动写的文，人要负什么责',
        angle: '不是「AI 写得不好」，是「责任链在谁」',
        audience: '想用 AI 量产内容、又怕翻车的独立作者',
        keywords: ['审核', '责任', '草稿'],
        why_now: '内容生产线一开，第一个要定的就是边界',
        domain: 'AI 内容 / 产品',
        scenarios: 'AI 写周报/公众号/客服回复、自动出文档、简历改写——凡是要发出去的字',
        payoff: '一套可抄的「草稿 → 人审 → 发布」边界，少背一次锅',
        takes: '约 5 分钟 · 写过内容或管过 AI 产出即可',
    },
    {
        title: '指标埋点为什么第一天就要落表：后补没有基线',
        angle: '没有基线的改进都是感觉',
        audience: '做过性能优化/写作复盘却拿不出对比数据的人',
        keywords: ['埋点', '基线', '复盘'],
        why_now: '阶段⑥开工顺序里被标了「必做」',
        domain: '工程效能 / 复盘',
        scenarios: '页面变慢、接口优化、写作产量、减肥记体重——凡是想说「比以前好」的',
        payoff: '知道第一天该记哪几个数，优化能说出「快了多少」',
        takes: '约 6 分钟 · 有 SQL/表格经验即可',
    },
    {
        title: 'SQLite 写锁和「多库拆开」：个人项目够用的取舍',
        angle: '不是上 Redis 才叫工程化',
        audience: '单机跑博客、被 database is locked 折磨过的人',
        keywords: ['SQLite', '写锁', '架构'],
        why_now: 'Agent checkpointer 必须和业务库分开，踩过才写得出',
        domain: '架构 / 存储',
        scenarios: '个人博客、小工具、桌面软件的本地库、小程序后端——单机够用的场景',
        payoff: '少被锁死；知道何时拆库、何时一台机就够',
        takes: '约 7 分钟 · 用过 SQLite/MySQL 即可',
    },
];

// 极简打分：和已点题重叠扣分，关键词新鲜度占位（下一步接覆盖度/表现数据）
function scoreCard(topic) {
    const titles = db.prepare("SELECT title FROM agent_topics WHERE status IN ('pending','picked')").all().map((r) => r.title);
    const dup = titles.includes(topic.title) ? -10 : 0;
    return 50 + dup + topic.keywords.length * 2;
}

function toRow(t, score) {
    return {
        title: t.title,
        angle: t.angle,
        audience: t.audience,
        keywords: JSON.stringify(t.keywords || []),
        why_now: t.why_now,
        domain: t.domain ?? null,
        payoff: t.payoff ?? null,
        takes: t.takes ?? null,
        score,
    };
}

function fromRow(r) {
    let keywords = [];
    try { keywords = JSON.parse(r.keywords || '[]'); } catch { keywords = []; }
    return {
        id: r.id,
        title: r.title,
        angle: r.angle,
        audience: r.audience,
        keywords,
        why_now: r.why_now,
        domain: r.domain ?? '',
        scenarios: r.scenarios ?? '',
        payoff: r.payoff ?? '',
        takes: r.takes ?? '',
        status: r.status,
        score: r.score,
        run_id: r.run_id,
        created_at: r.created_at,
        decided_at: r.decided_at,
    };
}

/** 出 n 张候选卡（跳过 pending/picked/rejected 里已有的 title） */
function generateTopics(n = 3) {
    const existing = new Set(
        db.prepare('SELECT title FROM agent_topics').all().map((r) => r.title),
    );
    const picked = [];
    for (const t of TOPIC_POOL) {
        if (picked.length >= n) break;
        if (existing.has(t.title)) continue;
        const score = scoreCard(t);
        const info = db.prepare(`
            INSERT INTO agent_topics (title, angle, audience, keywords, why_now, domain, scenarios, payoff, takes, score)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(t.title, t.angle, t.audience, JSON.stringify(t.keywords), t.why_now, t.domain, t.scenarios ?? null, t.payoff, t.takes, score);
        picked.push({
            id: Number(info.lastInsertRowid),
            ...t,
            score,
            status: 'pending',
        });
    }
    return picked;
}

function insertCards(list, n) {
    const existing = new Set(
        db.prepare('SELECT title FROM agent_topics').all().map((r) => r.title),
    );
    const saved = [];
    for (const t of list) {
        if (saved.length >= n) break;
        if (!t?.title || existing.has(t.title)) continue;
        const keywords = Array.isArray(t.keywords) ? t.keywords.slice(0, 4).map(String) : [];
        // scenarios 允许数组：拼成「甲；乙；丙」，卡片上好读
        const scenariosRaw = Array.isArray(t.scenarios) ? t.scenarios.join('；') : t.scenarios ?? '';
        const score = scoreCard({ ...t, keywords });
        const info = db.prepare(`
            INSERT INTO agent_topics (title, angle, audience, keywords, why_now, domain, scenarios, payoff, takes, score)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            String(t.title).slice(0, 80),
            String(t.angle ?? '').slice(0, 160),
            String(t.audience ?? '').slice(0, 80),
            JSON.stringify(keywords),
            String(t.why_now ?? '').slice(0, 120),
            String(t.domain ?? '').slice(0, 40),
            String(scenariosRaw).slice(0, 200),
            String(t.payoff ?? '').slice(0, 160),
            String(t.takes ?? '').slice(0, 40),
            score,
        );
        saved.push({
            id: Number(info.lastInsertRowid),
            title: t.title,
            angle: t.angle,
            audience: t.audience,
            keywords,
            why_now: t.why_now,
            domain: t.domain,
            scenarios: t.scenarios,
            payoff: t.payoff,
            takes: t.takes,
            score,
            status: 'pending',
        });
    }
    return saved;
}

/**
 * 个人资料 + 写过的主题 → 选题画像（职业主航道优先，留 1~2 题放飞）。
 */
function authorContext(userId) {
    let profile = null;
    try {
        const row = db.prepare('SELECT data FROM user_profiles WHERE user_id = ?').get(userId);
        if (row) profile = JSON.parse(row.data);
    } catch { profile = null; }

    const who = profile?.whoami || {};
    const tags = db.prepare(`
        SELECT t.name, COUNT(*) AS c
        FROM post_tags pt
        JOIN tags t ON t.id = pt.tag_id
        JOIN posts p ON p.id = pt.post_id
        WHERE p.author_id = ?
        GROUP BY t.name ORDER BY c DESC LIMIT 10
    `).all(userId).map((r) => r.name);

    return {
        role: profile?.role || who.role || '',
        bio: profile?.bio || profile?.intro || '',
        stack: (who.stack || []).join(' / '),
        years: who.years ?? '',
        tags,
    };
}

function authorHintFrom(userId) {
    const a = authorContext(userId);
    // 课程进度：学到一半 / 待补课节 → 出题贴真实进度
    const courseLines = [];
    try {
        for (const g of getGoalSkills().slice(0, 6)) {
            const lp = lessonProgress(g.skill_id);
            if (!lp || lp.total === 0) continue;
            if (lp.weak_titles.length === 0) {
                courseLines.push(`已学完：${g.name}（${lp.done}/${lp.total}）——可出「把这个用到自己项目」的题`);
            } else {
                courseLines.push(
                    `正在学：${g.name}（${lp.done}/${lp.total}）待补「${lp.weak_titles[0]}」——可出把该课概念落到自己开发的题`,
                );
            }
        }
    } catch { /* 无课表不挡出题 */ }

    return [
        a.role && `职业定位：${a.role}`,
        a.stack && `技术栈/偏好标签（主航道，出题优先这些）：${a.stack}`,
        a.years !== '' && `经验年限：${a.years}`,
        a.bio && `个人简介：${a.bio}`,
        a.tags.length > 0 && `写过的话题（可延展、少重复）：${a.tags.join('、')}`,
        courseLines.length &&
            `课程进度（出题请贴这些，至少 1 张卡与「正在学」相关）：\n${courseLines.map((s) => `- ${s}`).join('\n')}`,
        '目标：帮博主自己涨本事、攒能讲的代表作（面试/工作用得上），不是追流量。',
    ].filter(Boolean).join('\n');
}

/**
 * 优先让 LLM 按博主处境出卡（烧 MiMo token）；没配 key / 解析失败 / 题太少
 * 时回退到本地 TOPIC_POOL（零成本），保证接口永远能出卡。
 * n=3 时约 2 题主航道 + 1 题拓展（见 prompt 比例）。
 */
async function generateTopicsAsync(n = 3, authorHint = '', userId = null) {
    const hint = authorHint || (userId ? authorHintFrom(userId) : '');
    if (!isMock()) {
        try {
            const prompt = `你是技术博客选题助手。为独立博主出 ${n} 个选题卡。

${hint || '背景：个人技术博客，读者是开发者。'}

出题优先级（必须遵守）：
1. 约 2/3 从「职业主航道」出：技术栈深化、短板补齐、能进简历/面试的代表作
2. 约 1/3 放飞：相邻领域/新鲜做法/个人效率，允许跳出来一次
3. 题目要具体可写，不要大而空（避免「浅谈 X」）
4. 每张卡必须能回答：写给谁、为什么现在写、读完能带走什么

每张卡 JSON 对象字段：
title（≤30字）, angle（切入点一句话）, audience（写给谁，具体）, keywords（2~4个词）,
why_now（为什么现在写，可结合博主处境）, domain（适用领域）,
scenarios（通俗场景：具体例子，不要抽象词）,
payoff（读完能得到什么：提效/避坑/能讲清楚的点）, takes（阅读成本，如 约 8 分钟）。
只要 JSON 数组，不要别的文字。主题避开：${Array.from(new Set(db.prepare('SELECT title FROM agent_topics').all().map((r) => r.title))).join('；') || '（无）'}`;
            const text = await chat([{ role: 'user', content: prompt }]);
            const m = text.match(/\[[\s\S]*\]/);
            const arr = m ? JSON.parse(m[0]) : JSON.parse(text);
            const cards = insertCards(Array.isArray(arr) ? arr : [], n);
            if (cards.length > 0) return { list: cards, source: 'llm' };
        } catch {
            /* 模型抽风就走模板 */
        }
    }
    return { list: generateTopics(n), source: isMock() ? 'pool-mock' : 'pool' };
}

function listTopics(status) {
    // 新出的排前面（id 大 = 新），同批内再按分；score 只作参考不抢序
    const rows = status
        ? db.prepare('SELECT * FROM agent_topics WHERE status = ? ORDER BY id DESC, score DESC').all(status)
        : db.prepare('SELECT * FROM agent_topics ORDER BY id DESC, score DESC').all();
    return rows.map(fromRow);
}

function getTopic(id) {
    const r = db.prepare('SELECT * FROM agent_topics WHERE id = ?').get(id);
    return r ? fromRow(r) : null;
}

/** 弃卡：记住不要了，下次 generate 不再出同题；可 revive 捞回 */
function rejectTopic(id) {
    const t = getTopic(id);
    if (!t) return null;
    if (t.status !== 'pending') return { ...t, changed: false };
    db.prepare("UPDATE agent_topics SET status = 'rejected', decided_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    return { ...getTopic(id), changed: true };
}

/** 题库回收：弃掉的/已选完的，重新入列 pending（省一次 LLM） */
function reviveTopic(id) {
    const t = getTopic(id);
    if (!t) return null;
    if (t.status === 'pending') return { ...t, changed: false };
    if (t.status === 'picked') return { ...t, changed: false, blocked: '已选中写稿，不能重复入列' };
    db.prepare("UPDATE agent_topics SET status = 'pending', decided_at = NULL WHERE id = ?").run(id);
    return { ...getTopic(id), changed: true };
}

/** 选卡：pending → picked，并绑定 run_id（真正写稿由 pipeline 负责） */
function pickTopic(id, runId) {
    const t = getTopic(id);
    if (!t) return null;
    if (t.status === 'picked') return { topic: t, already: true, run_id: t.run_id };
    if (t.status !== 'pending') return { topic: t, blocked: t.status };
    const run_id = runId || randomUUID();
    db.prepare("UPDATE agent_topics SET status = 'picked', run_id = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(run_id, id);
    return { topic: getTopic(id), run_id, already: false };
}

module.exports = {
    TOPIC_POOL,
    generateTopics,
    generateTopicsAsync,
    authorHintFrom,
    listTopics,
    getTopic,
    rejectTopic,
    reviveTopic,
    pickTopic,
    fromRow,
};
