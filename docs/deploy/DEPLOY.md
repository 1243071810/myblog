# 服务器部署手册（docs/deploy）

> 目标：把 blog-api 部署到你的阿里云轻量服务器，HTTPS + 域名 + 每日备份。
> 前提：域名已实名 + ICP 备案通过 + 域名 A 记录已指向服务器公网 IP + 防火墙放行 22/80/443。
> 全程不经过 Gitee/GitHub：代码本地打包直传。

## 真实参数（域名 / IP）

**不在本文件里**——真实值与照抄命令都在 `docs/deploy/params.local`（本地文件，已被 .gitignore 排除，不进 git）。执行部署时打开那个文件从上到下照抄即可，本文档是通用步骤说明。

## 第 0 步：DNS 解析（备案通过后第一天做）

阿里云控制台 → 域名 → 域名列表 → 你的域名 → 解析 → 添加两条 A 记录（主机记录 `@` 和 `www`，记录值都填服务器公网 IP）。

## 第 1 步：本地上传代码（不依赖 Gitee）

本机 git-bash（仓库根目录）执行：

```bash
SERVER=root@你的服务器IP bash docs/deploy/upload.sh
```

作用：把 `blog-api/`（排除 node_modules / .env / 数据库 / .git）打包 scp 到服务器 `/opt/myblog/`。

## 第 2 步：填写生产配置

```bash
ssh root@你的服务器IP
cp /opt/myblog/docs/deploy/env.prod.example /opt/myblog/blog-api/.env
vi /opt/myblog/blog-api/.env
```

必填项：`JWT_SECRET`（随机 32 字节 hex，生成命令模板里有）、`WECHAT_APPSECRET`、`OWNER_USERNAMES`（你自己的账号名，逗号分隔）；LLM/搜索 key 按需。

## 第 3 步：一键部署

```bash
DOMAIN=你的域名 bash /opt/myblog/docs/deploy/setup-server.sh
```

装 Node 22 + Nginx + Let's Encrypt 证书（自动续期）+ pm2 守护 + 每日 04:30 备份 cron。

## 第 4 步：迁移本地数据（首次上线）

```bash
# 本机：停掉本地服务后把库传上去
scp blog-api/blog.db blog-api/agent-checkpoints.db root@你的服务器IP:/opt/myblog/blog-api/
ssh root@你的服务器IP 'pm2 restart blog-api'
```

⚠️ **此步仅限首次上线（空库初始化）。** 上线之后线上库就是数据主本（有真实用户/内容/题库），本地库只是开发沙盒——两边会各自分叉。**再整库 scp 覆盖会丢光线上新增数据**，需要带数据上线上时只推增量 SQL（或先拉线上库合并），反方向（线上拉回本地）才是安全的。服务器每日备份在 `/opt/backups/`（每库保留 7 份）。

## 第 5 步：验收

```bash
curl https://你的域名/api/health   # 200 且返回 {"ok":true} 即通
curl https://你的域名/api/posts    # 文章列表正常
```

小程序后台（mp.weixin.qq.com → 开发管理 → 开发设置 → 服务器域名）request 合法域名填 `https://你的域名`，然后构建正式包：

```bash
# full 完整版（体验版/站主自用；RELEASE_MODE 走 npm 参数，不能用环境变量前缀，见 blog-miniapp/scripts/build.mjs）
API_BASE=https://你的域名/api npm run build:weapp:full
# review 提审版（给微信审核，发布/AI/工作台全藏）：npm run build:weapp
```

## 日常运维速查

**平时巡检（免输 IP）**：`bash docs/deploy/check.sh` —— 子命令 `errors` / `errors all` / `api` / `bans`

**复制区 ① 本地 git-bash（仓库根目录）**

```bash
bash docs/deploy/deploy.sh              # 一键上线（前后端+验收）
bash docs/deploy/check.sh               # 一键全查（状态+报错+接口）
bash docs/deploy/check.sh errors        # 新增报错（看过即已读）
bash docs/deploy/check.sh errors all    # 报错完整原文
bash docs/deploy/check.sh api           # 接口频率
bash docs/deploy/check.sh bans          # fail2ban 封了谁
bash docs/deploy/env-sync.sh pull       # 服务器 .env 拉回本地备份
bash docs/deploy/env-sync.sh push       # 本地 .env 推上并重启
ssh myblog                              # 登进服务器
```

**复制区 ② 服务器里（提示符 root@iZ...）**

