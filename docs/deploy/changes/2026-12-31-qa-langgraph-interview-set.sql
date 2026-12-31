-- 2026-12-31 题库新增「LangGraph 内容生产线面试速查」（模拟面试 8 连问沉淀）
-- 背景：LangGraph 阶段⑥ 模拟面试问答链（interrupt 位置 → 双库写锁 → 草稿不丢 → checkpoint 可删性
--       → run_id/thread_id → 搜索重调 → checkpoint 粒度），灌入站主私有题库 /qa 复习。
-- 影响：新增题集 1 个 + 面试卡 8 张；线上 set_id=5、本地 set_id=2（按 title 匹配，勿写死 id）。
--       同日配套 web 端渲染升级（口播答标签、追问「答：」行答案气泡），已发 blog-web-dist（.old 留回滚位）。
-- 注意：本次先插后改（同日内容重写为口播腔终稿 + 追问答），下方 INSERT 即终稿，重跑可复现最终状态。
--       执行前照 SOP 先：ssh root@39.105.20.43 'cd /opt/myblog/blog-api && node scripts/backup.mjs /opt/backups'
-- 反滚：文件末尾「── 回滚 ──」段，精确 DELETE 本题集即可，勿整库恢复（会误伤备份之后的其他写入）。

-- ① 新题集（category 与题集入口分类对齐）
INSERT INTO qa_sets (title, intro, category, sort) VALUES (
  'LangGraph 内容生产线面试速查',
  '阶段⑥内容生产线（LangGraph.js）的 8 道连环追问：从「为什么这么设计」一路钻到「崩溃了会怎样」。备考顺序：先背每题「一句话答」，再用自己的话复述项目例子；第 7 题的四句话是整条链的题眼。',
  'AI Agent 与 LangGraph',
  1
);

