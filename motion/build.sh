#!/usr/bin/env bash
# 모션 연출을 지어 public/vendor/motion.js 로 넣는다(한 번 짓고 끝 — 지켜보기·서버 없음).
# 처음이면: (cd motion && npm install)   그다음: bash motion/build.sh
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist
node node_modules/vite/bin/vite.js build
[ "$(find dist -name '*.js' | wc -l)" = 1 ] || { echo 'dist 에 파일이 하나가 아니다(쪼개진 청크는 vendor 에 넣지 않는다)'; exit 1; }
{ echo "/* Motion Canvas 3.17.2 (MIT, motioncanvas.io) + 이 사이트의 연출 장면 — 소스 motion/src, 짓는 법 motion/build.sh. 손으로 고치지 않는다. */"; cat dist/motion.js; } > ../public/vendor/motion.js
ls -la ../public/vendor/motion.js
