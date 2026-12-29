-- 2026-12-28 题库分类对齐系列入口 + 新增「工程化实战 · 项目设计速查」
-- 背景：系列卡的「题库」入口按 qa_sets.category == series.name 配对（series.tsx），
--       两个题集的分类名与任何系列名都不等 → 入口隐形；改名对齐后自动点亮。
-- 影响：UPDATE 2 行 + 新增题集 1 个（id=4）含 3 题；已在线上执行并自检配对 4/4。
-- 注意：本次执行前未跑 backup.mjs（违反变更 SOP，事后补记此文留痕）——下次动手前先：
--       cd /opt/myblog/blog-api && node scripts/backup.mjs /opt/backups

-- ① 运维题集挂到「项目：前端稳定性监控」系列卡
UPDATE qa_sets SET category = '项目：前端稳定性监控' WHERE id = 2 AND category = '运维与稳定性';

-- ② 浏览器缓存题集挂到「性能调优」系列卡
UPDATE qa_sets SET category = '性能调优' WHERE id = 3 AND category = '浏览器缓存与性能';

-- ③ 新题集（category 与系列「工程化实战」同名，建完即挂卡）——线上经 POST /api/qa 写入，等价 SQL：
INSERT INTO qa_sets (id, title, intro, category, sort) VALUES (
  4,
  '工程化实战 · 项目设计速查',
  '项目深挖环节的三连追问链——接口层收敛 → 复用层封装 → 登录态治理。每题含「开口稿要点 + 真实代码锚点 + 追问弹药」，三题连讲即成工程化叙事线。',
  '工程化实战',
  3
);

-- 三道面试卡（followups 以 \n 分隔存储）
INSERT INTO qa_items (set_id, question, answer, example, followups, sort) VALUES
(4, '你们项目怎么做异常处理 / 错误提示的？',
 '三层收口：①服务端错误统一 { message } + 语义化状态码（401 未认证/403 无权限/404 不存在/400 参数错），app.js 尾部 404 兜底 + 四参错误中间件（JSON 解析失败回 400、漏网异常回 500）；②前端 api() 单点解包成 ApiError(status, message)，网络挂/502 空响应也走同一错误分支；③页面层 catch 拿 message 直接给用户——toast 或渲染在页面上（空白页最难排查）。小程序同构复刻，透传微信 errMsg。',
 'myBlog 全站请求都走 api()；502 事故排障时统一错误形状让前端零改动。',
 '怎么避免每个接口重复判错？\n全局异常和未捕获异常怎么办？', 0),
(4, '封装过什么组件 / 工具函数？',
 '三个有设计决策的：①api() 请求封装——自动拼 /api、自动带 Bearer、统一 ApiError、401 自动登出，web（fetch）与小程序（Taro.request）同构；②useSite() 资料 Hook——取资料+默认值合并+未配置门禁，缓存 key 带用户 id 防切号串数据（踩过的坑）；③AuthProvider 登录态 Context——首屏从 localStorage 解 JWT 恢复、监听登出事件全局同步。另有全局 Toast、RequireAuth 路由守卫、Markdown 渲染器、确认弹窗等。',
 'myBlog 的 client.ts 只有约 30 行，四个关注点收敛一处，业务层零感知。',
 '为什么要两份同构实现？\n封装怎么保证好用？', 1),
(4, '登录态失效（401）你们怎么统一处理的？',
 '两端 API 客户端最底层统一拦截：带 token 且非登录接口的 401 → 清 token 与权限标记 → 广播登出事件（web window / 小程序 eventCenter）→ 登录态 Context 切回未登录（用户无感）→ 弹「登录已过期」提示（5 秒冷却防连环弹）。登录接口自身 401（密码错）排除不误触；403 只提示无权限、不清登录态。JWT 7 天过期 + 401 兜底双保险。',
 'myBlog 真实上线实现；彩蛋：曾因换 JWT 签名密钥全员 token 失效重登，事故复盘后才加的自动登出。',
 '为什么不直接跳登录页？\ntoken 过期是前端还是后端判断？', 2);

-- 验证（预期 4 个题集的 category 都能在 series.name 里找到）：
-- SELECT q.id, q.category, (SELECT COUNT(*) FROM series s WHERE s.name = q.category) AS matched FROM qa_sets q;
