// 【阶段⑥】checkpoint 落盘：独立 agent-checkpoints.db（不和业务 blog.db 抢写锁）。
// 只记「哪个节点跑完了 + 当时 state 切片」，恢复时跳过已完成节点继续——
// 不实现 LangGraph 全量 checkpoint 协议，流水线是线性五节点，这个粒度够用且可解释。
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

const cpdb = new DatabaseSync(path.resolve(__dirname, '../../agent-checkpoints.db'));

cpdb.exec(`
  CREATE TABLE IF NOT EXISTS node_checkpoints (
    thread_id  TEXT NOT NULL,
    node       TEXT NOT NULL,
    state_json TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (thread_id, node)
  );
`);

function markNodeDone(threadId, node, state) {
    // state 可能很大，只存后续节点需要的字段
    const slice = {
        run_id: state.run_id,
        author_id: state.author_id,
        topic: state.topic ?? null,
        notes: state.notes ?? [],
        outline: state.outline ?? [],
        draft: state.draft ?? null,
        post_id: state.post_id ?? null,
        skipped: state.skipped ?? false,
    };
    cpdb.prepare(`
        INSERT INTO node_checkpoints (thread_id, node, state_json) VALUES (?, ?, ?)
        ON CONFLICT(thread_id, node) DO UPDATE SET state_json = excluded.state_json
    `).run(threadId, node, JSON.stringify(slice));
}

function loadThread(threadId) {
    const rows = cpdb.prepare('SELECT node, state_json FROM node_checkpoints WHERE thread_id = ? ORDER BY created_at, node')
        .all(threadId);
    const done = rows.map((r) => r.node);
    let state = {};
    for (const r of rows) {
        try {
            state = { ...state, ...JSON.parse(r.state_json) };
        } catch { /* 坏行跳过 */ }
    }
    return { done, state };
}

function clearThread(threadId) {
    cpdb.prepare('DELETE FROM node_checkpoints WHERE thread_id = ?').run(threadId);
}

module.exports = { markNodeDone, loadThread, clearThread, cpdb };
