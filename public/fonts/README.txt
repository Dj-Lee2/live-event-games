글꼴 파일 안내

- Pretendard-Regular.woff2 · Pretendard-Bold.woff2
    프리텐다드 1.309 전체(한글 11,172자). 자주 쓰지 않는 한글이 화면에 나올 때만 받는다.
- Pretendard-Regular.subset.woff2 · Pretendard-Bold.subset.woff2
    프리텐다드 1.309 공식 배포본의 서브셋(자주 쓰는 한글 2,780자 + 영문·숫자·기호)을 고치지 않고 그대로 둔 것.
    https://github.com/orioncactus/pretendard (packages/pretendard/dist/web/static/woff2-subset)
- EventHallSymbols-Regular.woff2 · EventHallSymbols-Bold.woff2
    프리텐다드 1.309 에서 기호 여섯 개(⋯ ▲ △ ▶ ▼ ◀)만 떼어 낸 고친 판. 공식 서브셋에 이 기호가 없어 따로 만들었다.
    고친 판이므로 SIL OFL 1.1 에 따라 예약된 이름(Pretendard 등)을 쓰지 않고 'EventHall Symbols' 로 이름을 바꿨다.
    만든 방법: fontTools subset(unicodes U+22EF, U+25B2, U+25B3, U+25B6, U+25BC, U+25C0) 뒤 name 표의 이름 고치기.
- Galmuri11.woff2 · Galmuri11-Bold.woff2
    갈무리 도트 글꼴(게임의 성 간판 · ?font=galmuri).

프리텐다드와 위 고친 판은 SIL Open Font License 1.1 을 따른다 — Pretendard-LICENSE.txt.
화면에서 쓰는 순서는 public/font.js.
