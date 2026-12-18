// 【阶段⑥】内容生产线最小闭环：LangGraph.js 五节点（选题→调研→大纲→写作→入库）。
// 本步全部 mock（不联网、不烧 token），先把「可跑 + run_id 幂等 + 指标落表」立住；
// 下一步再把 research 换成真实搜索。
// 幂等：interrupt/resume 会让节点函数重跑，写草稿前按 run_id 查 posts.agent_run_id，有则跳过。
const { StateGraph, Annotation, START, END } = require('@langchain/langgraph');
const { randomUUID } = require('node:crypto');
const { db } = require('../db');
const { webSearch, providerName } = require('./search');
const { markNodeDone, loadThread, clearThread } = require('./checkpoint');
const { chat, isMock } = require('../llm');

const NODE_ORDER = ['select_topic', 'research', 'build_outline', 'write_draft', 'save_draft'];

// 每个字段都是「节点写增量、reducer 取后写覆盖」——节点别整个 state 重写别人的字段
const RunState = Annotation.Root({
    run_id: Annotation({ reducer: (a, b) => b ?? a, default: () => '' }),
    author_id: Annotation({ reducer: (a, b) => b ?? a, default: () => 0 }),
    topic: Annotation({ reducer: (a, b) => b ?? a, default: () => null }),
    notes: Annotation({ reducer: (a, b) => b ?? a, default: () => [] }),
    outline: Annotation({ reducer: (a, b) => b ?? a, default: () => [] }),
    draft: Annotation({ reducer: (a, b) => b ?? a, default: () => null }),
    post_id: Annotation({ reducer: (a, b) => b ?? a, default: () => null }),
    skipped: Annotation({ reducer: (a, b) => b ?? a, default: () => false }),
});

function recordMetric(runId, metric, value, detail) {
    db.prepare('INSERT INTO agent_metrics (run_id, metric, value, detail) VALUES (?, ?, ?, ?)')
        .run(runId, metric, value, detail ? String(detail) : null);
}

// —— mock 选题：从固定池里按已有文章数错开，保证「能跑」而不是「跑得好」 ——
const TOPIC_POOL = [
    {
        title: '把长任务拆成可恢复的节点：状态机式异步流程',
        angle: '从「一条大 promise」改成「图 + 状态 + 幂等键」',
        audience: '写过后端异步任务、被「跑到一半失败」坑过的人',
        keywords: ['状态机', '幂等', '异步'],
        why_now: '个人博客正在做 Agent 流水线，正好拿真实场景练手',
    },
    {
        title: '草稿为什么必须人工发布：自动写的文，人要负什么责',
        angle: '不是「AI 写得不好」，是「责任链在谁」',
        audience: '想用 AI 量产内容、又怕翻车的独立作者',
        keywords: ['审核', '责任', '草稿'],
        why_now: '内容生产线一开，第一个要定的就是边界',
    },
    {
        title: '指标埋点为什么第一天就要落表：后补没有基线',
        angle: '没有基线的改进都是感觉',
        audience: '做过性能优化/写作复盘却拿不出对比数据的人',
        keywords: ['埋点', '基线', '复盘'],
        why_now: '阶段⑥开工顺序里被标了「必做」',
    },
];

async function selectTopic(state) {
    const n = db.prepare("SELECT COUNT(*) AS c FROM posts WHERE agent_run_id IS NOT NULL").get().c;
    const base = TOPIC_POOL[n % TOPIC_POOL.length];
    // mock 池只有 3 题会轮换重复，标题带短 run 标记，草稿箱里能分清是哪一次跑的
    const tag = state.run_id.slice(0, 8);
    const topic = {
        ...base,
        title: `${base.title} · ${tag}`,
        // 调研查询词用「干净题面」，别带 run 标记——否则 search_cache 同题命不中
        queries: [base.title, ...base.keywords],
    };
    recordMetric(state.run_id, 'select_topic', 1, topic.title);
    return { topic };
}

