// 【成长简报】技能档位 + 今日任务选取（确定性规则，不用 LLM）。
// 档位：0 无素材 → 1 有素材未成文 → 2 有成文未演练 → 3 可讲（180 天内练过）。
const { db } = require('../db');

function dayKey(d = new Date()) {
    return d.toISOString().slice(0, 10);
}

function normalizeTag(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, '');
}

/** 别名/规范名 → skill_id */
function resolveSkillId(raw) {
    const key = normalizeTag(raw);
    if (!key) return null;
    const byId = db.prepare('SELECT id FROM skills WHERE lower(id) = ?').get(key);
    if (byId) return byId.id;
    const all = db.prepare('SELECT id, name, aliases FROM skills').all();
    for (const s of all) {
        const keys = new Set([normalizeTag(s.id), normalizeTag(s.name)]);
        try {
            for (const a of JSON.parse(s.aliases || '[]')) keys.add(normalizeTag(a));
        } catch { /* 忽略坏别名 */ }
        if (keys.has(key)) return s.id;
    }
    return null;
}

function getSkills() {
    return db.prepare('SELECT * FROM skills ORDER BY name').all().map((s) => {
        let aliases = [];
        try { aliases = JSON.parse(s.aliases || '[]'); } catch { aliases = []; }
        return { id: s.id, name: s.name, aliases };
    });
}

function getGoalSkills() {
    return db.prepare(`
        SELECT g.skill_id, g.weight, g.excluded, g.sort, s.name
        FROM goal_skills g JOIN skills s ON s.id = g.skill_id
        WHERE g.excluded = 0
        ORDER BY g.sort ASC, g.weight DESC, s.name
    `).all();
}

function upsertSkill(id, name, aliases = []) {
    db.prepare(`
        INSERT INTO skills (id, name, aliases) VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET name = excluded.name, aliases = excluded.aliases
    `).run(id, name, JSON.stringify(aliases));
}

function setGoalSkill(skillId, { weight, excluded, sort }) {
    // 先保技能行存在（外键）
    if (!db.prepare('SELECT 1 AS x FROM skills WHERE id = ?').get(skillId)) {
        upsertSkill(skillId, skillId);
    }
    const cur = db.prepare('SELECT weight, excluded, sort FROM goal_skills WHERE skill_id = ?').get(skillId);
    const w = weight ?? (cur?.weight ?? 0.5);
    const ex = excluded === undefined ? (cur?.excluded ?? 0) : (excluded ? 1 : 0);
    const so = sort ?? (cur?.sort ?? 0);
    db.prepare(`
        INSERT INTO goal_skills (skill_id, weight, excluded, sort)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(skill_id) DO UPDATE SET
          weight = excluded.weight,
          excluded = excluded.excluded,
          sort = excluded.sort
    `).run(skillId, w, ex, so);
}

function linkAsset(skillId, kind, assetId) {
    db.prepare(`
        INSERT OR IGNORE INTO skill_links (skill_id, asset_kind, asset_id) VALUES (?, ?, ?)
    `).run(skillId, kind, String(assetId));
}

/** 技能素材：笔记/来源/项目/文章 */
function skillAssets(skillId) {
    const rows = db.prepare(`
        SELECT asset_kind, asset_id FROM skill_links WHERE skill_id = ?
    `).all(skillId);
    const out = { articles: [], notes: [], sources: [], projects: [], series: [], others: [] };
    for (const r of rows) {
        const id = r.asset_id;
        if (r.asset_kind === 'article') {
            const p = db.prepare('SELECT id, title, status, practiced_at, updated_at FROM posts WHERE id = ?').get(id);
            if (p) out.articles.push(p);
        } else if (r.asset_kind === 'note') {
            const t = db.prepare('SELECT id, title, created_at FROM tils WHERE id = ?').get(id);
            if (t) out.notes.push(t);
        } else if (r.asset_kind === 'project') {
            const p = db.prepare('SELECT id, name FROM projects WHERE id = ?').get(id);
            if (p) out.projects.push(p);
        } else if (r.asset_kind === 'series') {
            const s = db.prepare('SELECT id, name, description FROM series WHERE id = ?').get(id);
            if (s) out.series.push(s);
        } else {
            out.others.push({ kind: r.asset_kind, id: r.asset_id });
        }
    }
    // 标签命中也算素材（未建 skill_links 时的兜底）
    return out;
}

