#!/usr/bin/env bash
# 【脚本】本地打包直传：把 blog-api + 部署脚本传到你的服务器（不经过 Gitee/GitHub）。
# 用法（本机 git-bash 里执行，仓库根目录）：
#   SERVER=root@服务器公网IP bash docs/deploy/upload.sh
# 说明：排除 node_modules / .env / *.db / .git——依赖在服务器上 npm ci，密钥和数据库走单独步骤（见 DEPLOY.md）。
set -euo pipefail

SERVER="${SERVER:?用法：SERVER=root@服务器公网IP bash docs/deploy/upload.sh}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cd "$ROOT"
tar --exclude='node_modules' --exclude='.env' --exclude='*.db' --exclude='.git' \
  -czf "$TMP/blog-api.tar.gz" blog-api docs/deploy

scp "$TMP/blog-api.tar.gz" "$SERVER:/tmp/blog-api.tar.gz"
# 更新安全：整目录重建前先把 .env、node_modules 和 *.db 挪开、解包后放回（首次部署时它们本来就不存在，自动跳过）
ssh "$SERVER" bash -s <<'REMOTE'
set -euo pipefail
mkdir -p /opt/myblog
KEEP=/tmp/myblog-keep
rm -rf "$KEEP" && mkdir -p "$KEEP"
if [ -f /opt/myblog/blog-api/.env ]; then cp -a /opt/myblog/blog-api/.env "$KEEP/.env"; fi
if [ -d /opt/myblog/blog-api/node_modules ]; then mv /opt/myblog/blog-api/node_modules "$KEEP/node_modules"; fi
if ls /opt/myblog/blog-api/*.db >/dev/null 2>&1; then mv /opt/myblog/blog-api/*.db "$KEEP/"; fi
rm -rf /opt/myblog/blog-api /opt/myblog/docs/deploy
tar -xzf /tmp/blog-api.tar.gz -C /opt/myblog
if [ -f "$KEEP/.env" ]; then mv "$KEEP/.env" /opt/myblog/blog-api/.env; fi
if [ -d "$KEEP/node_modules" ]; then mv "$KEEP/node_modules" /opt/myblog/blog-api/node_modules; fi
if ls "$KEEP"/*.db >/dev/null 2>&1; then mv "$KEEP"/*.db /opt/myblog/blog-api/; fi
rm -rf "$KEEP" /tmp/blog-api.tar.gz
echo UPLOAD_OK
REMOTE

echo "上传完成（.env / node_modules / *.db 已自动保留）。"
echo "  首次部署：ssh $SERVER 后 cp /opt/myblog/docs/deploy/env.prod.example /opt/myblog/blog-api/.env 填写，再跑 setup-server.sh"
echo "  日常更新：ssh $SERVER 'cd /opt/myblog/blog-api && npm ci --omit=dev && pm2 restart blog-api'（package.json 没变可跳过 npm ci）"
