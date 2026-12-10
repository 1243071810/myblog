/* tom's notes AI —— 全站问答浮层（各页引入即用） */
(function () {
  const CANNED = {
    '流式输出为什么不用 EventSource？': {
      a: 'EventSource 只支持 GET，不能带请求体和 Authorization 头，而大模型接口基本都是 POST。所以要用 fetch 自己读 ReadableStream 流，再手动解析 data: 事件。',
      cite: { t: '从零实现流式 AI 对话组件：SSE、Markdown 增量渲染与打字机效果', href: 'post.html' },
    },
    '博客后端为什么选 node:sqlite？': {
      a: '个人博客规模下零依赖最省心：node:sqlite 是 Node 22 内置的嵌入式数据库，数据就是一个 blog.db 文件，不用装服务、不用配连接。API 和 better-sqlite3 一样是同步风格，建表几行搞定。',
      cite: { t: 'Express 5 入手：从零搭建一个博客后端', href: 'post.html' },
    },
    'RSC 迁移有哪些坑？': {
      a: '主要是三类：该放服务端的组件没拆干净导致大包传输、Suspense 边界切不好反而更卡、以及水合（hydration）不匹配报错。迁移前先量一遍 LCP 再动手。',
      cite: { t: 'React 19 Server Components 实战：首屏 LCP 从 3.2s 降到 0.9s', href: 'index.html' },
    },
  };
  const FALLBACK = {
    a: '我在站内检索了相关内容：这个问题在几篇笔记里有涉及，核心结论是——按官方文档实践、留意边界条件，动手跑一遍最靠谱。下面是相关度最高的一篇，可以展开读。',
    cite: { t: 'node:sqlite 初体验：不用装数据库也能做持久化', href: 'index.html' },
  };

  const overlay = document.createElement('div');
  overlay.className = 'ai-mask';
  overlay.innerHTML = `
    <div class="ai-modal">
      <div class="ai-head">
        <b><i></i>tom's notes AI</b>
        <span class="mono">基于 35 篇文章 · RAG</span>
        <button class="ai-close" id="aiClose">✕</button>
      </div>
      <div class="ai-msgs" id="aiMsgs">
        <div class="msg a">你好 👋 我读过站内全部文章，可以问我前端 / 后端 / AI 相关的问题，回答会附上出处。</div>
      </div>
      <div class="ai-suggest" id="aiSuggest">
        <button>流式输出为什么不用 EventSource？</button>
        <button>博客后端为什么选 node:sqlite？</button>
        <button>RSC 迁移有哪些坑？</button>
      </div>
      <div class="ai-input">
        <input id="aiQ" placeholder="问问这个博客…">
        <button id="aiSend">发送</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const $ = s => overlay.querySelector(s);
  const msgs = $('#aiMsgs');

  function open() { overlay.classList.add('on'); $('#aiQ').focus(); }
  function close() { overlay.classList.remove('on'); }

  window.openAI = function (question) {
    open();
    if (question) ask(question);
  };

  function ask(q) {
    q = q.trim();
    if (!q) return;
    $('#aiQ').value = '';
    const user = document.createElement('div');
    user.className = 'msg q';
    user.textContent = q;
    msgs.appendChild(user);

    const data = CANNED[q] || FALLBACK;
    const ans = document.createElement('div');
    ans.className = 'msg a';
    msgs.appendChild(ans);

    // 打字机流式输出
    let i = 0;
    const text = data.a;
    const timer = setInterval(() => {
      i = Math.min(text.length, i + 2);
      ans.innerHTML = text.slice(0, i) + (i < text.length ? '<span class="cursor"></span>' : '');
      msgs.scrollTop = msgs.scrollHeight;
      if (i >= text.length) {
        clearInterval(timer);
        if (data.cite) {
          ans.insertAdjacentHTML('beforeend',
            `<div class="cite">📄 <a href="${data.cite.href}">${data.cite.t}</a><span class="tagref">引用来源</span></div>`);
        }
      }
    }, 18);
  }

  $('#aiClose').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };
  $('#aiSend').onclick = () => ask($('#aiQ').value);
  $('#aiQ').addEventListener('keydown', e => { if (e.key === 'Enter') ask($('#aiQ').value); });
  $('#aiSuggest').querySelectorAll('button').forEach(b => b.onclick = () => ask(b.textContent));
  document.querySelectorAll('.ai-entry').forEach(b => b.onclick = open);
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();

// 导航搜索：回车进结果页
document.querySelectorAll('.search input').forEach(i => {
  i.addEventListener('keydown', e => {
    if (e.key === 'Enter' && i.value.trim()) {
      location.href = 'search.html?q=' + encodeURIComponent(i.value.trim());
    }
  });
});
