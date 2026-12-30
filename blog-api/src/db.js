// 【数据库】SQLite 连接 + 建表（users / posts / tags / tils / series / projects / search_docs）。
// 开发期改表结构：删表重建或手动 ALTER 一次；上线有数据后必须写迁移。
// 新列用「先查 PRAGMA 再 ALTER」的幂等写法，跑多少遍都不会报错，也不动已有数据。
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

// BLOG_DB_PATH 可覆盖库文件位置——测试用临时库（tests/setup-env.js 设），生产/开发默认本目录 blog.db
const db = new DatabaseSync(process.env.BLOG_DB_PATH || path.resolve(__dirname, '../blog.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    username     TEXT NOT NULL UNIQUE,
    password     TEXT NOT NULL,
    has_password INTEGER NOT NULL DEFAULT 1,
    created_at   TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS posts (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    title           TEXT NOT NULL,
    content         TEXT NOT NULL,
    summary         TEXT,
    reading_minutes INTEGER,
    status          TEXT NOT NULL DEFAULT 'published',
    author_id       INTEGER NOT NULL REFERENCES users(id),
    created_at      TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at      TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS tags (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS post_tags (
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    tag_id  INTEGER NOT NULL REFERENCES tags(id),
    PRIMARY KEY (post_id, tag_id)
  );
  CREATE TABLE IF NOT EXISTS tils (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL,
    content    TEXT NOT NULL,
    source_url TEXT,
    author_id  INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS til_tags (
    til_id INTEGER NOT NULL REFERENCES tils(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id),
    PRIMARY KEY (til_id, tag_id)
  );
  CREATE TABLE IF NOT EXISTS series (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    description TEXT,
    planned     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    icon        TEXT DEFAULT '📦',
    description TEXT,
    status      TEXT NOT NULL DEFAULT 'live',
    tech        TEXT DEFAULT '[]',
    code_url    TEXT,
    docs_url    TEXT,
    demo_url    TEXT,
    article_url TEXT,
    notes_url   TEXT,
    stars       INTEGER DEFAULT 0,
    sort        INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at  TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS user_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    data    TEXT NOT NULL DEFAULT '{}'
  );
  CREATE TABLE IF NOT EXISTS post_likes (
    user_id    INTEGER NOT NULL REFERENCES users(id),
    post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, post_id)
  );
  CREATE TABLE IF NOT EXISTS post_favorites (
    user_id    INTEGER NOT NULL REFERENCES users(id),
    post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, post_id)
  );
  CREATE TABLE IF NOT EXISTS til_likes (
    user_id    INTEGER NOT NULL REFERENCES users(id),
    til_id     INTEGER NOT NULL REFERENCES tils(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, til_id)
  );
  CREATE TABLE IF NOT EXISTS agent_runs (
    run_id      TEXT PRIMARY KEY,
    status      TEXT NOT NULL DEFAULT 'running',
    topic       TEXT,
    post_id     INTEGER,
    error       TEXT,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP,
    finished_at TEXT
  );
  CREATE TABLE IF NOT EXISTS agent_topics (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    angle       TEXT,
    audience    TEXT,
    keywords    TEXT,
    why_now     TEXT,
    domain      TEXT,
    scenarios   TEXT,
    payoff      TEXT,
    takes       TEXT,
    status      TEXT NOT NULL DEFAULT 'pending',
    run_id      TEXT,
    score       REAL DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP,
    decided_at  TEXT
  );
  CREATE TABLE IF NOT EXISTS agent_metrics (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id     TEXT NOT NULL,
    metric     TEXT NOT NULL,
    value      REAL,
    detail     TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  -- 题库：qa_sets 一批题一个集合（标题+导语+分类），qa_items 单张面试卡
  CREATE TABLE IF NOT EXISTS qa_sets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    intro       TEXT,
    category    TEXT,
    sort        INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS qa_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    set_id      INTEGER NOT NULL,
    question    TEXT NOT NULL,
    answer      TEXT,
    example     TEXT,
    followups   TEXT,
    sort        INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS search_cache (
    q          TEXT NOT NULL,
    provider   TEXT NOT NULL,
    results    TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (q, provider)
  );
  CREATE TABLE IF NOT EXISTS skills (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    aliases  TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE IF NOT EXISTS goal_skills (
    skill_id  TEXT PRIMARY KEY REFERENCES skills(id),
    weight    REAL NOT NULL DEFAULT 0.5,
    excluded  INTEGER NOT NULL DEFAULT 0,
    sort      INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS skill_links (
    skill_id   TEXT NOT NULL,
    asset_kind TEXT NOT NULL,
    asset_id   TEXT NOT NULL,
    PRIMARY KEY (skill_id, asset_kind, asset_id)
  );
  CREATE TABLE IF NOT EXISTS practice_runs (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id     TEXT NOT NULL,
    question_idx INTEGER NOT NULL,
    answer       TEXT,
    status       TEXT NOT NULL,
    created_at   TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS series_lessons (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    series_id INTEGER NOT NULL,
    sort      INTEGER NOT NULL DEFAULT 0,
    title     TEXT NOT NULL,
    status    TEXT NOT NULL DEFAULT 'todo',
    note      TEXT
  );
  CREATE TABLE IF NOT EXISTS brief_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    day        TEXT NOT NULL,
    item_id    TEXT NOT NULL,
    action     TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

// posts 补列（系列归属 + 系列内顺序 + 分类）。已有库跑这段只补列，不重建表、不丢数据。
const postCols = db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name);
if (!postCols.includes('series_id')) {
    db.exec('ALTER TABLE posts ADD COLUMN series_id INTEGER REFERENCES series(id)');
}
if (!postCols.includes('series_order')) {
    db.exec('ALTER TABLE posts ADD COLUMN series_order INTEGER');
}
if (!postCols.includes('series_role')) {
    // 系列内角色：main=课后主篇（一槽一篇）/ extra=扩展篇（同槽可挂多篇）
    db.exec("ALTER TABLE posts ADD COLUMN series_role TEXT DEFAULT 'main'");
}
if (!postCols.includes('category')) {
    // 分类是"筛选与归档"的粗粒度维度（frontend/backend/ai/engineering 四选一），和细粒度的 tags 并存
    db.exec('ALTER TABLE posts ADD COLUMN category TEXT');
}
if (!postCols.includes('ai_questions')) {
    // AI 出题结果按篇缓存（JSON 数组文本）：出过一次的文章以后秒回零 token；文章一改即作废（PUT 时清空）
    db.exec('ALTER TABLE posts ADD COLUMN ai_questions TEXT');
}
if (!postCols.includes('views')) {
    // 轻量阅读量：详情被非作者打开就 +1（全站总阅读 = SUM(views)）
    db.exec('ALTER TABLE posts ADD COLUMN views INTEGER NOT NULL DEFAULT 0');
}
if (!postCols.includes('agent_run_id')) {
    // Agent 产出的草稿带 run_id：幂等键（同一 run 不重复写稿），/my 可标「机器草稿」
    db.exec('ALTER TABLE posts ADD COLUMN agent_run_id TEXT');
}
if (!postCols.includes('practiced_at')) {
    // 成长档位：文被「演练」过（练习完成）就记时间
    db.exec('ALTER TABLE posts ADD COLUMN practiced_at TEXT');
}
if (!postCols.includes('agent_meta')) {
    // AI 稿结构化卡片：结论/概念/项目行动/面试题/自测（JSON 文本）
    db.exec('ALTER TABLE posts ADD COLUMN agent_meta TEXT');
}

// users 补列：微信登录的 openid（每用户每小程序唯一，微信身份 ↔ 本站账号的映射）
// has_password：0 = 只有微信登录/随机占位哈希（改密可不验旧）；1 = 已有真实密码（改密必须验旧）
const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
if (!userCols.includes('wechat_openid')) {
    db.exec('ALTER TABLE users ADD COLUMN wechat_openid TEXT');
}
if (!userCols.includes('has_password')) {
    db.exec('ALTER TABLE users ADD COLUMN has_password INTEGER NOT NULL DEFAULT 1');
    // 老数据：带 openid 的建号时写的是随机占位哈希，先当没设密（他们中途改过密的无法区分，首次改密会跳过验旧一轮）
    db.exec('UPDATE users SET has_password = 0 WHERE wechat_openid IS NOT NULL');
}

// 选题卡补列：适用领域 / 读完能得到 / 阅读成本（给博主「选不选」用，不是装饰）
const topicCols = db.prepare('PRAGMA table_info(agent_topics)').all().map((c) => c.name);
if (topicCols.length > 0) {
    if (!topicCols.includes('domain')) db.exec('ALTER TABLE agent_topics ADD COLUMN domain TEXT');
    if (!topicCols.includes('payoff')) db.exec('ALTER TABLE agent_topics ADD COLUMN payoff TEXT');
    if (!topicCols.includes('takes')) db.exec('ALTER TABLE agent_topics ADD COLUMN takes TEXT');
    if (!topicCols.includes('scenarios')) db.exec('ALTER TABLE agent_topics ADD COLUMN scenarios TEXT');
}

// 全文检索：FTS5 虚拟表。trigram 分词对中文友好（按 3 字滑窗切，子串能搜到）；
// 但它要求查询词 ≥3 字符，所以短词（如「JWT」「Vue」）由路由层降级成 LIKE 查询。
// 这里存一份"影子文档"（kind + ref_id 指回原表），搜索时 posts / tils 一张表查完。
db.exec(`
  CREATE VIRTUAL TABLE IF NOT EXISTS search_docs USING fts5(
    kind UNINDEXED,
    ref_id UNINDEXED,
    title,
    body,
    created_at UNINDEXED,
    tokenize='trigram'
  );
`);

// —— 搜索索引维护：写路径调用 indexDoc/removeDoc 保持同步，启动时 rebuild 兜底回填 ——

function indexDoc(kind, refId, title, body, createdAt) {
    db.prepare('DELETE FROM search_docs WHERE kind = ? AND ref_id = ?').run(kind, refId);
    db.prepare('INSERT INTO search_docs (kind, ref_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(kind, refId, title ?? '', body ?? '', createdAt ?? new Date().toISOString());
}

function removeDoc(kind, refId) {
    db.prepare('DELETE FROM search_docs WHERE kind = ? AND ref_id = ?').run(kind, refId);
}

// 全量重建索引（启动时跑一次：老数据没进过索引也能被搜到；数据量到几千条前都是毫秒级）
// 标签名拼进 body，这样搜「AI」「JWT」也能按标签命中（和设计稿的关键词检索一致）
function rebuildSearchIndex() {
    db.exec('DELETE FROM search_docs');
    const posts = db.prepare(`
        SELECT p.id, p.title, p.content, p.summary, p.created_at,
            (SELECT GROUP_CONCAT(t.name, ' ') FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id) AS tagstr
        FROM posts p WHERE p.status = 'published'
    `).all();
    for (const p of posts) {
        indexDoc('post', p.id, p.title, `${p.summary ?? ''} ${p.content} ${p.tagstr ?? ''}`, p.created_at);
    }
    const tils = db.prepare(`
        SELECT x.id, x.title, x.content, x.created_at,
            (SELECT GROUP_CONCAT(t.name, ' ') FROM til_tags tt JOIN tags t ON t.id = tt.tag_id WHERE tt.til_id = x.id) AS tagstr
        FROM tils x
    `).all();
    for (const t of tils) {
        indexDoc('til', t.id, t.title, `${t.content} ${t.tagstr ?? ''}`, t.created_at);
    }
}
rebuildSearchIndex();

module.exports = { db, indexDoc, removeDoc, rebuildSearchIndex };
