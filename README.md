# myBlog

[![CI](https://github.com/1243071810/myblog/actions/workflows/ci.yml/badge.svg)](https://github.com/1243071810/myblog/actions/workflows/ci.yml)

> 个人技术博客全栈项目：**三端一体，一条 API 真源**。
> Web 阅读端 + 微信小程序读者端 + Express 后端，SQLite 单文件跑通，零外部数据库依赖。

## 架构

```text
┌─────────────────┐   ┌──────────────────┐
│   blog-web      │   │  blog-miniapp    │
│  Vite+React 19  │   │  Taro+React 18   │
│  阅读 / 写作台   │   │  微信小程序读者端 │
└────────┬────────┘   └────────┬─────────┘
         │   同一套 /api 接口    │
         └──────────┬───────────┘
                    ▼
         ┌─────────────────────┐
         │      blog-api       │
         │ Express 5 + JWT     │
         │ 站主白名单 / Agent   │
         └──────────┬──────────┘
                    ▼
         ┌─────────────────────┐
         │  node:sqlite 单文件  │
         │   blog.db（备份+FTS）│
         └─────────────────────┘
```

- **一套后端、两端共用**：web 和小程序调同一批 `/api/*` 路由、同一套 JWT，权限规则（站主白名单）一处配置两端生效
- **shared/**：两端共用的 TS 类型定义
- **docs/**：路线图、小程序说明、上线手册、部署脚本（见文末索引）

## 三端一览

| 目录 | 是什么 | 关键技术 |
|---|---|---|
| `blog-api/` | 后端 API：文章/TIL/系列/项目/搜索/AI 问答/Agent 工作台 | Express 5 · node:sqlite · JWT · FTS5 |
| `blog-web/` | 网页端：阅读、写作台、AI 问答、我的管理 | Vite · React 19 · TS · Tailwind 4 |
| `blog-miniapp/` | 微信小程序：读者端 + 站主工作台（单页壳零白闪） | Taro 4 · React 18 · TS |
| `shared/` | 两端公共类型 | TypeScript |

## 快速开始

```bash
# 后端（Node >= 22.13，需内置 node:sqlite）
cd blog-api && npm i && npm run dev        # http://localhost:3000

# 网页端
cd blog-web && npm i && npm run dev        # http://localhost:5173

# 小程序（产物给微信开发者工具导入 blog-miniapp/dist）
cd blog-miniapp && npm i
npm run dev:weapp                          # 开发 watch
npm run build:weapp                        # review 提审包
npm run build:weapp:full                   # full 完整包
```

测试数据：`cd blog-api && node seed.mjs`（只动 demo 用户数据）。

## 权限与合规设计

- **站主白名单**（`OWNER_USERNAMES`，.env）：只有站主能发文/改文/用工作台；登录互动（点赞/收藏）对所有用户开放。前后端双保险，个人主体合规的核心
- **小程序双模式**：`build:weapp` 出 review 提审版（发布/AI/工作台全藏），`build:weapp:full` 出 full 完整版（站主登录后可见）；AI 问答按定稿留 web 端
- **部署实参**（域名/IP）只存本地 `docs/deploy/params.local`（gitignore），仓库内一律占位符

## 文档索引

| 文档 | 内容 |
|---|---|
| [docs/ROADMAP.md](docs/ROADMAP.md) | **待办唯一权威**：六阶段路线图 + 收尾清单 |
| [docs/LAUNCH.md](docs/LAUNCH.md) | 上线执行手册（三线并行 + 时间表 + 验收清单） |
| [docs/MINIAPP.md](docs/MINIAPP.md) | 小程序信息架构与实现说明 |
| [docs/deploy/DEPLOY.md](docs/deploy/DEPLOY.md) | 服务器部署手册 + 备案材料模板 |
| [docs/design/DESIGN-SPEC.md](docs/design/DESIGN-SPEC.md) | 设计规范 |

## License

MIT
