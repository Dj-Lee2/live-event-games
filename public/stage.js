// 무대: 도트 장면.
// 대기실     — 얼음 바다. 참가자가 눈 덮인 물가에 한 줄로 모인다. 머리 위에는 늘 이름표.
// 숫자 판    — 판마다 다른 컨셉 맵(themes.js · board.js, 2026-10-17 사장님): 칸 하나 = 숫자 하나.
//              카운트다운·판 동안 아래 줄에 서 있다가 낸 사람은 폴짝 뛰어 두 손을 든다.
//              결과는 드럼롤 → 칸을 하나씩 공개 → 도장. 캐릭터는 제자리에서 반응만 한다.
// 결승       — 얼음 바다. 한 자리를 두고 2명이면 가위바위보. 두 사람이 각자 얼음판에 서고, 진 사람 쪽 얼음판이 깨진다.
// 우승       — 남은 얼음판이 가운데로 와서 왕관. 우승자가 여럿이면 넓은 얼음판 하나에 모두.
//              판 결과 때 우승이 확정된 사람(우승자 수를 정한 게임)도 그 자리에서 왕관을 쓴다.
// 그림은 저해상도 캔버스(칸 단위)에 그리고 CSS 로 키우며, 이름표만 고해상도 캔버스에 따로 쓴다.
// 이름표가 겹치지 않게, 무대에는 이름표가 들어가는 만큼만 캐릭터로 그리고 나머지는 숫자로 보여 준다.

import { CHAR_W, CHAR_H, charSprite, crown, heart, lookFor, mark, rpsIcon, sparkle, splash } from './sprites.js';
import { boardCrown, boardDrawBack, boardDrawCells, boardDrawText, boardLayout, boardStep, boardTag } from './board.js';

const FOOT = 24; // 캐릭터 그림에서 발밑 줄
const HEAD = 13; // 물에 빠진 뒤 물 위로 보이는 머리 높이(칸)
const C = {
  sky: '#fdf3d8',
  skyLine: '#f6e4b8',
  cloud: '#ffffff',
  sea: '#5ec2f1',
  seaDeep: '#49ade3',
  wave: '#a6e0ff',
  foam: '#e8f8ff',
  snow: '#f6fbff',
  snowShade: '#d9edf8',
  snowEdge: '#7fa8c4',
  hole: '#3f8fc7',
  ice: '#f3fbff',
  iceHi: '#ffffff',
  iceShade: '#cdeaf8',
  iceSide: '#a3d9f4',
  iceSideDark: '#83c3e6',
  iceLine: '#2f6a8f',
  crack: '#4f84a8',
  arrow: '#ffd23f',
  ink: '#3d2b24',
  safe: '#4cc38a',
  out: '#ff5a6e',
  me: '#ffd23f',
};

// 결과 장면 시간표(ms) — 오른쪽 얼음판 R 과 헷갈리지 않게 TR
const TR = { crack: 700, brk: 1300, cheer: 1500 };
// 결승 결과 시간표(ms)
const TD = { show: 300, crack: 1200, brk: 1750 };

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
// 이름표용 짧은 이름: 5글자 넘으면 4글자 + …
const short = (name) => {
  const a = Array.from(String(name ?? ''));
  return a.length > 5 ? `${a.slice(0, 4).join('')}…` : a.join('');
};
// 가운데부터 바깥으로 채우는 자리 순서
const centerOut = (n) =>
  Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2) || a - b);

export class Stage {
  constructor({ big = false } = {}) {
    this.big = big;
    this.el = document.createElement('div');
    this.el.className = `stage${big ? ' big' : ''}`;
    this.px = document.createElement('canvas');
    this.px.className = 'stage-px';
    this.tx = document.createElement('canvas');
    this.tx.className = 'stage-tx';
    this.el.append(this.px, this.tx);
    this.g = this.px.getContext('2d');
    this.t = this.tx.getContext('2d');
    this.chars = new Map();
    this.fx = [];
    this.pair = null; // { L, R } 두 얼음판
    this.shore = { slotOf: new Map() }; // 물가 자리
    this.plan = null; // 결과 장면 계획
    this.key = '';
    this.data = null;
    this.meId = 0;
    this.AW = 160;
    this.AH = 100;
    this.U = 2;
    this.dpr = 1;
    this.onSound = null; // (이름) => 소리 내기
    this.lastSound = new Map();
    this.loop = this.loop.bind(this);
    this.raf = 0;
    new ResizeObserver(() => this.resize()).observe(this.el);
  }

