// 숫자 판(카운트다운·판·결과)을 그 판의 컨셉 맵(themes.js)으로 그린다 — 무대(stage.js)가 이 함수들을 부른다.
// 위: 칸 판(칸 하나 = 숫자 하나). 아래: 기다리는 줄 — 캐릭터가 한 줄로 서고, 숫자를 낸 사람은 폴짝 뛰어 두 손을 든다.
// 결과(2026-10-17 사장님 "몰입감"): 드럼롤(정적) → 1번 칸부터 하나씩 공개(혼자=성공, 겹침=실패) → 늦게 낸 사람·시간 초과 → 도장.
// 캐릭터는 제자리에서 반응만 한다(결과 때 이리저리 움직이지 않게 — 사장님 이전 요청).

import { CHAR_H } from './sprites.js';
import { THEMES, themeById } from './themes.js';

export const BOARD = {
  STRIP: CHAR_H + 5, // 아래 기다리는 줄 높이(칸)
  ROLL: 1500, // 결과 직전 드럼롤
  PER_CELL: 280, // 칸 하나씩 공개하는 간격
  SWEEP_MIN: 1400,
  SWEEP_MAX: 3600,
  AFTER: 700, // 공개가 끝나고 도장이 찍히기까지
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
const short = (name, max = 5) => {
  const a = Array.from(String(name ?? ''));
  return a.length > max ? `${a.slice(0, max - 1).join('')}…` : a.join('');
};

export function boardTheme(d) {
  return themeById[d?.theme] ?? THEMES[0];
}

// 판 자리: 맨 위 알림 글자 자리, 아래 기다리는 줄과 이름표 두 줄 자리를 비우고 남은 곳
function geometry(s, theme) {
  const { AW, AH, U } = s;
  const gy = AH - BOARD.STRIP;
  const tagArt = (s.fsCss + 8) / U;
  // 맨 위 띠: 알림·결과 도장 글자 자리(글자 크기에 맞춘다)
  const top = Math.ceil((s.fsCss * 1.7 + 12) / U);
  const bottom = Math.floor(gy - tagArt * 2 - 3);
  let area = { x: 6, y: top, w: AW - 12, h: Math.max(8, bottom - top) };
  if (theme.area) area = theme.area(area, AW, AH);
  return { AW, AH, gy, area, top };
}

// 칸 n개를 가장 크게 들어가게 줄·칸 수를 고른다(칸 모양 aspect = 가로/세로, 칸 사이 gap = 칸 가로 × 비율)
function fitGrid(n, area, aspect, gapRatio, maxCell) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const byW = area.w / (cols + (cols - 1) * gapRatio);
    const byH = (area.h / (rows + (rows - 1) * gapRatio)) * aspect;
    const cw = Math.min(byW, byH);
    if (!best || cw > best.cw + 1e-6) best = { cols, rows, cw };
  }
  const cw = Math.max(1, Math.floor(Math.min(best.cw, maxCell)));
  const ch = Math.max(1, Math.floor(cw / aspect));
  const gx = cw >= 6 ? Math.max(1, Math.round(cw * gapRatio)) : cw >= 3 ? 1 : 0;
  const gy = ch >= 6 ? Math.max(1, Math.round(ch * gapRatio)) : ch >= 3 ? 1 : 0;
  const { cols, rows } = best;
  const totalH = rows * ch + (rows - 1) * gy;
  const y0 = Math.round(area.y + (area.h - totalH) / 2);
  const rowX = (r) => {
    const k = Math.min(cols, n - r * cols);
    const w = k * cw + (k - 1) * gx;
    return Math.round(area.x + (area.w - w) / 2);
  };
  return { n, cols, rows, cw, ch, gx, gy, y0, rowX };
}

function cellBox(grid, i) {
  const r = Math.floor(i / grid.cols);
  const col = i % grid.cols;
  return { x: grid.rowX(r) + col * (grid.cw + grid.gx), y: grid.y0 + r * (grid.ch + grid.gy), w: grid.cw, h: grid.ch };
}

