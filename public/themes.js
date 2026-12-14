// 스테이지 컨셉 맵 9가지(2026-10-17 사장님 아이디어). 판마다 다른 맵이 나온다.
// 칸 하나 = 숫자 하나. 결과 때 혼자 고른 칸은 성공(safe), 겹친 칸은 실패(clash), 아무도 안 고른 칸은 빈칸(empty).
// 모두 달라서 가장 늦게 낸 1명이 빠질 때 그 칸은 성공했다가 뒤집힌다(late).
// 그림은 무대(stage.js)와 같은 저해상도 캔버스에 칸 단위로 그린다. 칸이 아주 작으면(1,000명 판) 색 칸으로만 그린다.
//
// 맵마다: title·desc(소개 카드), words(결과 문구), mood(배경음악), sfx(성공·실패 소리),
//         cellAspect·cellGap·cellMax(칸 모양), bg·ground(배경·기다리는 줄), cell(칸 하나), 필요하면 area·finale.

const PAL = ['#ff5a6e', '#ffd23f', '#4cc38a', '#4dabf7', '#a78bfa', '#ff9f43', '#f472b6', '#2dd4bf'];

const R = (g, x, y, w, h, c) => {
  const W = Math.round(w);
  const H = Math.round(h);
  if (W <= 0 || H <= 0) return;
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), W, H);
};

const disc = (g, cx, cy, r, c) => {
  g.fillStyle = c;
  const rr = Math.max(0, r);
  for (let dy = -Math.floor(rr); dy <= Math.floor(rr); dy++) {
    const dx = Math.floor(Math.sqrt(Math.max(0, rr * rr - dy * dy)));
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1);
  }
};

const ring = (g, cx, cy, r, c) => {
  g.fillStyle = c;
  const steps = Math.max(12, Math.round(r * 7));
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
};

// 몽글몽글한 구름(팝콘·연기)
const puff = (g, cx, cy, r, c, shade) => {
  disc(g, cx - r * 0.45, cy + r * 0.15, r * 0.6, shade ?? c);
  disc(g, cx + r * 0.45, cy + r * 0.15, r * 0.6, shade ?? c);
  disc(g, cx, cy - r * 0.2, r * 0.7, c);
  disc(g, cx - r * 0.3, cy, r * 0.55, c);
  disc(g, cx + r * 0.3, cy, r * 0.55, c);
};

const hash = (n) => {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 15;
  return (x % 1000) / 1000;
};

const shakeX = (k, now, amp = 1, until = 600) => (k >= 0 && k < until ? Math.round(Math.sin(now / 23) * amp) : 0);

// 아주 작은 칸: 상태 색만
function tiny(g, c, colors) {
  R(g, c.x, c.y, c.w, c.h, colors[c.state] ?? colors.idle);
}

// ── 1. 칼퇴근 오피스 ─────────────────────────────────────
const office = {
  id: 'office',
  title: '칼퇴근 오피스',
  desc: '남과 다른 창문의 불을 끄고 칼퇴! 같은 창문이면 부장님이 나타나 야근 확정',
  mood: 'comic',
  words: { safe: '칼퇴', out: '야근', meSafe: '칼퇴 성공!', meOut: '야근 확정…', stamp: (s, o) => `칼퇴 ${s}명 · 야근 ${o}명` },
  sfx: { safe: 'switch', clash: 'boss' },
  cellAspect: 0.78,
  cellGap: 0.3,
  cellMax: 40,
  numPos: 'top',
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#211d44');
    R(g, 0, gy * 0.45, AW, gy, '#2a2453');
    R(g, 0, gy * 0.75, AW, gy, '#362d60');
    for (let i = 0; i < 30; i++) {
      if ((Math.floor(now / 600) + i) % 6 === 0) continue;
      R(g, (i * 53) % AW, (i * 17) % Math.max(1, Math.round(b.y * 0.9)), 1, 1, '#fff3b0');
    }
    disc(g, AW * 0.92, Math.max(4, b.y * 0.35), 3, '#fff3c4');
    // 빌딩
    R(g, b.x - 5, b.y - 6, b.w + 10, gy - b.y + 6, '#4f5d78');
    R(g, b.x - 5, b.y - 6, b.w + 10, 2, '#6b7a96');
    R(g, b.x - 5, b.y - 4, b.w + 10, 1, '#3a4560');
    for (let x = b.x - 5; x < b.x + b.w + 5; x += 6) R(g, x, gy - 3, 3, 3, '#3f4a63');
    // 옥상 간판
    const sw = Math.min(44, Math.round(b.w * 0.36));
    const sx = Math.round(AW / 2 - sw / 2);
    if (b.y >= 12) {
      R(g, sx, b.y - 12, sw, 6, '#2a2f45');
      R(g, sx + 1, b.y - 11, sw - 2, 4, Math.floor(now / 500) % 2 ? '#ff5a6e' : '#ff8fa0');
    }
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#4b4f5c');
    R(g, 0, gy, AW, 1, '#7a8090');
    for (let x = 0; x < AW; x += 12) R(g, x, gy + 7, 6, 1, '#5d6270');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#ffd86b', safe: '#1d2a48', clash: '#ff6b6b', late: '#ff6b6b', empty: '#c9a656' });
    R(g, x, y, w, h, '#2b3148');
    const ix = x + 1;
    const iy = y + 1;
    const iw = w - 2;
    const ih = h - 2;
    if (state === 'idle') {
      const flick = c.heat > 0 && (Math.floor(now / 90) + c.n) % 9 === 0;
      R(g, ix, iy, iw, ih, flick ? '#d9b257' : '#ffe08a');
      R(g, ix, iy, Math.max(1, iw >> 2), 1, '#fff6c8');
      R(g, ix + 1, iy + ih - 2, iw - 2, 1, '#e3b85c');
    } else if (state === 'safe') {
      if (k < 120) return R(g, ix, iy, iw, ih, '#ffffff');
      R(g, ix, iy, iw, ih, '#1c2744');
      R(g, ix + iw - 2, iy + 1, 1, 1, '#4a5a80');
      // 창문 밖으로 탈출하는 사람
      if (k < 900 && w >= 8) {
        const p = (k - 120) / 780;
        R(g, x + w / 2 - 1, y + h * (0.6 - p * 1.3), 2, 3, '#ffffff');
      }
    } else if (state === 'clash' || state === 'late') {
      if (k < 150) return R(g, ix, iy, iw, ih, '#ff5a6e');
      const sh = shakeX(k, now);
      R(g, ix, iy, iw, ih, '#ffcf6b');
      // 부장님 실루엣
      const cx = Math.round(x + w / 2) + sh;
      const hr = Math.max(1, Math.round(Math.min(iw, ih) * 0.18));
      disc(g, cx, iy + hr + 1, hr, '#2a2238');
      R(g, cx - hr - 1, iy + hr * 2 + 1, hr * 2 + 3, ih - hr * 2 - 1, '#2a2238');
      R(g, cx, iy + hr * 2 + 2, 1, Math.max(1, ih - hr * 2 - 3), '#e23b4f');
    } else R(g, ix, iy, iw, ih, '#c9a656'); // 아무도 퇴근 안 한 방: 불이 켜진 채(조금 흐리게)
  },
};

