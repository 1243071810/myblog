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

之后每次只传 `.db` 文件即可；服务器每日备份在 `/opt/backups/`（每库保留 7 份）。

## 第 5 步：验收

```bash
curl https://你的域名/api/health   # 200 即通
curl https://你的域名/api/posts    # 文章列表正常
```

小程序后台（mp.weixin.qq.com → 开发管理 → 开发设置 → 服务器域名）request 合法域名填 `https://你的域名`，然后构建正式包：

```bash
RELEASE_MODE=full API_BASE=https://你的域名/api npm run build:weapp
```

## 日常运维速查

| 事项 | 命令 |
|---|---|
| 重启服务 | `pm2 restart blog-api` |
| 看日志 | `pm2 logs blog-api` |
| 更新代码 | 本机重跑 upload.sh → 服务器 `pm2 restart blog-api` |
| 手动备份 | `cd /opt/myblog/blog-api && node scripts/backup.mjs /opt/backups` |
| 恢复备份 | 停服 → 用备份文件覆盖 `blog.db` → `pm2 restart blog-api` |
| 证书续期检查 | `certbot renew --dry-run`（cron 已自动续） |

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
