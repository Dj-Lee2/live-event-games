// 지렁이 땅굴 방송 무대: 흙 단면을 옆에서 본 2D 캔버스(three.js 무대와 따로 — 다른 게임의 카메라·캐릭터를 건드리지 않는다).
// 2,000명이어도 폰에는 그림을 보내지 않고, 방송 화면만 앞선 지렁이를 그린다.
// 서버 깊이는 0.36초마다 오므로, 그릴 때는 보이는 깊이를 목표 깊이로 조금씩 따라가게 해 뚝뚝 끊기지 않게 한다.
// (2026-12-09 사장님 "게임의 디자인과 배경 등을 업그레이드 하고 더 역동감 있게 … 구조물들을 추가해봐")
//   땅 위: 하늘 그라데이션 · 해 · 흘러가는 구름 · 먼 산 · 풍차(날개가 돈다) · 헛간 · 나무 · 울타리.
//   땅속: 물결치는 흙 층 경계 · 층마다 다른 무늬(뿌리 · 점토 결 · 자갈) · 묻힌 것들(당근 · 화석 · 뼈 · 항아리) · 물줄기 · 깊이 눈금.
//   지렁이: 마디 몸 · 선두는 파는 자리에서 흙이 튄다 · 도착하면 왕관 · 바닥은 체크무늬 결승 줄과 반짝이는 물기.
//   움직이지 않는 배경은 한 번만 그려 두고(화면 크기가 바뀔 때만 다시) 매 장면에는 붙여 넣기만 한다.
const shown = new Map(); // id → 지금 그리고 있는 깊이
let shownGame = null;
let back = null; // { key, canvas } — 움직이지 않는 배경

// 가로 자리: 참가 번호가 1, 2, 3…처럼 이어지므로 황금비로 흩어 고르게 펼친다(문자 id면 문자 해시)
const hash = (id) => {
  const n = Number(id);
  if (Number.isFinite(n)) return (n * 0.6180339887 + 0.137) % 1;
  let h = 2166136261;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
};
// 늘 같은 그림이 나오는 난수(자리마다)
const rnd = (i, k = 1) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// 화면 치수(그림과 시험이 같이 쓴다): top = 땅 표면 · floor = 바닥(목표 깊이) · 층 경계는 깊이 비율
export const WORM_LAYERS = [[0, '표토', '#a9744a'], [0.34, '심토', '#8f5c3c'], [0.68, '자갈층', '#6f4b37']];
export function wormStageDims(w, h) {
  const top = Math.max(125, h * 0.19);
  const floor = h - Math.max(70, h * 0.1);
  return { top, floor, depthH: floor - top };
}
const WINDMILL_X = 0.5; // 풍차 자리(화면 폭 비율) — 왼쪽 위는 제목 판, 오른쪽은 명단 판이 가린다
// 층 경계의 물결(x 에 따라 위아래로 조금)
const wave = (x, k) => Math.sin(x / 90 + k * 2.1) * 7 + Math.sin(x / 37 + k) * 3;