// ── 2. 인간 팝콘 기계 ────────────────────────────────────
const popcorn = {
  id: 'popcorn',
  title: '인간 팝콘 기계',
  desc: '달궈진 팬 위에서 남과 다른 알갱이로 퐁! 같은 알갱이면 까맣게 타 버려요',
  mood: 'arcade',
  words: { safe: '팝콘', out: '탄 것', meSafe: '팝콘 완성!', meOut: '까맣게 탔다…', stamp: (s, o) => `팝콘 ${s}개 · 탄 것 ${o}개` },
  sfx: { safe: 'pop2', clash: 'sizzle' },
  cellAspect: 1,
  cellGap: 0.4,
  cellMax: 36,
  numPos: 'center',
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#f6e7c8');
    for (let x = 0; x < AW; x += 8) R(g, x, 0, 1, gy, '#ead6ac');
    for (let y = 0; y < gy; y += 8) R(g, 0, y, AW, 1, '#ead6ac');
    // 프라이팬
    R(g, b.x - 5, b.y - 4, b.w + 10, b.h + 8, '#2b2f36');
    R(g, b.x - 4, b.y - 3, b.w + 8, b.h + 6, '#3d434d');
    R(g, b.x - 5, b.y - 4, b.w + 10, 1, '#666d7a');
    const hx = b.x + b.w + 5;
    R(g, hx, b.y + b.h / 2 - 1, Math.min(18, AW - hx), 3, '#24272c');
    // 불꽃(시간이 없을수록 세진다)
    const fy = b.y + b.h + 4;
    for (let x = b.x - 2; x < b.x + b.w + 2; x += 4) {
      const f = 1 + ((Math.floor(now / 90) + x) % 3) + Math.round((A.heat ?? 0) * 2);
      R(g, x, fy, 2, Math.min(f, gy - fy), '#ff7a1a');
      R(g, x, fy, 2, Math.min(1, gy - fy), '#ffd23f');
    }
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#b5774a');
    R(g, 0, gy, AW, 2, '#d8955f');
    for (let x = 0; x < AW; x += 17) R(g, x, gy + 5, 9, 1, '#a0663e');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#ffcf3f', safe: '#fffaf0', clash: '#2a2320', late: '#2a2320', empty: '#9c7e32' });
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (state === 'idle' || state === 'empty') {
      // 옥수수 알: 둥근 몸통 + 아래쪽 뾰족한 눈 + 반짝임
      const wob = c.heat ? Math.round(Math.sin(now / 55 + c.n) * c.heat) : 0;
      const col = state === 'empty' ? '#b8963a' : '#ffcf3f';
      const r = Math.max(1.5, Math.min(w, h) / 2 - 0.5);
      disc(g, cx, cy - 0.5 + wob, r, col);
      R(g, cx - r * 0.6, cy + r * 0.35 + wob, r * 1.2, Math.max(1, r * 0.35), '#d89a1c');
      R(g, cx - 1, cy + r - 0.5 + wob, 2, 1, '#f3e0a8');
      R(g, cx - r * 0.45, cy - r * 0.55 + wob, 1, 1, '#fff2a8');
    } else if (state === 'safe') {
      const jump = k < 380 ? Math.round(Math.sin((k / 380) * Math.PI) * h * 0.9) : 0;
      puff(g, cx, cy - jump, Math.max(2, w * 0.55), '#fffaf0', '#ecdcb4');
      R(g, cx - 1, cy - jump + 1, 1, 1, '#ffd23f');
    } else if (state === 'clash' || state === 'late') {
      const sh = shakeX(k, now);
      R(g, x + 1 + sh, y + 1, w - 2, h - 2, '#2a2320');
      R(g, x + 2 + sh, y, w - 4, 1, '#2a2320');
      if ((Math.floor(now / 120) + c.n) % 3) R(g, x + 2 + sh, y + h - 3, 1, 1, '#ff5a1f');
      // 연기
      if (k < 1600) {
        const p = k / 1600;
        puff(g, cx, y - p * h * 1.5, Math.max(1.5, w * 0.35 * (1 - p * 0.5)), '#8a8a8a');
      }
    }
  },
};