/** 由标签自动挂 skill_links（只挂解析得出来的） */
function syncTagLinks() {
    const posts = db.prepare(`
        SELECT p.id, t.name AS tag FROM posts p
        JOIN post_tags pt ON pt.post_id = p.id
        JOIN tags t ON t.id = pt.tag_id
        WHERE p.status = 'published'
    `).all();
    for (const r of posts) {
        const sid = resolveSkillId(r.tag);
        if (sid) linkAsset(sid, 'article', r.id);
    }
    const tils = db.prepare(`
        SELECT x.id, t.name AS tag FROM tils x
        JOIN til_tags tt ON tt.til_id = x.id
        JOIN tags t ON t.id = tt.tag_id
    `).all();
    for (const r of tils) {
        const sid = resolveSkillId(r.tag);
        if (sid) linkAsset(sid, 'note', r.id);
    }
}

/**
 * 档位 0–3
 * 0 无素材 | 1 有素材未成文 | 2 有成文未演练 | 3 可讲（180 天内练过）
 */
function skillTier(skillId) {
    syncTagLinksOnce();
    const assets = skillAssets(skillId);
    const published = assets.articles.filter((a) => a.status === 'published');
    const practiced = published.filter((a) => {
        if (!a.practiced_at) return false;
        const days = (Date.now() - new Date(a.practiced_at).getTime()) / 86400000;
        return days <= 180;
    });
    // 课节也算素材（在学/已学课 = 有料）
    const lp = lessonProgress(skillId);
    const hasAny =
        published.length > 0 ||
        assets.notes.length > 0 ||
        assets.projects.length > 0 ||
        (assets.series && assets.series.length > 0) ||
        (lp && lp.total > 0) ||
        assets.others.length > 0;
    if (practiced.length > 0) return 3;
    if (published.length > 0) return 2;
    if (hasAny) return 1;
    return 0;
}

let synced = false;
function syncTagLinksOnce() {
    if (synced) return;
    try { syncTagLinks(); synced = true; } catch { /* 首次失败下次再说 */ }
}

const TIER_LABEL = ['无素材', '有素材，讲不出框架', '有成文，讲得出框架', '能开讲'];
const TIER_BAR = ['●○○○', '●●○○', '●●●○', '●●●●'];

function gTier(t) {
    if (t === 0) return 1.0;
    if (t === 1) return 0.8;
    if (t === 2) return 0.6;
    return 0; // 3 可讲：不推
}

function fAge(ts) {
    if (!ts) return 1.0;
    const days = (Date.now() - new Date(ts).getTime()) / 86400000;
    if (days <= 30) return 1.0;
    if (days <= 180) return 0.8;
    return 0.6;
}

function ignoreCount14d(skillItemId) {
    const row = db.prepare(`
        SELECT COUNT(*) AS c FROM brief_events
        WHERE item_id = ? AND action = 'ignore'
          AND created_at >= datetime('now', '-14 days')
    `).get(skillItemId);
    return row.c || 0;
}

function lastShownDays(skillId) {
    // 只看「昨天及以前」是否出现过；当天重复打开不挡，保证一日一简报内容稳定
    const row = db.prepare(`
        SELECT created_at FROM brief_events
        WHERE item_id = ? AND action IN ('shown', 'opened', 'done')
          AND date(created_at) < date('now')
        ORDER BY created_at DESC LIMIT 1
    `).get(`gap_${skillId}`);
    if (!row?.created_at) return 999;
    return (Date.now() - new Date(row.created_at).getTime()) / 86400000;
}