async function research(state) {
    // 联网调研（缓存/mock/真 API 由 search.js 决定）：对选题关键词逐个搜，汇成带出处的 notes
    const t0 = Date.now();
    const queries = state.topic.queries?.length
        ? state.topic.queries
        : [state.topic.title, ...state.topic.keywords];
    const notes = [];
    let cacheHits = 0;

    for (const q of queries) {
        try {
            const { results, cached, provider } = await webSearch(q);
            if (cached) cacheHits += 1;
            for (const r of results.slice(0, 2)) {
                notes.push({ query: q, source: r.url, claim: r.snippet || r.title, title: r.title, provider });
            }
        } catch (e) {
            // 搜挂了不能拖死整条流水线：记指标，继续下一词
            recordMetric(state.run_id, 'search_error', 1, `${q}: ${e.message}`);
        }
    }

    recordMetric(state.run_id, 'research_ms', Date.now() - t0, `provider=${providerName()} queries=${queries.length}`);
    recordMetric(state.run_id, 'citation_count', notes.length);
    recordMetric(state.run_id, 'search_cache_hits', cacheHits);
    return { notes };
}

async function outline(state) {
    const t0 = Date.now();
    let outline = [
        '一句话说清问题',
        '为什么常见做法会翻车',
        '一套可抄的拆法',
        '什么时候不该用',
    ];
    if (!isMock()) {
        try {
            const text = await chat([{
                role: 'user',
                content: `为技术短文列大纲。标题：${state.topic.title}
切入点：${state.topic.angle}
只要 3~4 个二级标题，短句，不要序号前缀，不要解释。
JSON 数组返回，例如 ["问题","常见坑","怎么改","别这么用"]`,
            }]);
            const m = text.match(/\[[\s\S]*\]/);
            const arr = m ? JSON.parse(m[0]) : [];
            if (Array.isArray(arr) && arr.length >= 2) {
                outline = arr.map(String).map((s) => s.replace(/^\d+[.、]\s*/, '')).slice(0, 5);
            }
        } catch { /* 用默认大纲 */ }
    }
    recordMetric(state.run_id, 'outline_sections', outline.length);
    return { outline };
}

// 言简意赅 + 容易上手：短句、能照着做、去水词。资料不够就明说，不瞎编。
const WRITE_RULES = `写作要求（必须遵守）：
- 中文技术短文：上半篇好读易上手，下半篇固定四块（能用、能讲）
- **读者是赶时间的开发者**：少讲「为什么重要」，多给「现在就能做」
- 言简意赅：删水词；术语半句带过；不确定写「待核实」，禁止编造
- 上半篇 Markdown：
  1) 开头一句引用（本文解决什么）
  2) 「## 先做这 3 步」——编号步骤，含命令/代码
  3) 一节「坑」+「什么时候别用」
  4) 「## 参考」
- **下半篇四块（必须，顺序固定）**：
  「## 核心结论」3 条以内，一句话一条，读完该记住什么
  「## 可迁移的概念」1~2 个：\`**名字**\` + 一句定义 + 「何时用 / 何时别用」；落点写「你日常开发/你的项目」通用场景，**不要绑死某个具体仓库**
  「## 怎么落到你的开发里」按画像写「带得走」的行动，禁止写死某个仓库路径，固定三条：
    · 场景：你日常里的某某类问题（如 导出/批处理/定时任务/接口重复提交）
      动作：具体可做的一步（尽量可抄）
      验收：什么现象算做到
    · 练手：在自己的 side project / 本职项目里挑一处改造
    · 面试：能举自己项目里的例子（不是复述本文）
  「## 面试卡」1~2 张：Q + 一句话答 + 项目例子（用本文场景）+ 常见追问
  「## 自测」2~3 个问句，合上页能不能答
- 语气像同事带你做一遍，不要教科书腔`;