// ── 3. 지옥철 빈자리 뺏기 ────────────────────────────────
const train = {
  id: 'train',
  title: '지옥철 빈자리 뺏기',
  desc: '남과 다른 문으로 쏙! 같은 문에 몰리면 어깨빵으로 튕겨 나가요',
  mood: 'comic',
  words: { safe: '탑승', out: '못 탐', meSafe: '탑승 성공!', meOut: '문 앞에서 튕겼다…', stamp: (s, o) => `탑승 ${s}명 · 못 탄 사람 ${o}명` },
  sfx: { safe: 'chime', clash: 'bump' },
  cellAspect: 0.62,
  cellGap: 0.6,
  cellMax: 40,
  numPos: 'top',
  // 열차가 떠나 버리면 방장이 결과를 살펴볼 수 없어서(결과 화면은 방장이 넘길 때까지 그대로) 떠나지 않는다
  bg(g, A, now) {
    const { AW, gy, grid } = A;
    R(g, 0, 0, AW, gy, '#dfe7ec');
    R(g, 0, gy * 0.65, AW, gy, '#c3cfd8');
    R(g, 0, 2, AW, 3, '#1f6f4a');
    // 줄마다 열차 한 량
    if (!grid) return;
    const dx = A.depart ?? 0;
    for (let r = 0; r < grid.rows; r++) {
      const y = grid.y0 + r * (grid.ch + grid.gy);
      const n = Math.min(grid.cols, grid.n - r * grid.cols);
      const w = n * grid.cw + (n - 1) * grid.gx;
      const x0 = grid.rowX(r) + dx;
      R(g, x0 - 4, y - 3, w + 8, grid.ch + 6, '#eef2f5');
      R(g, x0 - 4, y - 3, w + 8, 1, '#c9d3da');
      R(g, x0 - 4, y + grid.ch * 0.62, w + 8, 2, '#2ecc71');
      R(g, x0 - 4, y + grid.ch + 2, w + 8, 1, '#7d8a96');
      // 문 사이 창문
      for (let i = 0; i < n - 1; i++) {
        const wx = x0 + (i + 1) * grid.cw + i * grid.gx;
        if (grid.gx >= 4) R(g, wx + 1, y + 1, grid.gx - 2, Math.max(1, grid.ch * 0.35), '#7fb6d6');
      }
    }
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#c9c3b6');
    R(g, 0, gy, AW, 2, '#ffd23f');
    for (let x = 1; x < AW; x += 4) R(g, x, gy + 4, 1, 1, '#b3ad9f');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#c7d3db', safe: '#4cc38a', clash: '#ff5a6e', late: '#ff5a6e', empty: '#9aa6af' });
    R(g, x, y, w, h, '#6b7a86');
    const half = Math.floor((w - 2) / 2);
    const bad = state === 'clash' || state === 'late';
    let open = 0; // 문이 열린 정도(칸)
    if (state === 'safe') open = k < 250 ? (k / 250) * half : k < 650 ? half : k < 900 ? ((900 - k) / 250) * half : 0;
    if (bad) open = k < 200 ? (k / 200) * half * 0.5 : half * 0.5; // 끼어서 반쯤 열린 채
    const o = Math.round(open);
    R(g, x + 1, y + 1, w - 2, h - 2, '#2a3440'); // 안쪽
    if (o > 0 && state === 'safe') R(g, x + 1 + half - 1, y + h - 5, 3, 3, '#4a90d9'); // 빈자리
    const sh = bad ? shakeX(k, now, 1, 900) : 0;
    const panel = state === 'safe' && k >= 900 ? '#a8e6c1' : bad && k >= 200 ? '#f2b1b9' : '#c7d3db';
    R(g, x + 1 - o + sh, y + 1, half, h - 2, panel);
    R(g, x + 1 + half + o + sh, y + 1, w - 2 - half, h - 2, panel);
    if (h >= 9) {
      const glass = state === 'safe' && k >= 900 ? '#5f9a7a' : '#7fb6d6';
      R(g, x + 2 - o + sh, y + 2, Math.max(1, half - 2), Math.max(1, h * 0.3), glass);
      R(g, x + 2 + half + o + sh, y + 2, Math.max(1, w - 4 - half), Math.max(1, h * 0.3), glass);
      // 탄 사람: 문 창으로 머리가 보인다
      if (state === 'safe' && k >= 900) disc(g, x + w / 2, y + 2 + h * 0.18, Math.max(1, w * 0.16), '#3d2b24');
    }
    // 문 위 불빛: 탔으면 초록, 끼었으면 빨강 깜빡
    const light = state === 'safe' && k > 600 ? '#4cc38a' : bad && Math.floor(now / 200) % 2 ? '#ff5a6e' : null;
    if (light) R(g, x + w / 2 - 2, y - 2, 4, 2, light);
  },
};