// ── 자리 잡기 ─────────────────────────────────────────────
export function boardLayout(s, fresh) {
  const d = s.data;
  const theme = boardTheme(d);
  const n = Math.max(1, d.scene === 'reveal' ? (d.last?.range ?? 1) : (d.n ?? 1));
  let bd = s.bd;
  if (fresh || !bd || bd.theme !== theme || bd.n !== n) {
    bd = s.bd = { theme, n, cells: Array.from({ length: n }, (_, i) => ({ n: i + 1, state: 'idle', t0: 0, k: -1 })), A: {}, moments: {} };
  }
  const geo = geometry(s, theme);
  bd.grid = fitGrid(n, geo.area, theme.cellAspect, theme.cellGap, theme.cellMax);
  bd.cells.forEach((c, i) => Object.assign(c, cellBox(bd.grid, i)));
  Object.assign(bd.A, geo, { grid: bd.grid, cells: bd.cells });
  if (d.scene === 'round') castStrip(s, fresh);
  else if (fresh) planReveal(s);
  else placeStrip(s);
}

// 기다리는 줄: 판이 시작될 때 세울 사람을 정하고(나 먼저, 바로 전 판에 있던 사람 먼저), 그 판 동안 바꾸지 않는다
function castStrip(s, fresh) {
  const d = s.data;
  const cap = s.shoreCap(s.G);
  const roster = [...(d.roster ?? [])];
  const mi = roster.findIndex(([id]) => id === s.meId);
  if (mi > 0) roster.unshift(...roster.splice(mi, 1));
  if (fresh || s.slotsDirty || !s.cast) {
    const prev = new Set((s.cast ?? []).map(([id]) => id));
    const rank = (id) => (id === s.meId ? 0 : prev.has(id) ? 1 : 2);
    s.cast = roster
      .map((r, i) => [r, i])
      .sort((a, b) => rank(a[0][0]) - rank(b[0][0]) || a[1] - b[1])
      .slice(0, cap)
      .map(([r]) => r);
    s.shore.slotOf = new Map();
  }
  const subs = d.subs ?? new Set();
  const now = performance.now();
  const shown = new Set();
  for (const [id, name] of s.cast) {
    const c0 = s.chars.get(id);
    const c = s.char(id, name);
    Object.assign(c, { fall: null, swim: null, hole: null, floe: null, off: null });
    const k = s.takeSlot(s.shore, id, cap);
    if (k == null) continue;
    const x = s.slotX(s.AW / 2, cap, k);
    const y = s.AH - 3;
    c.tagLevel = k % 2;
    const wasIn = c.where === 'in';
    c.where = subs.has(id) ? 'in' : 'shore';
    if (!c0 || !c.seen) {
      Object.assign(c, { seen: true, x, y, move: null });
    } else if (!c.move || c.move.tx !== x || c.move.ty !== y) {
      if (Math.abs(c.x - x) > 0.5 || Math.abs(c.y - y) > 0.5) s.place(c, x, y, { dur: 400, jump: false });
    }
    // 숫자를 낸 순간 제자리에서 폴짝
    if (c.where === 'in' && !wasIn && c0 && !fresh) {
      c.move = { fx: c.x, fy: c.y, tx: c.x, ty: c.y, t0: now, dur: 420, arc: 9 };
      s.sfx('jump', 70);
    }
    shown.add(id);
  }
  for (const id of s.chars.keys()) if (!shown.has(id)) s.chars.delete(id);
  s.hiddenCount = Math.max(0, (d.alive ?? 0) - shown.size);
}

// 창 크기만 바뀐 결과 화면: 서 있던 칸 자리만 다시 잰다
function placeStrip(s) {
  const cap = s.shoreCap(s.G);
  for (const c of s.chars.values()) {
    const k = s.shore.slotOf.get(c.id);
    if (k == null) continue;
    c.x = s.slotX(s.AW / 2, cap, k);
    c.y = s.AH - 3;
    c.move = null;
  }
}

