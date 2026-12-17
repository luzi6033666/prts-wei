#!/bin/bash
# cron 包装：在图片识别虚拟环境里执行 img_parse.py，带锁、日志、低优先级。每日更新（refresh.lock）在跑时不启动。
set -uo pipefail

export PATH="/root/.local/node22/bin:/root/.local/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
cd "$ROOT" || exit 1

LOG_DIR="$HOME/.local/state/protocol-lab"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/img_parse.log"

echo "===== $(date '+%F %T') img_parse.sh start args: $* =====" >> "$LOG"

# 每日更新在跑就不启动（只试一下，拿到后立刻释放）
exec 8>"$LOG_DIR/refresh.lock"
if ! flock -n 8; then
    echo "[$(date '+%F %T')] refresh is running, skipping img_parse" >> "$LOG"
    exit 0
fi
flock -u 8
exec 8>&-

# img_parse.lock 持有到脚本退出
exec 9>"$LOG_DIR/img_parse.lock"
if ! flock -n 9; then
    echo "[$(date '+%F %T')] another img_parse is running, exit" >> "$LOG"
    exit 0
fi

{
    nice -n 19 ionice -c3 /root/.local/imgocr-venv/bin/python -u scripts/research/img_parse.py "$@"
    EXIT_CODE=$?
    echo "===== $(date '+%F %T') img_parse.sh done exit=$EXIT_CODE ====="
} >> "$LOG" 2>&1

# 连续 3 晚一个都没成功就告警一次、恢复时再发一条（scripts/ops/pipeline_health.py，走 alert.py）
( set +u -a; [ -f "$HOME/.config/protocol-lab/secrets.env" ] && . "$HOME/.config/protocol-lab/secrets.env"; set +a
  python3 scripts/ops/pipeline_health.py img ) >> "$LOG" 2>&1 || true

exit ${EXIT_CODE:-0}