// ── 4. 로또 볼 추첨기 ────────────────────────────────────
const lotto = {
  id: 'lotto',
  title: '로또 볼 추첨기',
  desc: '내 공이 남과 다른 칸에 쏙 박히면 당첨! 같은 칸이면 공끼리 꽉 끼어요',
  mood: 'arcade',
  words: { safe: '당첨', out: '걸림', meSafe: '당첨!', meOut: '공이 꽉 끼었다…', stamp: (s, o) => `당첨 ${s}명 · 걸림 ${o}명` },
  sfx: { safe: 'clack', clash: 'jam' },
  cellAspect: 1,
  cellGap: 0.35,
  cellMax: 36,
  numPos: 'center',
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#241a42');
    R(g, 0, gy * 0.5, AW, gy, '#2e2152');
    // 큰 유리 구 안에서 섞이는 공
    const cx = AW / 2;
    const cy = b.y + b.h / 2;
    const r = Math.min(b.w, b.h) / 2 + 6;
    disc(g, cx, cy, r, '#2a2050');
    ring(g, cx, cy, r, '#8f7fd0');
    for (let i = 0; i < 14; i++) {
      const a = now / (700 + i * 40) + i * 1.7;
      const rr = r * (0.3 + hash(i) * 0.6);
      disc(g, cx + Math.cos(a) * rr, cy + Math.sin(a * 1.3) * rr * 0.8, 1.5, PAL[i % PAL.length]);
    }
    // 판 받침
    R(g, b.x - 4, b.y - 3, b.w + 8, b.h + 6, 'rgba(20,14,40,0.75)');
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#2d2340');
    R(g, 0, gy, AW, 1, '#5a4a8a');
    for (let x = 0; x < AW; x += 20) R(g, x, gy + 3, 10, 1, '#3d3058');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    const col = PAL[c.n % PAL.length];
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#3a2d5c', safe: col, clash: '#ff5a6e', late: '#ff5a6e', empty: '#2a2045' });
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(w, h) / 2 - 0.5;
    disc(g, cx, cy, r, '#1b1430');
    ring(g, cx, cy, r, '#5a4a8a');
    if (state === 'safe') {
      const drop = k < 260 ? (1 - k / 260) * h * 1.5 : k < 360 ? -Math.sin(((k - 260) / 100) * Math.PI) * 1.5 : 0;
      disc(g, cx, cy - drop, r - 0.5, col);
      R(g, cx - r * 0.4, cy - drop - r * 0.5, 1, 1, '#ffffff');
    } else if (state === 'clash' || state === 'late') {
      const sh = shakeX(k, now, 1, 800);
      disc(g, cx - r * 0.35 + sh, cy - r * 0.2, r * 0.7, col);
      disc(g, cx + r * 0.35 + sh, cy + r * 0.1, r * 0.7, PAL[(c.n + 3) % PAL.length]);
      if (k < 500 || Math.floor(now / 250) % 2) ring(g, cx, cy, r + 0.5, '#ff5a6e');
    }
  },
};

