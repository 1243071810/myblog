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
ssh "$SERVER" 'mkdir -p /opt/myblog && rm -rf /opt/myblog/blog-api /opt/myblog/docs/deploy && tar -xzf /tmp/blog-api.tar.gz -C /opt/myblog && rm /tmp/blog-api.tar.gz && echo UPLOAD_OK'

echo "上传完成。下一步（见 docs/deploy/DEPLOY.md）："
echo "  1) ssh $SERVER"
echo "  2) cp /opt/myblog/docs/deploy/env.prod.example /opt/myblog/blog-api/.env 并填写"
echo "  3) DOMAIN=你的域名 bash /opt/myblog/docs/deploy/setup-server.sh"