function paintBack(w, h, dpr) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { top, floor, depthH } = wormStageDims(w, h);
  // 하늘
  const sky = c.createLinearGradient(0, 0, 0, top);
  sky.addColorStop(0, '#6ec3f2');
  sky.addColorStop(0.6, '#a9dcfa');
  sky.addColorStop(1, '#e4f5ff');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, top);
  // 해(오른쪽은 명단 판이 가리므로 가운데 오른쪽)
  const sx = w * 0.58, sy = top * 0.3;
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, top * 0.5);
  glow.addColorStop(0, 'rgba(255,250,214,1)');
  glow.addColorStop(0.22, 'rgba(255,244,180,.9)');
  glow.addColorStop(0.3, 'rgba(255,240,170,.3)');
  glow.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = glow;
  c.fillRect(sx - top, 0, top * 2, top);
  // 먼 산(눈 덮인 봉우리) · 가까운 언덕
  const ridge = (base, amp, step, color, seed, snow) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, top);
    const peaks = [];
    for (let x = -step; x <= w + step; x += step) {
      const px = x + rnd(x / step, seed) * step * 0.5, py = top - base - rnd(x / step, seed + 3) * amp;
      peaks.push([px, py]);
      c.lineTo(px - step * 0.5, top - base * 0.35);
      c.lineTo(px, py);
    }
    c.lineTo(w, top);
    c.closePath();
    c.fill();
    if (!snow) return;
    c.fillStyle = '#f4f9ff';
    for (const [px, py] of peaks) {
      if (top - py < base + amp * 0.55) continue;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px - 12, py + 14);
      c.lineTo(px - 4, py + 10);
      c.lineTo(px + 3, py + 15);
      c.lineTo(px + 12, py + 13);
      c.closePath();
      c.fill();
    }
  };
  ridge(top * 0.22, top * 0.3, 150, '#9dbdd4', 1, true);
  ridge(top * 0.12, top * 0.18, 110, '#86c08a', 2, false);
  // 땅 위 풍경(움직이지 않는 것): 헛간 · 사일로 · 나무 · 풍차 탑 · 울타리
  const gy = top - 10; // 풀 위
  const barnX = w * 0.3;
  c.fillStyle = '#c8443a';
  c.fillRect(barnX, gy - 44, 70, 44);
  c.fillStyle = '#6b7684';
  c.beginPath();
  c.moveTo(barnX - 6, gy - 44);
  c.lineTo(barnX + 35, gy - 70);
  c.lineTo(barnX + 76, gy - 44);
  c.closePath();
  c.fill();
  c.fillStyle = '#f3ead6';
  c.fillRect(barnX + 26, gy - 26, 18, 26);
  c.fillRect(barnX + 80, gy - 62, 20, 62); // 사일로
  c.fillStyle = '#6b7684';
  c.beginPath();
  c.arc(barnX + 90, gy - 62, 10, Math.PI, 0);
  c.fill();
  const mx = w * WINDMILL_X; // 풍차
  for (let i = 0; i < 9; i++) {
    const x = (rnd(i, 5) * 0.86 + 0.02) * w;
    if (Math.abs(x - barnX - 40) < 90 || Math.abs(x - mx) < 50) continue;
    const s = 0.8 + rnd(i, 6) * 0.6;
    c.fillStyle = '#8a5a33';
    c.fillRect(x - 3 * s, gy - 26 * s, 6 * s, 26 * s);
    c.fillStyle = i % 3 ? '#4fb648' : '#3f9e41';
    c.beginPath();
    c.arc(x, gy - 34 * s, 17 * s, 0, Math.PI * 2);
    c.arc(x - 11 * s, gy - 26 * s, 11 * s, 0, Math.PI * 2);
    c.arc(x + 11 * s, gy - 26 * s, 11 * s, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#f3ead6'; // 풍차 탑(날개는 매 장면 따로 그린다)
  c.beginPath();
  c.moveTo(mx - 15, gy);
  c.lineTo(mx - 8, gy - 62);
  c.lineTo(mx + 8, gy - 62);
  c.lineTo(mx + 15, gy);
  c.closePath();
  c.fill();
  c.fillStyle = '#c8443a';
  c.beginPath();
  c.moveTo(mx - 11, gy - 62);
  c.lineTo(mx, gy - 76);
  c.lineTo(mx + 11, gy - 62);
  c.closePath();
  c.fill();
  c.strokeStyle = '#9a6a3c'; // 울타리
  c.lineWidth = 3;
  for (const y of [gy - 9, gy - 17]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  c.fillStyle = '#9a6a3c';
  for (let x = 12; x < w; x += 34) c.fillRect(x, gy - 23, 4, 23);
  // 흙 층(물결치는 경계)
  WORM_LAYERS.forEach(([f, , color], k) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, floor);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, top + f * depthH + (k ? wave(x, k) : 0));
    c.lineTo(w, floor);
    c.closePath();
    c.fill();
  });
  // 깊어질수록 어둡게
  const shade = c.createLinearGradient(0, top, 0, floor);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(20,10,4,.28)');
  c.fillStyle = shade;
  c.fillRect(0, top, w, floor - top);
  // 표토: 잔뿌리 · 부식(어두운 얼룩)
  c.strokeStyle = 'rgba(232, 205, 150, .75)';
  c.lineWidth = 2.5;
  c.lineCap = 'round';
  for (let i = 0; i < Math.round(w / 55); i++) {
    const x = rnd(i, 11) * w, dir = rnd(i, 12) < 0.5 ? -1 : 1, len = 28 + rnd(i, 13) * 46;
    c.beginPath();
    c.moveTo(x, top);
    c.quadraticCurveTo(x + dir * 20, top + len * 0.5, x + dir * 8, top + len);
    c.moveTo(x + dir * 9, top + len * 0.45);
    c.quadraticCurveTo(x + dir * 26, top + len * 0.6, x + dir * 30, top + len * 0.85);
    c.stroke();
  }
  for (let i = 0; i < Math.round(w / 26); i++) {
    const x = rnd(i, 21) * w, y = top + 14 + rnd(i, 22) * (0.3 * depthH - 20);
    c.fillStyle = `rgba(70, 42, 24, ${0.16 + rnd(i, 23) * 0.16})`;
    c.beginPath();
    c.ellipse(x, y, 8 + rnd(i, 24) * 16, 3 + rnd(i, 25) * 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  // 심토: 가로 점토 결
  c.strokeStyle = 'rgba(214, 160, 110, .28)';
  c.lineWidth = 2;
  for (let i = 0; i < Math.round(w / 34); i++) {
    const x = rnd(i, 31) * w, y = top + (0.37 + rnd(i, 32) * 0.28) * depthH, len = 26 + rnd(i, 33) * 60;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + len / 2, y + 4, x + len, y);
    c.stroke();
  }
  // 자갈층: 크고 작은 돌
  for (let i = 0; i < Math.round(w / 15); i++) {
    const x = rnd(i, 41) * w, y = top + (0.71 + rnd(i, 42) * 0.28) * depthH + wave(x, 2);
    if (y > floor - 6) continue;
    const r = 3 + rnd(i, 43) * 9;
    c.fillStyle = ['#b89a78', '#d2b48c', '#9d8468', '#c9c2b6'][i % 4];
    c.beginPath();
    c.ellipse(x, y, r, r * (0.6 + rnd(i, 44) * 0.3), rnd(i, 45) * 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.beginPath();
    c.ellipse(x - r * 0.25, y - r * 0.22, r * 0.4, r * 0.2, 0, 0, Math.PI * 2);
    c.fill();
  }
  // 묻힌 것들(자리는 화면 폭 비율 — 왼쪽 눈금 · 오른쪽 명단 판을 피해 가운데 넓게)
  const at = (fx, fd) => [w * fx, top + fd * depthH];
  for (const fx of [0.62, 0.65, 0.68]) {
    // 당근 셋
    const x = w * fx;
    c.fillStyle = '#f28a2e';
    c.beginPath();
    c.moveTo(x - 7, top + 2);
    c.lineTo(x + 7, top + 2);
    c.lineTo(x, top + 34);
    c.closePath();
    c.fill();
    c.strokeStyle = '#3f9e41';
    c.lineWidth = 3;
    for (const dx of [-5, 0, 5]) {
      c.beginPath();
      c.moveTo(x, top - 8);
      c.lineTo(x + dx, top - 22);
      c.stroke();
    }
  }
  {
    // 암모나이트 화석
    const [x, y] = at(0.27, 0.52);
    c.strokeStyle = 'rgba(240, 222, 190, .8)';
    c.lineWidth = 4;
    c.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.25) c[a ? 'lineTo' : 'moveTo'](x + Math.cos(a) * a * 1.9, y + Math.sin(a) * a * 1.9);
    c.stroke();
  }
  {
    // 뼈
    const [x, y] = at(0.56, 0.6);
    c.save();
    c.translate(x, y);
    c.rotate(-0.4);
    c.fillStyle = 'rgba(244, 236, 220, .9)';
    c.fillRect(-22, -4, 44, 8);
    for (const bx of [-24, 24]) for (const by of [-5, 5]) {
      c.beginPath();
      c.arc(bx, by, 6, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  {
    // 항아리(옛 그릇)
    const [x, y] = at(0.4, 0.84);
    c.fillStyle = '#b5673e';
    c.beginPath();
    c.ellipse(x, y, 18, 15, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(x - 9, y - 21, 18, 9);
    c.strokeStyle = '#e8c99a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 16, y - 2);
    c.lineTo(x + 16, y - 2);
    c.stroke();
  }
  // 물줄기(자갈층 아래를 흐른다)
  c.strokeStyle = 'rgba(126, 200, 240, .5)';
  c.lineWidth = 7;
  c.beginPath();
  for (let x = 0; x <= w + 16; x += 16) c[x ? 'lineTo' : 'moveTo'](x, top + 0.93 * depthH + Math.sin(x / 60) * 6);
  c.stroke();
  // 풀(표면) · 풀잎
  c.fillStyle = '#75b84c';
  c.fillRect(0, top - 10, w, 13);
  c.fillStyle = '#5fa63f';
  for (let x = 0; x < w; x += 9) {
    const hgt = 4 + rnd(x, 51) * 7;
    c.beginPath();
    c.moveTo(x, top - 9);
    c.lineTo(x + 3, top - 9 - hgt);
    c.lineTo(x + 6, top - 9);
    c.closePath();
    c.fill();
  }
  // 바닥: 체크무늬 결승 줄 · 그 아래 암반
  for (let x = 0, i = 0; x < w; x += 14, i++) {
    c.fillStyle = i % 2 ? '#fff6dc' : '#473928';
    c.fillRect(x, floor, 14, 7);
    c.fillStyle = i % 2 ? '#473928' : '#fff6dc';
    c.fillRect(x, floor + 7, 14, 7);
  }
  c.fillStyle = '#3d3024';
  c.fillRect(0, floor + 14, w, h - floor);
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < Math.round(w / 40); i++) c.fillRect(rnd(i, 61) * w, floor + 20 + rnd(i, 62) * (h - floor - 26), 18 + rnd(i, 63) * 40, 3);
  // 층 이름 · 깊이 눈금(왼쪽)
  c.font = `700 ${Math.max(14, Math.min(20, w / 70))}px AppFont, sans-serif`;
  for (const [f, label] of WORM_LAYERS) {
    const y = top + (f + 0.09) * depthH; // 맨 위 '표토'가 왼쪽 위 제목 판 아래로 나오게
    const tw = c.measureText(label).width;
    c.fillStyle = 'rgba(25, 14, 8, .45)';
    c.beginPath();
    if (c.roundRect) c.roundRect(12, y - 15, tw + 16, 24, 12);
    else c.rect(12, y - 15, tw + 16, 24);
    c.fill();
    c.fillStyle = '#fff0cc';
    c.fillText(label, 20, y + 3);
  }
  c.fillStyle = 'rgba(255, 240, 204, .55)';
  for (let k = 1; k < 4; k++) c.fillRect(0, top + (k / 4) * depthH, 10, 2);
  return cv;
}

// snap = [[id, 깊이, 도착], ...] · opts.right = 오른쪽에 비워 둘 폭(앞서 가는 지렁이 명단) · opts.game = 판 번호(바뀌면 깊이 기억을 비운다)
export function drawWormStage(canvas, snap, names, goal = 150, opts = {}) {
  if (!canvas) return;
  if (opts.game !== shownGame) {
    shown.clear();
    shownGame = opts.game;
  }
  const box = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(box.width));
  const h = Math.max(1, Math.round(box.height));
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d');
  const { top, floor, depthH } = wormStageDims(w, h);
  const key = `${w}x${h}@${dpr}`;
  if (back?.key !== key) back = { key, canvas: paintBack(w, h, dpr) };
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(back.canvas, 0, 0);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const now = performance.now() / 1000;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = calm ? 0 : now;

  // 구름(흘러간다) · 풍차 날개(돈다) · 바닥 물기 반짝임
  c.fillStyle = 'rgba(255,255,255,.92)';
  for (let i = 0; i < 5; i++) {
    const s = 0.7 + rnd(i, 71) * 0.7;
    const x = ((rnd(i, 72) * (w + 300) + t * (9 + i * 4)) % (w + 300)) - 150;
    const y = top * (0.14 + rnd(i, 73) * 0.34);
    c.beginPath();
    c.arc(x, y, 18 * s, 0, Math.PI * 2);
    c.arc(x + 22 * s, y + 4 * s, 14 * s, 0, Math.PI * 2);
    c.arc(x - 22 * s, y + 5 * s, 13 * s, 0, Math.PI * 2);
    c.arc(x + 4 * s, y - 10 * s, 13 * s, 0, Math.PI * 2);
    c.fill();
  }
  {
    const mx = w * WINDMILL_X, my = top - 10 - 60;
    c.save();
    c.translate(mx, my);
    c.rotate(t * 1.1);
    c.fillStyle = '#fdfdfb';
    for (let k = 0; k < 4; k++) {
      c.rotate(Math.PI / 2);
      c.fillRect(-2, 0, 4, 34);
      c.fillRect(2, 8, 9, 24);
    }
    c.restore();
    c.fillStyle = '#6b7684';
    c.beginPath();
    c.arc(mx, my, 4, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,.7)';
  for (let i = 0; i < Math.round(w / 70); i++) {
    const tw = Math.sin(t * 3 + i * 1.9);
    if (tw < 0.55) continue;
    c.fillRect(rnd(i, 81) * w, top + 0.93 * depthH - 3 + rnd(i, 82) * 6, 2 + (tw - 0.55) * 8, 2);
  }
  c.fillStyle = '#fff2ad';
  c.font = '700 22px AppFont, sans-serif';
  c.fillText('🏁 바닥! 여기 먼저 닿으면 우승', 22, floor + 44);

  // 깊이 순서(동점이면 id) — 앞선 120마리만 그린다(그 뒤는 화면에서 거의 겹친다)
  const rows = (snap || []).slice().sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  const left = 80;
  const right = Math.max(left + 200, w - (opts.right || 0) - 40);
  const live = new Set();
  const view = rows.slice(0, 120).map(([id, d, won], i) => {
    live.add(id);
    const prev = shown.get(id) ?? d;
    const cur = Math.abs(d - prev) < 0.3 ? d : prev + (d - prev) * 0.18;
    shown.set(id, cur);
    return { id, d: cur, target: d, won, i, x: left + hash(id) * (right - left) };
  });
  for (const id of shown.keys()) if (!live.has(id)) shown.delete(id);

  const yOf = (d) => top + Math.min(1, d / goal) * depthH;
  // 땅굴: 앞선 10마리는 지표면에서 지금 자리까지 뚜렷하게(밝은 흙 테 + 어두운 속), 나머지는 옅게
  c.lineCap = 'round';
  for (const v of view) {
    const y = yOf(v.d);
    if (y - top < 4) continue;
    if (v.i < 10) {
      c.strokeStyle = 'rgba(214, 170, 120, .5)';
      c.lineWidth = 22;
      c.beginPath();
      c.moveTo(v.x, top + 2);
      c.lineTo(v.x, y);
      c.stroke();
      c.strokeStyle = 'rgba(44, 27, 17, .72)';
      c.lineWidth = 16;
    } else {
      c.strokeStyle = 'rgba(44, 27, 17, .22)';
      c.lineWidth = 8;
    }
    c.beginPath();
    c.moveTo(v.x, top + 2);
    c.lineTo(v.x, y);
    c.stroke();
  }
  // 뒤에서부터 그려 앞선 지렁이가 위에 오게
  for (let k = view.length - 1; k >= 0; k--) {
    const v = view[k];
    const y = yOf(v.d);
    const lead = v.i < 10;
    const s = lead ? 1.25 : 0.6;
    const ph = hash(v.id) * 6;
    const digging = !v.won && v.target - v.d > 0.2 && v.d < goal; // 지금 파 내려가는 중
    // 선두가 파는 자리에서 흙이 튄다
    if (lead && digging && !calm) {
      for (let j = 0; j < 6; j++) {
        const u = (now * 2.2 + rnd(j, 91) + ph) % 1;
        const dir = j % 2 ? 1 : -1;
        const px = v.x + dir * (6 + u * (16 + rnd(j, 92) * 14));
        const py = y + 4 - Math.sin(u * Math.PI) * (14 + rnd(j, 93) * 12);
        c.fillStyle = `rgba(226, 190, 140, ${0.9 * (1 - u)})`;
        c.fillRect(px - 2, py - 2, 4, 4);
      }
    }
    c.save();
    c.translate(v.x, y);
    c.scale(s, s);
    // 몸: 마디 넷이 꼬리부터 머리까지 꿈틀거린다
    const bodyCol = v.won ? '#ffd65a' : lead ? '#f78fa4' : '#d6ab92';
    const bandCol = v.won ? '#f2b300' : lead ? '#e96f8b' : '#c39478';
    for (let j = 4; j >= 1; j--) {
      const bx = Math.sin(t / 0.16 + ph + j * 0.9) * (lead ? 3.2 : 2.2) * (j / 4);
      c.fillStyle = j % 2 ? bodyCol : bandCol;
      c.beginPath();
      c.arc(bx, -j * 8.2, 6.4 - j * 0.45, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = v.won ? '#ffe9a0' : '#ffcede';
    c.beginPath();
    c.arc(0, 0, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4c342e';
    c.fillRect(-4, -1, 3, 3);
    c.fillRect(2, -1, 3, 3);
    if (v.won) {
      // 도착: 작은 왕관
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.moveTo(-8, -9);
      c.lineTo(-8, -17);
      c.lineTo(-4, -12);
      c.lineTo(0, -19);
      c.lineTo(4, -12);
      c.lineTo(8, -17);
      c.lineTo(8, -9);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  // 이름표: 앞선 10마리만, 겹치면 위로 한 칸씩 올린다
  c.font = '700 16px AppFont, sans-serif';
  const boxes = [];
  for (const v of view.slice(0, 10)) {
    const name = String(names.get(v.id) || `#${v.id}`).slice(0, 10);
    const nw = c.measureText(name).width + 18;
    let y = yOf(v.d) - 74;
    const x = Math.max(4, Math.min(w - nw - 4, v.x - nw / 2));
    for (let n = 0; n < 8 && boxes.some((b) => x < b.x + b.w && b.x < x + nw && y < b.y + 28 && b.y < y + 28); n++) y -= 30;
    boxes.push({ x, y, w: nw });
    c.fillStyle = v.won ? 'rgba(122, 84, 0, .92)' : 'rgba(25, 31, 40, .86)';
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, nw, 26, 13);
    else c.rect(x, y, nw, 26);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(name, x + 9, y + 18.5);
  }
}