// ── 5. 만원 공중화장실 ───────────────────────────────────
const toilet = {
  id: 'toilet',
  title: '만원 공중화장실',
  desc: '급하다! 남과 다른 칸에 들어가 문을 잠그세요. 같은 칸이면 둘 다 튕겨 나와요',
  mood: 'comic',
  words: { safe: '입장', out: '튕김', meSafe: '휴, 입장 성공!', meOut: '문 앞에서 튕겼다…', stamp: (s, o) => `입장 ${s}명 · 튕긴 사람 ${o}명` },
  sfx: { safe: 'lock', clash: 'bump' },
  cellAspect: 0.66,
  cellGap: 0.35,
  cellMax: 40,
  numPos: 'top',
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#9fd7ff');
    R(g, 0, gy * 0.55, AW, gy, '#b7e3ff');
    puff(g, AW * 0.15 + ((now / 300) % 40), 8, 4, '#ffffff');
    puff(g, AW * 0.7 + ((now / 400) % 30), 6, 3, '#ffffff');
    // 멀리 무대·만국기
    R(g, AW * 0.05, b.y - 2, AW * 0.9, gy - b.y + 2, '#7ccf6a');
    for (let x = 0; x < AW; x += 6) {
      g.fillStyle = PAL[(x / 6) % PAL.length];
      g.fillRect(x, 3, 3, 2);
      g.fillRect(x + 1, 5, 1, 1);
    }
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#6bb85a');
    R(g, 0, gy, AW, 1, '#4f9a44');
    for (let x = 3; x < AW; x += 23) R(g, x, gy + 5, 7, 2, '#8a6a3a');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#2f80ed', safe: '#4cc38a', clash: '#ff5a6e', late: '#ff5a6e', empty: '#7fb2f5' });
    R(g, x, y + 1, w, h - 1, '#2f80ed');
    R(g, x - 1, y, w + 2, 2, '#5aa0ff');
    const dx = x + 2;
    const dy = y + 3;
    const dw = w - 4;
    const dh = h - 4;
    if ((state === 'clash' || state === 'late') && k >= 0) {
      // 문이 벌컥 열리고 냄새가 솔솔
      R(g, dx, dy, dw, dh, '#16223e');
      const swing = Math.max(1, Math.round(dw * 0.3));
      R(g, dx - swing + shakeX(k, now), dy, swing, dh, '#2468c8');
      if (h >= 10) {
        const p = (now / 300 + c.n) % 2;
        R(g, x + w / 2 - 2 + p, y - 4, 1, 2, '#9be15d');
        R(g, x + w / 2 + 1 - p, y - 5, 1, 2, '#9be15d');
      }
      if (Math.floor(now / 220) % 2) R(g, x + w - 3, y + h / 2, 1, 1, '#ff5a6e');
    } else {
      R(g, dx, dy, dw, dh, '#2468c8');
      for (let i = 0; i < Math.min(3, dh / 4); i++) R(g, dx + 1, dy + 1 + i * 2, dw - 2, 1, '#1c4f99');
      const ind = state === 'safe' ? '#ff5a6e' : state === 'empty' ? '#4cc38a' : '#9aa4b2';
      R(g, x + w - 3, y + h / 2, 1, 1, ind);
      // 문 위 표시 띠: 사용중(빨강) · 비어있음(초록)
      if (state === 'safe' || state === 'empty') R(g, dx, dy, dw, Math.max(1, Math.round(dh * 0.18)), ind);
      // 안에서 평화로운 얼굴
      if (state === 'safe' && h >= 10) {
        const up = k < 700 ? (k / 700) * 4 : 4;
        const fx = x + w / 2 - 1;
        const fy = y - 1 - up;
        R(g, fx - 1, fy, 4, 3, '#ffd23f');
        R(g, fx - 1, fy + 1, 1, 1, '#3d2b24');
        R(g, fx + 2, fy + 1, 1, 1, '#3d2b24');
      }
    }
  },
};

// ── 6. 절벽 위 징검다리 ──────────────────────────────────
const cliff = {
  id: 'cliff',
  title: '용암 위 징검다리',
  desc: '용암 위 돌을 밟고 건너편으로! 같은 돌에 뛰면 공중에서 부딪혀 추락',
  mood: 'thriller',
  words: { safe: '건넘', out: '추락', meSafe: '건넜다!', meOut: '용암으로 추락…', stamp: (s, o) => `건넌 사람 ${s}명 · 추락 ${o}명` },
  sfx: { safe: 'whoosh', clash: 'fall' },
  cellAspect: 1.35,
  cellGap: 0.5,
  cellMax: 44,
  numPos: 'center',
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#2a0f12');
    R(g, 0, gy * 0.4, AW, gy, '#3a1414');
    // 용암 강
    R(g, 0, b.y - 4, AW, gy - b.y + 4, '#e8471a');
    for (let i = 0; i < 40; i++) {
      const lx = (i * 37 + now / 40) % AW;
      const ly = b.y + ((i * 23) % Math.max(1, gy - b.y));
      R(g, lx, ly, 4, 1, i % 3 ? '#ff7a1a' : '#ffb000');
    }
    for (let i = 0; i < 6; i++) {
      const p = ((now / 700 + i * 0.37) % 1) * 4;
      disc(g, (i * 61) % AW, b.y + ((i * 41) % Math.max(1, gy - b.y)), p, '#ffcf3f');
    }
    // 양쪽 절벽
    R(g, 0, b.y - 6, 4, gy - b.y + 6, '#5a4a42');
    R(g, AW - 4, b.y - 6, 4, gy - b.y + 6, '#5a4a42');
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#6b5a50');
    R(g, 0, gy, AW, 2, '#8a7668');
    for (let x = 5; x < AW; x += 19) R(g, x, gy + 6, 5, 1, '#4a3d36');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#8a7a6a', safe: '#4cc38a', clash: '#ffcf3f', late: '#ffcf3f', empty: '#6a5a4a' });
    const bob = Math.round(Math.sin(now / 420 + c.n) * 0.6);
    if ((state === 'clash' || state === 'late') && k > 900) {
      // 돌이 가라앉은 자리
      ring(g, x + w / 2, y + h / 2, Math.min(w, h) / 2.4, (Math.floor(now / 200) + c.n) % 2 ? '#ffcf3f' : '#ff7a1a');
      return;
    }
    const sink = state === 'clash' || state === 'late' ? Math.max(0, (k - 300) / 160) : 0;
    const sy = y + bob + sink;
    R(g, x + 1, sy + 1, w - 2, h - 2, '#8a7a6a');
    R(g, x + 2, sy, w - 4, 1, '#b0a090');
    R(g, x + 1, sy + h - 2, w - 2, 1, '#5a4a40');
    if (state === 'safe') {
      if (k < 500) {
        const p = k / 500;
        R(g, x + w * p - 1, sy - Math.sin(p * Math.PI) * h * 0.8 - 2, 2, 3, '#ffffff');
      } else {
        R(g, x + w / 2, sy - 4, 1, 4, '#3d2b24');
        R(g, x + w / 2 + 1, sy - 4, 3, 2, '#4cc38a');
      }
    } else if (state === 'clash' || state === 'late') {
      R(g, x + w / 2, sy + 1, 1, h - 2, '#3d2b24'); // 금
      if (k < 300) {
        const p = k / 300;
        R(g, x + w * p * 0.5 - 1, sy - 4, 2, 3, '#ffffff');
        R(g, x + w * (1 - p * 0.5) - 1, sy - 4, 2, 3, '#ffffff');
      } else if (k < 900) {
        const p = (k - 300) / 600;
        R(g, x + w / 2 - 2, sy - 4 + p * h * 1.4, 2, 3, '#ffffff');
        R(g, x + w / 2 + 1, sy - 4 + p * h * 1.6, 2, 3, '#ffffff');
        R(g, x + w / 2 + ((k / 40) % 3) - 1, sy + h, 1, 1, '#ffcf3f');
      }
    }
  },
};

