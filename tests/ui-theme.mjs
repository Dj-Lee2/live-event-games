// (2026-12-09 사장님 "2번 블루 스타일로 가자, 전체적으로 반영해봐") 블루 디자인이 깨지지 않게 지키는 검사.
// 화면 모양은 style.css 맨 끝 '블루 디자인' 구역이 정한다 — 그 구역의 색 토큰이 글자 대비 기준을 지키는지,
// 모양 규칙이 옛 구역에 지지 않게 html:not(#_) 를 달고 있는지, 옛 테마 색(와인 · 초록 · 크림)이 다시 들어오지 않았는지 본다.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync('public/style.css', 'utf8');
const at = css.indexOf('블루 디자인 —');
assert.ok(at > 0, '블루 디자인 구역이 있다');
const blue = css.slice(at);
assert.ok(css.length - at < 40000 && !/\/\* ── \(20\d\d-/.test(blue), '블루 디자인 구역이 style.css 의 마지막 구역이다(뒤에 다른 구역을 붙이면 모양이 다시 섞인다)');

// 토큰
const tokens = {};
for (const m of blue.slice(0, blue.indexOf('}')).matchAll(/(--[\w-]+):\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
const hex = (name) => { const v = tokens[name]; assert.match(v ?? '', /^#[0-9a-f]{6}$/i, `${name} 는 #rrggbb 색`); return v; };
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  // [글자, 바탕, 기준, 무엇]
  ['#ffffff', hex('--u-primary'), 4.5, '주 단추의 흰 글자'],
  ['#ffffff', hex('--u-primary-press'), 4.5, '눌린 주 단추의 흰 글자'],
  ['#ffffff', hex('--u-danger-bg'), 4.5, '빨간 칸의 흰 글자'],
  ['#ffffff', hex('--u-dark'), 7, '어두운 판의 흰 글자'],
  [hex('--ink'), hex('--panel'), 7, '판 위 글자'],
  [hex('--ink'), hex('--bg'), 7, '바탕 위 글자'],
  [hex('--ink2'), hex('--panel2'), 7, '보조 단추 글자'],
  [hex('--muted'), hex('--panel'), 4.5, '판 위 흐린 글자'],
  [hex('--muted'), hex('--bg'), 4.5, '바탕 위 흐린 글자'],
  [hex('--muted'), '#e5e8eb', 4.5, '못 누르는 단추 글자'],
  [hex('--u-primary-press'), hex('--u-soft'), 4.5, '고른 칸의 파란 글자'],
  [hex('--u-primary-press'), hex('--bg'), 4.5, '바탕 위 파란 글자'],
  [hex('--u-danger'), hex('--panel'), 4.5, '판 위 위험 글자'],
  [hex('--u-ok'), hex('--panel'), 4.5, '판 위 완료 글자'],
  [hex('--u-line-in'), hex('--panel'), 3, '입력칸 테두리'],
  [hex('--u-primary'), hex('--panel'), 3, '고른 칸 테두리'],
];
for (const [fg, bg, min, what] of pairs) assert.ok(ratio(fg, bg) >= min, `${what}: ${fg} / ${bg} = ${ratio(fg, bg).toFixed(2)} (기준 ${min})`);
// 옛 이름 토큰도 같은 색을 가리킨다(옛 구역 규칙이 var(--yellow) 로 주 단추를 칠한다)
assert.equal(tokens['--yellow'], tokens['--u-primary']);
assert.equal(tokens['--bg'], '#f2f4f6');

// 모양 규칙은 html:not(#_) 로 시작한다(@media 안 포함) — 빠뜨리면 옛 :is(…) 묶음 규칙에 져서 그 화면만 옛 모양이 된다
const body = blue.slice(blue.indexOf('}') + 1).replace(/\/\*[\s\S]*?\*\//g, '');
const splitTop = (list) => { const out = []; let depth = 0, cur = ''; for (const ch of list) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out.filter(Boolean); }; // :is(a, b) 안의 쉼표는 나누지 않는다
const loose = [];
for (const m of body.matchAll(/(^|[{}])\s*([^{}@]+?)\s*\{/g)) {
  for (const sel of splitTop(m[2])) {
    if (/^(html:not\(#_\)|#projector(Controls|Shortcuts)\b|:where\(|h1$|h2$|h3$)/.test(sel)) continue;
    loose.push(sel);
  }
}
assert.deepEqual(loose, [], '블루 디자인 구역의 규칙은 html:not(#_) (진행 줄은 #projectorControls)로 시작한다');

// 옛 테마 색이 화면 파일에 남아 있지 않다(3D 강당 · 전자 현수막 · 캐릭터 그림 파일은 보지 않는다)
const OLD = ['512137', '256149', '175744', 'eee6d7', 'fffaf0', 'fff7e8', 'eadfcc', 'a58c71', '2d1a23'];
for (const file of ['public/style.css', 'public/index.html', 'public/app.js', 'public/vote.js', 'public/hostlock.js', 'public/lobby-stage.js']) {
  const src = fs.readFileSync(file, 'utf8').toLowerCase();
  for (const c of OLD) assert.ok(!src.includes('#' + c), `${file} 에 옛 테마 색 #${c} 가 남아 있다`);
}
console.log(`블루 디자인: 토큰 대비 ${pairs.length}쌍 · 규칙 머리 · 옛 색 없음 PASS`);