// ── 결과 ─────────────────────────────────────────────────
function planReveal(s) {
  const d = s.data;
  const L = d.last;
  const bd = s.bd;
  const counts = L.counts ?? [];
  const slowPick = L.slowest?.pick ?? null;
  for (const cell of bd.cells) {
    const cnt = counts[cell.n - 1] ?? 0;
    cell.count = cnt;
    cell.final = cnt === 0 ? 'empty' : cnt === 1 ? (cell.n === slowPick ? 'late' : 'safe') : 'clash';
    cell.state = 'idle';
    cell.t0 = 0;
    cell.k = -1;
  }
  // 칸 위에 붙일 이름: 혼자 오른 칸은 그 사람, 겹친 칸은 몇 명인지
  bd.names = new Map();
  for (const [, nm, pick] of L.survivors ?? []) if (pick != null) bd.names.set(pick, nm);
  if (L.slowest) bd.names.set(L.slowest.pick, L.slowest.name);
  // 무대에 선 사람 각자의 결과
  const fate = new Map();
  for (const [id, pick, out] of L.sample ?? []) fate.set(id, { pick, out: !!out });
  for (const [id, , pick] of L.survivors ?? []) if (!fate.has(id)) fate.set(id, { pick, out: false });
  for (const [n, , names] of L.crowds ?? []) for (const [id] of names) if (!fate.has(id)) fate.set(id, { pick: n, out: !L.voided });
  for (const [id] of L.timeouts ?? []) fate.set(id, { pick: null, out: true });
  if (s.meId && d.meOut != null) fate.set(s.meId, { pick: d.mePick ?? fate.get(s.meId)?.pick ?? null, out: !!d.meOut });
  for (const c of s.chars.values()) {
    const f = fate.get(c.id);
    c.pick = f?.pick ?? null;
    c.out = !!f?.out && !L.idle;
    c.revealed = false;
    c.revealAt = 0;
    c.sparkled = false;
    c.pose = c.where === 'in' ? 'cheer' : 'idle';
  }
  bd.sweep = L.idle ? 0 : clamp(counts.length * BOARD.PER_CELL, BOARD.SWEEP_MIN, BOARD.SWEEP_MAX);
  bd.next = 0; // 다음에 공개할 칸
  bd.moments = {};
  bd.endAt = 0;
  bd.clinched = (L.clinched ?? 0) > 0;
}

// 한 사람이 자기 칸이 열리는 순간 제자리에서 반응한다
function revealChar(s, c, now, L) {
  c.revealed = true;
  c.revealAt = now;
  if (c.out) c.pose = 'fall';
  else if (L.idle || (L.voided && c.pick != null)) c.pose = 'worry';
  else {
    c.pose = 'cheer';
    if (!c.sparkled) {
      c.sparkled = true;
      s.fx.push({ type: 'sparkle', x: c.x - 9, y: c.y - 22, t0: now, life: 1300 });
    }
  }
  if (c.id === s.meId) meMoment(s, c.out, c.pick);
}

// 내 결과가 나오는 순간(폰 화면 가득 성공·실패 알림). 아무도 안 낸 판에는 없다.
function meMoment(s, out, pick) {
  const bd = s.bd;
  const L = s.data.last;
  if (bd.moments.me || L?.idle) return;
  bd.moments.me = true;
  s.onMoment?.({ kind: 'me', out, pick, theme: bd.theme.id, voided: !!L?.voided && !out });
}