// ── 7. 우주선 탈출 포드 ──────────────────────────────────
const pods = {
  id: 'pods',
  title: '우주선 탈출 포드',
  desc: '자폭까지 몇 초! 남과 다른 캡슐로 탈출하세요. 같은 캡슐이면 고장 나서 못 떠요',
  mood: 'thriller',
  words: { safe: '탈출', out: '고장', meSafe: '탈출 성공!', meOut: '포드 고장…', stamp: (s, o) => `탈출 ${s}명 · 고장 ${o}명` },
  sfx: { safe: 'launch', clash: 'alarm' },
  cellAspect: 0.72,
  cellGap: 0.4,
  cellMax: 40,
  numPos: 'top',
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#323a47');
    for (let x = 0; x < AW; x += 16) R(g, x, 0, 1, gy, '#262c37');
    for (let y = 0; y < gy; y += 12) R(g, 0, y, AW, 1, '#262c37');
    // 창밖 별
    if (b.y >= 8) {
      R(g, 6, 2, AW - 12, b.y - 6, '#0b0f1e');
      for (let i = 0; i < 20; i++) R(g, 6 + ((i * 47 + now / 30) % (AW - 12)), 3 + ((i * 13) % Math.max(1, b.y - 8)), 1, 1, '#ffffff');
    }
    // 경고 줄무늬·경광등
    for (let x = 0; x < AW; x += 6) R(g, x, b.y - 4, 3, 2, '#ffd23f');
    const on = Math.floor(now / 300) % 2;
    disc(g, 4, b.y - 3, 2, on ? '#ff3b3b' : '#7a1f1f');
    disc(g, AW - 5, b.y - 3, 2, on ? '#7a1f1f' : '#ff3b3b');
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#2a2f38');
    R(g, 0, gy, AW, 1, '#5a6272');
    for (let x = 0; x < AW; x += 4) R(g, x, gy + 2, 1, AH - gy - 2, '#3d4452');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#d9e2ec', safe: '#141821', clash: '#ff3b3b', late: '#ff3b3b', empty: '#7d8a9a' });
    const pod = (py, glass, light, sh = 0) => {
      R(g, x + 1 + sh, py, w - 2, h, '#7d8a9a');
      R(g, x + sh, py + 1, w, h - 2, '#7d8a9a');
      R(g, x + 1 + sh, py + 1, w - 2, h - 2, '#d9e2ec');
      R(g, x + 2 + sh, py + 2, w - 4, Math.max(1, h * 0.45), glass);
      R(g, x + 2 + sh, py + 2, 1, 1, '#c9f2ff');
      R(g, x + w / 2 - 1 + sh, py + h - 3, 2, 1, light);
    };
    if (state === 'safe') {
      if (k < 150) return pod(y, '#2a7aa8', '#4cc38a');
      if (k < 950) {
        // 슈웅 — 위로 발사
        const p = (k - 150) / 800;
        const py = y - p * p * (y + h + 10);
        R(g, x + 1, y + 1, w - 2, h - 2, '#141821');
        pod(py, '#2a7aa8', '#4cc38a');
        R(g, x + w / 2 - 1, py + h, 2, 3, '#ffcf3f');
        R(g, x + w / 2 - 1, py + h + 3, 2, 2, '#ff7a1a');
        return;
      }
      R(g, x + 1, y + 1, w - 2, h - 2, '#141821');
      R(g, x + 1, y + 1, w - 2, 1, '#2a3240');
      return;
    }
    if (state === 'clash' || state === 'late') {
      const sh = shakeX(k, now, 1, 1200);
      pod(y, '#3a4250', Math.floor(now / 160) % 2 ? '#ff3b3b' : '#5a1a1a', sh);
      if (k < 900 && (Math.floor(now / 60) + c.n) % 2) R(g, x + hash(Math.floor(now / 60)) * w, y + hash(c.n + Math.floor(now / 60)) * h, 1, 1, '#ffd23f');
      if (h >= 10) R(g, x + w / 2 - 1 + sh, y + h * 0.5, 3, 1, '#ff3b3b');
      return;
    }
    pod(y, state === 'empty' ? '#3a5a70' : '#5ad1ff', state === 'empty' ? '#55606f' : '#4dabf7');
  },
};

