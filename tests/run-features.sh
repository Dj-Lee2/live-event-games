#!/usr/bin/env bash
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SCRATCH="${TMPDIR:-/tmp}/live-event-games-tests"
PORT="${PORT:-18900}"
if ss -ltn | grep -q ":$PORT "; then echo "port $PORT occupied" >&2; exit 2; fi
mkdir -p "$SCRATCH"
rsync -a --exclude=.git --exclude=.hermes --exclude=data "$REPO/" "$SCRATCH/"
cd "$SCRATCH"
run_one() {
  local test="$1" envname="$2" variant="${3:-}"; mkdir -p data
  PORT="$PORT" /usr/bin/node server.js > "$SCRATCH/server-$test.log" 2>&1 &
  local sp=$!
  trap 'kill "${sp:-}" 2>/dev/null || true' EXIT
  for i in $(seq 1 100); do if curl -fsS "http://127.0.0.1:$PORT/6787" -o /dev/null 2>/dev/null; then break; fi; sleep .1; done
  env "$envname=ws://127.0.0.1:$PORT" FEATURES_RESTART="$variant" /usr/bin/node "tests/$test.mjs"
  kill "$sp" 2>/dev/null || true; wait "$sp" 2>/dev/null || true
  trap - EXIT
}
rm -rf data; run_one features-smoke FEATURES_BASE
run_one view-smoke VIEW_BASE
run_one http-smoke HTTP_BASE
run_one view-smoke VIEW_BASE restart
run_one banner-smoke BANNER_BASE
run_one banner-smoke BANNER_BASE restart
run_one features-smoke FEATURES_BASE 1
printf '{broken' > data/features.json
printf '{broken' > data/view-6787.json
run_one features-smoke FEATURES_BASE # 손상된 설정은 기본값으로 복구
run_one view-smoke VIEW_BASE # 손상된 QR 설정도 기본값
for entry in 'program-smoke PROGRAM_BASE' 'look-smoke LOOK_BASE' 'plaza-smoke PLAZA_BASE' 'worm-smoke WORM_BASE' 'guest-smoke GUEST_BASE'; do
  rm -rf data
  read -r test envname <<< "$entry"
  run_one "$test" "$envname"
done
rm -rf data; AWAY_MS=1500 run_one away-smoke AWAY_BASE
rm -rf data; run_one question-smoke QUESTION_BASE
run_one question-smoke QUESTION_BASE restart
/usr/bin/node tests/look-sprites.mjs
/usr/bin/node tests/app-refs.mjs
/usr/bin/node tests/ui-theme.mjs
/usr/bin/node tests/lobby-qr.mjs
/usr/bin/node tests/lobby-hall.mjs
/usr/bin/node tests/scenery.mjs
