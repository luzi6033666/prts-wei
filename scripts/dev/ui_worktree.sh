#!/bin/bash
# A second checkout for UI / code work, so the daily refresh (scripts/research/refresh.sh, run in the main checkout)
# never finds uncommitted source changes and skips a day (it did on 2026-11-24 and -25).
#
#   ui_worktree.sh setup         create /root/prts-wei-ui at the main checkout's HEAD (node_modules hard-linked)
#   ui_worktree.sh reset         throw away work in the worktree and move it to the main checkout's HEAD
#   ui_worktree.sh check         typecheck, build, internal links (check_links.py), vitest, python tests, e2e (site served on port 8766)
#   ui_worktree.sh land "msg"    commit the worktree, fast-forward the main checkout to it (waiting for a running
#                                refresh to finish; rebased and re-checked if the refresh committed), push, deploy
#                                from the worktree's build. Run `check` first.
#
# Edits reach the worktree the same way as before, only into this directory instead of the main checkout.
# The version update workflow (scripts/build/version_update.py) runs the same commands in its own checkout:
# UI_WORKTREE=/root/prts-wei-ver UI_PORT=8767, and UI_LOCK_HELD=1 when it already holds the refresh lock.
set -euo pipefail
export PATH="/root/.local/node22/bin:$PATH"
MAIN=${PRTS_MAIN:-/root/prts-wei}            # the checkout the refresh runs in (also when called from the worktree copy)
WT=${UI_WORKTREE:-/root/prts-wei-ui}
LOCK="$HOME/.local/state/protocol-lab/refresh.lock"
PORT=${UI_PORT:-8766}
TAG=$(basename "$WT")                       # log names: /tmp/<worktree>-build.log …

case "${1:-}" in
  setup)
    [ -d "$WT" ] && { echo "already there: $WT"; exit 0; }
    git -C "$MAIN" worktree add --detach "$WT" HEAD
    cp -al "$MAIN/node_modules" "$WT/node_modules"
    # the third-party corpus is not in the repository: link it in from the private raw repository, as in the main checkout
    for d in community agent_sources; do ln -sfn "${PRTS_RAW:-/root/prts-wei-raw}/$d" "$WT/raw/$d"; done
    echo "worktree ready: $WT"
    ;;
  reset)
    git -C "$WT" reset -q --hard
    git -C "$WT" clean -qfd -- src scripts tests public data raw/gamedata reports
    git -C "$WT" checkout -q --detach "$(git -C "$MAIN" rev-parse HEAD)"
    echo "worktree at $(git -C "$WT" log --oneline -1)"
    ;;
  check)
    cd "$WT"
    # checks that don't touch each other's files run side by side: first those that only read the sources (not beside the
    # build, which rewrites .next/types and data/derived while tsc and the tests would read them), then those of the result
    start() { local n=$1; shift; "$@" > "/tmp/$TAG-$n.log" 2>&1 & PIDS[$n]=$!; }
    finish() { local n bad=0; for n in "${!PIDS[@]}"; do wait "${PIDS[$n]}" || { echo "!! $n failed"; tail -30 "/tmp/$TAG-$n.log"; bad=1; }; done; PIDS=(); return $bad; }
    declare -A PIDS=()
    start tsc npx tsc --noEmit -p .
    start py npm run -s test:py
    finish || exit 1
    start build npm run build
    finish || exit 1
    start links python3 scripts/build/check_links.py out
    start vitest npx vitest run
    # /tmp is wiped on reboot: put back the headless browser's NSS libraries and playwright-core (no system install)
    [ -e /tmp/chromelibs/root/usr/lib/x86_64-linux-gnu/libnss3.so ] || (mkdir -p /tmp/chromelibs /tmp/pwlibs && cd /tmp/chromelibs \
      && apt-get download libnss3 libnspr4 > /dev/null && for d in *.deb; do dpkg -x "$d" root; done)
    [ -d /tmp/pw/node_modules/playwright-core ] || (mkdir -p /tmp/pw && cd /tmp/pw && npm init -y > /dev/null && npm i playwright-core > /dev/null 2>&1)
    ss -ltn | grep -q ":$PORT " || setsid -f python3 -m http.server "$PORT" --directory "$WT/out" > /dev/null 2>&1 < /dev/null
    sleep 1
    BASE_URL="http://127.0.0.1:$PORT" LD_LIBRARY_PATH=/tmp/chromelibs/root/usr/lib/x86_64-linux-gnu:/tmp/pwlibs/root/usr/lib/x86_64-linux-gnu \
      start e2e npm run -s test:e2e
    finish || exit 1
    tail -1 /tmp/$TAG-e2e.log
    echo "check OK"
    ;;
  land)
    MSG=${2:?commit message}
    cd "$WT"
    git add -A src scripts tests public data raw DESIGN.md package.json reports .github README.md LICENSE NOTICE.md .gitignore docs 2>/dev/null || true  # raw: game data / PRTS pins (the corpus links are ignored)
    git commit -q -m "$MSG"
    SHA=$(git rev-parse HEAD)
    if [ -n "${UI_LOCK_HELD:-}" ]; then
      # the caller holds the refresh lock and built on the main checkout's HEAD: nothing can have moved
      git merge-base --is-ancestor "$(git -C "$MAIN" rev-parse HEAD)" "$SHA" || { echo "main checkout moved under a held lock?"; exit 1; }
      [ -z "$(git -C "$MAIN" status --porcelain -- src scripts tests package.json)" ] || { echo "main checkout has uncommitted source changes"; exit 1; }
      git -C "$MAIN" merge -q --ff-only "$SHA"
      git -C "$MAIN" push -q origin HEAD
      npm run deploy
      echo "landed $(git -C "$MAIN" log --oneline -1)"
      exit 0
    fi
    exec 9>"$LOCK"
    while :; do
      BASE=$(git -C "$MAIN" rev-parse HEAD)
      if ! git merge-base --is-ancestor "$BASE" "$SHA"; then
        # the refresh committed meanwhile: replay on top of it and re-check (the rebuild carries its data too)
        git rebase -q "$BASE"; SHA=$(git rev-parse HEAD)
        bash "$0" check   # through bash: the file need not be executable
      fi
      flock 9                                      # never move the main checkout under a running refresh,
      [ "$(git -C "$MAIN" rev-parse HEAD)" = "$BASE" ] && break   # and hold the lock only for the merge itself
      flock -u 9
    done
    [ -z "$(git -C "$MAIN" status --porcelain -- src scripts tests package.json)" ] || { echo "main checkout has uncommitted source changes"; exit 1; }
    git -C "$MAIN" merge -q --ff-only "$SHA"
    git -C "$MAIN" push -q origin HEAD
    flock -u 9
    npm run deploy
    echo "landed $(git -C "$MAIN" log --oneline -1)"
    ;;
  *) sed -n 2,12p "$0"; exit 1 ;;
esac