// ── 8. 시한폭탄 전선 자르기 ──────────────────────────────
const bomb = {
  id: 'bomb',
  title: '시한폭탄 전선 자르기',
  desc: '남과 다른 전선을 잘라야 안전! 같은 전선을 자르면 펑, 스파크가 튀어요',
  mood: 'thriller',
  words: { safe: '해제', out: '펑', meSafe: '해제 성공!', meOut: '펑! 그을렸다…', stamp: (s, o) => `해제 ${s}명 · 펑 ${o}명` },
  sfx: { safe: 'snip', clash: 'zap' },
  cellAspect: 1,
  cellGap: 0.45,
  cellMax: 32,
  numPos: 'center',
  // 왼쪽에 큰 폭탄 자리를 둔다
  area(a, AW) {
    const left = Math.round(AW * 0.27);
    return { x: a.x + left, y: a.y, w: a.w - left, h: a.h };
  },
  bg(g, A, now) {
    const { AW, gy, area: b } = A;
    R(g, 0, 0, AW, gy, '#1e1b22');
    for (let y = 2; y < gy; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < AW; x += 12) R(g, x, y, 10, 4, '#24202a');
    // 폭탄
    const r = Math.max(6, Math.min(b.h * 0.42, AW * 0.11));
    const cx = Math.round(b.x * 0.5);
    const cy = Math.round(b.y + b.h * 0.55);
    A.bombAt = { cx, cy, r };
    disc(g, cx, cy, r, '#151519');
    disc(g, cx - r * 0.35, cy - r * 0.35, r * 0.25, '#3a3a44');
    R(g, cx - 2, cy - r - 3, 5, 4, '#7a7a82');
    const spark = Math.floor(now / 100) % 2;
    R(g, cx + 1, cy - r - 5, 1, 2, spark ? '#ffd23f' : '#ff7a1a');
    // 숫자판(남은 시간은 글자 층에서)
    A.bombDisplay = { x: cx - r * 0.7, y: cy - r * 0.18, w: r * 1.4, h: r * 0.5 };
    R(g, A.bombDisplay.x, A.bombDisplay.y, A.bombDisplay.w, A.bombDisplay.h, '#2a0a0a');
    // 전선(칸이 크게 그려질 때만)
    if (A.grid && A.cells && A.cells.length <= 48 && A.grid.cw >= 6) {
      const ox = cx + r - 1;
      for (const cell of A.cells) {
        if ((cell.state === 'safe' || cell.state === 'clash' || cell.state === 'late') && cell.k > 0) continue;
        const col = PAL[cell.n % PAL.length];
        const ty = cell.y + cell.h / 2;
        const mx = Math.round(ox + (cell.x - ox) * (0.35 + hash(cell.n) * 0.4));
        const sy = cy - r * 0.4 + (cell.n % 5) * (r * 0.2);
        R(g, ox, sy, mx - ox, 1, col);
        R(g, mx, Math.min(sy, ty), 1, Math.abs(ty - sy) + 1, col);
        R(g, mx, ty, cell.x - mx, 1, col);
      }
    }
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#3a3a40');
    R(g, 0, gy, AW, 1, '#55555f');
    for (let x = 7; x < AW; x += 29) R(g, x, gy + 4, 6, 1, '#2c2c31');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    const col = PAL[c.n % PAL.length];
    if (w < 5 || h < 5) return tiny(g, c, { idle: col, safe: '#4cc38a', clash: '#ff3b1f', late: '#ff3b1f', empty: '#55555f' });
    R(g, x, y, w, h, '#4a4a55');
    R(g, x + 1, y + 1, w - 2, h - 2, '#2a2a30');
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.max(1, Math.min(w, h) * 0.28);
    if (state === 'safe') {
      disc(g, cx, cy, r, '#1a1a1f');
      R(g, cx - 2, cy, 1, 1, '#4cc38a');
      R(g, cx - 1, cy + 1, 1, 1, '#4cc38a');
      R(g, cx, cy, 1, 1, '#4cc38a');
      R(g, cx + 1, cy - 1, 1, 1, '#4cc38a');
      R(g, x - 2, cy, 1, 1, '#1e1b22'); // 잘린 전선 틈
    } else if (state === 'clash' || state === 'late') {
      if (k < 600) {
        for (let i = 0; i < 6; i++) {
          const a = hash(c.n * 7 + i + Math.floor(now / 50)) * Math.PI * 2;
          const d = (k / 600) * w * 0.9;
          R(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, 1, i % 2 ? '#ffffff' : '#ffd23f');
        }
      }
      R(g, x + 1, y + 1, w - 2, h - 2, '#0e0e10');
      disc(g, cx, cy, r, Math.floor(now / 250) % 2 ? '#ff3b1f' : '#5a1408');
    } else {
      const blink = Math.floor(now / (c.heat ? 120 : 500) + c.n) % 2;
      disc(g, cx, cy, r, state === 'empty' ? '#55555f' : blink ? col : '#3a3a44');
    }
  },
};

