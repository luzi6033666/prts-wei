#!/bin/bash
# Run one agy community-research job with retries and model fallback.
# usage: scripts/research/run_agy.sh <job>   (reads raw/community/prompt_<job>.txt, writes raw/community/agy_<job>.out)
set -u
JOB=$1; DIR=$(cd "$(dirname "$0")/../.." && pwd)/raw/community
export AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1   # 登录信息读文件，不找桌面钥匙串（见 agy_run.py 第 4 条）
# 模型按额度挑（agy_run.py pick bulk：先 Hydrogen，Gemini 不够时用 Opus）；查不到时用 Hydrogen
MODELS=$(python3 "$(dirname "$0")/agy_run.py" pick bulk 2>>"$DIR/agy_$JOB.log") || true
for MODEL in ${MODELS:-gemini-4-hydrogen-high gemini-4-hydrogen-medium}; do
  for TRY in 1 2; do
    echo "[$(date +%T)] $JOB model=$MODEL try=$TRY" >> "$DIR/agy_$JOB.log"
    (cd /tmp && agy -p "$(cat "$DIR/prompt_$JOB.txt")" --model "$MODEL" --output-format text --dangerously-skip-permissions > "$DIR/agy_$JOB.out" 2> "$DIR/agy_$JOB.err")
    if [ -s "$DIR/agy_$JOB.out" ] && grep -q '"archetypes"' "$DIR/agy_$JOB.out"; then echo "[$(date +%T)] ok" >> "$DIR/agy_$JOB.log"; exit 0; fi
    tail -2 "$DIR/agy_$JOB.err" >> "$DIR/agy_$JOB.log"; sleep 60
  done
done
exit 1