```bash
bash /opt/myblog/docs/deploy/check-all.sh         # 一键全查
bash /opt/myblog/docs/deploy/check-errors.sh      # 新增报错
bash /opt/myblog/docs/deploy/check-errors.sh all  # 报错完整原文
bash /opt/myblog/docs/deploy/top-api.sh           # 接口频率
fail2ban-client status                            # 封禁总览
fail2ban-client status sshd                       # SSH 封了谁
fail2ban-client unban 1.2.3.4                     # 解封某个 IP
grep 'Failed password' /var/log/auth.log | tail -20   # 谁在爆破
grep 'Accepted' /var/log/auth.log | tail -10          # 谁成功登录过
pm2 status                                        # 进程活着吗
pm2 logs blog-api --lines 50                      # 最近日志
pm2 restart blog-api                              # 重启后端
cd /opt/myblog/blog-api && node scripts/backup.mjs /opt/backups   # 手动备份
exit                                              # 退回本地
```

**出事了（对症状下药）**

| 症状 | 怎么查 |
|---|---|
| 网站/接口打不开 | `curl https://域名/api/health` → 502/超时 跑 `check.sh` 看报错；**日志干净 = 重启窗口误伤**，过一分钟再试 |
| 功能报错 / 500 | `check.sh errors`（要完整堆栈加 `all`） |
| 接口 504 | 慢任务超网关上限——`/api/agent`（LLM 系）已放宽到 300s；出卡这类仍嫌长就改异步任务（秒回+轮询） |
| 疑似被攻击 | `check.sh bans` + 复制区②的爆破查询 |
| 看流量 / 读放大 | `check.sh api` |

**三句话备忘**：SSH 爆破 1h 3 次封 24h、三进宫封 1 周（recidive）· 400/404 噪声是扫描器，拦住即健康 · 三本账：登录 `auth.log` / 报错 pm2 日志 / 流量 nginx `access.log`

## 可视化管理正式服数据（本地 GUI 改库）

> 适用：改用户、批量修数据、清脏数据等需要直接动 `blog.db` 的场景。
> 改文章/内容请走 Web 写作台，不必用本流程。
> 原理：SQLite 是单文件数据库，可以用 GUI 打开编辑。
> **关键约束：整文件覆盖会丢更新**——你下载快照到上传之间，正式服若有注册/点赞/发文，覆盖后这些操作全没。因此分两种做法：

### 工具准备（一次性）

