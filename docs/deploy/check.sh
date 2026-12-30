#!/usr/bin/env bash
# 【脚本】本地巡检总入口：免输 IP、免输长路径，一条命令远程查服务器。
# 用法（本机 git-bash，仓库根目录）：
#   bash docs/deploy/check.sh              # 一键全查（状态 + 报错 + 接口）
#   bash docs/deploy/check.sh errors       # 只看新增报错（看过即已读）
#   bash docs/deploy/check.sh errors all   # 报错完整原文
#   bash docs/deploy/check.sh api          # 只看接口频率
#   bash docs/deploy/check.sh bans         # 看 fail2ban 封了谁
# 服务器地址从 docs/deploy/params.local 的 SSH_LOGIN 自动读，不用手输 IP。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PARAMS="$ROOT/docs/deploy/params.local"
[ -n "${SERVER:-}" ] || SERVER="$(grep -m1 '^SSH_LOGIN=' "$PARAMS" | cut -d= -f2- || true)"
SERVER="${SERVER:?params.local 缺 SSH_LOGIN（形如 SSH_LOGIN=root@x.x.x.x）}"
D=/opt/myblog/docs/deploy

case "${1:-all}" in
  all)    ssh -n "$SERVER" "bash $D/check-all.sh" ;;
  errors) ssh -n "$SERVER" "bash $D/check-errors.sh ${2:-}" ;;
  api)    ssh -n "$SERVER" "bash $D/top-api.sh ${2:-}" ;;
  bans)   ssh -n "$SERVER" 'fail2ban-client status' ;;
  *) echo "用法：bash docs/deploy/check.sh [all | errors [all] | api [N] | bans]"; exit 1 ;;
esac