/** 简报 items：主焦点 + 备选（≤3），含 target/actions */
function buildBriefItems() {
    syncTagLinksOnce();
    const goals = getGoalSkills();
    const scored = [];
    for (const g of goals) {
        const tier = skillTier(g.skill_id);
        if (tier >= 3) continue; // 可讲不出现
        if (lastShownDays(g.skill_id) < 7) continue; // 7 天内出现过
        const assets = skillAssets(g.skill_id);
        const latest =
            assets.articles[0]?.updated_at ||
            assets.notes[0]?.created_at ||
            null;
        const itemId = `gap_${g.skill_id}`;
        const score =
            (g.weight || 0.5) * gTier(tier) * fAge(latest) *
            Math.pow(0.5, ignoreCount14d(itemId));
        const lp = lessonProgress(g.skill_id);
        const score2 = score * (1 + lp.rate / 200); // 课节越完，略加权
        scored.push({ g, tier, score: score2, assets, latest, lp });
    }
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 3);

    return top.map((x, idx) => {
        const skillId = x.g.skill_id;
        const name = x.g.name || skillId;
        const evidence = [
            ...x.assets.notes.slice(0, 2).map((n) => ({ kind: 'note', id: String(n.id), title: n.title })),
            ...x.assets.projects.slice(0, 1).map((p) => ({ kind: 'project', id: String(p.id), title: p.name })),
            ...x.assets.articles.slice(0, 1).map((a) => ({ kind: 'article', id: String(a.id), title: a.title })),
        ];
        return {
            id: `gap_${skillId}`,
            kind: x.tier === 2 ? 'ready_to_talk' : 'skill_gap',
            title:
                x.tier === 0
                    ? `${name} 还没有素材`
                    : x.tier === 1
                      ? `${name} 还没有专文`
                      : `${name} 讲得出框架`,
            subtitle: (() => {
                const lp = x.lp
                const courseBit =
                    lp && lp.total > 0
                        ? `课程已学 ${lp.done}/${lp.total}`
                        : ''
                const nextBit = lp?.weak_titles?.length
                    ? `，下一步可补「${lp.weak_titles[0]}」`
                    : ''
                const base =
                    x.tier === 0
                        ? '目标技能，先补一条笔记或来源'
                        : x.tier === 1
                          ? '有素材，但还没有能讲出去的文章'
                          : '有文章，演练一次就能上场'
                return courseBit ? `${base} · ${courseBit}${nextBit}` : base
            })(),
            tier: x.tier,
            tier_label: TIER_LABEL[x.tier],
            lessons: x.lp,
            tier_bar: TIER_BAR[x.tier],
            est_min: x.tier === 2 ? 8 : 3,
            evidence,
            score: Math.round(x.score * 100) / 100,
            focus: idx === 0,
            target: { route: 'skill', params: { id: skillId } },
            actions: [
                {
                    key: 'cards',
                    label: '看相关选题卡',
                    target: { route: 'agent', tab: 'topics', filter: skillId },
                },
                x.tier === 2
                    ? {
                          key: 'practice',
                          label: '开始演练',
                          target: {
                              route: 'practice',
                              params: { assetId: String(x.assets.articles[0]?.id || '') },
                          },
                      }
                    : {
                          key: 'source',
                          label: '补一个来源',
                          target: { route: 'write', params: { tag: skillId } },
                      },
            ],
        };
    });
}

/** 从 profile/标签播种 skills + goal_skills（幂等） */
function seedFromProfile(userId) {
    let profile = {};
    try {
        const row = db.prepare('SELECT data FROM user_profiles WHERE user_id = ?').get(userId);
        if (row) profile = JSON.parse(row.data);
    } catch { /* 空 */ }
    const stack = profile?.whoami?.stack || [];
    const existing = new Set(db.prepare('SELECT skill_id FROM goal_skills').all().map((r) => r.skill_id));
    stack.forEach((name, i) => {
        const id = normalizeTag(name) || `skill_${i}`;
        if (!id) return;
        upsertSkill(id, String(name).trim());
        if (!existing.has(id)) {
            setGoalSkill(id, { weight: 0.7 - i * 0.05, excluded: 0, sort: i });
        }
    });
    // 保证至少有一条目标，否则简报空
    if (db.prepare('SELECT COUNT(*) c FROM goal_skills').get().c === 0) {
        upsertSkill('writing', '技术写作');
        setGoalSkill('writing', { weight: 0.5, excluded: 0, sort: 0 });
    }
}

function listPractice(assetId) {
    return db.prepare(`
        SELECT id, question_idx, answer, status, created_at FROM practice_runs
        WHERE asset_id = ? ORDER BY question_idx, id
    `).all(String(assetId));
}

function savePractice(assetId, questionIdx, answer, status) {
    db.prepare(`
        INSERT INTO practice_runs (asset_id, question_idx, answer, status, created_at)
        VALUES (?, ?, ?, ?, datetime('now'))
    `).run(String(assetId), questionIdx, answer ?? null, status);
}

function finishPractice(assetId) {
    const id = Number(assetId);
    db.prepare("UPDATE posts SET practiced_at = datetime('now') WHERE id = ?").run(id);
    return db.prepare('SELECT id, title, practiced_at FROM posts WHERE id = ?').get(id);
}

// 课程/技能模糊对齐：goal_skills 里的中文名也要能吃到 Node/Java 课
const SKILL_HINTS = {
    后端: ['node', 'backend', 'express', 'java', 'nest', 'server', '网络', '缓存'],
    后端开发: ['node', 'backend', 'express', 'java', 'nest', 'server'],
    后端基础: ['node', 'javascript', '异步', '网络'],
    接口: ['express', 'node', 'java', 'http', '网络'],
    前端: ['react', 'vue', 'javascript', 'typescript', '工程化'],
    ai: ['agent', 'llm', 'langgraph', 'rag', 'prompt'],
    工程化: ['engineering', 'webpack', 'ast', '构建', '自动化'],
};

