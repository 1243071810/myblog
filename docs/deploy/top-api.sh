#!/usr/bin/env bash
# 【脚本】接口频率速查：看哪条接口被高频调用（读放大信号）、状态码分布、最近 5xx。
# 用法（服务器上）：
#   bash /opt/myblog/docs/deploy/top-api.sh            # 最近 20000 行样本
#   bash /opt/myblog/docs/deploy/top-api.sh 50000     # 自定义样本行数
# 判断口诀：同一接口霸榜且数据很少变 = 读放大信号（考虑缓存）；5xx 增多 = 看 check-errors.sh 定因。
set -euo pipefail

LOG=/var/log/nginx/access.log
N="${1:-20000}"

[ -s "$LOG" ] || { echo "access.log 不存在或为空"; exit 0; }

SAMPLE=$(tail -n "$N" "$LOG")

echo "── 接口频率 TOP 15（最近 $N 行样本）──"
# 只统计形如 /xxx 的真路径：畸形请求（扫描器垃圾）字段错位，URL 列会露出状态码之类的假路径
echo "$SAMPLE" | awk '$7 ~ /^\// {print $7}' | sed 's/?.*//' | sort | uniq -c | sort -rn | head -15

echo ""
echo "── 状态码分布 ──"
echo "$SAMPLE" | awk '{print $9}' | sort | uniq -c | sort -rn | head -8

if echo "$SAMPLE" | awk '$9 >= 500' | head -1 | grep -q .; then
  echo ""
  echo "── 最近 5xx（最多 5 条，完整堆栈用 check-errors.sh）──"
  echo "$SAMPLE" | awk '$9 >= 500' | tail -5
fi
