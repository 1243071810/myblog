# blog-api

一个用于学习的个人blog后端，技术栈是 **Express 5 + SQLite（Node 内置）+ JWT**。

不需要另外安装数据库，数据保存在项目根目录的 `blog.db` 文件里，首次启动时会自动建表。

## 功能

- 用户注册和登录（bcrypt 加密密码，JWT 鉴权）
- 文章的发布、修改、删除、列表和详情
- 文章列表分页
- 只能修改或删除自己写的文章
- 统一的 404 和错误处理

## 环境要求

- Node.js ≥ 22.13，推荐 24 LTS（需要内置的 `node:sqlite` 模块）

```bash
node -v
```

## 快速开始

```bash
npm i          # 安装依赖
npm run dev    # 开发模式，改代码后自动重启
npm start      # 正式运行
```

终端出现 `blog后端已启动：http://localhost:3000` 就说明启动成功了。

### 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | 服务端口 |
| `JWT_SECRET` | `dev-secret-change-me` | JWT 签名密钥，**上线前必须换成随机长字符串** |

在 Windows PowerShell 中设置环境变量并启动：

```powershell
$env:JWT_SECRET="一串很长的随机字符"; npm start
```

## 目录结构

```
blog-api/
├── src/
│   ├── app.js              入口：创建服务、挂载中间件和路由
│   ├── db.js               数据库连接 + 建表
│   ├── middleware/
│   │   └── auth.js         JWT 登录校验中间件
│   └── routes/
│       ├── auth.js         注册 / 登录
│       └── posts.js        文章增删改查
├── test.http               接口测试文件（VS Code REST Client 插件）
├── blog.db                 SQLite 数据文件（首次启动时自动生成，不要提交到 Git）
└── package.json
```

## 数据表

**users**

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER | 主键，自增 |
| username | TEXT | 用户名，唯一 |
| password | TEXT | bcrypt 加密后的密码 |
| created_at | TEXT | 创建时间 |

**posts**

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER | 主键，自增 |
| title | TEXT | 标题 |
| content | TEXT | 正文 |
| author_id | INTEGER | 作者，关联 `users.id` |
| created_at | TEXT | 创建时间 |
| updated_at | TEXT | 更新时间 |

## 接口文档

接口统一前缀为 `/api`。需要登录的接口要在请求头里带上：

```
Authorization: Bearer <token>
```

| 方法 | 路径 | 需登录 | 说明 |
|---|---|:---:|---|
| POST | `/auth/register` | | 注册 |
| POST | `/auth/login` | | 登录，返回 token（7 天有效） |
| GET | `/posts?page=1&size=10` | | 文章列表，`size` 最大为 50 |
| GET | `/posts/:id` | | 文章详情 |
| POST | `/posts` | ✅ | 发布文章 |
| PUT | `/posts/:id` | ✅ | 修改文章（仅作者本人） |
| DELETE | `/posts/:id` | ✅ | 删除文章（仅作者本人） |

### 示例

**注册 / 登录**

```json
// 请求
{ "username": "tom", "password": "123456" }

// 登录响应
{ "token": "eyJhbGciOi..." }
```

**发布文章**

```json
// 请求
{ "title": "第一篇", "content": "Hello" }

// 响应 201
{ "id": 1 }
```

**文章列表响应**

```json
{
  "list": [{ "id": 1, "title": "第一篇", "created_at": "2026-12-04 07:41:39", "author": "tom" }],
  "total": 1,
  "page": 1,
  "size": 10
}
```

**修改文章**：只传需要修改的字段即可，比如 `{ "title": "改标题" }`。

### 状态码

| 状态码 | 含义 |
|---|---|
| 200 / 201 | 成功 / 创建成功 |
| 400 | 参数错误 |
| 401 | 未登录或 token 过期 |
| 403 | 无权限（操作他人文章） |
| 404 | 资源或接口不存在 |
| 409 | 用户名已存在 |
| 500 | 服务器内部错误 |

错误响应的统一格式：`{ "message": "错误说明" }`

## 接口测试

