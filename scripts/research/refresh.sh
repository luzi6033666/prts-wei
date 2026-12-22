#!/bin/bash
# Scheduled refresh: PRTS pages -> crawl -> agy extraction of NEW posts -> tests -> build -> deploy -> commit/push.
# Publishes only when every gate passes; on any failure the data files are restored and nothing is deployed. The one
# exception: when refresh.py fails (agy down or signed out, a crawler error) a PRTS update fetched in the same run is
# still tested and published on its own, and this run's posts wait for the next run.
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
# however the run ends: log the exit code, then let pipeline_health.py alert once when the runs failed 3 days in a row or
# agy is signed out, and once more when a run works again (it goes through alert.py)
RUN_MODE=${1:-live}
finish() {
  local rc=$?
  echo "===== $(date '+%F %T') refresh done exit=$rc ====="
  [ "$RUN_MODE" = "--dry" ] || ( set +u -a; [ -f "$HOME/.config/protocol-lab/secrets.env" ] && . "$HOME/.config/protocol-lab/secrets.env"; set +a
    python3 scripts/ops/pipeline_health.py refresh ) || true
  exit "$rc"
}
trap finish EXIT

# The third-party corpus (posts, comments, transcripts, news pages) is not in this public repository: raw/community and
# raw/agent_sources are links into the private repository $RAW, which this script commits and pushes on its own.
RAW=${PRTS_RAW:-/root/prts-wei-raw}
rgit() { git -C "$RAW" "$@"; }
[ -d "$RAW/.git" ] && [ -e raw/community ] || { echo "!! raw corpus repository $RAW missing or not linked at raw/community"; exit 1; }
DATA=(data/curated/regulation-s1/updates.json)
RAW_DATA=(community/corpus/corpus_index.json community/skland_posts.json community/bili_videos.json community/updates/state.json)
# 多盟约流派 (scripts/research/multi_refresh.py + scripts/build/build-multi-bond.ts --incremental), all tracked files
MULTI=(data/curated/regulation-s1/multi-bond.json data/curated/regulation-s1/sources-extra.json data/derived/regulation-s1/multi-bond-lineups.json)
RAW_MULTI=(community/multi_bond)
# put files back to their committed version, or remove them when they were never committed ($1: git or rgit)
reset_paths() { local g=$1; shift; for f in "$@"; do if $g ls-files --error-unmatch "$f" >/dev/null 2>&1; then $g checkout -- "$f"; else rm -f "${f/#community/raw/community}"; fi; done; }
restore_multi() { git checkout -- "${MULTI[@]}" 2>/dev/null; rgit checkout -- "${RAW_MULTI[@]}" 2>/dev/null; rm -f raw/community/multi_bond/*.tmp; }
# PRTS pages (scripts/research/fetch_prts.py) and what build:data makes of them
PRTS_FILES=(raw/guicheng_record.wiki raw/guicheng_battlefield.wiki raw/prts_pages.json raw/parsed/guicheng_record.json)
PRTS_OUT=(data/seasons data/index.json data/sources.json data/derived/regulation-s1/changes.json)   # sources.json: fetch_prts.py re-pins the PRTS entries
restore_prts() { git checkout -- "${PRTS_FILES[@]}" "${PRTS_OUT[@]}" 2>/dev/null; }
restore() {
  echo "!! $1 — restoring data files, nothing deployed"
  restore_prts
  reset_paths git "${DATA[@]}"
  reset_paths rgit "${RAW_DATA[@]}"
  restore_multi
  git checkout -- data/derived reports/validation 2>/dev/null
  exit 1
}

# Everything new in the corpus repository (this run's posts and batches, and the speech transcripts / image parses the
# nightly scripts/research/asr.sh and img_parse.sh wrote) is committed there in one go and pushed to its own remote.
raw_commit() {
  [ "${MODE:-}" = "--dry" ] && return 0
  [ -n "$(rgit status --porcelain)" ] || return 0
  rgit add -A && rgit commit -q -m "$1" || return 0
  rgit push -q origin main || echo "!! raw corpus push failed; the commit stays local until a later push succeeds"
  echo "committed corpus changes to $RAW"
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
RAW_AHEAD=$(rgit rev-list --count origin/main..HEAD 2>/dev/null || echo 0)
if [ "$MODE" != "--dry" ] && [ "${RAW_AHEAD:-0}" != "0" ]; then
  echo "!! $RAW_AHEAD corpus commit(s) not pushed yet; pushing"; rgit push -q origin main || echo "!! raw corpus push failed again"
fi

if [ -n "$(git status --porcelain -- src scripts tests package.json)" ]; then
  echo "!! working tree has uncommitted source changes; skipping this run"; exit 1
fi

# PRTS catches up with a game update section by section over several days; prts_state.py decides per item whether its
# text can be used. Re-fetch it every run and rebuild the season data when a page changed. Not a gate for the rest:
# if the fetch or the rebuild fails, PRTS's files go back to the committed version and the run carries on.
PRTS_CHANGED=0
if python3 scripts/research/fetch_prts.py > /tmp/prts-fetch.log 2>&1; then
  if [ -n "$(git status --porcelain -- raw/guicheng_record.wiki raw/guicheng_battlefield.wiki)" ]; then
    if npm run -s build:data > /tmp/prts-build.log 2>&1 && npm run -s validate:data > /dev/null 2>&1; then
      PRTS_CHANGED=1
      echo "PRTS pages $(grep '^changed:' /tmp/prts-fetch.log)"
      echo "season data rebuilt ($(git status --porcelain -- data/seasons | wc -l) files changed)"
    else
      restore_prts; echo "!! rebuilding from the new PRTS pages failed; keeping the previous version"; tail -5 /tmp/prts-build.log
    fi
  else
    restore_prts   # the pages did not change (a fresh fetch only rewrites the same text)
  fi
else
  restore_prts; echo "!! PRTS fetch failed or came out short; keeping the previous version"; tail -3 /tmp/prts-fetch.log
fi

REFRESH_OK=1
if OUT=$(python3 scripts/research/refresh.py); then
  echo "$OUT"
else
  echo "$OUT"
  [ "$PRTS_CHANGED" = 1 ] || restore "refresh.py failed"
  echo "!! refresh.py failed — dropping this run's posts, publishing the PRTS update alone"
  reset_paths git "${DATA[@]}"
  reset_paths rgit "${RAW_DATA[@]}"
  REFRESH_OK=0; OUT=""
fi
NEW=$(echo "$OUT" | sed -n 's/^REFRESH new_posts=\([0-9]*\).*/\1/p' | tail -1)
if [ "${NEW:-0}" = "0" ] && [ "$PRTS_CHANGED" = 0 ]; then
  if [ -z "$(git status --porcelain -- "${DATA[@]}")" ] && [ -z "$(rgit status --porcelain -- community/updates/state.json)" ]; then
    # nothing was processed: drop the crawler's stat-only churn, keep the nightly transcripts / image parses
    rgit checkout -- community/skland_posts.json community/bili_videos.json 2>/dev/null
    raw_commit "chore(asr): 视频语音转写 / 一图流解析 $(date +%F)"
    echo "no new documents; done"; exit 0
  fi
  # new documents were read but yielded no verifiable claim: record them as seen, nothing to deploy
  if [ "${1:-}" = "--dry" ]; then echo "dry run: new documents processed, no verified claims; not committing"; exit 0; fi
  if [ -n "$(git status --porcelain -- "${DATA[@]}")" ]; then git add "${DATA[@]}" && git commit -q -m "chore(updates): 增量检索 $(date +%F)（无可发布的新结论）" && push; fi
  raw_commit "chore(updates): 增量检索 $(date +%F)（无可发布的新结论）"
  echo "new documents processed, no verified claims; recorded"; exit 0
fi

# 多盟约流派: classify newly seen archetype names (agy, read-only), re-check and merge, engine lineups for new archetypes.
# Not a gate for the 攻略动态 update: on failure only the multi-bond files go back to their committed version.
if [ "$REFRESH_OK" = 0 ]; then
  echo "multi-bond skipped (refresh.py failed)"
elif python3 scripts/research/multi_refresh.py && npx tsx scripts/build/build-multi-bond.ts --incremental | tail -2; then
  echo "multi-bond refreshed"
else
  restore_multi; echo "!! multi-bond refresh failed; keeping the previous version"
fi

# their output stays out of this log (the tests print fake errors, 12-23: “agy 登录失效”); a failure's last lines go in, marked
gate() { local n=$1; shift; "$@" > "/tmp/prts-gate-$n.log" 2>&1 || { tail -12 "/tmp/prts-gate-$n.log" | sed 's/^/gate| /'; restore "$n failed"; }; }
gate "python tests" npm run -s test:py
gate vitest npx vitest run
gate build npm run -s build
[ -f "out/regulation-s1/guides/updates/index.html" ] || restore "updates page missing from build"

if [ "${1:-}" = "--dry" ]; then echo "dry run: gates passed, ${NEW:-0} new posts, PRTS changed=$PRTS_CHANGED; not deploying"; exit 0; fi

npm run -s deploy 2>&1 | tail -4 || restore "deploy failed"
git add "${DATA[@]}" "${MULTI[@]}" data/derived reports/validation
MSG="chore(updates): 攻略动态增量更新 $(date +%F)（${NEW:-0} 篇新帖，agy 抽取，引文逐字核对）"
if [ "$PRTS_CHANGED" = 1 ]; then
  git add "${PRTS_FILES[@]}" "${PRTS_OUT[@]}"
  [ "${NEW:-0}" = "0" ] && MSG="chore(prts): PRTS 规程页面更新 $(date +%F)，据此重建赛季数据" || MSG="$MSG；PRTS 页面更新"
fi
git commit -q -m "$MSG" && push
if [ "$REFRESH_OK" = 1 ]; then
  raw_commit "chore(updates): 攻略动态增量更新 $(date +%F) 的原始语料（${NEW:-0} 篇新帖）"
else
  raw_commit "chore(asr): 视频语音转写 / 一图流解析 $(date +%F)（refresh.py 失败，未抽取新帖）"
fi
echo "===== $(date '+%F %T') published ${NEW:-0} new posts$([ "$PRTS_CHANGED" = 1 ] && echo ' + PRTS update')"