function lessonProgress(skillId) {
    const key = normalizeTag(skillId)
    const hints = [key, skillId]
    for (const [k, arr] of Object.entries(SKILL_HINTS)) {
        if (normalizeTag(k) === key || normalizeTag(skillId).includes(normalizeTag(k))) {
            hints.push(...arr)
        }
    }
    // ① skill_links 显式挂的系列
    let rows = db.prepare(`
        SELECT sl.asset_id AS series_id
        FROM skill_links sl
        WHERE sl.skill_id = ? AND sl.asset_kind = 'series'
    `).all(skillId);
    // ② 模糊：系列 skills 字段或名称里带别名（后端 → Node/Java 课）
    const allSeries = db.prepare('SELECT id, name FROM series').all();
    const linked = new Set(rows.map((r) => String(r.series_id)));
    for (const s of allSeries) {
        if (linked.has(String(s.id))) continue
        const name = String(s.name || '')
        // 直接查 skill_links，避免 skillsForSeries→skillTier→lessonProgress 递归
        const skillRows = db.prepare(
            "SELECT skill_id FROM skill_links WHERE asset_kind = 'series' AND asset_id = ?",
        ).all(String(s.id)).map((r) => normalizeTag(r.skill_id));
        const hitBySkill = skillRows.some((sid) => hints.some((h) => sid.includes(normalizeTag(h))))
        const hitByName = hints.some((h) => h && name.toLowerCase().includes(String(h).toLowerCase()))
        if (hitBySkill || hitByName) {
            rows = rows.concat([{ series_id: s.id }])
            linked.add(String(s.id))
        }
    }

    let done = 0
    let total = 0
    const weak = []
    for (const r of rows) {
        const lessons = db.prepare('SELECT title, status FROM series_lessons WHERE series_id = ?').all(r.series_id)
        total += lessons.length
        done += lessons.filter((x) => x.status === 'done').length
        for (const l of lessons) {
            if (l.status !== 'done') weak.push(l.title)
        }
    }
    return {
        done,
        total,
        rate: total ? Math.round((done / total) * 100) : 0,
        weak_titles: weak.slice(0, 5),
    }
}

function seriesForSkill(skillId) {
    return db.prepare(`
        SELECT s.id, s.name, s.description
        FROM skill_links l JOIN series s ON s.id = l.asset_id
        WHERE l.skill_id = ? AND l.asset_kind = 'series'
        ORDER BY s.name
    `).all(skillId);
}

function skillsForSeries(seriesId) {
    // 系列挂技能：权重高的排前面
    return db.prepare(`
        SELECT g.skill_id, g.weight, s.name,
               (SELECT COUNT(*) FROM skill_links sl WHERE sl.skill_id = g.skill_id) AS asset_count
        FROM skill_links l
        JOIN goal_skills g ON g.skill_id = l.skill_id
        JOIN skills s ON s.id = g.skill_id
        WHERE l.asset_kind = 'series' AND l.asset_id = ? AND g.excluded = 0
        ORDER BY g.weight DESC
    `).all(String(seriesId)).map((r) => ({
        ...r,
        tier: skillTier(r.skill_id),
        tier_label: TIER_LABEL[skillTier(r.skill_id)],
        tier_bar: TIER_BAR[skillTier(r.skill_id)],
    }));
}

function skillDetail(skillId) {
    syncTagLinksOnce();
    let row = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId);
    // 容错：按名称/别名再找一次（前端传中文名/英文 key 都能进）
    if (!row) {
        const id = resolveSkillId(skillId);
        if (id) row = db.prepare('SELECT * FROM skills WHERE id = ?').get(id);
    }
    if (!row) return null;
    const goal = db.prepare('SELECT * FROM goal_skills WHERE skill_id = ?').get(skillId) || {
        weight: 0.5,
        excluded: 0,
    };
    const tier = skillTier(skillId);
    const assets = skillAssets(skillId);
    const topics = db.prepare(`
        SELECT id, title, status, domain, payoff FROM agent_topics
        WHERE keywords LIKE ? OR title LIKE ? OR domain LIKE ?
        ORDER BY id DESC LIMIT 6
    `).all(`%${skillId}%`, `%${skillId}%`, `%${skillId}%`);
    return {
        skill_id: row.id,
        name: row.name,
        tier,
        tier_label: TIER_LABEL[tier],
        tier_bar: TIER_BAR[tier],
        weight: goal.weight,
        excluded: !!goal.excluded,
        assets,
        topics,
        series: seriesForSkill(skillId),
        lessons: lessonProgress(skillId),
    };
}

module.exports = {
    dayKey,
    normalizeTag,
    resolveSkillId,
    getSkills,
    getGoalSkills,
    upsertSkill,
    setGoalSkill,
    linkAsset,
    skillAssets,
    skillTier,
    TIER_LABEL,
    TIER_BAR,
    buildBriefItems,
  skillDetail,
  seriesForSkill,
  lessonProgress,
  skillsForSeries,
  listPractice,
  savePractice,
  finishPractice,
    seedFromProfile,
    syncTagLinks,
};