  // 화면을 새로 그릴 때마다 무대 자리(div)에 무대를 옮겨 붙인다 — 장면은 그대로 이어진다.
  mount(slot) {
    if (!slot) return;
    if (this.el.parentNode !== slot) slot.appendChild(this.el);
    this.resize();
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  sfx(name, gap = 90) {
    const now = performance.now();
    if (now - (this.lastSound.get(name) ?? 0) < gap) return;
    this.lastSound.set(name, now);
    this.onSound?.(name);
  }

  resize() {
    const W = this.el.clientWidth;
    const H = this.el.clientHeight;
    if (!W || !H) return;
    const U = this.big ? clamp(Math.round(W / 300), 2, 6) : clamp(Math.round(W / 180), 2, 4);
    const AW = Math.floor(W / U);
    const AH = Math.floor(H / U);
    if (U === this.U && AW === this.AW && AH === this.AH && this.px.width === AW) return;
    Object.assign(this, { U, AW, AH });
    this.px.width = AW;
    this.px.height = AH;
    for (const c of [this.px, this.tx]) {
      c.style.width = `${AW * U}px`;
      c.style.height = `${AH * U}px`;
    }
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.tx.width = Math.round(AW * U * this.dpr);
    this.tx.height = Math.round(AH * U * this.dpr);
    // 이름표 글씨 크기(CSS px)와, 이름표가 두 줄로 번갈아 들어가는 캐릭터 간격(칸)
    this.fsCss = this.big ? 11 + 2 * U : 11 + Math.max(0, U - 2) * 2;
    this.gap = Math.max(12, Math.ceil((5 * this.fsCss + 10) / U / 2) + 2);
    if (this.data) {
      // 창 크기가 바뀐 것은 게임 일이 아니니, 걸어가지 말고 새 자리로 바로 옮긴다
      this.slotsDirty = true;
      this.layout(false);
      for (const c of this.chars.values()) {
        if (!c.move) continue;
        c.x = c.move.tx;
        c.y = c.move.ty;
        c.move = null;
      }
    }
  }

  // ── 상황 받기 ────────────────────────────────────────────
  // data: { key, scene: 'pre'|'round'|'rps'|'reveal'|'rpsReveal'|'done', ready, hurry, roster: [[id, name]],
  //         subs: Set, subsCount, joined, duel: [[id, name], [id, name]], last, winner, meId, meOut, mePick }
  sync(data) {
    this.meId = data.meId || 0;
    const fresh = data.key !== this.key;
    const prevScene = this.data?.scene;
    this.data = data;
    if (fresh) {
      this.key = data.key;
      this.t0 = performance.now();
      this.prevScene = prevScene;
      this.layout(true);
    } else {
      this.layout(false);
    }
  }

  // ── 자리 잡기 ────────────────────────────────────────────
  geom() {
    const { AW, AH } = this;
    const sky = Math.round(AH * 0.16);
    const shoreTop = Math.round(AH * 0.72);
    return { AW, AH, sky, shoreTop, seaH: shoreTop - sky };
  }

  floe(f) {
    return { sink: 0, sinkTo: 0, tilt: 0, crack: 0, shake: 0, broken: 0, hidden: false, glide: null, holes: [], slotOf: new Map(), seed: Math.floor(Math.random() * 1e6), ...f };
  }

  // 두 얼음판 자리(창 크기·장면에 맞춰 다시 잰다)
  placePair(G, duel = false) {
    const w = Math.round(G.AW * (duel ? (this.big ? 0.26 : 0.32) : this.big ? 0.4 : 0.44));
    const d = Math.max(9, Math.round(G.seaH * (duel ? 0.22 : 0.26)));
    const y = G.sky + Math.round((G.seaH - d) * 0.72);
    const gap = Math.round(G.AW * (duel ? 0.12 : 0.04));
    const lx = Math.round(G.AW / 2 - gap / 2 - w / 2);
    const rx = Math.round(G.AW / 2 + gap / 2 + w / 2);
    if (!this.pair) this.pair = { L: this.floe({ side: 'L' }), R: this.floe({ side: 'R' }) };
    const { L, R } = this.pair;
    for (const [f, x] of [
      [L, lx],
      [R, rx],
    ]) {
      Object.assign(f, { y, w, d, side: 4, cap: Math.max(1, Math.floor((w - 6) / this.gap) + 1) });
      if (!f.glide) f.x = x;
    }
    return this.pair;
  }

  freshPair() {
    if (!this.pair) return;
    for (const f of [this.pair.L, this.pair.R]) {
      Object.assign(f, { sink: 0, sinkTo: 0, tilt: 0, crack: 0, shake: 0, broken: 0, hidden: false, glide: null, holes: [] });
      f.slotOf = new Map();
    }
    this.shore.slotOf = new Map();
  }

  // 얼음판·물가의 칸 하나를 차지한다(한 번 정해진 자리는 그 장면 동안 바뀌지 않는다)
  takeSlot(area, id, cap) {
    if (area.slotOf.has(id)) return area.slotOf.get(id);
    const used = new Set(area.slotOf.values());
    const k = centerOut(cap).find((i) => !used.has(i));
    if (k == null) return null;
    area.slotOf.set(id, k);
    return k;
  }

  slotX(cx, cap, k) {
    return Math.round(cx + (k - (cap - 1) / 2) * this.gap);
  }

  shoreCap(G) {
    return Math.max(1, Math.floor((G.AW - 12) / this.gap) + 1);
  }

  char(id, name) {
    let c = this.chars.get(id);
    if (!c) {
      c = { id, name, look: lookFor(id), x: 0, y: 0, move: null, fall: null, pose: 'idle', phase: Math.random() * 6.28, seen: false };
      this.chars.set(id, c);
    } else if (name) c.name = name;
    return c;
  }

  // 목표 자리로 옮기기. 처음 보는 사람은 바로 그 자리에(또는 from 에서) 나타난다.
  place(c, x, y, { jump = false, dur = 600, from = null, delay = 0 } = {}) {
    const now = performance.now() + delay;
    if (!c.seen) {
      c.seen = true;
      if (!from) {
        c.x = x;
        c.y = y;
        c.move = null;
        return;
      }
      c.x = from.x;
      c.y = from.y;
    }
    if (c.move && c.move.tx === x && c.move.ty === y) return;
    if (!c.move && Math.abs(c.x - x) < 0.5 && Math.abs(c.y - y) < 0.5) return;
    c.move = { fx: c.x, fy: c.y, tx: x, ty: y, t0: now, dur, arc: jump ? 10 + Math.random() * 6 : 0 };
    if (jump) this.sfx('jump', 70);
  }

  keep(ids) {
    for (const id of this.chars.keys()) if (!ids.has(id)) this.chars.delete(id);
  }

  layout(fresh) {
    const d = this.data;
    const G = this.geom();
    this.G = G;
    if (this.isBoard()) {
      this.pair = null; // 컨셉 맵에는 얼음판이 없다
      boardLayout(this, fresh);
    } else {
      this.bd = null;
      if (d.scene === 'pre') this.layoutCrowd(G, fresh);
      else if (d.scene === 'rps' || d.scene === 'rpsReveal') this.layoutDuel(G, fresh);
      else if (d.scene === 'done') this.layoutDone(G, fresh);
    }
    this.slotsDirty = false;
  }

  // 숫자 판(카운트다운·판·결과)은 그 판의 컨셉 맵으로 그린다
  isBoard() {
    const d = this.data;
    return !!d?.theme && (d.scene === 'round' || d.scene === 'reveal');
  }

  // 대기실·카운트다운: 물가에 한 줄로 서 있다가, 낸 사람은 두 얼음판 중 하나로 뛰어올라 제자리에 선다
  layoutCrowd(G, fresh) {
    const d = this.data;
    const { L, R } = this.placePair(G);
    if (fresh) this.freshPair();
    if (this.slotsDirty) {
      // 창 크기가 바뀌면 칸 수도 바뀌니 자리를 새로 매긴다
      this.shore.slotOf = new Map();
      L.slotOf = new Map();
      R.slotOf = new Map();
    }
    const round = d.scene === 'round';
    const subs = round ? d.subs ?? new Set() : new Set();
    const shoreCap = this.shoreCap(G);
    const floeOf = (id) => (id % 2 === 1 ? L : R);
    // 무대에 세울 사람: 나 먼저, 그다음 표본 순서.
    // 판이 시작될 때 한 번 정하고(얼음판 두 칸에 다 올라갈 수 있게 홀짝 반반), 그 판 동안은 바꾸지 않는다.
    const roster = [...(d.roster ?? [])];
    const mi = roster.findIndex(([id]) => id === this.meId);
    if (mi > 0) roster.unshift(...roster.splice(mi, 1));
    if (fresh || this.slotsDirty || !this.cast) {
      const cast = [];
      if (round) {
        // 방금까지 무대에 있던 사람을 먼저 세워 장면이 이어지게 한다(나는 늘 맨 앞)
        const prev = new Set((this.cast ?? []).map(([id]) => id));
        const rank = (id) => (id === this.meId ? 0 : prev.has(id) ? 1 : 2);
        const order = roster
          .map((r, i) => [r, i])
          .sort((a, b) => rank(a[0][0]) - rank(b[0][0]) || a[1] - b[1])
          .map(([r]) => r);
        const quota = { 1: L.cap, 0: R.cap };
        for (const [id, name] of order) {
          if (cast.length >= shoreCap) break;
          if (quota[id % 2] <= 0) continue;
          quota[id % 2]--;
          cast.push([id, name]);
        }
        // 각자 올라갈 얼음판 칸을 판 시작 때 미리 정한다 — 물가에서도 그 칸 바로 아래에 서 있다가 낼 때 곧장 위로 뛴다
        for (const [id] of cast) this.takeSlot(floeOf(id), id, floeOf(id).cap);
      } else cast.push(...roster.slice(0, shoreCap));
      this.cast = cast;
    } else if (!round) {
      // 대기실: 새로 들어온 사람은 빈 칸이 있으면 세운다
      const have = new Set(this.cast.map(([id]) => id));
      for (const [id, name] of roster) {
        if (this.cast.length >= shoreCap) break;
        if (!have.has(id)) this.cast.push([id, name]);
      }
      const inRoster = new Set(roster.map(([id]) => id));
      this.cast = this.cast.filter(([id]) => inRoster.has(id));
    }
    // 판 동안 각자의 칸(얼음판 가운데에서 떨어진 거리)
    const slotDx = (id) => {
      const f = floeOf(id);
      const k = f.slotOf.get(id);
      return k == null ? null : this.slotX(0, f.cap, k);
    };
    // 이름표 높낮이: 왼쪽부터 번갈아. 물가와 얼음판에서 왼쪽부터의 순서가 같으니 판 내내 그대로 쓴다.
    const level = new Map();
    if (round) {
      this.cast
        .map(([id]) => [id, slotDx(id)])
        .filter(([, dx]) => dx != null)
        .sort((a, b) => floeOf(a[0]).x + a[1] - (floeOf(b[0]).x + b[1]))
        .forEach(([id], i) => level.set(id, i % 2));
    }
    const shown = new Set();
    for (const [id, name] of this.cast) {
      const c0 = this.chars.get(id);
      const c = this.char(id, name);
      c.fall = null;
      c.swim = null;
      c.hole = null;
      if (!round) {
        const k = this.takeSlot(this.shore, id, shoreCap);
        if (k == null) continue;
        c.tagLevel = k % 2;
        this.toShore(c, c0, this.slotX(G.AW / 2, shoreCap, k), G, fresh);
        shown.add(id);
        continue;
      }
      const f = floeOf(id);
      const dx = slotDx(id);
      if (dx == null) continue;
      c.tagLevel = level.get(id) ?? 0;
      if (subs.has(id)) {
        const already = c.where === 'floe' && c.floe === f;
        c.floe = f;
        c.off = { dx, dy: f.d - 2 };
        if (!already) {
          const fromShore = !!c0 && c.where === 'shore';
          c.where = 'floe';
          if (fromShore) this.place(c, f.x + dx, f.y + c.off.dy, { jump: true, dur: 650 });
          else {
            // 무대에 없다가 바로 얼음판에 서는 사람(다시 연결 등): 그 자리에 바로
            c.seen = true;
            c.x = f.x + dx;
            c.y = f.y + c.off.dy;
            c.move = null;
          }
        }
      } else this.toShore(c, c0, f.x + dx, G, fresh);
      shown.add(id);
    }
    for (const id of this.chars.keys()) if (!shown.has(id)) this.chars.delete(id);
    for (const f of [L, R]) {
      const on = [...this.chars.values()].filter((c) => c.floe === f).length;
      f.sinkTo = Math.min(2, Math.round((on / Math.max(1, f.cap)) * 2));
    }
    this.hiddenCount = Math.max(0, (round ? d.alive ?? 0 : d.joined ?? 0) - shown.size);
  }

  // 물가의 x 자리로: 대기실에 새로 들어온 사람은 위에서 톡, 지난 판에 얼음판에 있던 사람은 폴짝, 나머지는 걸어서
  toShore(c, c0, x, G, fresh) {
    const y = G.AH - 3;
    const wasFloe = c.where === 'floe';
    c.where = 'shore';
    c.floe = null;
    c.off = null;
    if (!c0 && !fresh) {
      c.seen = false;
      this.place(c, x, y, { from: { x, y: -12 }, dur: 650 });
      this.sfx('pop', 120);
    } else this.place(c, x, y, { jump: wasFloe, dur: wasFloe ? 650 : 400 });
  }

  // 결승: 두 사람이 각자 얼음판에
  layoutDuel(G, fresh) {
    const d = this.data;
    const { L, R } = this.placePair(G, true);
    if (fresh && d.scene === 'rps') this.freshPair();
    const pair = d.duel ?? [];
    if (fresh) this.keep(new Set(pair.map(([id]) => id)));
    pair.forEach(([id, name], i) => {
      const f = i === 0 ? L : R;
      const c = this.char(id, name);
      c.where = 'duel';
      c.side = i;
      c.floe = f;
      c.off = { dx: 0, dy: f.d - 3 };
      c.tagLevel = 0;
      if (d.scene === 'rps') {
        c.fall = null;
        c.swim = null;
      }
      if (!c.fall && !c.swim) this.place(c, f.x, f.y + c.off.dy, { jump: fresh && c.seen, dur: 700 });
    });
  }

  layoutDone(G, fresh) {
    const d = this.data;
    const list = (d.winners ?? []).map(([id, name]) => ({ id, name }));
    const fromDuel = this.prevScene === 'rpsReveal' || this.prevScene === 'rps';
    const { L, R } = this.placePair(G, fromDuel && list.length <= 1);
    if (list.length > 1) return this.layoutWinners(G, fresh, L, R, list);
    if (!fresh) return;
    const w = list[0] ?? null;
    // 이긴 사람이 서 있던 얼음판이 가운데로 미끄러져 온다
    const c0 = w ? this.chars.get(w.id) : null;
    const keepF = c0?.floe && !c0.floe.broken ? c0.floe : L;
    const other = keepF === L ? R : L;
    other.hidden = true;
    Object.assign(keepF, { broken: 0, crack: 0, shake: 0, sinkTo: 0, tilt: 0, hidden: false, holes: [], allOut: false });
    keepF.glide = { from: keepF.x, to: Math.round(G.AW / 2), t0: performance.now(), dur: 900 };
    this.keep(new Set(w ? [w.id] : []));
    if (w) {
      const c = this.char(w.id, w.name);
      c.where = 'win';
      c.floe = keepF;
      c.off = { dx: 0, dy: keepF.d - 3 };
      c.fall = null;
      c.swim = null;
      c.move = null;
      c.seen = true;
      c.tagLevel = 0;
    }
  }

  // 우승자가 여럿: 가운데에 넓은 얼음판 하나를 띄우고, 이름표가 들어가는 만큼 모두 올려 왕관을 씌운다
  layoutWinners(G, fresh, L, R, list) {
    const w = Math.round(G.AW * 0.8);
    Object.assign(L, { w, x: Math.round(G.AW / 2), cap: Math.max(1, Math.floor((w - 6) / this.gap) + 1), glide: null });
    R.hidden = true;
    if (fresh) {
      Object.assign(L, { broken: 0, crack: 0, shake: 0, sinkTo: 0, tilt: 0, hidden: false, holes: [], allOut: false });
      L.slotOf = new Map();
      const shown = list.slice(0, L.cap);
      this.keep(new Set(shown.map((x) => x.id)));
      for (const { id } of shown) this.takeSlot(L, id, L.cap);
      // 이름표 높낮이: 왼쪽부터 번갈아
      const level = new Map(
        shown
          .map(({ id }) => [id, L.slotOf.get(id)])
          .sort((a, b) => a[1] - b[1])
          .map(([id], i) => [id, i % 2]),
      );
      for (const { id, name } of shown) {
        const c = this.char(id, name);
        Object.assign(c, { where: 'win', floe: L, fall: null, swim: null, hole: null, move: null, seen: true, tagLevel: level.get(id) });
      }
      this.moreWinners = Math.max(0, (this.data.winnerCount ?? list.length) - shown.length);
    }
    for (const c of this.chars.values()) {
      if (c.where !== 'win') continue;
      const k = L.slotOf.get(c.id);
      if (k != null) c.off = { dx: this.slotX(0, L.cap, k), dy: L.d - 3 };
    }
  }

  // 머리에 왕관: 우승 장면의 우승자, 그리고 결과 때 우승이 확정된 사람(살아남은 사람·가위바위보에서 이긴 사람)
  hasCrown(c, d, el) {
    if (d.scene === 'done') return c.where === 'win';
    if (c.fall || c.swim) return false;
    if (d.scene === 'reveal') return boardCrown(this, c);
    if (d.scene === 'rpsReveal') {
      const Lr = d.last;
      if (!Lr?.clinched || Lr.draw || Lr.idle || c.where !== 'duel' || el <= TD.brk) return false;
      const lost = Lr.loserId != null ? c.id === Lr.loserId : (Lr.timeouts ?? []).some(([id]) => id === c.id);
      return !lost;
    }
    return false;
  }

  // ── 움직이기 ─────────────────────────────────────────────
  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.data || !this.el.isConnected) return;
    const dt = Math.min(50, now - (this.prev ?? now));
    this.prev = now;
    this.step(now, dt);
    this.draw(now);
  }

  step(now, dt) {
    const d = this.data;
    const el = now - this.t0;
    for (const f of this.pairList()) {
      f.sink += (f.sinkTo - f.sink) * 0.08;
      if (f.glide) f.x = Math.round(f.glide.from + (f.glide.to - f.glide.from) * ease((now - f.glide.t0) / f.glide.dur));
    }
    if (this.isBoard()) boardStep(this, now, el);
    if (d.scene === 'rpsReveal') this.stepDuel(now, el);
    if (d.scene === 'done' && d.winners?.length && Math.random() < dt / 260) this.burst(now);

    for (const c of this.chars.values()) {
      if (c.swim) continue;
      if (c.fall) {
        const t = (now - c.fall.t0) / 1000;
        if (t < 0) continue;
        c.y = c.fall.y0 - (c.fall.hop ?? 10) * t + 170 * t * t;
        c.x = c.fall.x0 + c.fall.vx * t;
        if (c.y - FOOT + HEAD > c.fall.water) {
          // 물에 빠졌다 — 머리만 내놓고 둥둥
          this.fx.push({ type: 'splash', x: c.x, y: c.fall.water, t0: now }, { type: 'word', text: '풍덩!', x: c.x, y: c.fall.water - 6, t0: now, life: 900 });
          this.sfx('splash', 110);
          c.swim = { water: c.fall.water, x: c.x, t0: now };
          c.fall = null;
        }
        continue;
      }
      if (c.move) {
        const p = (now - c.move.t0) / c.move.dur;
        if (p < 0) continue;
        if (p >= 1 || !c.move.dur) {
          c.x = c.move.tx;
          c.y = c.move.ty;
          c.move = null;
        } else {
          const e = ease(p);
          c.x = c.move.fx + (c.move.tx - c.move.fx) * e;
          c.y = c.move.fy + (c.move.ty - c.move.fy) * e - Math.sin(Math.PI * p) * c.move.arc;
        }
      } else if (c.floe && c.off) {
        const sh = this.floeShift(c.floe, c.off.dx, now);
        c.x = c.floe.x + c.off.dx + sh.x;
        c.y = c.floe.y + c.off.dy + sh.y;
      }
    }
    this.fx = this.fx.filter((e) => now - e.t0 < (e.life ?? 700));
  }

  pairList() {
    return this.pair ? [this.pair.L, this.pair.R] : [];
  }

  // 얼음판이 기울거나 흔들리거나 출렁일 때 그 위 사람도 같이 움직인다
  floeShift(f, dx, now) {
    const tilt = f.w ? (f.tilt * dx) / (f.w / 2) : 0;
    const shake = f.shake ? Math.round(Math.sin(now / 28) * f.shake) : 0;
    const bob = Math.round(Math.sin(now / 700 + f.seed) * 0.6);
    return { x: shake, y: Math.round(f.sink + tilt + bob) };
  }

  dropIn(c, now, water, delay = 0, vx = 0) {
    if (c.fall || c.swim) return;
    c.move = null;
    c.fall = { t0: now + delay, x0: c.x, y0: c.y, vx, hop: 8, water };
  }

  stepDuel(now, el) {
    const Lr = this.data.last;
    if (!Lr || !this.pair) return;
    for (const c of this.chars.values()) {
      if (c.where !== 'duel') continue;
      const lost = Lr.loserId != null ? c.id === Lr.loserId : (Lr.timeouts ?? []).some(([id]) => id === c.id);
      const f = c.floe;
      if (el > TD.show && !this.shown) {
        this.shown = true;
        this.sfx('reveal', 0);
      }
      if (lost && f && !f.broken) {
        if (el > TD.crack) {
          if (!f.crack) this.sfx('crack', 0);
          const k = clamp((el - TD.crack) / (TD.brk - TD.crack), 0, 1);
          f.crack = Math.max(k, 0.01);
          f.shake = 1;
          f.sinkTo = Math.round(k * 2);
        }
        if (el > TD.brk) {
          f.broken = now;
          this.sfx('break', 0);
          this.dropIn(c, now, f.y + f.d + Math.ceil(f.side / 2), 0, c.side === 0 ? -16 : 16);
        }
      }
      if (!lost && f && (Lr.draw || Lr.idle)) f.shake = el > TD.crack && el < TD.brk ? 1 : 0;
      if (!c.fall && !c.swim) c.pose = el > TD.brk ? (Lr.draw || Lr.idle ? 'jump' : lost ? 'worry' : 'cheer') : el > TD.crack && lost ? 'worry' : 'idle';
      if (!lost && !Lr.draw && !Lr.idle && el > TD.brk && !c.sparkled) {
        c.sparkled = true;
        if (!this.data.meOut) this.sfx(Lr.clinched ? 'win' : 'celebrate', 0);
        this.fx.push({ type: 'sparkle', x: c.x - 10, y: c.y - 24, t0: now, life: 1800 }, { type: 'sparkle', x: c.x + 9, y: c.y - 16, t0: now + 250, life: 1800 });
      }
    }
  }

  burst(now) {
    const f = this.pairList().find((x) => !x.hidden);
    if (!f) return;
    const type = Math.random() < 0.5 ? 'sparkle' : 'heart';
    this.fx.push({ type, x: f.x + (Math.random() - 0.5) * f.w * 1.4, y: f.y - 8 - Math.random() * 26, t0: now, life: 1400, rise: true });
  }

  // ── 그리기 ───────────────────────────────────────────────
  draw(now) {
    const { g } = this;
    const G = this.G ?? this.geom();
    g.imageSmoothingEnabled = false;
    const d = this.data;
    const el = now - this.t0;
    if (this.isBoard()) {
      boardDrawBack(this, g, now);
      boardDrawCells(this, g, now);
    } else this.drawBack(g, G, now);
    for (const f of this.pairList()) if (!f.hidden) this.drawFloe(g, f, now, el);
    // 물가 눈밭 구멍(시간 초과)
    for (const c of this.chars.values()) {
      if (!c.hole || now < c.hole.t0) continue;
      g.fillStyle = C.hole;
      g.fillRect(Math.round(c.x - 8), Math.round((c.swim?.water ?? c.fall?.water ?? c.y) - 1), 16, 3);
    }
    const list = [...this.chars.values()].sort((a, b) => a.y - b.y);
    for (const c of list) this.drawChar(g, c, now, d);
    for (const e of this.fx) this.drawFx(g, e, now);
    if (d.scene === 'rps' || d.scene === 'rpsReveal') this.drawBubbles(g, now, d, el);
    for (const c of this.chars.values()) {
      if (!this.hasCrown(c, d, el)) continue;
      const cr = crown();
      g.drawImage(cr, Math.round(c.x - cr.width / 2), Math.round(c.y - FOOT - cr.height + 2 + (Math.floor(now / 400) % 2)));
    }
    this.drawText(now, d, el);
  }

  drawBack(g, G, now) {
    const { AW, AH } = this;
    g.fillStyle = C.sky;
    g.fillRect(0, 0, AW, G.sky);
    g.fillStyle = C.skyLine;
    g.fillRect(0, G.sky - 2, AW, 1);
    const drift = (now / 400) % (AW + 40);
    for (const [cx, cy, s] of [
      [AW * 0.2, G.sky * 0.35, 1],
      [AW * 0.7, G.sky * 0.55, 0.8],
    ]) {
      const x = Math.round(((cx + drift * s) % (AW + 40)) - 20);
      const y = Math.round(cy);
      g.fillStyle = C.cloud;
      g.fillRect(x, y, 14, 3);
      g.fillRect(x + 3, y - 2, 7, 2);
    }
    g.fillStyle = C.sea;
    g.fillRect(0, G.sky, AW, AH - G.sky);
    g.fillStyle = C.seaDeep;
    g.fillRect(0, G.sky + Math.round(G.seaH * 0.65), AW, AH);
    g.fillStyle = C.foam;
    g.fillRect(0, G.sky, AW, 1);
    g.fillStyle = C.wave;
    for (let y = G.sky + 4, i = 0; y < G.shoreTop - 1; y += 6, i++) {
      const off = Math.round((now / (160 + i * 20) + i * 17) % 24);
      for (let x = -24 + off; x < AW; x += 24) g.fillRect(x + (i % 2) * 11, y, 5, 1);
    }
    const st = G.shoreTop;
    g.fillStyle = C.snow;
    g.fillRect(0, st, AW, AH - st);
    g.fillStyle = C.snowShade;
    for (let x = 0; x < AW; x += 9) g.fillRect(x, st + 2 + ((x / 9) % 2), 4, 1);
    g.fillStyle = C.snowEdge;
    for (let x = 0; x < AW; x++) g.fillRect(x, st - (x % 7 === 3 ? 1 : 0), 1, 1);
  }

  // 얼음 한 장 — 칸 단위 세로줄로 그려 기울기(tilt)·가라앉기(sink)를 표현하고, 물높이 아래는 잘라 낸다.
  // skip(i): 그 세로줄을 빼고 그린다(구멍 난 자리)
  slab(g, x0, w, yBase, d, side, tilt, sink, water, skip = null) {
    const r = Math.min(3, Math.floor(w / 6));
    for (let i = 0; i < w; i++) {
      if (skip && skip(i)) continue;
      const inset = i < r ? r - i : i >= w - r ? i - (w - 1 - r) : 0;
      const tl = w > 1 ? Math.round((tilt * (i - w / 2)) / (w / 2)) : 0;
      const top = yBase + sink + tl + Math.ceil(inset / 2);
      const faceB = yBase + sink + tl + d - Math.ceil(inset / 2);
      const sideB = faceB + side;
      const x = x0 + i;
      const col = (y0, y1, color) => {
        const a = Math.max(y0, 0);
        const b = Math.min(y1, water);
        if (b > a) {
          g.fillStyle = color;
          g.fillRect(x, a, 1, b - a);
        }
      };
      col(top, faceB, C.ice);
      col(top, top + 1, C.iceHi);
      if (i < w * 0.35) col(top + 1, top + 2, C.iceHi);
      col(faceB - 1, faceB, C.iceShade);
      col(faceB, sideB, i > w * 0.6 ? C.iceSideDark : C.iceSide);
      col(top - 1, top, C.iceLine);
      col(sideB, sideB + 1, C.iceLine);
      const edge = i === 0 || i === w - 1 || (skip && (skip(i - 1) || skip(i + 1)));
      if (edge) col(top, sideB, C.iceLine);
    }
  }

  drawFloe(g, f, now, el) {
    const shake = f.shake ? Math.round(Math.sin(now / 28) * f.shake) : 0;
    const bob = Math.round(Math.sin(now / 700 + f.seed) * 0.6);
    const x0 = Math.round(f.x - f.w / 2 + shake);
    const yBase = Math.round(f.y + bob);
    const water = yBase + f.d + Math.ceil(f.side / 2);
    const sink = Math.round(f.sink);
    if (f.broken) {
      // 세 조각으로 쪼개져 기울며 가라앉는다
      const t = (now - f.broken) / 1000;
      if (t > 1.6) return;
      const third = Math.floor(f.w / 3);
      const parts = [
        { x: x0, w: third, dir: -1 },
        { x: x0 + third, w: f.w - third * 2, dir: 0 },
        { x: x0 + f.w - third, w: third, dir: 1 },
      ];
      for (const p of parts) {
        const drift = Math.round(p.dir * t * 10);
        const down = Math.round(sink + 2 + t * t * 24 + (p.dir === 0 ? t * 8 : 0));
        this.slab(g, p.x + drift, p.w, yBase, f.d, f.side, p.dir * Math.round(2 + t * 6), down, water);
      }
      g.fillStyle = C.foam;
      g.fillRect(x0 - 2, water, f.w + 4, 1);
      return;
    }
    // 구멍(그 사람 발밑만 깨진 자리)
    const cx0 = f.w / 2;
    const holes = f.holes.filter((h) => now >= h.t0);
    const skip = holes.length ? (i) => holes.some((h) => Math.abs(i - (cx0 + h.dx)) < h.w / 2) : null;
    this.slab(g, x0, f.w, yBase, f.d, f.side, f.tilt, sink, water, skip);
    // 깨진 조각이 기울며 가라앉는다
    for (const h of holes) {
      const t = (now - h.t0) / 1000;
      if (t > 1.2) continue;
      const hx = Math.round(x0 + cx0 + h.dx - h.w / 2);
      this.slab(g, hx, h.w, yBase, f.d, f.side, Math.round(1 + t * 5) * (h.dx >= 0 ? 1 : -1), Math.round(sink + 2 + t * t * 30), water);
    }
    g.fillStyle = C.foam;
    g.fillRect(x0 - 1, water, f.w + 2, 1);
    if ((now / 300) % 2 < 1) g.fillRect(x0 - 3, water, 2, 1);
    else g.fillRect(x0 + f.w + 1, water, 2, 1);
    // 금: 통째로 깨질 얼음판은 가운데부터, 아니면 탈락한 사람 발밑에
    g.fillStyle = C.crack;
    if (f.crack > 0) {
      const cx = Math.round(f.x + shake);
      const n = Math.ceil(f.crack * Math.max(4, f.w / 8));
      for (let k = 0; k < n; k++) {
        const y = yBase + sink + 2 + ((k * 3 + (f.seed % 3)) % Math.max(2, f.d - 3));
        if (y >= water) continue;
        g.fillRect(cx - k * 4 - 1, y, 3, 1);
        g.fillRect(cx + k * 4 - 1, y + 1, 3, 1);
      }
    }
    if (this.data?.scene === 'reveal' && el > TR.crack && !f.allOut) {
      const k = clamp((el - TR.crack) / (TR.brk - TR.crack), 0, 1);
      for (const c of this.chars.values()) {
        if (c.floe !== f || !c.out || c.fall || c.swim || !c.off) continue;
        const cx = Math.round(f.x + c.off.dx + shake);
        const n = Math.ceil(k * 4);
        for (let j = 0; j < n; j++) {
          const y = yBase + sink + 1 + j * 2;
          if (y >= water) continue;
          g.fillRect(cx - 1 + (j % 2 ? 2 : -2), y, 2, 1);
          g.fillRect(cx + (j % 2 ? -3 : 3), y + 1, 2, 1);
        }
      }
    }
  }

  drawChar(g, c, now, d) {
    let pose = c.pose;
    const scene = d.scene;
    if (c.fall) pose = 'fall';
    else if (c.swim) pose = 'worry';
    else if (c.move && c.move.arc && now >= c.move.t0) pose = 'jump';
    else if (scene !== 'reveal' && scene !== 'rpsReveal') {
      if (scene === 'done') pose = Math.floor(now / 320 + c.phase) % 2 ? 'cheer' : 'jump';
      else if (c.where === 'in') pose = 'cheer';
      else if ((scene === 'round' || scene === 'rps') && c.where !== 'floe' && c.where !== 'duel' && d.hurry) pose = 'worry';
      else if (d.ready && c.where === 'shore') pose = Math.floor(now / 250 + c.phase) % 2 ? 'jump' : 'idle';
      else pose = 'idle';
    }
    const spr = charSprite(c.look, pose);
    const x = Math.round(c.x - CHAR_W / 2);
    if (c.swim) {
      // 물에 머리만 내놓고 둥둥
      const bob = Math.round(Math.sin(now / 260 + c.phase) * 1);
      const top = Math.round(c.swim.water - HEAD + 2 + bob);
      const h = Math.max(0, Math.round(c.swim.water - top));
      if (h > 0) g.drawImage(spr, 0, 0, CHAR_W, h, x, top, CHAR_W, h);
      g.fillStyle = C.foam;
      g.fillRect(x + 2, Math.round(c.swim.water), CHAR_W - 4, 1);
      return;
    }
    let bob = 0;
    if (pose === 'idle' && !c.move) bob = Math.sin(now / 280 + c.phase) > 0.55 ? -1 : 0;
    if (pose === 'cheer') bob = -Math.round(Math.abs(Math.sin(now / 170 + c.phase)) * 3);
    const top = Math.round(c.y - FOOT + bob);
    let h = CHAR_H;
    if (c.fall) h = clamp(Math.round(c.fall.water - top), 0, CHAR_H);
    if (c.move && now < c.move.t0) h = CHAR_H; // 출발 전
    if (h <= 0) return;
    g.drawImage(spr, 0, 0, CHAR_W, h, x, top, CHAR_W, h);
    if (c.id === this.meId && !c.fall) {
      const ay = top - 5 + (Math.floor(now / 300) % 2);
      g.fillStyle = C.ink;
      g.fillRect(x + 6, ay - 1, 7, 1);
      g.fillStyle = C.arrow;
      g.fillRect(x + 7, ay, 5, 1);
      g.fillRect(x + 8, ay + 1, 3, 1);
      g.fillRect(x + 9, ay + 2, 1, 1);
    }
  }

  drawFx(g, e, now) {
    const t = now - e.t0;
    if (t < 0) return;
    if (e.type === 'splash') {
      const f = Math.min(3, Math.floor(t / 150));
      const s = splash[f]();
      g.drawImage(s, Math.round(e.x - s.width / 2), Math.round(e.y - s.height + 1));
    } else if (e.type === 'sparkle') {
      const s = sparkle[Math.floor(t / 180) % 2]();
      const y = e.rise ? e.y - t / 60 : e.y;
      g.drawImage(s, Math.round(e.x - s.width / 2), Math.round(y - s.height / 2));
    } else if (e.type === 'heart') {
      const s = heart();
      g.drawImage(s, Math.round(e.x - s.width / 2), Math.round(e.y - t / 45));
    }
  }

  // 결투 말풍선 — 이름표 위에. 진 사람이 물에 빠진 뒤에도 무엇을 냈는지 남겨 둔다.
  drawBubbles(g, now, d, el) {
    const tagArt = (this.fsCss + 8) / this.U;
    for (const c of this.chars.values()) {
      if (c.where !== 'duel' || c.fall || (c.swim && d.scene !== 'rpsReveal')) continue;
      let icon;
      if (d.scene === 'rps') icon = d.subs?.has(c.id) ? mark['!']() : mark['?']();
      else {
        const pick = (d.last?.picks ?? []).find(([id]) => id === c.id)?.[2];
        icon = el < TD.show ? mark['!']() : pick ? rpsIcon[pick]() : mark['?']();
      }
      const bw = Math.max(icon.width + 6, 16);
      const bh = Math.max(icon.height + 6, 14);
      const bx = Math.round(c.x - bw / 2);
      const headTop = (c.swim ? c.swim.water - HEAD : c.y - FOOT) - (this.hasCrown(c, d, el) ? 6 : 0);
      const by = Math.round(headTop - tagArt - bh - 6 + (Math.floor(now / 400) % 2));
      g.fillStyle = C.ink;
      g.fillRect(bx + 1, by, bw - 2, bh);
      g.fillRect(bx, by + 1, bw, bh - 2);
      g.fillStyle = '#ffffff';
      g.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      const tx = Math.round(c.x - 1);
      g.fillStyle = C.ink;
      g.fillRect(tx - 1, by + bh, 3, 1);
      g.fillRect(tx, by + bh + 1, 1, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(tx, by + bh - 1, 1, 1);
      g.drawImage(icon, Math.round(bx + (bw - icon.width) / 2), Math.round(by + (bh - icon.height) / 2));
    }
  }

  // 이름표·글자 — 고해상도 캔버스에
  drawText(now, d, el) {
    const t = this.t;
    const k = this.U * this.dpr;
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, this.tx.width, this.tx.height);
    const fs = this.fsCss * this.dpr;
    const tagH = (fs + 6 * this.dpr) / k + 1;
    const font = (bold = false, scale = 1) => (t.font = `${bold ? 'bold ' : ''}${Math.round(fs * scale)}px AppFont, monospace`);
    font();
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    // ay: 이름표 아래 끝(칸 단위)
    const tag = (text, ax, ay, bg, fg = '#ffffff') => {
      const w = t.measureText(text).width + 8 * this.dpr;
      const h = fs + 6 * this.dpr;
      const x = Math.round(clamp(ax * k - w / 2, 2, this.tx.width - w - 2));
      const y = Math.round(ay * k - h);
      const b = Math.max(1, Math.round(this.dpr));
      t.fillStyle = C.ink;
      t.fillRect(x - b, y, w + 2 * b, h);
      t.fillRect(x, y - b, w, h + 2 * b);
      t.fillStyle = bg;
      t.fillRect(x, y, w, h);
      t.fillStyle = fg;
      t.fillText(text, x + w / 2, y + h / 2 + this.dpr);
    };
    const big = (text, ax, ay, color, scale = 1.6) => {
      font(true, scale);
      t.lineWidth = 3 * this.dpr;
      t.strokeStyle = C.ink;
      t.fillStyle = color;
      t.strokeText(text, ax * k, ay * k);
      t.fillText(text, ax * k, ay * k);
      font();
    };
    const board = this.isBoard();

    // 모든 캐릭터 머리 위 이름표(나는 '나'). 숫자 판 결과 때는 낸 숫자도 붙는다(board.js).
    for (const c of this.chars.values()) {
      if (d.scene === 'done' && c.where !== 'win') continue;
      const mine = c.id === this.meId;
      let text = mine ? '나' : short(c.name);
      let bg = mine ? C.me : '#ffffff';
      let fg = mine ? C.ink : C.ink;
      if (board) ({ text, bg, fg } = boardTag(this, c, el));
      else if (d.scene === 'rpsReveal' && c.swim) {
        bg = C.out;
        fg = '#ffffff';
      }
      const lift = (c.tagLevel ?? 0) * tagH;
      let ay;
      if (c.swim) ay = c.swim.water - HEAD - 1 - lift;
      else ay = c.y - CHAR_H + 1 - lift - (this.hasCrown(c, d, el) ? 6 : 0);
      tag(text, c.x, ay, bg, fg);
    }

    if (board) {
      boardDrawText(this, now, el, { t, k, dpr: this.dpr, tag, big, tagH });
      font();
      t.textAlign = 'center';
      t.textBaseline = 'middle';
    } else if (d.scene === 'rps' || d.scene === 'rpsReveal') {
      if (this.pair) {
        const { L, R } = this.pair;
        const drawn = d.scene === 'rpsReveal' && el > TD.crack && (d.last?.draw || d.last?.idle);
        big(drawn ? '비김!' : 'VS', (L.x + R.x) / 2, L.y - CHAR_H / 2 + 4, '#ff5a6e');
      }
    } else if (d.scene === 'done') {
      if (!d.winners?.length) big('우승자 없음', this.AW / 2, this.AH / 2, '#ffffff', 1.3);
      else if (d.winners.length > 1) {
        const more = this.moreWinners > 0 ? ` · 그 밖에 ${fmt(this.moreWinners)}명` : '';
        tag(`우승 ${fmt(d.winnerCount ?? d.winners.length)}명${more}`, this.AW / 2, tagH + 2, C.ink, C.me);
      }
    } else {
      // 무대 맨 위 가운데: 올라간 사람 수, 무대에 다 못 그린 사람 수
      const parts = [];
      if (d.scene === 'round' && (d.subsCount ?? 0) > 0) parts.push(`${fmt(d.subsCount)}명 올라감`);
      if ((this.hiddenCount ?? 0) > 0) parts.push(`그 밖에 ${fmt(this.hiddenCount)}명`);
      if (parts.length) tag(parts.join(' · '), this.AW / 2, tagH + 1, '#4dabf7');
    }
    // 풍덩! 글자
    for (const e of this.fx) {
      if (e.type !== 'word' || now < e.t0) continue;
      const p = (now - e.t0) / (e.life ?? 900);
      t.globalAlpha = 1 - p * p;
      big(e.text, e.x, e.y - p * 8, '#ffffff', 1);
      t.globalAlpha = 1;
    }
  }
}
