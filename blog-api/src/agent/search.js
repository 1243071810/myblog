// 【阶段⑥】调研用的联网搜索层：先查缓存，再打 provider，结果落缓存。
// 调试默认 mock（零成本）；有 TAVILY_API_KEY / SERPER_API_KEY 时才打真 API——
// 缓存挡在前面，同一查询不重复烧额度。provider 以后要换（SerpAPI 等）只加一个函数。
const { db } = require('../db');

function providerName() {
    if (process.env.TAVILY_API_KEY && process.env.TAVILY_API_KEY !== 'xxx') return 'tavily';
    if (process.env.SERPER_API_KEY && process.env.SERPER_API_KEY !== 'xxx') return 'serper';
    return 'mock';
}

// —— mock：按查询词造 3 条「像那么回事」的摘要，保证流水线可离线跑 ——
function mockSearch(q) {
    const t = q.trim() || 'general';
    return [
        { title: `${t}：核心概念与适用边界`, url: `mock://doc/${encodeURIComponent(t)}/concepts`, snippet: `${t} 的定义、解决什么问题、什么场景别硬用。`, source: 'mock' },
        { title: `${t} 的常见翻车点`, url: `mock://doc/${encodeURIComponent(t)}/pitfalls`, snippet: `实践中关于 ${t} 最容易踩的三个坑，以及规避方式。`, source: 'mock' },
        { title: `${t}：可落地的最小实践`, url: `mock://doc/${encodeURIComponent(t)}/practice`, snippet: `一套可以照抄的 ${t} 拆法，含检查清单。`, source: 'mock' },
    ];
}

async function tavilySearch(q) {
    const r = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            api_key: process.env.TAVILY_API_KEY,
            query: q,
            max_results: 5,
            include_answer: false,
        }),
    });
    if (!r.ok) throw new Error(`tavily ${r.status}`);
    const d = await r.json();
    return (d.results || []).map((x) => ({
        title: x.title,
        url: x.url,
        snippet: x.content || x.snippet || '',
        source: 'tavily',
    }));
}

async function serperSearch(q) {
    const r = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q, num: 5 }),
    });
    if (!r.ok) throw new Error(`serper ${r.status}`);
    const d = await r.json();
    return (d.organic || []).map((x) => ({
        title: x.title,
        url: x.link,
        snippet: x.snippet || '',
        source: 'serper',
    }));
}

const PROVIDERS = { mock: mockSearch, tavily: tavilySearch, serper: serperSearch };

/**
 * 搜一个词：缓存优先，未命中打 provider 并写回缓存。
 * @returns {Promise<{ results: Array<{title,url,snippet,source}>, cached: boolean, provider: string }>}
 */
async function webSearch(q) {
    const query = String(q || '').trim();
    const provider = providerName();
    if (!query) return { results: [], cached: true, provider };

    const hit = db.prepare('SELECT results, created_at FROM search_cache WHERE q = ? AND provider = ?').get(query, provider);
    if (hit) {
        try {
            return { results: JSON.parse(hit.results), cached: true, provider, cached_at: hit.created_at };
        } catch {
            /* 缓存坏了当没命中 */
        }
    }

    const run = PROVIDERS[provider] || mockSearch;
    const results = await run(query);
    db.prepare('INSERT OR REPLACE INTO search_cache (q, provider, results) VALUES (?, ?, ?)')
        .run(query, provider, JSON.stringify(results));
    return { results, cached: false, provider };
}

module.exports = { webSearch, providerName };
