#!/usr/bin/env bash
# 【脚本】一键上线：后端上传重启 + 前端构建替换 + 自动验收（把 DEPLOY.md 的日常更新流程固化）。
# 用法（本机 git-bash，仓库根目录）：
#   bash docs/deploy/deploy.sh              # 前后端全上
#   bash docs/deploy/deploy.sh --skip-web   # 只上后端
#   bash docs/deploy/deploy.sh --skip-api   # 只上前端
# 真值全部从 docs/deploy/params.local 读（该文件不进 git）：SSH_LOGIN → 服务器，API_URL → 公网验收。
# 也允许环境变量覆盖：SERVER=root@x.x.x.x bash docs/deploy/deploy.sh。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOCAL_PARAMS="$ROOT/docs/deploy/params.local"
if [ -f "$LOCAL_PARAMS" ]; then
  # SERVER 只在没传环境变量时才从 params.local 取；grep 没匹配到会空，留给出错提示兜底
  [ -n "${SERVER:-}" ] || SERVER="$(grep -m1 '^SSH_LOGIN=' "$LOCAL_PARAMS" | cut -d= -f2- || true)"
  API_URL="$(grep -m1 '^API_URL=' "$LOCAL_PARAMS" | cut -d= -f2- || true)"
fi
SERVER="${SERVER:?用法：bash docs/deploy/deploy.sh（docs/deploy/params.local 里要有 SSH_LOGIN），或 SERVER=root@IP 显式指定}"
echo "服务器：$SERVER"
SKIP_API=0
SKIP_WEB=0
for arg in "$@"; do
  case "$arg" in
    --skip-api) SKIP_API=1 ;;
    --skip-web) SKIP_WEB=1 ;;
    *) echo "未知参数: $arg（可用：--skip-api / --skip-web）"; exit 1 ;;
  esac
done

# ── 后端：测试门禁 → upload.sh（自带 .env/node_modules/*.db 保护）→ 重启 → 内网健康检查 ──
if [ "$SKIP_API" = 0 ]; then
  echo "── 测试门禁（不绿不上线）──"
  (cd "$ROOT/blog-api" && npm test)
  echo "── 后端：上传 + 依赖对齐 + 重启 ──"
  SERVER="$SERVER" bash "$ROOT/docs/deploy/upload.sh"
  # npm ci 保证服务器依赖与 package.json 一致——新依赖没装就是启动即崩（502 的经典成因）
  ssh -n "$SERVER" 'cd /opt/myblog/blog-api && npm ci --omit=dev >/dev/null 2>&1 && pm2 restart blog-api && sleep 2 && curl -sf http://localhost:3000/api/health && echo " <- 内网健康检查 OK"'
fi

# ── 前端：构建 → 原子替换（先传 .new 再换名，不断服）──
if [ "$SKIP_WEB" = 0 ]; then
  echo "── 前端：构建 + 部署 ──"
  (cd "$ROOT/blog-web" && npm run build)
  scp -r "$ROOT/blog-web/dist" "$SERVER:/opt/myblog/blog-web-dist.new"
  ssh -n "$SERVER" 'rm -rf /opt/myblog/blog-web-dist.old && mv /opt/myblog/blog-web-dist /opt/myblog/blog-web-dist.old && mv /opt/myblog/blog-web-dist.new /opt/myblog/blog-web-dist && echo "前端切换完成"'
fi

# ── 自动验收：内网接口 + 公网首页/接口（公网地址已从 params.local 读入 API_URL）──
echo "── 验收 ──"
ssh -n "$SERVER" 'curl -s http://localhost:3000/api/health'
echo " <- 内网 /api/health"
if [ -n "$API_URL" ]; then
  curl -s -o /dev/null -w "公网首页 /      -> %{http_code}\n" "${API_URL%/api}/"
  curl -s -o /dev/null -w "公网接口 /health -> %{http_code}\n" "$API_URL/health"
else
  echo "（未找到 docs/deploy/params.local，跳过公网验收）"
fi
echo "全部完成。"