1. 在 VS Code 中安装 **REST Client** 插件。
2. 打开 `test.http`，先点「登录」上方的 **Send Request**。
3. 再依次发送其他请求，token 和文章 id 会自动带上。

也可以把上面的接口导入 Apifox 或 Postman 测试。

## 已知限制

当前版本用于学习，**不建议直接上线**：

- 开放注册，任何人都能注册并发文章
- JWT 密钥有默认值
- 没有跨域（CORS）配置
- 登录接口没有频率限制
- 没有数据备份

---

# 后续升级路线

按顺序推进，每个阶段完成后都能得到一个可用的版本。

## 阶段一：上线前必改（安全）

- [ ] 关闭开放注册：自己的账号创建好后，删除 `/register` 接口，或通过环境变量控制是否开放
- [ ] 不设默认的 `JWT_SECRET`：没有配置时直接拒绝启动
- [ ] 跨域：安装 `cors` 中间件，只允许自己的前端域名访问
- [ ] 登录限流：用 `express-rate-limit` 限制登录接口，比如每 15 分钟最多 10 次
- [ ] 安全响应头：使用 `helmet`
- [ ] 限制请求体大小：`express.json({ limit: '1mb' })`，并限制标题和正文长度
- [ ] 用 `dotenv` 管理环境变量，新增 `.env.example`

## 阶段二：blog核心功能

- [ ] 文章状态：`status` 字段区分草稿和已发布，公开接口只返回已发布的文章
- [ ] 摘要和封面图：新增 `summary`、`cover` 字段
- [ ] 分类和标签：新增 `categories`、`tags`、`post_tags`（多对多）三张表
- [ ] 按分类或标签筛选：`GET /posts?category=1&tag=node`
- [ ] 搜索：`GET /posts?keyword=xxx`，文章少时用 `LIKE` 就够，文章多了再换成 SQLite FTS5 全文检索
- [ ] 浏览量：新增 `views` 字段，每次查看详情时加 1
- [ ] 正文按原文存 Markdown，渲染交给前端（marked、markdown-it）

## 阶段三：工程化

- [ ] 参数校验：用 `zod` 替换手写的 `if` 判断
- [ ] 分层：把 SQL 抽到 `services/`，路由只负责接收参数和返回结果
- [ ] 统一响应格式和错误类，比如 `{ code, data, message }`
- [ ] 日志：用 `pino` 记录请求和错误日志
- [ ] 自动化测试：用 `node:test` + `supertest` 覆盖主要接口
- [ ] 代码规范：ESLint + Prettier

## 阶段四：扩展功能

- [ ] 图片上传：先用 `multer` 存到本地，之后再迁移到对象存储（阿里云 OSS、腾讯云 COS）
- [ ] 评论：自己实现评论表和审核功能，或者直接接入 Giscus、Waline
- [ ] 后台管理接口：数据统计（文章数、总浏览量）、批量操作
- [ ] RSS 订阅：`GET /rss.xml`
- [ ] 站点地图：`GET /sitemap.xml`，有利于 SEO

## 阶段五：部署上线

- [ ] 购买云服务器（Linux），安装 Node LTS
- [ ] 用 PM2 守护进程，配置开机自启和崩溃自动重启
- [ ] 用 Nginx 反向代理，把 80 和 443 端口转发到 3000
- [ ] 绑定域名，配置 HTTPS 证书（Let's Encrypt 免费证书）
- [ ] 国内服务器需要完成 ICP 备案
- [ ] 数据备份：用 cron 每天备份 `blog.db`，最好同时同步到对象存储
- [ ] 可选：用 Docker 打包部署，用 GitHub Actions 自动发布

## 阶段六：进阶（可选）

- [ ] 改用 TypeScript
- [ ] 数据库迁移到 MySQL，用 Prisma 管理表结构；个人blog继续用 SQLite 也完全够用
- [ ] 用 NestJS 重构，学习模块化、依赖注入等更规范的项目结构
- [ ] 加 Redis 缓存热门文章和文章列表
- [ ] 前台用 Next.js 或 Nuxt 做 SSR，提升 SEO 效果
