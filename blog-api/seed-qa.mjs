// 【脚本】题库种子：node seed-qa.mjs —— 把面试题批量灌进 qa_sets/qa_items（同名题集已存在则跳过）。
// 加新批次：仿照 SETS 数组再加一项，重跑脚本即可。
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(new URL('./blog.db', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

const SETS = [
  {
    title: '网络与 Express 面试速查',
    category: 'Node 实战与进阶',
    sort: 0,
    intro:
      '前端/全栈面试里网络与 Express 相关的 15 道高频题，按出现频率从高到低排，每题含「一句话答 + 项目例子 + 常见追问」。' +
      '备考顺序建议：1 → 5 → 4（背熟自己代码）→ 2 → 3 → 6，其余过一遍概念即可。',
    items: [
      {
        q: '什么是中间件？执行原理？',
        a: 'Express 应用是一串中间件组成的流水线。每个中间件是 (req, res, next) 三参数函数，干完活调 next() 交给下一个；不调 next 也不响应，请求就卡死。请求从头穿到路由处理器为止，响应回来不再走一遍。',
        e: 'router.post(\'/\', auth, ownerOnly, handler)——两个门卫逐个放行，全过才进发文章函数。',
        f: ['中间件不调 next() 会怎样？', 'Express 和 Koa 中间件模型的区别？'],
      },
      {
        q: '从输入 URL 到页面显示，经历了什么？',
        a: 'DNS 解析域名 → TCP 三次握手（HTTPS 加 TLS 握手）→ 发 HTTP 请求 → 服务器返回 HTML → 浏览器边解析边发子资源请求 → 构建 DOM/CSSOM → 合成渲染树 → 布局绘制。静态资源每个环节都可能命中缓存直接跳过网络。',
        e: '我博客上线后 DNS 解析 gozhaojxi.cn 到服务器 IP，nginx 发 HTML/JS，浏览器再拉 /api 数据。',
        f: ['DNS 解析具体几步？递归和迭代查询是什么？', 'TCP 为什么是三次握手不是两次？'],
      },
      {
        q: '强缓存 / 协商缓存的区别与判断流程？',
        a: '强缓存看 Cache-Control: max-age / Expires，没过期直接用本地（200 from cache）不发请求；过期进协商缓存：带 If-Modified-Since / If-None-Match 问服务器变没变，没变回 304 省流量，变了回 200 新文件。Last-Modified 按修改时间比，ETag 按内容哈希比，大文件常用「大小+修改时间」折中。',
        e: '我写过一篇《HTTP 缓存怎么选》把两层缓存和 Node 304 中间件实现讲透，面试前读一遍就是复习。',
        f: ['ETag 的强校验和弱校验（W/ 前缀）区别？', '用户刷新（F5）和强刷（Ctrl+F5）分别走哪层缓存？'],
      },
      {
        q: '手写一个登录鉴权中间件。',
        a: '取 Authorization: Bearer 头 → jwt.verify 验签名和过期 → 失败返回 401，成功把 payload 挂到 req.user 再 next()。',
        e: '就是我项目里 middleware/auth.js 的原文——里面还有 optionalAuth（可选登录）和 ownerOnly（白名单）两个变体。',
        f: ['token 放 localStorage 还是 cookie？各自的安全风险？', '怎么实现 token 刷新/注销（JWT 无状态怎么办）？'],
      },
      {
        q: '跨域怎么解决？',
        a: '浏览器同源策略拦的。① CORS：服务端加 Access-Control-Allow-Origin（最正规）；② 反向代理：开发用 Vite proxy、上线用 nginx proxy_pass 转发成同源；③ JSONP / postMessage 老技巧提一嘴。复杂请求会先发 OPTIONS 预检。',
        e: '我们开发时 Vite 把 /api 转给 3000，上线 nginx 同理——同源，根本碰不到跨域。',
        f: ['预检请求什么时候触发？', 'CORS 带 cookie 时有什么要求（withCredentials）？'],
      },
      {
        q: '错误处理中间件怎么工作？',
        a: '四参数 (err, req, res, next) 是身份证，注册在所有路由之后。任何环节 next(err) 或抛错，Express 跳过正常中间件直奔它。Express 5 下 async 抛错会自动流进来——v4 时代必须手动 try/catch，这是两代最大的体验差别。',
        e: 'app.js 尾部统一错误兜底；业务里 next(e) 和直接 res.status(403) 两条路都在用。',
        f: ['Express 4 的 async 错误为什么抓不住？', '错误中间件写了但没生效，可能是什么原因？'],
      },
      {
        q: 'req.params / req.query / req.body 的区别？',
        a: 'params 是路径参数（/posts/:id 的 id）；query 是问号后的查询串（?page=2）；body 是请求体——必须先挂 express.json() 中间件才有值，否则 undefined。',
        e: 'req.params.id 改文章、req.query.category 筛选、req.body.title 发布——每个接口都在用。',
        f: ['body 为什么默认解析不了？', '怎么防止 params 被注入（id="mine" 这类）？'],
      },
      {
        q: 'nginx 是干嘛的？反向代理和正向代理的区别？',
        a: 'nginx 是高性能静态资源服务器 + 反向代理。正向代理替客户端干活（翻墙、公司代理，服务器不知道谁在访问）；反向代理替服务器干活（用户以为在跟 nginx 说话，它把请求转给后端集群，客户端不知道后面有几台机器）。',
        e: '我的 nginx 干两件事：发 web 静态产物、把 /api 反代给 blog-api。',
        f: ['负载均衡的常见策略（轮询、权重、IP 哈希）？', 'nginx 和 Node 直接对外的区别？'],
      },
      {
        q: '你们项目怎么部署的？',
        a: '阿里云轻量 2核2G + 域名备案 + HTTPS（Let\'s Encrypt 自动续期）。nginx 发静态 + /api 反代给 Express，pm2 守护崩溃自动拉起；数据是 SQLite 单文件，每天 cron 备份留 7 份；小程序走 HTTPS 合法域名调同一套接口。',
        e: '整套是我自己写的部署脚本（一键装环境+证书+备份），备案到上线全程走通过。',
        f: ['pm2 守护的原理（cluster 模式）？', 'SQLite 单文件怎么在线备份？'],
      },
      {
        q: '中间件执行顺序由什么决定？',
        a: '注册顺序，先注册先执行，错误处理永远最后。经典 bug：express.json() 注册在路由后，req.body 就是 undefined。',
        e: 'app.js 里中间件注册次序就是活教材：json 解析 → 路由 → 404 → 错误处理。',
        f: ['路由匹配的顺序问题（/mine 会被 /:id 吃掉）？'],
      },
      {
        q: '中间件有哪些类型？',
        a: '① 应用级 app.use() ② 路由级 router.use() ③ 错误处理（四参数，放最后）④ 内置（express.json()、express.static()）⑤ 第三方（cors、morgan）。',
        e: 'auth/ownerOnly 是路由级；app.js 解析 JSON 是内置的。',
        f: ['express.static 的工作原理？什么时候需要它？'],
      },
      {
        q: 'webpack / Vite 的热更新原理？',
        a: 'dev server 起本地服务 + WebSocket 长连接。文件变 → 重编译改动的模块 → socket 推给浏览器 → 热替换（HMR）保留页面状态，替换不了就整页刷新。Vite 快是因为开发时用原生 ESM 按需编译，webpack 要全量打包。',
        e: '天天看着 Vite 改一行字页面就变，背后就是这条通道。',
        f: ['HMR 的边界：什么修改会导致整页刷新？', 'Vite 生产环境为什么又用 Rollup 打包？'],
      },
      {
        q: '中间件里忘了调 next() 会怎样？',
        a: '请求卡死直到超时——下一个中间件永远等不到。要拦截就必须自己 res.status(401).end() 结束响应；既不 next 也不响应是 bug。',
        e: 'auth 中间件里 401/403 直接 res.json 返回、成功才 next()——这就是标准写法。',
        f: ['next() 调两次会怎样？'],
      },
      {
        q: '手写一个静态资源服务器，要注意什么？',
        a: '把 URL 路径拼到静态目录 → 【关键】防目录穿越（过滤 ../ 和绝对路径，校验结果必须仍在静态目录内）→ 文件不存在 404 → 读文件回响应 + 按扩展名设 Content-Type。安全意识比语法重要。',
        e: '我部署时这块交给 nginx 专职干，但自己实现过一遍，知道 /../../etc/passwd 这类攻击要防。',
        f: ['Content-Type 怎么按扩展名映射？', '大文件为什么要用流式 pipe 而不是 readFile？'],
      },
      {
        q: '中间件思想的横向对比？（加分）',
        a: 'Koa 洋葱模型（await next() 请求响应各穿一层）、axios 拦截器（请求/响应两个钩子）、前端路由守卫本质相同——把公共处理从业务里摘出来串成链。',
        e: '我博客的鉴权、白名单、日志都是中间件串出来的，业务函数里只写业务。',
        f: ['Koa 洋葱模型里 await next() 前后各能干什么？'],
      },
    ],
  },
];

let added = 0;
for (const s of SETS) {
  const exists = db.prepare('SELECT id FROM qa_sets WHERE title = ?').get(s.title);
  if (exists) {
    console.log(`跳过（已存在）：${s.title}`);
    continue;
  }
  const r = db.prepare('INSERT INTO qa_sets (title, intro, category, sort) VALUES (?, ?, ?, ?)')
    .run(s.title, s.intro, s.category, s.sort);
  const setId = Number(r.lastInsertRowid);
  s.items.forEach((it, i) => {
    db.prepare('INSERT INTO qa_items (set_id, question, answer, example, followups, sort) VALUES (?, ?, ?, ?, ?, ?)')
      .run(setId, it.q, it.a, it.e, (it.f || []).join('\n'), i);
    added++;
  });
  console.log(`已建题集：${s.title}（${s.items.length} 题）`);
}
console.log(`完成：新增 ${added} 题`);