-- ② 八道面试卡（followups 换行分隔：问题行 + 「答：」行成对）
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, '用 LangGraph 做内容生产线，比普通函数循环强在哪？', '自动出草稿这件事，普通函数循环也能做；我的理解是，LangGraph 换来的不是「能跑」，而是可观测、可中断、可恢复。我项目里是五节点编排：选题→联网调研→大纲→草稿→存入草稿箱，StateGraph 把流程画成图，走到哪一步随时可检查；贵的调研写作前面有 interrupt，人选卡才烧钱；checkpointer 让跑一半挂掉的流程断点续跑。普通循环这些都得自己手搓，图上还看不见。', '草稿只进 draft、发布必人工审——这套约束直接画在图上，编排本身就是产品设计。', 'StateGraph 的核心概念有哪些？
答：我的理解是三件套：State 状态在节点间流转、Node 节点干活、Edge 边定走向；再加条件边做分支、Send 做并行扇出、reducer 做状态归约。
什么场景用 LangGraph 算过度设计？
答：一次性、三五步、不需要中断恢复的流程，直接写函数就完了。LangGraph 是给「要审批、要恢复、要可观测」的长流程用的——我这套内容生产线正好全占。', '0' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, '为什么 interrupt 人工审批放在贵的调研节点前？', '核心是成本不对称。我的理解是：选题是便宜节点，秒级出 3–5 张卡；调研写作是贵节点，搜索 API 按次收费、长文生成烧 token。人审的是便宜产物，再决定要不要花贵的钱——把选错题的浪费挡在花钱之前。我项目里 interrupt 就卡在调研前：定时出卡、人拍板选哪张，选中才触发调研写作，选错题的成本只是一张卡的 token。', '而且 interrupt 是图上的显式节点，流程走到哪、等谁、能不能恢复都可检查——比散在代码里的 if 强。', 'interrupt 和代码里 if(confirm) 有什么区别？
答：if(confirm) 是散在代码里的弹框，图上看不见，崩了也没法从那恢复；interrupt 是图上的显式中断点，状态存进 checkpointer，能暂停、能恢复、能检查走到哪。
为什么不让 Agent 全自动跑完再审？
答：跑完再审钱已经花出去了——调研写作是最贵的一段。先审便宜的选题卡，就是不给不该写的题烧钱。', '1' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, 'checkpointer 为什么不和业务库共用一个 db？', '我的理解是 SQLite 的写锁是文件级的，一把锁锁全库，不是表级。checkpointer 每步节点都落盘，写得勤；业务库还要伺候读者请求，混在一个文件里两边互相抢锁——Agent 一写 checkpoint 读者就卡，流量一高 Agent 就超时。我项目里把 checkpoint 拆到独立的 agent-checkpoints.db，各拿各的锁。顺带生命周期也分开了：checkpoint 可清可重建，草稿是不能丢的用户资产，分开备份，一边出事不连坐。', '这个拆法顺手兑现了「删掉 Agent 博客照常跑」的定位——checkpoint 文件整个删掉，博客照样跑。', 'SQLite 的锁粒度到底是什么级别？
答：整个数据库文件一把写锁，写的时候别的写入都得排队；读靠 WAL 能并发。所以高频写和业务写混在一个文件里就是互相挡路。
换 PostgreSQL 还有这个问题吗？
答：没这么尖锐——PG 是行级锁加 MVCC，并发写各写各的。但生命周期分离的道理还在：checkpoint 可重建、草稿是资产，备份和清理策略本来就该不一样。', '2' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, '业务库和 checkpoint 都要写，怎么保证草稿不丢？', '我的做法是四层防线。第一是写序：先写业务草稿、再存 checkpoint——草稿是用户资产，checkpoint 只是进度路标，路标丢了可以重走这步，草稿丢了就没了。第二是 run_id 幂等：中断恢复和超时重试都会让节点重跑、副作用执行两次，所以写草稿前先按 run_id 查重，存在就跳过。第三是工程兜底：checkpoint 独立 db 不抢锁，业务写放低峰、批量小、超时重试。第四是对账：run_id 贯穿草稿、checkpoint、指标表，出问题按 id 查得到断点、补得回来。', 'run_id 幂等键在我的路线图里是必做项——interrupt/resume 会重跑节点函数，这个坑是提前防的。', '为什么不先写 checkpoint 再写草稿？
答：顺序反了最危险——checkpoint 记了「这步完成了」，草稿却没落盘，恢复时就真丢了。宁可 checkpoint 缺一步，不可草稿缺。
节点副作用执行两次具体是什么意思？
答：重跑时函数体整个再执行一遍，里面的写库动作也会再做一次，比如再写一条草稿。所以副作用发生前必须查重，不然同一篇进库两回。', '3' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, 'checkpoint 删了会怎样？', '最坏是重跑花点钱，不是丢数据。我的理解是：草稿在业务库，checkpoint 是独立文件，两本账互不牵连；加上 run_id 幂等，重跑时写过的草稿直接跳过。代价有两个：一是正在跑的 run 断点续不上，只能从头跑，搜索和生成重新花钱；二是没有每步状态快照可回放，但指标表带 run_id 还能对账。我敢让它可丢，是因为它本来就是运行时路标，不是用户资产。', '爆炸半径从用户资产缩小到运行成本——checkpoint 敢放独立 db、敢随时清，就是这笔账。', 'checkpoint 需要备份吗？
答：不需要当资产备份，丢了最多重跑；真正要备份的是业务库。checkpoint 库可以清理、可以重建，这是设计出来的，不是疏忽。
正在 interrupt 等审批的 run，checkpoint 被删了会怎样？
答：那条 run 等于失忆，断点恢复不了，只能重开一次从头走。已写过的草稿靠 run_id 跳过，所以顶多重新花钱，不会写重。', '4' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, 'run_id 和 thread_id 有什么区别？', '两个问题两把钥匙。thread_id 是 LangGraph checkpointer 的钥匙，回答「执行跑到哪了」，存状态快照、可重建；run_id 是我的业务幂等键，回答「这份活干过没有」，记在草稿表和指标表、长期留着。一个管进度恢复，一个管防重对账。我打个比方：run_id 是快递订单号，thread_id 是物流节点快照。值可以设成一样，但职责不能混。', '面试官问这个，考的就是分不分得清「业务幂等」和「框架恢复」是两件事。', '把 thread_id 直接设成 run_id 的值行不行？
答：行，一一绑定没毛病，我就是这么用的。但脑子里要清楚：就算值相同，一个是查「干没干过」的防重号，一个是找进度快照的存档键。
interrupt 恢复时用的是哪个 id？
答：用 thread_id——checkpointer 按它找回状态快照接着跑。run_id 不管恢复，它只在副作用发生前被查一次：这活干过没？', '5' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, '重跑时调研节点里的搜索 API 会不会调两次？run_id 管得住吗？', '会调两次，run_id 管不住——也不该管。我的理解是它管结果不管过程：节点重跑时函数体整个再执行一遍，搜索会重复；run_id 只在写草稿那步查重。搜索是只读的，调两次顶多费钱；草稿是写入，写两次就是脏数据。我的方案四句话：写草稿前 run_id 查重防写重；五节点拆细各自存档，挂了只补挂掉的段；搜索结果按 query 缓存；万一重查一次，当买「可恢复」的门票。用术语说：结果幂等兜死，过程幂等尽量压。', '助理写报告的比方：睡着了醒来会重查资料，但交报告前一定看一眼「交过没」——查两次费时间，交两次就是事故。', '被追问「那不就费钱了，为什么选贵的版本」怎么答？
答：不是主动选费钱。崩溃重跑时重查是安全的默认行为，拆节点加缓存已经把概率和金额压得很低；反过来草稿写重是可预防的事故，防它的成本只是一次查重——零成本防线守大危害，低成本优化压小危害。
结果幂等和过程幂等分别指什么？
答：结果幂等是「报告绝不交两遍」，最终产物不重不丢，run_id 保证；过程幂等是「资料尽量不查两遍」，中间调用不重复，靠缓存和 checkpoint 粒度。先把结果做对，再拿过程省钱。', '6' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
INSERT INTO qa_items (set_id, question, answer, example, followups, sort)
SELECT id, 'checkpoint 的粒度怎么定？节点切太细和太粗有什么代价？', '我的定法是把节点当存档点：一段跑完可以存档、可以重做、语义完整的活，才算一个节点。切太粗，挂了整个节点重跑，搜索和生成全白费，中间还插不进审批；切太细，每个边界都写 checkpoint，状态膨胀、图也难读。所以我按三把刀切：贵活边界、人工干预点、易失败步骤，各自成节点。我项目里五节点——选题、调研、大纲、草稿、存入——每个边界都在语义转折点上，也正好落在贵活和审批点上。', '像游戏存档点放 Boss 战前，不是每走一步存一次。调研内部还想省，就再拆「搜索→整理」当子节点，只细化那一段。', '节点之间靠什么传数据？全塞一个全局 state 有什么坑？
答：靠共享 state 传。全塞的坑是 state 越滚越大——中间结果全进去 checkpoint 跟着肥，而且谁都可能改、难对账；所以字段要用 reducer 定义谁怎么合并，只放必要的中间结果。
Send 并行扇出怎么保证不重复写草稿？
答：扇出的子任务并行跑没关系，落库前统一按 run_id 查重拍板——写一次就是一次，「结果幂等」兜在最后一道。', '7' FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';

-- ── 回滚（出事精确逆掉本变更；整库恢复是灾难兜底，不是回滚工具）──
DELETE FROM qa_items WHERE set_id IN (SELECT id FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查');
DELETE FROM qa_sets WHERE title = 'LangGraph 内容生产线面试速查';
