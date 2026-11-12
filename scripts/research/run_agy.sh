#!/bin/bash
# Run one agy community-research job with retries and model fallback.
# usage: scripts/research/run_agy.sh <job>   (reads raw/community/prompt_<job>.txt, writes raw/community/agy_<job>.out)
set -u
JOB=$1; DIR=$(cd "$(dirname "$0")/../.." && pwd)/raw/community
for MODEL in claude-sonnet-4-6 gemini-3.8-flash-medium claude-opus-4-6-thinking gemini-3.8-flash-high; do
  for TRY in 1 2; do
    echo "[$(date +%T)] $JOB model=$MODEL try=$TRY" >> "$DIR/agy_$JOB.log"
    (cd /tmp && agy -p "$(cat "$DIR/prompt_$JOB.txt")" --model "$MODEL" --output-format text --dangerously-skip-permissions > "$DIR/agy_$JOB.out" 2> "$DIR/agy_$JOB.err")
    if [ -s "$DIR/agy_$JOB.out" ] && grep -q '"archetypes"' "$DIR/agy_$JOB.out"; then echo "[$(date +%T)] ok" >> "$DIR/agy_$JOB.log"; exit 0; fi
    tail -2 "$DIR/agy_$JOB.err" >> "$DIR/agy_$JOB.log"; sleep 60
  done
done
exit 1
