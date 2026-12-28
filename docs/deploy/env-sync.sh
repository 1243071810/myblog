#!/usr/bin/env bash
# 【脚本】生产 .env 双向同步（配合 docs/deploy/env.prod.local 这份本地备份）。
# 用法（本机 git-bash，仓库根目录）：
#   SERVER=root@服务器公网IP bash docs/deploy/env-sync.sh pull   # 服务器 → 本地备份（服务器改过就跑这个）
#   SERVER=root@服务器公网IP bash docs/deploy/env-sync.sh push   # 本地备份 → 服务器（显示差异、确认后覆盖+重启）
# 说明：push 会先在服务器上给旧 .env 留时间戳备份，再覆盖并 pm2 restart（.env 只在启动时读取）。
set -euo pipefail

SERVER="${SERVER:?用法：SERVER=root@服务器公网IP bash docs/deploy/env-sync.sh pull|push}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOCAL="$ROOT/docs/deploy/env.prod.local"
REMOTE="/opt/myblog/blog-api/.env"

case "${1:-}" in
  pull)
    scp "$SERVER:$REMOTE" "$LOCAL"
    echo "已拉取服务器 .env -> $LOCAL（本地备份已更新）"
    ;;
  push)
    if [ ! -f "$LOCAL" ]; then
      echo "本地备份 $LOCAL 不存在，先跑 pull"; exit 1
    fi
    TMP="$(mktemp)"
    trap 'rm -f "$TMP"' EXIT
    ssh -n "$SERVER" "cat $REMOTE" > "$TMP" 2>/dev/null || true
    echo "── 差异（< 服务器现用  /  > 本地备份将写入）──"
    diff "$TMP" "$LOCAL" || true
    echo "──────────────────────────────────────────────"
    read -r -p "确认覆盖服务器 .env 并重启服务？[y/N] " ok || ok=""
    if [ "$ok" != "y" ]; then echo "已取消"; exit 0; fi
    ssh -n "$SERVER" "cp -a $REMOTE $REMOTE.bak.$(date +%F-%H%M%S)"
    scp "$LOCAL" "$SERVER:$REMOTE"
    ssh -n "$SERVER" 'pm2 restart blog-api'
    echo "推送完成：服务器 .env 已更新并重启（旧 .env 留有时间戳备份）"
    ;;
  *)
    echo "用法：SERVER=root@服务器IP bash docs/deploy/env-sync.sh pull|push"; exit 1
    ;;
esac