// ── 9. 스포트라이트와 물폭탄 ─────────────────────────────
const spotlight = {
  id: 'spotlight',
  title: '스포트라이트',
  desc: '어둠 속 내 자리에 조명이 혼자 켜지면 생존! 둘 이상 켜지면 머리 위로 물폭탄',
  mood: 'thriller',
  words: { safe: '생존', out: '물벼락', meSafe: '조명을 독차지!', meOut: '물벼락 맞았다…', stamp: (s, o) => `생존 ${s}명 · 물벼락 ${o}명` },
  sfx: { safe: 'spot', clash: 'splash' },
  cellAspect: 1.15,
  cellGap: 0.45,
  cellMax: 40,
  numPos: 'center',
  bg(g, A, now) {
    const { AW, gy } = A;
    R(g, 0, 0, AW, gy, '#120f17');
    for (let x = 10; x < AW; x += 34) R(g, x, 0, 4, gy, '#1b1722');
    R(g, 0, 4, AW, 1, '#2a2533');
    R(g, 0, 7, AW, 1, '#2a2533');
    for (let x = 18; x < AW; x += 34) {
      R(g, x, 8, 1, 3, '#2a2533');
      R(g, x - 1, 11, 3, 2, Math.floor(now / 700 + x) % 5 ? '#3a3340' : '#6a5a30');
    }
    // 켜진 자리로 떨어지는 조명 기둥
    for (const cell of A.cells ?? []) {
      if (cell.state !== 'safe' || cell.w < 6) continue;
      const a = Math.min(1, cell.k / 200);
      g.fillStyle = `rgba(255,240,170,${(0.16 * a).toFixed(3)})`;
      const top = 12;
      const x0 = cell.x + cell.w * 0.2;
      for (let yy = top; yy < cell.y + cell.h; yy++) {
        const p = (yy - top) / Math.max(1, cell.y + cell.h - top);
        const ww = cell.w * (0.25 + p * 0.75);
        g.fillRect(Math.round(cell.x + cell.w / 2 - ww / 2), yy, Math.round(ww), 1);
      }
      void x0;
    }
  },
  ground(g, A) {
    const { AW, AH, gy } = A;
    R(g, 0, gy, AW, AH - gy, '#18151e');
    R(g, 0, gy, AW, 1, '#2c2834');
  },
  cell(g, c, now) {
    const { x, y, w, h, state, k } = c;
    if (w < 5 || h < 5) return tiny(g, c, { idle: '#2a2534', safe: '#fff2b3', clash: '#4dabf7', late: '#4dabf7', empty: '#18151e' });
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(w, h) / 2 - 0.5;
    if (state === 'safe') {
      disc(g, cx, cy, r, '#fff2b3');
      disc(g, cx, cy, r * 0.6, '#ffffff');
      // 멋진 포즈
      R(g, cx - 1, cy - r * 0.6, 2, 2, '#3d2b24');
      R(g, cx - 2, cy - r * 0.6 + 2, 4, 2, '#3d2b24');
      R(g, cx - 3, cy - r * 0.6 + 1, 1, 1, '#3d2b24');
      R(g, cx + 2, cy - r * 0.6 + 1, 1, 1, '#3d2b24');
    } else if (state === 'clash' || state === 'late') {
      if (k < 260) {
        disc(g, cx, cy, r, '#fff2b3');
      } else if (k < 520) {
        disc(g, cx, cy, r, '#fff2b3');
        const p = (k - 260) / 260;
        disc(g, cx, y - h + p * (h * 1.2), Math.max(1.5, r * 0.6), '#4dabf7');
      } else {
        disc(g, cx, cy, r, '#2f78c4');
        if (k < 1100) {
          const p = (k - 520) / 580;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            R(g, cx + Math.cos(a) * r * (1 + p), cy + Math.sin(a) * r * (0.6 + p * 0.6), 1, 1, '#8fd3ff');
          }
        }
      }
    } else {
      ring(g, cx, cy, r, state === 'empty' ? '#1d1924' : '#2c2736');
      const tr = c.heat ? Math.round(Math.sin(now / 40 + c.n)) : 0;
      if (state === 'idle') R(g, cx - 1 + tr, cy - 1, 2, 2, '#241f2d');
    }
  },
};

export const THEMES = [office, popcorn, train, lotto, toilet, cliff, pods, bomb, spotlight];
export const themeById = Object.fromEntries(THEMES.map((t) => [t.id, t]));
// 판 번호로 맵을 고른다 — 모든 화면에서 같은 맵이 나온다
export const themeFor = (round) => THEMES[(Math.max(1, round | 0) - 1) % THEMES.length];