export function boardStep(s, now, el) {
  const d = s.data;
  const bd = s.bd;
  if (!bd) return;
  const heat = d.scene === 'round' && d.hurry ? 1 : 0;
  for (const cell of bd.cells) {
    cell.k = cell.t0 ? now - cell.t0 : -1;
    cell.heat = heat;
  }
  bd.A.heat = heat;
  if (d.scene !== 'reveal' || !d.last) return;
  const L = d.last;
  const theme = bd.theme;
  // 1) 드럼롤 — 그동안 칸이 덜덜 떤다
  if (!bd.moments.roll) {
    bd.moments.roll = true;
    if (!L.idle) s.sfx('drumroll', 0);
  }
  if (el < BOARD.ROLL) {
    for (const cell of bd.cells) cell.heat = 1;
    bd.A.heat = 1;
  }
  // 2) 1번 칸부터 하나씩 공개
  const t = el - BOARD.ROLL;
  if (t >= 0 && bd.sweep > 0) {
    const upTo = Math.min(bd.cells.length, Math.floor((t / bd.sweep) * bd.cells.length) + 1);
    while (bd.next < upTo) {
      const cell = bd.cells[bd.next++];
      cell.state = cell.final === 'late' ? 'safe' : cell.final;
      cell.t0 = now;
      cell.k = 0;
      if (cell.state === 'safe') s.sfx(theme.sfx.safe, 55);
      else if (cell.state === 'clash') s.sfx(theme.sfx.clash, 110);
      for (const c of s.chars.values()) if (c.pick === cell.n && !c.revealed && c.pick !== L.slowest?.pick) revealChar(s, c, now, L);
    }
  }
  const endSweep = BOARD.ROLL + bd.sweep;
  // 3) 모두 달랐으면: 가장 늦게 낸 사람의 칸이 뒤집힌다
  if (L.slowest && el > endSweep + 250 && !bd.moments.late) {
    bd.moments.late = true;
    const cell = bd.cells[L.slowest.pick - 1];
    if (cell) {
      cell.state = 'late';
      cell.t0 = now;
    }
    s.sfx('boing', 0);
    for (const c of s.chars.values()) if (c.pick === L.slowest.pick && !c.revealed) revealChar(s, c, now, L);
  }
  // 4) 시간 안에 못 낸 사람
  if (el > endSweep + 450 && !bd.moments.timeout) {
    bd.moments.timeout = true;
    for (const c of s.chars.values()) if (!c.revealed && (c.pick == null || L.idle)) revealChar(s, c, now, L);
    if (s.meId && d.meOut != null && !bd.moments.me) meMoment(s, !!d.meOut, d.mePick ?? null);
  }
  // 5) 도장 — 살아남은 사람이 있으면 축하 소리(내가 떨어진 폰에서는 생략)
  if (el > endSweep + BOARD.AFTER && !bd.moments.end) {
    bd.moments.end = true;
    bd.endAt = now;
    if (!L.idle) s.sfx('stamp', 0);
    if (!L.idle && !L.voided && !d.meOut && (L.survivorCount ?? 0) > 0) setTimeout(() => s.sfx(L.clinched ? 'win' : 'celebrate', 0), 250);
    s.onMoment?.({ kind: 'end' });
  }
  // 떨어진 사람: 잠깐 넘어졌다가 시무룩
  for (const c of s.chars.values()) {
    if (c.revealed && c.out && c.pose === 'fall' && now - c.revealAt > 420) c.pose = 'worry';
  }
  // 열차는 탄 사람을 싣고 떠난다
  if (theme.finale === 'depart' && bd.endAt) {
    const p = (now - bd.endAt - 300) / 1000;
    bd.A.depart = p > 0 ? Math.round(p * p * s.AW * 0.9) : 0;
  } else bd.A.depart = 0;
}

// ── 그리기 ───────────────────────────────────────────────
export function boardDrawBack(s, g, now) {
  const bd = s.bd;
  if (!bd) return;
  const A = bd.A;
  bd.theme.bg(g, A, now);
  bd.theme.ground(g, A, now);
}

