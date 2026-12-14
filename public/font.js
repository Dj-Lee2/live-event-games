// 화면 글꼴 — 'AppFont' 라는 한 이름으로 등록해서 화면 글씨(CSS)와 3D 무대 글씨(캔버스)가 모두 같은 글꼴을 쓴다.
//   기본은 brand.js 의 FONT('pretendard' 프리텐다드 · 'galmuri' 갈무리 도트 글꼴)
//   주소 끝에 ?font=galmuri 또는 ?font=pretendard 를 붙이면 그 화면만 바꿔 볼 수 있다(두 글꼴 비교용)
// 성 앞 블록 간판(g3d-castle.js buildSign)은 도트를 블록으로 쌓는 방식이라 늘 갈무리를 쓴다.
import { BRAND } from './brand.js';

// (2026-12-09 폰 검토) 프리텐다드 전체(굵기마다 약 780KB, 합쳐 1.6MB)가 폰 첫 로딩의 3분의 2 였다 — 3D 강당 파일들이 그 뒤에 줄을 섰다.
//   main: 공식 서브셋(자주 쓰는 한글 2,780자 + 영문·숫자·기호, 굵기마다 약 270KB) — 늘 받는다
//   sym : 서브셋에 없는 기호 여섯 개(⋯ ▲ △ ▶ ▼ ◀, 1KB — fonts/README.txt)
//   rare: 전체 글꼴 — 서브셋에 없는 한글(드문 이름)이 화면에 나올 때만 브라우저가 받는다
// 글자 모양은 같은 판(1.309)이라 그대로다.
const FILES = {
  pretendard: {
    main: ['/fonts/Pretendard-Regular.subset.woff2', '/fonts/Pretendard-Bold.subset.woff2'],
    sym: ['/fonts/EventHallSymbols-Regular.woff2', '/fonts/EventHallSymbols-Bold.woff2'],
    rare: ['/fonts/Pretendard-Regular.woff2', '/fonts/Pretendard-Bold.woff2'],
  },
  galmuri: { main: ['/fonts/Galmuri11.woff2', '/fonts/Galmuri11-Bold.woff2'] },
};
const WEIGHTS = ['400', '700'];
const SYM_RANGE = 'U+22EF, U+25B2-25B3, U+25B6, U+25BC, U+25C0';
const HANGUL_RANGE = 'U+AC00-D7A3';

export const FONT_KIND = (() => {
  let q = null;
  try {
    q = new URLSearchParams(location.search).get('font');
  } catch {}
  if (FILES[q]) return q;
  return FILES[BRAND.FONT] ? BRAND.FONT : 'pretendard';
})();

// 등록하고 다 받으면 끝나는 약속을 돌려준다(못 받아도 끝난다 — 그때는 기본 글꼴로)
export function registerAppFont() {
  document.documentElement.dataset.font = FONT_KIND;
  if (!('FontFace' in window) || !document.fonts) return Promise.resolve();
  const F = FILES[FONT_KIND];
  const wait = [];
  const add = (url, i, unicodeRange, now) => {
    const f = new FontFace('AppFont', `url(${url}) format('woff2')`, { weight: WEIGHTS[i], display: 'swap', ...(unicodeRange ? { unicodeRange } : {}) });
    document.fonts.add(f);
    if (now) wait.push(f.load());
  };
  // 같은 이름('AppFont')의 글꼴이 겹치는 글자는 나중에 넣은 것부터 본다 → 드문 한글용 전체 글꼴 · 기호 · 서브셋 순으로 넣는다.
  // 전체 글꼴은 받으라고 시키지 않는다(load 를 부르지 않는다) — 서브셋에 없는 한글이 그려질 때만 브라우저가 스스로 받는다.
  (F.rare ?? []).forEach((url, i) => add(url, i, HANGUL_RANGE, false));
  (F.sym ?? []).forEach((url, i) => add(url, i, SYM_RANGE, true));
  F.main.forEach((url, i) => add(url, i, null, true));
  return Promise.all(wait).catch(() => {});
}
