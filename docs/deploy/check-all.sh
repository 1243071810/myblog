#!/usr/bin/env bash
# 【脚本】一键全查：服务状态 + 新增报错 + 接口报告，一次打印（= check-errors + top-api 串跑）。
# 用法（服务器上）：
#   bash /opt/myblog/docs/deploy/check-all.sh
# 提示：报错段会把"新增错误"标记为已读（和单独跑 check-errors.sh 一样）。
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "════ ① 服务状态 ════"
pm2 status 2>/dev/null | grep -E "name|blog-api" || echo "（pm2 未运行）"

echo ""
echo "════ ② 报错速查 ════"
bash "$DIR/check-errors.sh"

echo ""
echo "════ ③ 接口报告 ════"
bash "$DIR/top-api.sh" "${1:-20000}"
