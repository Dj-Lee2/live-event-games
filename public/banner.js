// 전자 현수막(강당 무대 위 긴 전광판) — 2026-12-08 사장님 "문구를 직접 쓰고 글자 크기·줄 수·글자 색을 진짜 전자 현수막처럼 정하게, 좌우 새싹·그래프는 없애".
// 관리자가 ⚙ 기능 → '전자 현수막 고치기'(폰 리모컨에도 있다)에서 정한 값을 서버가 저장하고(data/banner-방번호.json) 모든 화면에 보낸다.
// 정하지 않았으면 brand.js BANNER 네 줄로 만든 기본 모양. three.js 를 끌어오지 않는 작은 파일 — 편집 창 미리보기(app.js)와 3D 무대(lobby-stage.js)가 같이 쓴다.
import { BRAND } from './brand.js';

export const BANNER_W = 2496, BANNER_H = 512;
export const BANNER_MAX_LINES = 5, BANNER_TEXT_MAX = 50, BANNER_NAME_MAX = 30;
// 글자 크기 다섯 단계: [값, 이름, 캔버스 px(높이 512 기준)]
export const BANNER_SIZES = [[1, '아주 작게', 44], [2, '작게', 60], [3, '보통', 88], [4, '크게', 122], [5, '아주 크게', 156]];
export const BANNER_BG = [['#070b09', '검정'], ['#0e4520', '진초록'], ['#0d2347', '남색'], ['#4a1424', '와인'], ['#fbf8ef', '크림']];
export const BANNER_INK = [['#ffffff', '흰색'], ['#ffe08a', '노랑'], ['#9be58f', '연두'], ['#86ccff', '하늘'], ['#ffb347', '주황'], ['#ff7b7b', '빨강'], ['#12471f', '진초록'], ['#1d4fa0', '파랑']];

const HEX = /^#[0-9a-f]{6}$/i;
const sizePx = (n) => (BANNER_SIZES.find(([v]) => v === n) ?? BANNER_SIZES[2])[2];
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.45;
};

// 기본 모양: brand.js 의 네 줄(위 작은 줄 · 행사 이름 · 날짜·장소 · 주관)을 진초록 전광판에
export function defaultBanner() {
  const B = BRAND.BANNER0 ?? BRAND.BANNER ?? {};
  const title = B.TITLE || [BRAND.ORG, BRAND.TITLE.replace(/!$/, '')].filter(Boolean).join(' ');
  return {
    name: title,
    bg: '#0e4520',
    led: true,
    lines: [
      { text: B.TOP ?? '', size: 2, color: '#d8f5c0' },
      { text: title, size: 5, color: '#ffffff' },
      { text: B.INFO ?? '', size: 2, color: '#ffe08a' },
      { text: B.HOST ?? '', size: 2, color: '#ffffff' },
    ].filter((l) => l.text),
  };
}

// 서버·편집 창이 같이 쓰는 검사: 못 쓰는 값이면 null, 쓸 수 있으면 다듬은 새 객체
export function cleanBanner(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, BANNER_NAME_MAX) : '';
  if (!name || !HEX.test(raw.bg ?? '') || !Array.isArray(raw.lines)) return null;
  const lines = [];
  for (const l of raw.lines.slice(0, BANNER_MAX_LINES)) {
    if (!l || typeof l.text !== 'string') return null;
    const text = l.text.replace(/\s+/g, ' ').trim().slice(0, BANNER_TEXT_MAX);
    if (!text) continue;
    if (!BANNER_SIZES.some(([v]) => v === l.size) || !HEX.test(l.color ?? '')) return null;
    lines.push({ text, size: l.size, color: l.color.toLowerCase() });
  }
  if (!lines.length) return null;
  return { name, bg: raw.bg.toLowerCase(), led: raw.led !== false, lines };
}

// 캔버스에 그린다: 줄들을 세로 가운데에 쌓고, 다 안 들어가면 같은 비율로 줄이고, 긴 줄은 그 줄만 폭에 맞춰 줄인다
// side: 양옆에 비워 둘 폭(투표 중 왼쪽 여백에 QR 이 선다 — lobby-stage.js). 글은 늘 가운데라 그 폭에 닿는 긴 줄만 줄어든다.
export function drawBanner(g, cfg, W = BANNER_W, H = BANNER_H, side = 80) {
  const c = cfg ?? defaultBanner();
  const font = (n) => `800 ${n}px AppFont, "Malgun Gothic", sans-serif`;
  const dark = isDark(c.bg);
  g.fillStyle = c.bg; g.fillRect(0, 0, W, H);
  const lines = c.lines.filter((l) => l.text);
  const LEAD = 1.26, PAD = 34;
  const total = lines.reduce((a, l) => a + sizePx(l.size) * LEAD, 0);
  const k = Math.min(1, (H - PAD * 2) / Math.max(1, total));
  let y = (H - total * k) / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of lines) {
    const h = sizePx(l.size) * LEAD * k;
    let px = sizePx(l.size) * k;
    g.font = font(px);
    const w = g.measureText(l.text).width;
    if (w > W - side * 2) { px *= (W - side * 2) / w; g.font = font(px); }
    if (c.led && dark) { g.shadowColor = l.color; g.shadowBlur = px * 0.16; }
    g.fillStyle = l.color;
    g.fillText(l.text, W / 2, y + h / 2 + px * 0.04);
    g.shadowBlur = 0; g.shadowColor = 'transparent';
    y += h;
  }
  // 전광판 알갱이(촘촘한 어두운 줄)
  if (c.led) {
    g.fillStyle = `rgba(0,0,0,${dark ? 0.3 : 0.1})`;
    for (let x = 0; x < W; x += 12) g.fillRect(x, 0, 3, H);
    for (let yy = 0; yy < H; yy += 12) g.fillRect(0, yy, W, 3);
  }
}
