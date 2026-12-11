// 【AI】大模型调用：OpenAI 兼容的 /chat/completions 流式接口（SSE）。
// 配置读 .env：LLM_BASE_URL / LLM_API_KEY / LLM_MODEL（见 .env.example）。
// key 还没配（xxx）时走 mock 假流——前端开发不被密钥卡住，接口形状完全一样。

const BASE_URL = () => (process.env.LLM_BASE_URL || 'https://api.xiaomimimo.com/v1').replace(/\/$/, '');
const API_KEY = () => process.env.LLM_API_KEY || '';
const MODEL = () => process.env.LLM_MODEL || 'mimo-v2.6-flash';

// key 没配好 → mock 模式（返回 true 表示"这是一次假回答"）
function isMock() {
    const key = API_KEY();
    return !key || key === 'xxx';
}

// 调大模型，逐段吐出增量文本（async 迭代器，调用方 for await 消费）
// messages: [{ role: 'system'|'user'|'assistant', content: '...' }]
// signal: AbortSignal，调用方断开连接时中止上游请求，省 token
async function* chatStream(messages, signal) {
    if (isMock()) {
        yield* mockStream();
        return;
    }

    const res = await fetch(`${BASE_URL()}/chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${API_KEY()}`,
        },
        body: JSON.stringify({
            model: MODEL(),
            messages,
            stream: true,
        }),
        signal,
    });

    if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`大模型接口 ${res.status}：${detail.slice(0, 200)}`);
    }

    // OpenAI 兼容的流式格式：一行行 "data: {...}"，最后一行 "data: [DONE]"
    // 每条 JSON 里 choices[0].delta.content 就是这一拍吐出来的增量文字
    const decoder = new TextDecoder();
    let buffer = '';
    for await (const chunk of res.body) {
        buffer += decoder.decode(chunk, { stream: true });
        let nl;
        while ((nl = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line.startsWith('data: ')) continue;
            const payload = line.slice(6);
            if (payload === '[DONE]') return;
            try {
                const json = JSON.parse(payload);
                const text = json.choices?.[0]?.delta?.content;
                if (text) yield text;
            } catch {
                // 半行 JSON（被网络拆包）就跳过，下一段拼上再解析
            }
        }
    }
}

// 一次性问答（非流式）：把 chatStream 的增量拼成整段返回。
// 适合"生成问题""起标题"这种小活儿——不用 SSE，拿完整结果再走。
async function chat(messages, signal) {
    let out = '';
    for await (const chunk of chatStream(messages, signal)) out += chunk;
    return out;
}

// mock 假流：模仿真实节奏吐几段话，让前端打字机效果可以先开发
async function* mockStream() {
    const parts = [
        '（mock 模式：LLM_API_KEY 还没配，这是假数据流）\n\n',
        '根据资料 [1]，这篇文章讲的是 ',
        '……配置好 .env 里的 API Key 并重启后端后，这里就是真实回答。',
    ];
    for (const p of parts) {
        yield p;
        await new Promise((r) => setTimeout(r, 120));
    }
}

module.exports = { chatStream, chat, isMock, MODEL };
