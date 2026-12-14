# 모션 연출 (Motion Canvas)

큰 화면 위에 얹는 2D 모션 그래픽(게임 제목 등장 등)을 [Motion Canvas](https://motioncanvas.io) 3.17.2(MIT)로 만든다.

- 소스: `motion/src/scenes/main.tsx`(연출) · `motion/src/runtime.ts`(사이트가 부르는 `play()`)
- 지은 결과: `public/vendor/motion.js` 한 파일(커밋한다). **서버·배포에는 빌드가 없다** — 연출을 고치면 여기서 다시 짓고 그 파일을 같이 커밋한다.
- 짓는 법: `cd motion && npm install`(처음 한 번) → `bash motion/build.sh`
- 사이트 쪽: `public/motion-fx.js`가 필요할 때만 `vendor/motion.js`를 불러온다(관리자 큰 화면 · 움직임 줄이기 설정이면 끔 · 실패해도 게임은 그대로).
- 연출은 `kind` 변수로 고른다. 새 연출은 `main.tsx`에 함수를 더하고 `runtime.ts`의 `KINDS`에 이름을 넣는다.
- 재생은 벽시계 기준(`runtime.ts`): 느린 기기에서는 느려지지 않고 장면을 건너뛴다 — 게임 시간과 어긋나지 않게.