export function boardDrawCells(s, g, now) {
  const bd = s.bd;
  if (!bd) return;
  const dx = bd.A.depart ?? 0;
  for (const cell of bd.cells) {
    if (dx) {
      if (cell.x + dx > s.AW) continue;
      const c2 = { ...cell, x: cell.x + dx };
      bd.theme.cell(g, c2, now);
    } else bd.theme.cell(g, cell, now);
  }
  // 내가 낸 숫자 칸 테두리(내 화면에서만 — 다른 사람에게는 안 보인다)
  const mine = s.data.myPick;
  if (mine && bd.cells[mine - 1] && s.data.scene === 'round') {
    const c = bd.cells[mine - 1];
    if (Math.floor(now / 300) % 2) {
      g.fillStyle = '#ffd23f';
      g.fillRect(c.x - 1, c.y - 1, c.w + 2, 1);
      g.fillRect(c.x - 1, c.y + c.h, c.w + 2, 1);
      g.fillRect(c.x - 1, c.y, 1, c.h);
      g.fillRect(c.x + c.w, c.y, 1, c.h);
    }
  }
}

// 결과 도장 문구
function stampText(s) {
  const L = s.data.last;
  const w = s.bd.theme.words;
  if (L.idle) return '아무도 안 냈어요';
  if (L.voided) return '다 같이 겹쳤어요! 무효 — 다시';
  const out = (L.dup ?? 0) + (L.timeout ?? 0) + (L.slowest ? 1 : 0);
  return w.stamp(fmt(L.survivorCount), fmt(out));
}

// 이름표 글자·색(무대 이름표 그리기에서 부른다)
export function boardTag(s, c, el) {
  const d = s.data;
  const mine = c.id === s.meId;
  const name = mine ? '나' : short(c.name);
  const L = d.last;
  if (d.scene !== 'reveal' || !c.revealed || L?.idle) return { text: name, bg: mine ? '#ffd23f' : '#ffffff', fg: '#3d2b24' };
  const num = c.pick != null ? ` ${c.pick}` : '';
  if (c.out) return { text: `${name}${num}`, bg: mine ? '#ffd23f' : '#ff5a6e', fg: mine ? '#3d2b24' : '#ffffff' };
  if (L.voided) return { text: `${name}${num}`, bg: mine ? '#ffd23f' : '#ffe08a', fg: '#3d2b24' };
  return { text: `${name}${num}`, bg: mine ? '#ffd23f' : '#4cc38a', fg: mine ? '#3d2b24' : '#ffffff' };
}

// 결과 때 왕관: 살아남은 사람이 그대로 우승 확정이면 도장과 함께
export function boardCrown(s, c) {
  const bd = s.bd;
  return s.data.scene === 'reveal' && bd?.clinched && bd.endAt > 0 && c.revealed && !c.out;
}