async function writeDraft(state) {
    const t0 = Date.now();
    const { run_id, topic, notes, outline } = state;
    const citations = notes.slice(0, 6).map((n, i) => `- [${i + 1}] [${n.title || n.source}](${n.source})：${n.claim}`);
    let body = '';
    let usedLlm = false;

    if (!isMock()) {
        try {
            const noteBlock = notes.slice(0, 8)
                .map((n, i) => `[${i + 1}] ${n.title || n.source}\n${n.claim}\n来源 ${n.source}`)
                .join('\n\n');
            const text = await chat([{
                role: 'user',
                content: `请写一篇技术短文草稿，让读者能立刻上手。

标题：${topic.title}
切入点：${topic.angle}
读者：${topic.audience}

大纲（可微调，但保持短）：
${outline.map((s, i) => `${i + 1}. ${s}`).join('\n')}

调研笔记（引用要点，别整段抄）：
${noteBlock || '（无笔记，按通用经验写，并在文末说明）'}

${WRITE_RULES}

直接输出 Markdown 正文，不要包在 JSON 里，不要额外说明。`,
            }]);
            // 只取正文：防止模型又包一层说明
            body = text.trim().replace(/^```(?:markdown|md)?\n?/i, '').replace(/\n?```$/, '').trim();
            if (body.length >= 120) {
                usedLlm = true;
                // 文末补「参考」与 run 标记（模型可能已写参考，就不再重复）
                if (!/^##\s*参考/m.test(body)) {
                    body += `\n\n## 参考\n${citations.join('\n') || '- （无外部来源）'}`;
                }
                body += `\n\n---\nrun: ${run_id}`;
            }
        } catch { /* 回退模板 */ }
    }

    if (!usedLlm) {
        body = [
            `> ${topic.angle}`,
            '',
            `写给：${topic.audience}。为什么现在写：${topic.why_now}`,
            '',
            ...outline.map((sec, i) => {
                const note = notes[i] || notes[i % Math.max(notes.length, 1)];
                const claim = note?.claim || '（本节点待补调研笔记）';
                const src = note ? `（来源：${note.source}）` : '';
                return `## ${i + 1}. ${sec}\n\n${claim}${src}\n`;
            }),
            '',
            '## 参考',
            ...(citations.length ? citations : ['- （无外部来源，本轮调研为空）']),
            '',
            '---',
            `keywords: ${topic.keywords.join(' / ')}`,
            `run: ${run_id}`,
        ].join('\n');
    }

    const draft = {
        title: topic.title,
        content: body,
        summary: topic.angle,
        category: 'engineering',
        tags: topic.keywords.slice(0, 3),
    };
    recordMetric(state.run_id, 'write_ms', Date.now() - t0, `chars=${body.length} notes=${notes.length} llm=${usedLlm ? 1 : 0}`);
    recordMetric(state.run_id, 'draft_chars', body.length);
    recordMetric(state.run_id, 'write_llm', usedLlm ? 1 : 0);
    return { draft };
}

async function saveDraft(state) {
    const { run_id, author_id, draft, topic } = state;
    // 幂等：同一 run 已经写过稿就跳过（resume/重跑不产生第二篇）
    const exists = db.prepare('SELECT id, title FROM posts WHERE agent_run_id = ?').get(run_id);
    if (exists) {
        recordMetric(run_id, 'save_draft', 0, `skipped exists post_id=${exists.id}`);
        return { post_id: exists.id, skipped: true };
    }

    const minutes = Math.max(1, Math.ceil(draft.content.length / 400));
    const result = db.prepare(`
        INSERT INTO posts (title, content, summary, reading_minutes, status, category, author_id, agent_run_id)
        VALUES (?, ?, ?, ?, 'draft', ?, ?, ?)
    `).run(draft.title, draft.content, draft.summary, minutes, draft.category, author_id, run_id);
    const id = Number(result.lastInsertRowid);

    // 标签走现有工具（≤3），不进搜索索引——草稿不该被公开搜到
    const { setPostTags, normalizeTags } = require('../tag-utils');
    setPostTags(id, normalizeTags(draft.tags, 3));

    recordMetric(run_id, 'save_draft', 1, `post_id=${id}`);
    recordMetric(run_id, 'token_cost', 0, 'mock=0（接真模型后改记 token）');
    return { post_id: id };
}

// 包一层：跑完写 checkpoint；已 checkpoint 的节点直接跳过（state 里已注入产出）
function withCp(name, fn) {
    return async (state) => {
        const { done } = loadThread(state.run_id);
        if (done.includes(name)) {
            return {}; // 恢复跑：这节点上次已完成，别再算一遍/再写副作用
        }
        const out = await fn(state);
        const merged = { ...state, ...out };
        markNodeDone(state.run_id, name, merged);
        return out;
    };
}

