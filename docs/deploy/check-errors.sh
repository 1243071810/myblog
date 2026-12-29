#!/usr/bin/env bash
# 【脚本】报错速查：想查的时候跑一下，看自上次查看以来的新增错误（看过即标记已读）。
# 用法（服务器上）：
#   bash /opt/myblog/docs/deploy/check-errors.sh       # 新增错误；没有就安静退出
#   bash /opt/myblog/docs/deploy/check-errors.sh all   # 最近 40 行错误原文（不更新已读位）
# 说明：纯本地查询、不联网不推送；配合 pm2-logrotate（日志 10MB×7 份）不撑爆磁盘。
set -euo pipefail

LOG=/root/.pm2/logs/blog-api-error.log
SEEN=/root/.error-watch.offset

[ -s "$LOG" ] || { echo "错误日志还是空的——好事"; exit 0; }

if [ "${1:-}" = "all" ]; then
  echo "── 最近 40 行错误原文 ──"
  tail -40 "$LOG"
  exit 0
fi

SIZE=$(stat -c %s "$LOG" 2>/dev/null || echo 0)

# 首次运行：只记基线
if [ ! -f "$SEEN" ]; then
  echo "$SIZE" > "$SEEN"
  echo "首次运行，已记基线（当前 ${SIZE} 字节）。之后再跑就只报新增。"
  exit 0
fi

SEEN_SIZE=$(cat "$SEEN" 2>/dev/null || echo 0)
if [ "$SIZE" -lt "$SEEN_SIZE" ]; then SEEN_SIZE=0; fi   # 日志被轮转过

if [ "$SIZE" -eq "$SEEN_SIZE" ]; then
  echo "✓ 自上次查看以来没有新报错"
  exit 0
fi

echo "── 新增报错（$(date '+%m-%d %H:%M')，$((SIZE - SEEN_SIZE)) 字节）──"
tail -c "+$((SEEN_SIZE + 1))" "$LOG"
echo "$SIZE" > "$SEEN"
echo "── 已标记为已读 ──"