- [DB Browser for SQLite](https://sqlitebrowser.org/)（轻量免费）或 [DBeaver](https://dbeaver.io/)（免费社区版）
- 本机 git-bash（执行 scp）

### 做法 1：短维护窗（快速改动，停机 = 你的编辑时间）

适合一两分钟能改完的事。**顺序不能反**——先停服再下载，否则窗口期写入会丢。

```bash
SERVER=root@你的服务器IP

# 1. 先备份 + 停服（停服后库不再变化，下载到的必然是最新数据）
ssh $SERVER 'cd /opt/myblog/blog-api && node scripts/backup.mjs /opt/backups && pm2 stop blog-api && ls /opt/backups'

# 2. 下载最新快照并改名（从输出里找形如 2026-01-01-blog.db 的文件）
scp $SERVER:/opt/backups/2026-01-01-blog.db ./blog.db

# 3. 本地 GUI 打开 blog.db 编辑，Ctrl+S 保存后关闭工具
#    （表结构速查见下方「常用表」）

# 4. 传回并起服
scp blog.db $SERVER:/opt/myblog/blog-api/blog.db
ssh $SERVER 'pm2 restart blog-api'

# 5. 验证
curl https://你的域名/api/health   # 200 即正常
curl https://你的域名/api/posts    # 列表数据符合预期
```

### 做法 2：SQL 增量（复杂/耗时改动，在线执行，零停机）

适合要慢慢看、慢慢改的场景。GUI 只用来**看**，改动写成 SQL 打补丁——只应用你的增量，不碰别人的新写入。

```bash
SERVER=root@你的服务器IP

# 1. 出快照下载（服务不中断；快照是 VACUUM INTO 生成的一致性拷贝）
ssh $SERVER 'cd /opt/myblog/blog-api && node scripts/backup.mjs /opt/backups && ls /opt/backups'
scp $SERVER:/opt/backups/2026-01-01-blog.db ./blog.db

# 2. GUI 打开 blog.db 浏览数据：找到目标行、看清 id 和字段、确定要改成什么。
#    不要在 GUI 里改！把改动写成 SQL，例如：
#    UPDATE posts SET summary='新摘要' WHERE id=3;
#    UPDATE users SET username='newname' WHERE id=5;

# 3. 在服务器上对运行中的库执行这几条 SQL（示例，换成你的语句）
ssh $SERVER "node -e \"
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('/opt/myblog/blog-api/blog.db');
db.exec('UPDATE posts SET summary=\\'新摘要\\' WHERE id=3');
console.log('done');
db.close();
\""

# 4. 验证（无需停服）
curl https://你的域名/api/posts
```

小技巧：在 GUI 的「执行 SQL」标签页写好语句、点运行确认影响行数符合预期后，把同一条语句复制到服务器执行即可；本地那份快照只是沙盘，改坏了也无所谓。

### 常用表

| 表 | 内容 |
|---|---|
| `posts` | 文章（标题 / 内容 / 摘要 / 状态） |
| `users` | 用户（用户名 / 密码哈希） |
| `tags` / `post_tags` | 标签及文章关联 |
| `tils` / `series` / `projects` | TIL / 系列 / 项目 |
| `post_likes` / `post_favorites` | 点赞 / 收藏 |

### 怎么选

| 场景 | 用哪个 |
|---|---|
| 改一两处，几分钟搞定 | 做法 1（挑低峰停一下） |
| 要研究数据、改很多行、耗时不确定 | 做法 2（SQL 增量，不停服） |
| 改文章内容 | 都不用，走 Web 写作台 |

### 变更留痕：SQL 脚本进 git（大厂"变更即代码"的平价版）

每次数据变更，把**最终执行的那几条 SQL** 存进仓库，git 历史就是"库被动过什么"的完整答案：

```bash
mkdir -p docs/deploy/changes
# 文件名 = 日期 + 目的，例如 docs/deploy/changes/2026-01-01-fix-post-3-summary.sql
```

脚本格式：开头注释写清目的、预期影响行数、是否已本地验证，正文就是执行过的语句——

```sql
-- 2026-01-01 修正文章 3 摘要错别字
-- 预期影响 1 行；已在本地 blog.db 演练通过
UPDATE posts SET summary='新摘要' WHERE id=3;
```

配套纪律：

1. **先本地演练**：脚本先在下载到本地的快照上跑一遍（GUI「执行 SQL」页即可），确认影响行数符合预期，再上生产
2. **执行的就是脚本里的**：不要在服务器上现场改语句；要改就改文件、重新演练
3. **做完即提交**：执行成功后 `git add docs/deploy/changes/ && git commit`，commit 信息写清动了什么
4. 出问题时翻 `changes/` 目录，比翻聊天记录快得多

### 注意

- **永远先出快照再动手**：`backup.mjs` 用 `VACUUM INTO` 做一致性快照，服务运行中也能安全备份；每库自动保留最近 7 份
- **禁止在线整文件覆盖**：服务运行期间绝不 `scp` 覆盖 `blog.db`——窗口期的注册/点赞/发文会被顶掉
- **做法 1 顺序不能反**：必须"停服 → 下载 → 改 → 上传 → 起服"，不是"下载 → 改 → 停服 → 上传"
- `blog.db` 与 `agent-checkpoints.db` 是两个库，按需分别处理
- 改坏了的回滚：`ls /opt/backups/` 找改之前的快照，停服 → 覆盖 → 起服
- **`.env` 变更后跑 `env-sync.sh pull`**：`docs/deploy/env.prod.local` 是生产密钥的本地孤本备份（gitignore），服务器改过配置就拉回来一份，出事 30 秒恢复

---

# 备案材料模板（照抄改名字即可）

**域名 ICP 备案（阿里云备案系统）**

| 字段 | 填写内容 |
|---|---|
| 主办者性质 | 个人 |
| 网站名称 | `赵同学的学习笔记`（2026-12-21 定稿；**不带博客/论坛/社区/科技/网络/新闻字样**） |
| 网站域名 | 主域名不带 www（如 `example.cn`） |
| 服务内容 | 其他 / 个人主页 |
| 备注 | 个人学习记录、技术笔记分享，非经营性网站 |

**小程序备案（mp 后台「备案」）**

| 字段 | 填写内容 |
|---|---|
| 服务内容声明 | 个人技术博客的内容展示与文章浏览，为用户提供技术文章的阅读、搜索与收藏服务 |
| （不要写） | AI、自动写作、用户发文、社区、论坛 |

**小程序提审（mp 后台「版本管理 → 提交审核」）**

| 字段 | 填写内容 |
|---|---|
| 类目 | 工具（子类按可选列表，如效率/信息查询） |
| 简介 | 个人技术博客的文章展示与阅读小程序 |
| 截图 | 首页 / 详情 / 搜索 / 我的，全部游客视角 |

**mp 后台「用户隐私保护指引」登记项**：收集 openid、用户名；用途=账号标识与点赞收藏记录；不申请其他权限。
