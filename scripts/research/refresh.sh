#!/bin/bash
# Scheduled community refresh: crawl -> agy extraction of NEW posts -> tests -> build -> deploy -> commit/push.
# Publishes only when every gate passes; on any failure the data files are restored and nothing is deployed.
# usage: scripts/research/refresh.sh [--dry]    (--dry: stop after the gates, no deploy / commit)
set -uo pipefail
export PATH="/root/.local/node22/bin:/root/.local/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
cd "$ROOT" || exit 1
LOG_DIR="$HOME/.local/state/protocol-lab"; mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/refresh.log"
exec 9>"$LOG_DIR/refresh.lock"
flock -n 9 || { echo "[$(date '+%F %T')] another refresh is running" >> "$LOG"; exit 0; }
exec >> "$LOG" 2>&1
echo "===== $(date '+%F %T') refresh start (${1:-live})"

DATA=(data/curated/regulation-s1/updates.json raw/community/corpus/corpus_index.json raw/community/skland_posts.json raw/community/bili_videos.json raw/community/updates/state.json)
# 多盟约流派 (scripts/research/multi_refresh.py + scripts/build/build-multi-bond.ts --incremental), all tracked files
MULTI=(raw/community/multi_bond data/curated/regulation-s1/multi-bond.json data/curated/regulation-s1/sources-extra.json data/derived/regulation-s1/multi-bond-lineups.json)
restore_multi() { git checkout -- "${MULTI[@]}" 2>/dev/null; rm -f raw/community/multi_bond/*.tmp; }
restore() {
  echo "!! $1 — restoring data files, nothing deployed"
  for f in "${DATA[@]}"; do
    if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then git checkout -- "$f"; else rm -f "$f"; fi
  done
  restore_multi
  git checkout -- data/derived reports/validation 2>/dev/null
  exit 1
}

# Speech transcripts written by the nightly scripts/research/asr.sh. They are inputs only (never restored or deleted
# here); they are committed with whatever this run commits, or on their own when nothing else is.
# Image parses written by the nightly scripts/research/img_parse.sh are handled the same way.
ASR_DIR=raw/community/video_asr
IMG_DIR=raw/community/image_parse
add_asr() { for d in "$ASR_DIR" "$IMG_DIR"; do [ -d "$d" ] && git add "$d"; done; return 0; }
commit_asr() {
  [ "${MODE:-}" = "--dry" ] && return 0
  [ -n "$(git status --porcelain -- "$ASR_DIR" "$IMG_DIR" 2>/dev/null)" ] || return 0
  add_asr && git commit -q -m "chore(asr): 视频语音转写 / 一图流解析 $(date +%F)" && push && echo "committed new transcripts / image parses"
}
MODE=${1:-}

# The site is deployed before the commit is pushed, so a failed push would otherwise go unnoticed, and once the remote
# has moved ahead every later push fails the same way. Say so in the log, and retry unpushed commits at the next run.
push() {
  git push -q origin main && return 0
  echo "!! git push failed; $(git rev-list --count origin/main..HEAD 2>/dev/null || echo '?') commit(s) stay local until a push succeeds"
  return 1
}
AHEAD=$(git rev-list --count origin/main..HEAD 2>/dev/null || echo 0)
if [ "$MODE" != "--dry" ] && [ "${AHEAD:-0}" != "0" ]; then
  echo "!! $AHEAD local commit(s) not on origin/main from an earlier run; pushing"; push
fi

if [ -n "$(git status --porcelain -- src scripts tests package.json)" ]; then
  echo "!! working tree has uncommitted source changes; skipping this run"; exit 1
fi

OUT=$(python3 scripts/research/refresh.py) || { echo "$OUT"; restore "refresh.py failed"; }
echo "$OUT"
NEW=$(echo "$OUT" | sed -n 's/^REFRESH new_posts=\([0-9]*\).*/\1/p' | tail -1)
if [ "${NEW:-0}" = "0" ]; then
  if [ -z "$(git status --porcelain -- raw/community/updates/state.json data/curated/regulation-s1/updates.json)" ]; then
    # nothing was processed: drop the crawler's stat-only churn
    git checkout -- raw/community/skland_posts.json raw/community/bili_videos.json 2>/dev/null
    commit_asr
    echo "no new documents; done"; exit 0
  fi
  # new documents were read but yielded no verifiable claim: record them as seen, nothing to deploy
  if [ "${1:-}" = "--dry" ]; then echo "dry run: new documents processed, no verified claims; not committing"; exit 0; fi
  git add "${DATA[@]}" raw/community/updates && add_asr && git commit -q -m "chore(updates): 增量检索 $(date +%F)（无可发布的新结论）" && push
  echo "new documents processed, no verified claims; recorded"; exit 0
fi

# 多盟约流派: classify newly seen archetype names (agy, read-only), re-check and merge, engine lineups for new archetypes.
# Not a gate for the 攻略动态 update: on failure only the multi-bond files go back to their committed version.
if python3 scripts/research/multi_refresh.py && npx tsx scripts/build/build-multi-bond.ts --incremental | tail -2; then
  echo "multi-bond refreshed"
else
  restore_multi; echo "!! multi-bond refresh failed; keeping the previous version"
fi

npm run -s test:py   || restore "python tests failed"
npx vitest run >/dev/null 2>&1 || restore "vitest failed"
npm run -s build >/dev/null 2>&1 || restore "build failed"
[ -f "out/regulation-s1/guides/updates/index.html" ] || restore "updates page missing from build"

if [ "${1:-}" = "--dry" ]; then echo "dry run: gates passed, $NEW new posts; not deploying"; exit 0; fi

npm run -s deploy 2>&1 | tail -4 || restore "deploy failed"
git add "${DATA[@]}" "${MULTI[@]}" raw/community/updates data/derived reports/validation
add_asr
git commit -q -m "chore(updates): 攻略动态增量更新 $(date +%F)（$NEW 篇新帖，agy 抽取，引文逐字核对）" && push
echo "===== $(date '+%F %T') published $NEW new posts"