// 글자 층: 칸 번호·결과 이름, 맨 위 알림, 도장, 폭탄 시계
export function boardDrawText(s, now, el, h) {
  const bd = s.bd;
  if (!bd) return;
  const d = s.data;
  const { t, k, dpr } = h;
  const theme = bd.theme;
  const reveal = d.scene === 'reveal' && d.last;
  // 칸 번호(칸이 글자를 담을 만큼 클 때)
  const cw = bd.grid.cw * s.U;
  const ch = bd.grid.ch * s.U;
  if (cw >= 13 && ch >= 12 && !(bd.A.depart > 0)) {
    const fs = Math.round(clamp(Math.min(cw * 0.36, ch * 0.36), 8, 26) * dpr);
    t.font = `bold ${fs}px AppFont, monospace`;
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.lineWidth = Math.max(2, Math.round(2.5 * dpr));
    t.strokeStyle = '#1c1530';
    const nameFs = Math.round(clamp(cw * 0.22, 8, 13) * dpr);
    for (const cell of bd.cells) {
      const cx = (cell.x + cell.w / 2) * k;
      const cy = theme.numPos === 'top' ? (cell.y + Math.min(cell.h * 0.3, 5)) * k : (cell.y + cell.h / 2) * k;
      t.fillStyle = cell.state === 'clash' || cell.state === 'late' ? '#ffb3bd' : cell.state === 'safe' ? '#d9ffe9' : '#ffffff';
      const txt = String(cell.n);
      t.strokeText(txt, cx, cy);
      t.fillText(txt, cx, cy);
      // 공개된 칸 아래 결과: 혼자면 이름, 겹치면 몇 명
      if (reveal && cell.k >= 0 && cw >= 34) {
        const label = cell.state === 'clash' ? `×${cell.count}` : cell.state === 'late' ? '늦음' : cell.state === 'safe' ? short(bd.names.get(cell.n) ?? '', 4) : '';
        if (label) {
          t.font = `bold ${nameFs}px AppFont, monospace`;
          const ly = (cell.y + cell.h) * k + nameFs * 0.8;
          t.strokeText(label, cx, ly);
          t.fillStyle = cell.state === 'safe' ? '#9ff0c4' : '#ff8fa0';
          t.fillText(label, cx, ly);
          t.font = `bold ${fs}px AppFont, monospace`;
        }
      }
    }
  }
  // 폭탄 숫자판: 판 남은 시간 / 결과 때는 0.00
  if (bd.A.bombDisplay) {
    const b = bd.A.bombDisplay;
    const left = d.scene === 'round' ? Math.max(0, d.left ?? 0) : 0;
    const txt = `${Math.floor(left / 1000)}.${String(Math.floor((left % 1000) / 10)).padStart(2, '0')}`;
    t.font = `bold ${Math.round(b.h * k * 0.8)}px AppFont, monospace`;
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.fillStyle = Math.floor(now / 250) % 2 || d.scene === 'round' ? '#ff3b3b' : '#7a1414';
    t.fillText(txt, (b.x + b.w / 2) * k, (b.y + b.h / 2) * k + dpr);
  }
  // 맨 위 띠: 알림 · 드럼롤 · 결과 도장
  const top = bd.A.top ?? h.tagH * 2;
  const mid = top / 2 + 0.5;
  if (!reveal) {
    const parts = [];
    if (d.hurry && d.scene === 'round') {
      const left = Math.max(0, (d.alive ?? 0) - (d.subsCount ?? 0));
      if (left > 0) return h.tag(`아직 안 낸 사람 ${fmt(left)}명!`, s.AW / 2, mid + h.tagH / 2, '#ff5a6e', '#ffffff');
    }
    if (d.scene === 'round' && (d.subsCount ?? 0) > 0) parts.push(`${fmt(d.subsCount)}명 냄`);
    if ((s.hiddenCount ?? 0) > 0) parts.push(`그 밖에 ${fmt(s.hiddenCount)}명`);
    if (parts.length) h.tag(parts.join(' · '), s.AW / 2, mid + h.tagH / 2, '#4dabf7');
    return;
  }
  const band = (alpha) => {
    t.fillStyle = `rgba(20,14,34,${alpha})`;
    t.fillRect(0, 0, s.tx.width, Math.round(top * k));
  };
  if (el < BOARD.ROLL && !d.last.idle) {
    band(0.45);
    const dots = '.'.repeat(1 + (Math.floor(now / 250) % 3));
    return h.big(`결과는${dots}`, s.AW / 2, mid, '#ffffff', 1.3);
  }
  if (bd.endAt) {
    band(0.6);
    const p = clamp((now - bd.endAt) / 220, 0, 1);
    const scale = 1.75 - 0.3 * p; // 쾅 하고 찍힌다
    h.big(stampText(s), s.AW / 2, mid, d.last.voided || d.last.idle ? '#ffd23f' : '#ffffff', scale);
    if (d.last.slowest && !d.last.voided) h.tag('모두 달라서 가장 늦게 낸 1명 탈락!', s.AW / 2, top + h.tagH + 1, '#ff5a6e', '#ffffff');
  }
}