function buildGraph() {
    // 节点名不能和 state 字段同名（LangGraph 校验）：outline 字段 ↔ build_outline 节点
    return new StateGraph(RunState)
        .addNode('select_topic', withCp('select_topic', selectTopic))
        .addNode('research', withCp('research', research))
        .addNode('build_outline', withCp('build_outline', outline))
        .addNode('write_draft', withCp('write_draft', writeDraft))
        .addNode('save_draft', withCp('save_draft', saveDraft))
        .addEdge(START, 'select_topic')
        .addEdge('select_topic', 'research')
        .addEdge('research', 'build_outline')
        .addEdge('build_outline', 'write_draft')
        .addEdge('write_draft', 'save_draft')
        .addEdge('save_draft', END)
        .compile();
}

const graph = buildGraph();

// 手动触发一条 run：同步跑完（mock 节点都是毫秒级），返回最终状态
// 返回形状始终一致：{ run_id, status, post_id, skipped, reused, topic, resumed_from }
// 幂等：done 不重跑；running（进程被杀）从 checkpoint 起跳过已完成节点
async function runOnce({ authorId, runId, topic: presetTopic }) {
    const run_id = runId || randomUUID();
    const existing = db.prepare('SELECT * FROM agent_runs WHERE run_id = ?').get(run_id);
    if (existing && existing.status === 'done') {
        return {
            run_id,
            status: 'done',
            post_id: existing.post_id,
            skipped: true,
            reused: true,
            topic: existing.topic ? { title: existing.topic } : null,
            resumed_from: null,
        };
    }

    const { done, state: saved } = loadThread(run_id);
    const firstTodo = NODE_ORDER.find((n) => !done.includes(n)) || NODE_ORDER[0];
    const isResume = done.length > 0;

    if (!existing) {
        db.prepare('INSERT INTO agent_runs (run_id, status, topic) VALUES (?, ?, ?)').run(run_id, 'running', presetTopic?.title ?? saved.topic?.title ?? null);
    } else {
        db.prepare("UPDATE agent_runs SET status = 'running', error = NULL WHERE run_id = ?").run(run_id);
    }

    // 人工选卡场景：presetTopic 直接进 state，select_topic 记为已完成（不再自己挑题）
    let init = {
        run_id,
        author_id: authorId,
        topic: presetTopic ?? saved.topic ?? null,
        notes: saved.notes ?? [],
        outline: saved.outline ?? [],
        draft: saved.draft ?? null,
        post_id: saved.post_id ?? null,
        skipped: saved.skipped ?? false,
    };
    if (presetTopic && !done.includes('select_topic')) {
        markNodeDone(run_id, 'select_topic', init);
    }

    const t0 = Date.now();
    try {
        // 已全部跑完只差状态没标 done（极少见）→ 直接收尾
        if (done.length >= NODE_ORDER.length && saved.post_id) {
            db.prepare(`
                UPDATE agent_runs SET status = 'done', topic = ?, post_id = ?, finished_at = CURRENT_TIMESTAMP
                WHERE run_id = ?
            `).run(saved.topic?.title ?? null, saved.post_id, run_id);
            return {
                run_id,
                status: 'done',
                post_id: saved.post_id,
                skipped: true,
                reused: true,
                topic: saved.topic,
                resumed_from: isResume ? firstTodo : null,
            };
        }

        const final = await graph.invoke(init);
        db.prepare(`
            UPDATE agent_runs
            SET status = 'done', topic = ?, post_id = ?, finished_at = CURRENT_TIMESTAMP
            WHERE run_id = ?
        `).run(final.topic?.title ?? null, final.post_id, run_id);
        recordMetric(run_id, 'total_ms', Date.now() - t0, isResume ? `resume_from=${firstTodo}` : 'written');
        recordMetric(run_id, 'resume_from', isResume ? 1 : 0, firstTodo);
        return {
            run_id,
            status: 'done',
            post_id: final.post_id,
            skipped: !!final.skipped,
            reused: false,
            topic: final.topic,
            resumed_from: isResume ? firstTodo : null,
        };
    } catch (e) {
        db.prepare("UPDATE agent_runs SET status = 'failed', error = ?, finished_at = CURRENT_TIMESTAMP WHERE run_id = ?")
            .run(String(e?.message || e), run_id);
        recordMetric(run_id, 'failed', 1, String(e?.message || e));
        throw e;
    }
}

module.exports = { runOnce, graph, NODE_ORDER };
