#!/bin/bash
# cron 包装：在 whisper 虚拟环境里执行 bili_asr.py，带锁、日志、低优先级。
set -uo pipefail

export PATH="/root/.local/node22/bin:/root/.local/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
export HF_HUB_OFFLINE=1   # 模型已在本地缓存；不依赖 huggingface.co 在线

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
cd "$ROOT" || exit 1

LOG_DIR="$HOME/.local/state/protocol-lab"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/asr.log"

echo "===== $(date '+%F %T') asr.sh start args: $* =====" >> "$LOG"

# 检查 refresh.lock（只试一下，拿到后立刻释放）
exec 8>"$LOG_DIR/refresh.lock"
if ! flock -n 8; then
    echo "[$(date '+%F %T')] refresh is running, skipping asr" >> "$LOG"
    exit 0
fi
# 立刻释放 refresh.lock
flock -u 8
exec 8>&-

# 拿 asr.lock（持有到脚本退出）
exec 9>"$LOG_DIR/asr.lock"
if ! flock -n 9; then
    echo "[$(date '+%F %T')] another asr is running, exit" >> "$LOG"
    exit 0
fi

{
    nice -n 19 ionice -c3 /root/.local/whisper-venv/bin/python -u scripts/research/bili_asr.py "$@"
    EXIT_CODE=$?
    echo "===== $(date '+%F %T') asr.sh done exit=$EXIT_CODE ====="
} >> "$LOG" 2>&1

# 连续 3 晚一个都没成功就告警一次、恢复时再发一条（scripts/ops/pipeline_health.py，走 alert.py）
( set +u -a; [ -f "$HOME/.config/protocol-lab/secrets.env" ] && . "$HOME/.config/protocol-lab/secrets.env"; set +a
  python3 scripts/ops/pipeline_health.py asr ) >> "$LOG" 2>&1 || true

exit ${EXIT_CODE:-0}
