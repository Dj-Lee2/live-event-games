// 로아에게 달리기 — 로아 섬의 긴 길(2026-10-17 사장님). 두 곳에서 쓴다.
//   ① 구명보트 판(stage3d-boat.js): 바다 건너 섬 해변에 내린 생존자가 출발선에 줄을 서서 로아에게 달린다 —
//      사장님 "구명보트에서 살아남은 사람은 환호를 할 게 아니라 같이 달리기 게임에 참가하는 거야".
//      누가 로아 앞에 닿는지는 서버(game.js applyRace)가 정했다: 이번 판에 숫자를 먼저 낸 순서로 남은 우승 자리만큼(큰 화면 명단 다섯째 칸 = 순위).
//   ② 우승 장면(game3d.js done): 구명보트 판에서 이미 달렸으면 시상식만(로아 앞 우승자에게 선물 · 불꽃),
//      다른 판에서 끝났으면 우승자가 마지막에 떨어진 사람들과 달린다(우승자가 먼저 닿게 짠 연출, 길가에는 그 앞에 떨어진 사람들이 응원).
// 사장님: "로아에게 달려가는 길을 레퍼런스처럼 좀 길게 만들어서, 달려가면서 참여자들이 서로 넘어뜨리고 아이템을 써서 방해하면서
//   정해진 수의 사람만 선착순으로 로아 앞에 도착해야 해" + "마지막에 로아가 우승자들에게 선물상자를 주면서 끝나게".
//
// 로아 섬: 해변(배가 내려앉는 모래밭) → 출발선 → 꼬불꼬불한 긴 길(128m, 굽이 넷 — 2026-10-18 사장님 "달리기 길이를 좀 더 길게 하고
//   길을 꼬불꼬불하게", 무지개 '?' 아이템 상자 네 줄 · 가운데 '로아까지 반!' 아치는 뺐다 — 같은 날 "팻말은 없어도 될 것 같아")
//   → 결승 성문(내리닫이 쇠창살) → 로아 단 → 성.
// 흐름(출발 신호 go 기준, 초): −5.4 로아에서 출발선까지 길 훑기 → −3 출발선 얼굴(3·2·1) → 0 출발!
//   → 달리는 동안: 아이템 상자를 지나면 퐁 · 바나나 던지기(뒤 사람 미끄덩) · 펀치 장갑(옆 사람 날아감) · 뿅망치 · 부스터 · 몸싸움 꽈당
//     · 미사일(쾅 — 하늘로 튕겨 오른다) · 물방울(갇혀 둥실 떠올랐다가 퐁). 1등이 자주 바뀐다(역전!) · 오른쪽에 실시간 순위(board).
//   가끔 성문이 늦게 닫혀 한 명 더 들어온다(duelPlan) — 맨 뒤 우승자와 그 사람이 마주 보고 다음 판에서 마지막 자리를 가위바위보로.
//   → 닿을 사람이 차례로 결승선을 지나(1등! 2등!) 로아 앞에 반원으로 모이고, 정해진 수가 다 들어오면 '마감!' — 성문 쇠창살이 쾅
//   → 늦게 온 사람은 쇠창살에 부딪혀 벌러덩, 머리를 감싸 쥐고(아깝다!) · 심술쟁이는 비웃다가 로아의 하트에 맞아 날아간다
//   → (우승 장면) '로아의 선물!' — 선물상자가 한 사람씩 날아가 머리 위에 · 불꽃놀이 → '우승 N명! 축하해요'.

import {
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
} from './vendor/three.min.js';
import { MID, ZERO, back, box, clamp, ease, fmt, hash, lerp, merge, poly, rng, smooth, unit } from './g3d-util.js';
import { GONJU_LOOK, GONJU_NAME, buildCastle, dropGroup } from './g3d-castle.js';
import { line, mood } from './g3d-villain.js';

export const RL = 128; // 길 길이(m) — 2026-10-17 밤 사장님 "로아까지 가는 길을 좀 더 길게"(64 → 96) · 10-18 "좀 더 길게"(96 → 128)
const BEND = 7; // 굽이 폭(m — 길 가운데가 좌우로 비키는 만큼)
const TURNS = 4; // 굽이 수(왼쪽·오른쪽 번갈아 — 10-18 "꼬불꼬불하게": S자 하나 → 굽이 넷)
const FIRST = 20; // 출발 → 첫 도착(길이에 맞춰 11 → 16 → 20초)
const SPAN = 3.8; // 첫 → 마지막 도착(사람 수에 맞춰)
const W_MAX = 40; // 우승 장면: 달리는 우승자(더 많으면 앞 40명)
const SPEC_MAX = 60; // 우승 장면: 길가 응원(그 앞에 떨어진 사람)
const LATE_MAX = 60; // 시상식: 쇠창살 밖에 세울 늦은 사람
const DAIS = 0.9; // 로아 단 높이
const ROWS = [0.18, 0.37, 0.56, 0.75]; // 아이템 상자 줄(길의 몇 %)
const GATE_H = 3.6; // 쇠창살 높이
export const INTRO = 3.0; // 우승 장면 출발 전: 로아에서 출발선까지 길 훑기(3·2·1 없이 곧바로 출발 — 2026-10-17 밤 사장님 "속도감 있는 진행")
const GO_FINAL = 4.8; // 우승 장면의 출발 신호(로아 둘레 1.8초 + 길 훑기)
const VMAX = 8; // 가장 빠른 걸음(m/초) — 늦게 출발한 사람(되살아난 사람)이 닿아야 하면 첫 도착을 그만큼 늦춘다
// 봇의 양보(우승 장면 — 2026-10-17 밤 사장님 "봇이 이긴다면 그 봇이 '로아님 저는 ㅇㅇㅇ에게 양보할게요' 하면서 탈락자 중에서 우승시켜 줘")
const Y_STEP = 1.5; // 한마디 → 옆으로 비켜서기 시작(0.7초 걸음)
const Y_LAND = 3.35; // 한마디 → 받은 사람이 빛기둥 속에서 내려선다(1.25초 동안 빙글빙글 내려온다)
const Y_DONE = 3.8; // 한마디 → 다 끝(다음 양보·선물)
const yieldGap = (n) => (n <= 3 ? 1.4 : Math.max(0.5, 4.2 / n));

// 섬 자리(세계 좌표)와 출발 신호 — 섬을 지을 때(world) · 달리기를 짤 때(race) 정한다. 한 화면에 섬은 하나다.
let zS = RL / 2; // 출발선
let zF = -RL / 2; // 결승선 · 성문
let zG = zF - 7.5; // 로아 단
let GOF = GO_FINAL; // 출발 신호(장면 시각)

const _m = new Matrix4();
const _c = new Color();
const _e = new Euler(0, 0, 0, 'YXZ');
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// 길 가운데(앞으로 s 만큼 간 곳): 꼬불꼬불(굽이 TURNS 개가 왼쪽·오른쪽 번갈아) — 출발선·결승선 가까이는 곧다
export function xc(s) {
  const u = clamp(s, 0, RL) / RL;
  return BEND * Math.sin(TURNS * Math.PI * u) * Math.sin(Math.PI * u) ** 0.6;
}
const slope = (s) => (xc(s + 0.05) - xc(s - 0.05)) / 0.1;
const zOf = (s) => zS - s;
const headOf = (s) => Math.atan2(slope(s), -1); // 길을 따라 앞(−z)을 보는 방향

// 로아 앞 반원에 우승자 n 명이 서는 줄 수(FINAL.arc 와 같은 셈 — 안쪽 줄 반지름 2.7m, 한 줄씩 1m 바깥)
function arcRows(n) {
  let rows = 0;
  for (let i = 0; i < n; rows++) i += Math.max(3, Math.floor(((2.7 + rows) * 2.6) / 0.85));
  return rows;
}

// 처음 8% 동안 빨라지는 걸음(game3d.js runFrac 과 같은 모양)
const acc = (f) => (f < 0.08 ? (f * f) / 0.16 / 0.96 : (f - 0.04) / 0.96);

// 달린 거리 s(t): 출발 t0, 끝 sEnd 에 닿는 때 T. 넘어진 동안(pauses)은 멈추고 남은 길을 더 빨리 간다.
// a: +면 앞에서 빠르다(늦을 사람) · −면 뒤에서 빠르다(닿을 사람 — 막판 역전)
function sAt(p, t) {
  if (t <= p.t0) return p.s0;
  let paused = 0;
  for (const q of p.pauses) if (t > q.t) paused += Math.min(q.d, t - q.t);
  const run = Math.max(0.5, p.T - p.t0 - p.pauseSum);
  const u = clamp((t - p.t0 - paused) / run, 0, 1);
  const f = u + p.a * Math.sin(Math.PI * u) * (1 - u);
  return lerp(p.s0, p.sEnd, acc(f));
}

// 그 시각에 넘어져 있나
const pauseAt = (p, t) => p.pauses.find((q) => t >= q.t && t < q.t + q.d) ?? null;

// 펀치에 맞아 옆으로 밀린 만큼(넘어진 동안 밀렸다가 일어나 천천히 돌아온다)
function pushAt(p, t) {
  let x = 0;
  for (const q of p.pauses) {
    if (!q.side || t < q.t) continue;
    const u = (t - q.t) / 0.3;
    const back = t > q.t + q.d ? clamp((t - q.t - q.d) / 0.9, 0, 1) : 0;
    x += q.side * 0.95 * ease(u) * (1 - smooth(back));
  }
  return x;
}

function addPause(p, q) {
  p.pauses.push(q);
  p.pauses.sort((a, b) => a.t - b.t);
  p.pauseSum += q.d;
  if (p.kind === 'chal') p.T += q.d * 0.7;
}

// 그 시각 달리는 사람 자리(x, z, 길 따라 거리 s). 늦을 사람은 결승 10m 앞부터 쇠창살 앞 자기 자리(gLane)로 비켜 간다.
// 해변에서 바로 출발한 사람(bx — 구명보트 판)은 내린 자리에서 출발선(길 입구)까지 비스듬히 모여든다.
function posAt(c, t) {
  const p = c.fin;
  const s = sAt(p, t);
  const weave = t > p.t0 && t < p.T ? 0.32 * Math.sin(t * 1.3 + c.seed) : 0;
  const base = p.gLane == null ? p.lane : lerp(p.lane, p.gLane, smooth((s - (p.sEnd - 10)) / 10));
  const lane = clamp(base + weave + pushAt(p, t), -p.half + 0.35, p.half - 0.35);
  if (p.bx != null && s < 0 && p.s0 < 0) return [lerp(p.bx, xc(0) + lane, smooth((s - p.s0) / -p.s0)), zOf(s), s];
  return [xc(s) + lane, zOf(s), s];
}

// 무지개 '?' 상자 그림
function boxTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const x = cv.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#fff6c9';
  x.lineWidth = 6;
  x.strokeRect(3, 3, 58, 58);
  x.fillStyle = '#2a1b3d';
  x.font = '900 46px "Arial Black", sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('?', 32, 35);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// 섬 땅 그림: 모래 · 풀밭 · 길(빨강·흰 연석 + 가운데 점선) · 출발선·결승선 체크무늬
function paintIsland(g, Wr, X, z0, z1) {
  const Wm = X * 2;
  const Dm = z1 - z0;
  const ppm = clamp(Math.floor(4096 / Math.max(Wm, Dm)), 10, 64);
  const cv = document.createElement('canvas');
  cv.width = Math.round(Wm * ppm);
  cv.height = Math.round(Dm * ppm);
  const x = cv.getContext('2d');
  const Xp = (v) => (v + X) * ppm;
  const Zp = (v) => (v - z0) * ppm;
  x.fillStyle = '#f3dfaa';
  x.fillRect(0, 0, cv.width, cv.height);
  // 풀밭(가장자리 모래만 남기고 — 출발선 뒤 해변은 모래)
  x.fillStyle = '#8fd36a';
  x.beginPath();
  x.roundRect(Xp(-X + 3), Zp(z0 + 3), (Wm - 6) * ppm, (zS - 2 - z0 - 3) * ppm, 6 * ppm);
  x.fill();
  x.fillStyle = '#86cb62';
  for (let i = 0; i < 120; i++) {
    const r = unit(i * 31 + 7);
    const q = unit(i * 17 + 3);
    x.beginPath();
    x.arc(Xp(-X + 4 + r * (Wm - 8)), Zp(z0 + 4 + q * (zS - z0 - 8)), (0.6 + unit(i * 5) * 1.4) * ppm, 0, Math.PI * 2);
    x.fill();
  }
  // 길: 흰 바탕 → 빨간 점선(연석) → 길 색
  const line = (w, style, dash = null) => {
    x.save();
    x.lineWidth = w * ppm;
    x.lineCap = 'butt';
    x.strokeStyle = style;
    if (dash) x.setLineDash(dash.map((d) => d * ppm));
    x.beginPath();
    for (let s = -9; s <= RL + 2.01; s += 0.5) {
      const px = Xp(xc(s));
      const pz = Zp(zOf(s));
      if (s === -9) x.moveTo(px, pz);
      else x.lineTo(px, pz);
    }
    x.stroke();
    x.restore();
  };
  line(Wr + 0.9, '#ffffff');
  line(Wr + 0.9, '#e5364b', [1.2, 1.2]);
  line(Wr, '#e9cf96');
  line(0.12, 'rgba(255, 255, 255, 0.75)', [1.4, 1.4]);
  // 출발선 · 결승선(체크무늬 두 줄)
  const checker = (s) => {
    const sq = 0.4 * ppm;
    const z = Zp(zOf(s));
    for (let i = 0, px = Xp(-Wr / 2); px < Xp(Wr / 2); px += sq, i++) {
      for (let j = 0; j < 2; j++) {
        x.fillStyle = (i + j) % 2 ? '#2a1b3d' : '#ffffff';
        x.fillRect(px, z - sq + j * sq, sq, sq);
      }
    }
  };
  checker(0);
  checker(RL);
  // 로아 단 둘레 분홍 광장
  x.fillStyle = '#ffd0e2';
  x.beginPath();
  x.ellipse(Xp(0), Zp(zG + 1.5), (Wr / 2 + 4) * ppm, 7 * ppm, 0, 0, Math.PI * 2);
  x.fill();
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = g.aniso;
  return tex;
}

export const FINAL = {
  build() {}, // 길 너비가 사람 수에 달려 있어 start(우승 장면) · 구명보트 build 에서 짓는다

  hide(g) {
    const F = g.FN;
    if (!F) return;
    dropGroup(g.scene, F.grp);
    if (g.grass) g.grass.visible = true;
    g.FN = null;
  },

  // 섬 반 너비(길 너비 Wr 에서)
  halfWidth(Wr) {
    return Wr / 2 + BEND + 16;
  },

  // 지금 섬 자리(세계 좌표): 출발선 zS · 성문 zF · 로아 단 zG(높이 dais) · 섬 반 너비 X · 해변 끝(바다 쪽) z1 · 해변 깊이
  spots(g) {
    const F = g.FN;
    return { zS, zF, zG, dais: DAIS, X: F?.X ?? 0, z1: F?.z1 ?? zS, beach: F?.beach ?? 0 };
  },

  // 섬 · 길 · 아치 · 성문 · 로아 단 · 성 · 야자수 · 울타리 · 망루 · 아이템 상자 · 바나나 · 펀치 장갑
  // oz: 섬이 −z 로 옮겨 간 만큼(구명보트 판: 바다 건너) · sea: 바다를 깔까(구명보트 판은 이미 있다) · beach: 출발선 뒤 해변 깊이
  world(g, Wr, K, { oz = 0, sea = true, beach = 12 } = {}) {
    this.hide(g);
    zS = oz + RL / 2;
    zF = oz - RL / 2;
    zG = zF - 7.5;
    const grp = new Group();
    const X = this.halfWidth(Wr);
    const z0 = zG - 20;
    const z1 = zS + beach;
    const F = (g.FN = { grp, Wr, half: Wr / 2, K, X, z0, z1, beach });
    if (g.grass) g.grass.visible = false;
    if (sea) {
      const sp = new Mesh(new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0x3d9fe0 }));
      sp.position.y = -0.05;
      grp.add(sp);
    }
    const slab = new Mesh(new BoxGeometry(X * 2, 1.2, z1 - z0), new MeshLambertMaterial({ color: 0xe8cf8f }));
    slab.position.set(0, -0.6, (z0 + z1) / 2);
    grp.add(slab);
    const top = new Mesh(new PlaneGeometry(X * 2, z1 - z0).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: paintIsland(g, Wr, X, z0, z1) }));
    top.position.set(0, 0.002, (z0 + z1) / 2);
    grp.add(top);
    const mat = (color) => new MeshLambertMaterial({ color });
    const add = (geo, m, x, y, z, ry = 0) => {
      const o = new Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      grp.add(o);
      return o;
    };
    // 아치: 출발(로아에게 달려라!) · 결승은 성문(가운데 '로아까지 반!' 아치는 뺐다 — 2026-10-18 사장님 "팻말은 없어도 될 것 같아")
    const arch = (s, text, bg, ink) => {
      const cx = xc(s);
      const z = zOf(s);
      const ry = -Math.atan(slope(s)); // 길을 가로지르게
      const gx = Wr / 2 + 0.7;
      const pm = mat(0xff5a4e);
      for (const side of [-1, 1]) add(new BoxGeometry(0.42, 5, 0.42).translate(0, 2.5, 0), pm, cx + side * gx, 0, z, ry);
      add(new BoxGeometry(gx * 2 + 0.5, 0.32, 0.46), pm, cx, 4.96, z, ry);
      for (const r of [0, Math.PI]) {
        const tex = g.textTexture(text, bg, ink);
        tex.repeat.set(Math.max(1, Math.round((gx * 2) / 7)), 1);
        add(new PlaneGeometry(gx * 2, 0.95), new MeshBasicMaterial({ map: tex }), cx, 4.26, z + (r ? -0.02 : 0.02), ry + r);
      }
    };
    arch(-0.4, '로아에게 달려라!', '#ffd23f', '#2a1b3d');
    // 결승 성문: 분홍 기둥 둘 + 'GOAL ♥ 로아' + 내리닫이 쇠창살(마감 때 쾅)
    const gx = Wr / 2 + 0.6;
    const pink = mat(0xff6fa8);
    for (const side of [-1, 1]) {
      add(new BoxGeometry(0.9, GATE_H + 1.6, 0.9).translate(0, (GATE_H + 1.6) / 2, 0), pink, side * gx, 0, zF);
      add(new ConeGeometry(0.75, 1.3, 4).rotateY(Math.PI / 4).translate(0, GATE_H + 2.25, 0), mat(0xffd23f), side * gx, 0, zF);
    }
    add(new BoxGeometry(gx * 2 + 0.9, 0.5, 0.9), pink, 0, GATE_H + 1.35, zF);
    for (const r of [0, Math.PI]) {
      const tex = g.textTexture('GOAL ♥ 로아', '#ff6fa8', '#ffffff');
      add(new PlaneGeometry(gx * 2 - 0.2, 0.95), new MeshBasicMaterial({ map: tex }), 0, GATE_H + 0.65, zF + (r ? -0.47 : 0.47), r);
    }
    const bars = new Group();
    const barMat = mat(0x5b5f6b);
    for (let bx = -gx + 0.45; bx <= gx - 0.44; bx += 0.42) bars.add(new Mesh(new BoxGeometry(0.09, GATE_H, 0.09).translate(bx, GATE_H / 2, 0), barMat));
    for (const by of [0.6, GATE_H / 2, GATE_H - 0.5]) bars.add(new Mesh(new BoxGeometry(gx * 2 - 0.9, 0.08, 0.08).translate(0, by, 0), barMat));
    bars.position.set(0, GATE_H, zF);
    grp.add(bars);
    F.bars = bars;
    // 로아 단 · 성
    add(new CylinderGeometry(1.4, 1.55, DAIS, 24).translate(0, DAIS / 2, 0), pink, 0, 0, zG);
    add(new CylinderGeometry(1.3, 1.3, 0.06, 24).translate(0, DAIS + 0.03, 0), mat(0xffd23f), 0, 0, zG);
    const castle = buildCastle(1.5);
    castle.position.set(0, 0, zG - 6.5);
    grp.add(castle);
    // 야자수(길 양옆) · 울타리(응원석 앞) — 구명보트 섬은 해변(배가 내려앉고 '반려' 도장이 떨어지는 곳)에는 심지 않는다(카메라를 가린다)
    const palms = [];
    const posts = [];
    for (let s = sea ? -6 : 4.4; s <= RL + 4; s += 5.2) {
      for (const side of [-1, 1]) {
        const off = Wr / 2 + 4.2 + 1.6 * unit(Math.round(s * 10) + side * 7);
        palms.push([xc(s) + side * off, zOf(s), unit(Math.round(s * 13) + side)]);
      }
    }
    for (let s = RL * 0.08; s <= RL * 0.92; s += 1.1) for (const side of [-1, 1]) posts.push([xc(s) + side * (Wr / 2 + 1.0), zOf(s)]);
    const trunk = new InstancedMesh(new CylinderGeometry(0.16, 0.24, 3.4, 6).translate(0, 1.7, 0), mat(0x9a6a3c), palms.length);
    const leaf = new InstancedMesh(new ConeGeometry(1.6, 0.9, 7).translate(0, 3.6, 0), new MeshLambertMaterial({ color: 0x4fb648, flatShading: true }), palms.length);
    palms.forEach(([x, z, r], i) => {
      _m.makeRotationY(r * 6.28).setPosition(x, 0, z);
      trunk.setMatrixAt(i, _m);
      leaf.setMatrixAt(i, _m);
    });
    const post = new InstancedMesh(new BoxGeometry(0.1, 0.7, 0.1).translate(0, 0.35, 0), mat(0xffffff), posts.length);
    posts.forEach(([x, z], i) => {
      _m.makeTranslation(x, 0, z);
      post.setMatrixAt(i, _m);
    });
    grp.add(trunk, leaf, post);
    // 심술쟁이 망루(길 가운데쯤 오른쪽)
    const sv = RL * 0.5 + 3; // race 의 Q.towerS 와 같은 자리
    F.tower = [xc(sv) + Wr / 2 + 3, 2.6, zOf(sv)];
    add(new BoxGeometry(1.8, 2.6, 1.8).translate(0, 1.3, 0), mat(0x7a5230), F.tower[0], 0, F.tower[2]);
    add(new BoxGeometry(2.2, 0.2, 2.2).translate(0, 2.5, 0), mat(0x2a1b3d), F.tower[0], 0, F.tower[2]);
    // 심술쟁이 구름(구름 위에서 던지는 판에만 보인다 — race 의 perch)
    const cloud = new Group();
    const white = mat(0xffffff);
    for (const [cx, cy, cz, cr] of [
      [0, 0, 0, 0.95],
      [0.85, -0.12, 0.2, 0.7],
      [-0.85, -0.12, -0.1, 0.72],
      [0.3, 0.28, -0.4, 0.6],
      [-0.4, 0.22, 0.42, 0.55],
    ]) {
      const m = new Mesh(new SphereGeometry(cr, 10, 8), white);
      m.position.set(cx, cy, cz);
      cloud.add(m);
    }
    cloud.visible = false;
    grp.add(cloud);
    F.cloud = cloud;
    // 아이템 상자(줄마다 K개): 무지개 색이 돌고 뱅글뱅글
    const geo = new BoxGeometry(0.72, 0.72, 0.72);
    F.boxes = new InstancedMesh(geo, new MeshLambertMaterial({ map: boxTexture() }), ROWS.length * K);
    F.boxes.frustumCulled = false;
    F.boxPos = [];
    ROWS.forEach((r) => {
      const s = RL * r;
      for (let k = 0; k < K; k++) {
        const lane = -Wr / 2 + 0.9 + ((Wr - 1.8) * (k + 0.5)) / K;
        F.boxPos.push({ s, lane, x: xc(s) + lane, z: zOf(s), pops: [] });
      }
    });
    grp.add(F.boxes);
    // 바나나(던지면 날아가 길에 떨어진다) · 펀치 장갑
    const banana = new TorusGeometry(0.26, 0.08, 6, 10, Math.PI * 1.1).rotateX(Math.PI / 2).translate(0, 0.1, 0);
    F.bananas = new InstancedMesh(banana, mat(0xffd23f), 24);
    const glove = merge([new SphereGeometry(0.32, 10, 8), box(0.34, 0.3, 0.3, 0, 0, 0.32)]);
    F.gloves = new InstancedMesh(glove, mat(0xe5364b), 12);
    // 미사일(빨간 몸통 · 머리 · 꼬리 날개) · 꼬리 불꽃 · 던진 물방울 · 사람을 가둔 커다란 물방울(2026-10-17 밤 사장님 "미사일도 쏘고 물방울도 터뜨리면서")
    const missile = merge([
      new CylinderGeometry(0.1, 0.1, 0.56, 8).rotateX(Math.PI / 2),
      new ConeGeometry(0.1, 0.24, 8).rotateX(Math.PI / 2).translate(0, 0, 0.4),
      box(0.4, 0.03, 0.14, 0, 0, -0.22),
      box(0.03, 0.4, 0.14, 0, 0, -0.22),
    ]);
    F.missiles = new InstancedMesh(missile, mat(0xe5364b), 10);
    F.flames = new InstancedMesh(new ConeGeometry(0.11, 0.42, 7).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new MeshBasicMaterial({ color: 0xffa23c }), 10);
    F.drops = new InstancedMesh(new SphereGeometry(1, 10, 8), mat(0x5fd0ff), 10);
    F.bubbles = new InstancedMesh(new SphereGeometry(1, 18, 14), new MeshLambertMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.52, depthWrite: false }), 10);
    for (const m of [F.bananas, F.gloves, F.missiles, F.flames, F.drops, F.bubbles]) {
      m.frustumCulled = false;
      for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO);
      grp.add(m);
    }
    g.scene.add(grp);
  },

  // 우승 장면(game3d.js startPodium). 마지막 판이 로아에게 달리기(구명보트 판)였으면 이미 달렸으니 시상식만,
  // 아니면 우승자가 마지막에 떨어진 사람들과 달린다.
  start(g, d) {
    const L = d.last ?? {};
    // 봇이 우승을 양보한 게임(room.js applyYields): 우승자 명단에는 양보받은 사람이 들어 있다. 장면에서는 그 자리에 봇이 먼저
    // 서 있다가(달려와 닿았다가) 양보하고, 받은 사람은 빛기둥을 타고 내려온다(yieldPlan).
    const Y = new Map((d.yields ?? []).map(([bid, bname, hid, hname]) => [hid, { bid, bname, hid, hname }]));
    const winList = (d.winners ?? []).slice(0, W_MAX).map((w) => (Y.has(w[0]) ? [Y.get(w[0]).bid, Y.get(w[0]).bname, ...w.slice(2)] : w));
    const total = d.winnerCount ?? winList.length;
    const winIds = new Set([...(d.winners ?? []).map(([id]) => id), ...[...Y.values()].map((y) => y.bid)]);
    const ranked = (d.cast ?? []).filter((row) => row[4] != null);
    // 구명보트 판에서 달렸으면 시상식 — 성문이 늦게 닫혀 가위바위보로 끝난 게임도(가위바위보에서 진 사람은 쇠창살 밖)
    if ((L.race || L.kind === 'rps') && ranked.length && winList.length) return this.ceremony(g, d, total, ranked, winList, winIds, Y);
    // 같이 달릴 사람·응원하는 사람: 마지막에 떨어진 사람부터(큰 화면이 받은 전원 명단)
    let out = [];
    if (d.cast?.length) {
      out = d.cast
        .filter(([id, , , won]) => !won && !winIds.has(id))
        .sort((a, b) => (b[2] || 0) - (a[2] || 0) || a[0] - b[0])
        .map(([id, name]) => [id, name]);
    } else {
      const seen = new Set();
      const push = (id, name) => {
        if (!id || winIds.has(id) || seen.has(id)) return;
        seen.add(id);
        out.push([id, name]);
      };
      for (const [, , list] of L.crowds ?? []) for (const [id, nm] of list) push(id, nm);
      for (const [id, nm] of L.timeouts ?? []) push(id, nm);
      if (L.slowest) push(L.slowest.id, L.slowest.name);
      for (const [id, nm] of L.picks ?? []) push(id, nm);
    }
    const nW = winList.length;
    // 같이 달리는 사람: 우승자 수에 맞춰 8 ~ 24명(많을수록 역전·방해가 잦다 — 2026-10-17 밤 사장님 "순위 역전이 잘 일어나게")
    const nC = Math.min(out.length, clamp(Math.round(6 + nW * 0.8), 8, 24));
    const chal = out.slice(0, nC);
    const spec = out.slice(nC, nC + SPEC_MAX);
    const n = nW + nC;
    const Wr = clamp(5 + n * 0.18, 7, 13);
    const K = clamp(Math.round(Wr / 1.9), 3, 6);
    this.world(g, Wr, K);
    const R = (g.rv = { L: {}, final: true, total, nW, shots: [], ev: [], evI: 0, calls: [], shake: [], flash: [], beams: [], runners: [], timeouts: [], hams: [], tEnd: Infinity });
    // 로아(단 위)
    const gj = g.addNpc(GONJU_LOOK, GONJU_NAME, 1.8);
    gj.x = 0;
    gj.z = zG;
    gj.ground = DAIS;
    if (!nW) {
      // 우승자가 없는 게임(아무도 안 내서 끝남): 로아만 시무룩
      R.empty = true;
      R.tEnd = 1.2;
      R.shots = [{ t: 0, kind: 'orbit', c: [0, DAIS, zG], r: 9, h: 2.4, a0: -0.6, a1: 0.6, dur: 30, ty: 1.6, fov: 50 }];
      R.ev = [{ t: 1.2, f: () => g.onMoment?.({ kind: 'end' }) }];
      return;
    }
    // 출발선 뒤 줄: 우승자와 같이 달리는 사람을 섞어 세운다(우승자는 우승이 정해진 순서대로 닿는다)
    const rnd = rng(hash(nW * 977 + nC * 31 + total));
    const field = [...winList.map(([id, name], i) => ({ id, name, win: true, order: i })), ...chal.map(([id, name], j) => ({ id, name, win: false, order: j }))];
    for (let i = field.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [field[i], field[j]] = [field[j], field[i]];
    }
    for (const f of field) f.c = g.addChar(f.id, f.name, 0, zS + 2);
    this.lineup(g, R, field);
    const nY = this.yieldCount(winList, Y);
    this.race(g, R, { go: GO_FINAL, gifts: true, seed: nW * 977 + nC * 31 + total, yieldPad: nY ? 0.6 + (nY - 1) * yieldGap(nY) + Y_DONE - 1.5 : 0 });
    const ys = this.yieldPlan(g, R, Y, R.tLaunch + 0.6);
    // 응원하는 사람: 길 양옆 울타리 뒤
    spec.forEach(([id, name], i) => {
      const s = RL * (0.1 + 0.8 * ((i * 0.618) % 1));
      const side = i % 2 ? 1 : -1;
      const c = g.addChar(id, name, xc(s) + side * (Wr / 2 + 1.8 + unit(i * 7) * 1.2), zOf(s) + (unit(i * 3) - 0.5));
      c.fin = { kind: 'spec', side };
      c.ry = Math.atan2(-side, 0) + (unit(i) - 0.5) * 0.6;
    });
    if (R.vScript) g.actorIn('villain', R.vScript);
    else if (g.npcOf('villain')) g.removeChar(g.npcOf('villain'));
    const at = (t, f) => R.ev.push({ t, f });
    at(0.25, () => g.sfx('chime', 0));
    at(0.6, () => g.say(g.npcOf('gonju'), '여기까지 달려와요~♥', 1.8));
    this.events(g, R, at);
    R.shots = [{ t: 0, kind: 'orbit', c: [0, DAIS, zG], r: 6.5, h: 1.6, a0: -0.55, a1: 0.35, dur: GO_FINAL - INTRO, ty: 1.9, fov: 46 }, ...this.shots(g, R), ...this.yieldShots(ys)];
    R.shots.sort((a, b) => a.t - b.t);
    R.ev.sort((a, b) => a.t - b.t);
    for (const c of g.chars) if (!c.npc) this.pose(g, c, 0, R);
  },

  // 출발선 뒤 줄 세우기. field = [{ c, win, order }]: 앞줄부터 왼쪽 → 오른쪽 순서로 선다.
  // win: 로아 앞에 닿을 사람 · order: 닿을 사람끼리(늦을 사람끼리) 순서(작을수록 먼저). 각자 c.fin(달리기 계획)을 만들고 줄 자리 [x, z] 를 돌려준다.
  // 구명보트 판은 줄을 서지 않고 사람마다 정해 준다: s0(출발 자리 — 해변은 출발선 뒤라 음수) · lane(길에 들어설 줄) · bx(내린 자리 x)
  //   · start(출발 시각 — 이때부터 game3d.js 가 FINAL.pose 로 그린다) · vic('반려' 도장에 맞을 사람 — 끝까지 못 달린다)
  lineup(g, Q, field) {
    const Wr = g.FN.Wr;
    const perRow = this.perRow(g);
    Q.runners = [];
    return field.map((f, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, field.length - row * perRow);
      const col = i - row * perRow;
      const lane = f.lane ?? (col - (inRow - 1) / 2) * ((Wr - 1.2) / Math.max(1, perRow - 1));
      const s0 = f.s0 ?? -0.7 - row * 1.05;
      const p = (f.c.fin = { kind: f.win ? 'win' : 'chal', order: f.order ?? i, s0, lane: clamp(lane, -Wr / 2 + 0.5, Wr / 2 - 0.5), half: Wr / 2, pauses: [], pauseSum: 0, from: f.start ?? -Infinity, start: f.start, bx: f.bx, vic: !!f.vic });
      Q.runners.push(f.c);
      return [xc(0) + p.lane, zOf(s0)];
    });
  },

  // 그 시각 달리는 사람 자리 [x, z, s](스테이지가 '반려' 도장 자리를 고를 때 쓴다)
  pos(c, t) {
    return posAt(c, t);
  },

  // 출발선 한 줄에 서는 사람 수
  perRow(g) {
    return Math.max(4, Math.floor((g.FN.Wr - 1) / 0.95));
  },

  // 달리기 시각 짜기(줄을 세운 뒤). go: 출발 신호(장면 시각 — 사람마다 출발이 다르면 가장 이른 출발) · gifts: 로아 선물까지(우승 장면)
  // intro: 출발 전에 로아에서 출발선까지 길 훑기(우승 장면) · villain: 마감 때 성문 옆에서 비웃던 심술쟁이가 로아 하트에 날아간다
  //   (너무 많이 살아남아 심술쟁이가 나온 구명보트 판 — 달리는 도중 '반려' 도장은 stage3d-boat.js 가 짠다)
  // 닿을 사람은 order 순서로 결승에 닿고, 다 닿으면(늦을 사람이 있으면) 성문이 닫힌다.
  // Q 에 채운다: winners · chals · items · A1(첫 도착) · tClose · tLaunch · (tGift · tParty) · tEnd · flip · vScript, 외침(calls)
  race(g, Q, { go, gifts = false, seed = 1, villain = false, intro = true, yieldPad = 0, duel = false } = {}) {
    GOF = go;
    Q.go = go;
    Q.vOn = villain;
    Q.intro = intro;
    const F = g.FN;
    const rnd = rng(hash(seed * 7919 + Q.runners.length * 31 + 5));
    const winners = Q.runners.filter((c) => c.fin.kind === 'win').sort((a, b) => a.fin.order - b.fin.order);
    const chals = Q.runners.filter((c) => c.fin.kind === 'chal' && !c.fin.vic).sort((a, b) => a.fin.order - b.fin.order);
    const vics = Q.runners.filter((c) => c.fin.vic);
    const nW = winners.length;
    Object.assign(Q, { nW, winners, chals, vThrow: 0, towerS: RL * 0.5 + 3, gifts, close: chals.length > 0 });
    for (const c of Q.runners) {
      const p = c.fin;
      p.t0 = p.start ?? go + rnd() * 0.3;
      p.pauses = [];
      p.pauseSum = 0;
      if (p.kind === 'win') {
        p.sEnd = RL;
        p.a = -0.12 - rnd() * 0.1;
      } else p.a = 0.14 + rnd() * 0.1;
    }
    const sp = nW > 1 ? Math.min(0.55, SPAN / (nW - 1)) : 0;
    // 첫 도착: 출발 FIRST 초 뒤 — 늦게 출발한 사람(되살아난 사람)이 닿아야 하면 VMAX 보다 빨리 달리지 않게 늦춘다
    let A1 = go + FIRST;
    winners.forEach((c, k) => (A1 = Math.max(A1, c.fin.t0 + (RL - c.fin.s0) / VMAX - k * sp)));
    winners.forEach((c, k) => {
      c.fin.rank = k;
      c.fin.T = A1 + k * sp;
    });
    // 늦게 닫히는 성문(duel — 맨 뒤 우승자 다음 사람이 한 명 더): 맨 뒤 우승자가 닿은 뒤 창살이 걸려 버티는 1.8초 동안 미끄러져 들어온다
    if (duel && nW >= 2) winners[nW - 1].fin.T = winners[nW - 2].fin.T + 1.8;
    const tClose = (nW ? winners[nW - 1].fin.T : A1) + 0.25;
    Q.A1 = A1;
    Q.tClose = tClose;
    // 늦을 사람: 마감 뒤 차례로 쇠창살 앞에 — 많으면 줄을 지어(먼저 온 사람이 앞줄)
    const perGate = Math.max(3, Math.floor((F.Wr - 0.8) / 0.72));
    const lateGap = Math.min(0.3, 2.6 / Math.max(1, chals.length));
    chals.forEach((c, j) => {
      const p = c.fin;
      const row = Math.floor(j / perGate);
      const inRow = Math.min(perGate, chals.length - row * perGate);
      p.idx = j;
      p.sEnd = RL - 0.9 - row * 0.95;
      p.gLane = ((j % perGate) - (inRow - 1) / 2) * 0.72;
      p.T = tClose + 0.3 + j * lateGap + rnd() * 0.4;
    });
    // '반려' 도장에 맞을 사람: 늦을 사람처럼 달리다가 도장에 맞는다(성문 앞 자리는 차지하지 않는다)
    for (const c of vics) Object.assign(c.fin, { sEnd: RL - 0.9, T: tClose + 0.8, a: 0.14 });

    // ── 아이템·방해 대본(시각 순서) ── 2026-10-17 밤 사장님 "마지막 길에 좀 더 스펙타클하게 미사일도 쏘고 물방울도 터뜨리면서
    // 순위 역전이 잘 일어나게": 방해를 늘리고(달리는 사람 × 0.75, 10 ~ 32번) 미사일 · 물방울을 더한다. 닿을 사람도 더 자주 맞는다(pickPair)
    // — 맞은 동안 뒤처졌다가 남은 길을 더 빨리 달려 제때 닿는다(sAt).
    const evs = [];
    const nEv = clamp(Math.round(Q.runners.length * 0.9 + 6), 12, 34);
    for (let i = 0; i < nEv; i++) {
      const t = go + 1.6 + ((A1 - go - 2.6) * (i + rnd() * 0.6)) / nEv;
      const r = rnd();
      const type = r < 0.15 ? 'banana' : r < 0.28 ? 'glove' : r < 0.36 ? 'bump' : r < 0.45 ? 'hammer' : r < 0.53 ? 'boost' : r < 0.77 ? 'missile' : 'bubble';
      // 짝을 못 찾으면(달리는 사람이 적거나 멀리 떨어져) 미사일 · 뿅망치 · 부스터로 바꿔 쓴다 — 긴 길에서 방해가 뜸하지 않게
      const ev = this.pickPair(Q, type, t, rnd) ?? this.pickPair(Q, 'missile', t, rnd) ?? this.pickPair(Q, 'hammer', t, rnd) ?? this.pickPair(Q, 'boost', t, rnd);
      if (ev) evs.push(ev);
    }
    Q.items = evs;
    // 아이템 상자: 지나가는 사람과 가까운 상자가 퐁(1.6초 뒤 다시 생긴다)
    for (const b of F.boxPos) b.pops = [];
    for (const c of Q.runners) {
      for (const b of F.boxPos) {
        if (Math.abs(c.fin.lane - b.lane) > 0.55) continue;
        const tc = this.crossTime(c.fin, b.s);
        if (tc == null) continue;
        if (b.pops.some((q) => Math.abs(q - tc) < 1.6)) continue;
        b.pops.push(tc);
      }
    }
    for (const b of F.boxPos) b.pops.sort((a, b2) => a - b2);
    // 역전: 1등이 바뀌는 순간(0.4m 넘게 앞설 때 — 2.2초 넘게 떨어진 것만, 여섯 번까지). 첫 역전은 카메라가 크게 비춘다(Q.flip)
    Q.flips = [];
    let leader = null;
    for (let t = go + 1.5; t < A1 && Q.flips.length < 6; t += 0.1) {
      let best = null;
      let s1 = -Infinity;
      let s2 = -Infinity;
      for (const c of Q.runners) {
        if (c.fin.vic) continue;
        const s = sAt(c.fin, t);
        if (s > s1) {
          s2 = s1;
          s1 = s;
          best = c;
        } else if (s > s2) s2 = s;
      }
      if (!best || best === leader || s1 - s2 < 0.4) continue;
      if (leader && t - (Q.flips.at(-1) ?? -9) > 2.2) Q.flips.push(t);
      leader = best;
    }
    Q.flip = Q.flips[0] ?? null;
    this.arc(winners);
    // 마감 · (심술쟁이가 나온 판) 로아가 심술쟁이를 날려 보냄 · (우승 장면) 선물 · 불꽃놀이
    Q.tLaunch = tClose + 1.2;
    if (gifts) {
      Q.tGift = Q.tLaunch + 1.5 + yieldPad; // 봇의 양보가 있으면 양보를 다 보인 뒤
      const gap = Math.min(0.12, 1.6 / Math.max(1, nW));
      g.gifts = winners.map((c, k) => ({ c, t0: Q.tGift + k * gap }));
      g.ensureGifts(winners.length);
      Q.tEnd = Q.tGift + (nW - 1) * gap + 0.75 + 0.8;
      Q.tParty = Q.tEnd - 0.4;
    } else {
      Q.tParty = Q.tLaunch + 0.9; // 로아 앞 꽃가루
      Q.tEnd = Q.tLaunch + 2.4; // 하트에 맞은 심술쟁이가 날아간 뒤 결과 도장
    }
    Q.vPerch = null;
    Q.vHand = null;
    Q.vGate = null;
    Q.vScript = villain ? this.villain(g, Q) : null;
    if (F.cloud) F.cloud.visible = false;
    for (const f of Q.flips) Q.calls.push({ at: f, text: '역전!', color: '#ffd23f', size: 0.7 });
    Q.calls.push(Q.close ? { at: tClose, text: '마감!', color: '#ff5a6e', size: 0.85 } : { at: tClose, text: '모두 도착!', color: '#7dffa8', size: 0.75 });
    if (gifts) Q.calls.push({ at: Q.tGift - 0.35, text: '로아의 선물!', color: '#ff8fb8', size: 0.7, low: true });
    // 방장이 정한 우승 선물 이름(2026-10-19 — 시작 화면 '🎁 우승 선물 정하기')
    if (gifts && g.data?.gift) Q.calls.push({ at: Q.tGift + 0.8, text: g.data.gift, color: '#ffd23f', size: 0.5, low: true, dur: 3, fit: true });
    if (Q.close) {
      Q.shake.push([tClose, 0.35]);
      Q.flash.push([tClose, 0.35]);
    }
  },

  // 늦게 닫히는 성문(2026-10-18 사장님 "랜덤으로 정해진 우승자보다 1명 더 들어오게 해서 맨 뒤 우승자와 가위바위보 대결 — 예: 우승자가
  // 3명인 게임에 창살이 늦게 닫히면서 4명이 들어오고 3등과 4등이 가위바위보"): 누가 들어오는지는 서버가 정했다(game.js applyRace duel).
  // 맨 뒤 우승자(a)가 닿으면 쇠창살이 내려오다 덜컹 걸려 버틴다('창살이 걸렸다!' · 끼이익) → 한 명 더(b)가 그 밑으로 들어온 뒤 쾅
  // → 'a vs b' · '마지막 한 자리 — 가위바위보!' 둘이 로아 앞에서 마주 보고 주먹을 쥔다(다음 판이 둘의 가위바위보)
  duelPlan(g, Q, a, b) {
    const nm = (c) => cut(String(c.name ?? '').replace(/^\[[^\]]*\]\s*/, ''), 8);
    // 시각: a 닿음 → 0.15초 창살 걸림('창살이 걸렸다!') → 1.1초 '아슬아슬! 한 명 더!' → 1.8초 b 닿음(race 의 duel) → 마감 쾅
    //   → 마감 1.2초 뒤 'a vs b' → '마지막 한 자리 — 가위바위보!'(글자가 겹치지 않게 차례로)
    const tStuck = a.fin.T + 0.15;
    const tVs = Q.tClose + 1.2;
    Q.duel = { a, b, tStuck, tVs };
    Object.assign(a.fin, { vs: b, vsAt: tVs });
    Object.assign(b.fin, { vs: a, vsAt: tVs });
    Q.calls.push({ at: tStuck, text: '창살이 걸렸다!', color: '#ff5a6e', size: 0.6, dur: 0.9 });
    Q.calls.push({ at: a.fin.T + 1.1, text: '아슬아슬! 한 명 더!', color: '#7dffa8', size: 0.62, dur: 0.9 });
    Q.calls.push({ at: tVs, text: `${nm(a)} vs ${nm(b)}`, color: '#ffd23f', size: 0.62, dur: 1.5 });
    Q.calls.push({ at: tVs + 1.5, text: '마지막 한 자리 — 가위바위보!', color: '#ff8fb8', size: 0.56, dur: 1.7 });
    Q.tEnd = Math.max(Q.tEnd, tVs + 3.4);
  },

  // 장면에 서는 우승자 가운데 양보할 봇 수
  yieldCount(winList, Y) {
    if (!Y?.size) return 0;
    const bots = new Set([...Y.values()].map((y) => y.bid));
    return winList.filter(([id]) => bots.has(id)).length;
  },

  // 봇의 양보: 봇이 로아를 보며 꾸벅 "로아님 저는 ○○○에게 양보할게요!" → 반원 바깥으로 비켜서서 박수 → 그 자리에 빛기둥이 꽂히고
  // 받은 사람이 빙글빙글 내려와 선다('양보 받았다!') → 선물은 받은 사람에게. t0: 첫 양보 시각(로아 인사 뒤).
  // 돌려주는 값: 카메라에 쓸 [{ t, c: 봇 }]
  yieldPlan(g, Q, Y, t0) {
    const list = [];
    if (!Y?.size) return list;
    const byBot = new Map([...Y.values()].map((y) => [y.bid, y]));
    const gap = yieldGap(this.yieldCount(Q.winners.map((c) => [c.id]), Y));
    for (const c of Q.winners) {
      const y = byBot.get(c.id);
      if (!y) continue;
      const t = t0 + list.length * gap;
      const p = c.fin;
      const len = Math.hypot(p.gx, p.gz - zG) || 1;
      Object.assign(p, { yieldAt: t, ax: p.gx + (p.gx / len) * 1.6, az: p.gz + ((p.gz - zG) / len) * 1.6 });
      const h = g.addChar(y.hid, y.hname, p.gx, p.gz);
      h.fin = { kind: 'win', T: -2, lane: 0, s0: RL, sEnd: RL, t0: -9, a: 0, pauses: [], pauseSum: 0, gx: p.gx, gz: p.gz, rank: p.rank, appear: t + Y_LAND };
      for (const gf of g.gifts ?? []) if (gf.c === c) gf.c = h; // 선물은 받은 사람에게
      Q.beams.push({ x: p.gx, y: 0, z: p.gz, t0: t + Y_LAND - 1.4, t1: t + Y_LAND + 0.9, r: 0.85 });
      Q.ev.push(
        {
          t,
          f: () => {
            g.sfx('chime', 0);
            g.say(c, `로아님 저는 ${y.hname}에게 양보할게요!`, 2.0);
          },
        },
        { t: t + Y_LAND - 1.35, f: () => g.sfx('zap', 0) },
        {
          t: t + Y_LAND,
          f: () => {
            g.sfx('revive', 0);
            g.stars(p.gx, 1.3, p.gz, 14);
            g.fxText('양보 받았다!', p.gx, 2.9, p.gz, '#ff8fb8', 1.0, 1.3);
          },
        },
      );
      list.push({ t, c });
    }
    if (list.length) Q.ev.push({ t: list[0].t + 1.1, f: () => g.say(g.npcOf('gonju'), '어머~ 마음씨도 착해라♥', 1.5) });
    return list;
  },

  // 양보 카메라(앞 셋): 반원 안쪽(로아 쪽) 위에서 봇의 얼굴 → 비켜서는 봇 → 빛기둥 속에서 내려오는 사람
  yieldShots(list) {
    return list.slice(0, 3).map(({ t, c }, i) => {
      const p = c.fin;
      const len = Math.hypot(p.gx, p.gz - zG) || 1;
      const dx = p.gx / len;
      const dz = (p.gz - zG) / len;
      const side = i % 2 ? -1 : 1;
      const cx = p.gx - dx * 2.2 + dz * 1.4 * side;
      const cz = p.gz - dz * 2.2 - dx * 1.4 * side;
      const next = list[i + 1];
      return { t: t - 0.1, kind: 'look', p0: [cx, 3.0, cz], p1: [cx - dx * 0.4, 2.7, cz - dz * 0.4], q0: [p.gx, 1.5, p.gz], q1: [p.gx + dx * 0.6, 1.3, p.gz + dz * 0.6], dur: next ? Math.max(1, next.t - t) : Y_DONE, fov: 56 };
    });
  },

  // 로아 앞 반원 자리(도착 순서대로 안쪽 줄부터)
  arc(winners) {
    for (let i = 0, row = 0; i < winners.length; row++) {
      const r = 2.7 + row * 1.0;
      const cnt = Math.min(winners.length - i, Math.max(3, Math.floor((r * 2.6) / 0.85)));
      const span = Math.min(2.6, ((cnt - 1) * 0.85) / r);
      for (let j = 0; j < cnt; j++, i++) {
        const a = cnt === 1 ? 0 : -span / 2 + (span * j) / (cnt - 1);
        Object.assign(winners[i].fin, { gx: Math.sin(a) * r, gz: zG + Math.cos(a) * r });
      }
    }
  },

  // 시상식(구명보트 판에서 이미 로아에게 달린 게임의 우승 장면): 우승자는 로아 앞 반원에, 늦은 사람은 닫힌 쇠창살 밖에 —
  // 로아가 선물을 하나씩 날려 주고 불꽃놀이 → '우승 N명! 축하해요'.
  // ranked: 큰 화면 끝 명단 중 달린 사람 [id, 이름, 탈락한 판, 우승 확정된 판, 순위]
  ceremony(g, d, total, ranked, winList, winIds, Y) {
    const L = d.last ?? {};
    const late = ranked
      .filter(([id, , elim, won]) => !winIds.has(id) && !won && elim === L.round)
      .sort((a, b) => a[4] - b[4])
      .slice(0, LATE_MAX);
    const nW = winList.length;
    const nL = late.length;
    const Wr = clamp(5 + (nW + Math.min(nL, 18)) * 0.18, 7, 13);
    const K = clamp(Math.round(Wr / 1.9), 3, 6);
    this.world(g, Wr, K);
    const R = (g.rv = { L: {}, final: true, ceremony: true, total, nW, shots: [], ev: [], evI: 0, calls: [], shake: [], flash: [], beams: [], runners: [], winners: [], chals: [], items: [], timeouts: [], hams: [], close: nL > 0, tClose: -10, gifts: true, tEnd: Infinity });
    const gj = g.addNpc(GONJU_LOOK, GONJU_NAME, 1.8);
    gj.x = 0;
    gj.z = zG;
    gj.ground = DAIS;
    // 우승자: 로아 앞 반원(우승이 정해진 순서 = 도착 순서대로 안쪽 줄부터)
    for (const [id, name] of winList) {
      const c = g.addChar(id, name, 0, zG + 3);
      c.fin = { kind: 'win', T: -2, lane: 0, half: Wr / 2, s0: RL, sEnd: RL, t0: -9, a: 0, pauses: [], pauseSum: 0 };
      R.winners.push(c);
    }
    R.winners.forEach((c, k) => (c.fin.rank = k));
    this.arc(R.winners);
    // 늦은 사람: 닫힌 쇠창살 밖에 줄지어(먼저 온 사람이 앞줄) — 머리를 감싸 쥐고 아까워한다
    const perGate = Math.max(3, Math.floor((Wr - 0.8) / 0.72));
    late.forEach(([id, name], j) => {
      const row = Math.floor(j / perGate);
      const inRow = Math.min(perGate, nL - row * perGate);
      const c = g.addChar(id, name, 0, zF + 2);
      c.fin = { kind: 'chal', idx: j, T: -10, sEnd: RL - 0.9 - row * 0.95, lane: 0, gLane: ((j % perGate) - (inRow - 1) / 2) * 0.72, half: Wr / 2, t0: -12, a: 0, pauses: [], pauseSum: 0 };
      R.chals.push(c);
    });
    R.runners = [...R.winners, ...R.chals];
    // 선물 · 불꽃(봇의 양보가 있으면 로아 인사 뒤 양보를 다 보이고 나서)
    const tWin = nL ? 1.6 : 0.2;
    const nY = this.yieldCount(winList, Y);
    const tY = tWin + 1.9;
    R.tGift = Math.max(nL ? 3.6 : 2.2, nY ? tY + (nY - 1) * yieldGap(nY) + Y_DONE : 0);
    const gap = Math.min(0.12, 1.6 / Math.max(1, nW));
    g.gifts = R.winners.map((c, k) => ({ c, t0: R.tGift + k * gap }));
    g.ensureGifts(nW);
    R.tEnd = R.tGift + (nW - 1) * gap + 0.75 + 0.8;
    R.tParty = R.tEnd - 0.4;
    const ys = this.yieldPlan(g, R, Y, tY);
    // 처음(늦은 사람이 있으면): 쇠창살 밖 '아깝다…' → 로아 앞 우승자들이 보일 때 '로아 앞 도착!'
    R.calls.push({ at: R.tGift - 0.35, text: '로아의 선물!', color: '#ff8fb8', size: 0.7, low: true });
    // 방장이 정한 우승 선물 이름(2026-10-19 — 시작 화면 '🎁 우승 선물 정하기')
    if (g.data?.gift) R.calls.push({ at: R.tGift + 0.8, text: g.data.gift, color: '#ffd23f', size: 0.5, low: true, dur: 3, fit: true });
    const at = (t, f) => R.ev.push({ t, f });
    if (nL) {
      at(0.3, () => {
        g.sfx('aww', 0);
        const front = R.chals.slice(0, perGate);
        const x = front.reduce((a, c) => a + c.x, 0) / front.length;
        const z = front.reduce((a, c) => a + c.z, 0) / front.length;
        g.fxText('아깝다…', x, 2.9, z, '#ff5a6e', 1.1, 1.3);
      });
    }
    at(tWin, () => g.sfx('chime', 0));
    at(tWin + 0.3, () => g.say(g.npcOf('gonju'), '여기까지 오느라 수고했어요~♥', 1.4));
    this.party(g, R, at);
    // 카메라: (늦은 사람이 있으면) 로아 옆에서 쇠창살 밖 늦은 사람들 → 로아 앞 우승자 둘레(선물) → 불꽃놀이
    const r = 6.2 + Math.min(3, nW * 0.08);
    const a1 = Math.acos(clamp((zF - 0.9 - (zG + 1)) / r, -1, 1));
    const t1 = nL ? 1.5 : 0;
    const os = g.coin();
    const orbit = { t: t1, kind: 'orbit', c: [0, 0.8, zG + 1], r, h: 3.2, a0: (a1 + 1.0) * os, a1: a1 * os, dur: R.tEnd - t1 + 0.5, ty: 1.6, fov: 56 };
    R.shots = [orbit, this.partyShot(R, g.coin()), ...this.yieldShots(ys)];
    // 양보를 보인 뒤 다시 로아 둘레(선물)
    if (ys.length) R.shots.push({ ...orbit, t: R.tGift - 0.5, a0: a1 * os * 1.3, dur: R.tEnd - R.tGift + 1 });
    if (nL) R.shots.push(this.barsShot(0, t1, g.coin()));
    R.shots.sort((a, b) => a.t - b.t);
    R.ev.sort((a, b) => a.t - b.t);
    for (const c of g.chars) if (!c.npc) this.pose(g, c, 0, R);
  },

  // s 에 닿는 때(없으면 null) — 아이템 상자 줄을 지나는 순간
  crossTime(p, s) {
    if (p.sEnd < s || p.s0 > s) return null;
    let lo = p.t0;
    let hi = p.T;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (sAt(p, mid) < s) lo = mid;
      else hi = mid;
    }
    return hi;
  },

  // 방해 한 번: 누가 누구에게(늦을 사람이 주로 당한다)
  pickPair(Q, type, t, rnd) {
    const W = Q.winners;
    const C = Q.chals;
    const st = (c) => sAt(c.fin, t);
    const free = (c, d) => !c.fin.pauses.some((q) => t + d > q.t - 0.3 && t < q.t + q.d + 0.3);
    // 미사일 · 물방울은 닿을 사람도 자주 맞는다(맞고 뒤처졌다가 따라잡는 역전) — 나머지는 늦을 사람이 주로 당한다
    const victimPool = (rnd() < (type === 'missile' || type === 'bubble' ? 0.5 : 0.78) && C.length) || !W.length ? C : W;
    const tryVictims = [...victimPool].sort(() => rnd() - 0.5);
    const near = (a, v, lo, hi) => {
      const ds = st(a) - st(v);
      return ds >= lo && ds <= hi;
    };
    const run = (c) => t > c.fin.t0 + 0.6 && t < c.fin.T - 1.2;
    // 닿을 사람이 맞아도 제때 닿을 수 있나(남은 길을 평소의 1.5배 안쪽 빠르기로). maxD: 맞을 수 있는 가장 긴 멈춤
    const okWinner = (v, d, maxD = 0.9) => {
      if (v.fin.kind !== 'win') return true;
      const p = v.fin;
      const left = p.sEnd - st(v);
      const nominal = (p.sEnd - p.s0) / (p.T - p.t0);
      return d <= maxD && p.T - (t + d) > ((maxD > 0.9 ? 0.68 : 0.6) * left) / nominal;
    };
    if (type === 'boost') {
      const a = [...W].sort(() => rnd() - 0.5).find((c) => run(c) && free(c, 1.2));
      return a ? { type, t, a } : null;
    }
    if (type === 'villain') {
      const tw = Q.towerS ?? RL * 0.5;
      const v = tryVictims.find((c) => run(c) && free(c, 1.4) && Math.abs(st(c) - tw) < 10 && okWinner(c, 1.2));
      if (!v) return null;
      const ev = { type, t, v, kind: Q.vThrow++ % 2 ? 'hammer' : 'banana' };
      const d = ev.kind === 'hammer' ? 1.2 : 1.3;
      addPause(v.fin, { t: t + 0.7, d, kind: ev.kind === 'hammer' ? 'bonk' : 'slip' });
      return ev;
    }
    if (type === 'missile' || type === 'bubble') {
      // 미사일: 뒤에서(3 ~ 22m) 쏜다 → 쾅, 하늘로 튕겨 올랐다 떨어진다 · 물방울: 가까이서(뒤 9m ~ 앞 6m) 던진다 → 갇혀 둥실 떠올랐다 퐁
      const lag = type === 'missile' ? 0.85 : 0.55;
      const d = type === 'missile' ? 1.7 : 1.9;
      // 미사일은 절반쯤 지금 1등을 노린다(1등이 맞고 뒤처지면 역전)
      let order = tryVictims;
      if (type === 'missile' && rnd() < 0.55) {
        const lead = Q.runners.filter((c) => !c.fin.vic && run(c)).sort((x, y) => st(y) - st(x))[0];
        if (lead) order = [lead, ...tryVictims.filter((c) => c !== lead)];
      }
      for (const v of order) {
        if (!run(v) || !free(v, lag + d) || !okWinner(v, d, 2.0)) continue;
        // 쏘는·던지는 사람은 누구든(닿을 사람끼리도) — 맞을 사람 뒤(미사일)나 곁(물방울)에 있으면
        const pool = [...W, ...C].filter((x) => x !== v && run(x) && free(x, 0.6));
        const a = type === 'missile' ? pool.find((x) => near(x, v, -30, -3)) : pool.find((x) => near(x, v, -9, 6));
        if (!a) continue;
        addPause(v.fin, { t: t + lag, d, kind: type === 'missile' ? 'blast' : 'bubble' });
        return { type, t, a, v, lag };
      }
      return null;
    }
    for (const v of tryVictims) {
      if (!run(v)) continue;
      const d = type === 'banana' ? 1.3 : type === 'glove' ? 1.1 : type === 'hammer' ? 1.2 : 0.65;
      const lag = type === 'banana' ? 0.75 : type === 'glove' ? 0.15 : type === 'hammer' ? 0.45 : 0;
      if (!free(v, lag + d) || !okWinner(v, d)) continue;
      const pool = (v.fin.kind === 'win' ? C : W.length ? W : C).filter((a) => a !== v && run(a) && free(a, 0.6));
      let a = null;
      if (type === 'banana') a = pool.find((x) => near(x, v, 2, 9));
      else if (type === 'glove') a = pool.find((x) => near(x, v, -2.2, 2.2) && Math.abs(x.fin.lane - v.fin.lane) < 3);
      else if (type === 'hammer') a = pool.find((x) => near(x, v, -12, 0));
      else a = pool.find((x) => near(x, v, -1.4, 1.4) && Math.abs(x.fin.lane - v.fin.lane) < 1.8);
      if (!a) continue;
      const side = v.fin.lane >= a.fin.lane ? 1 : -1;
      addPause(v.fin, { t: t + lag, d, kind: type === 'banana' ? 'slip' : type === 'glove' ? 'punch' : type === 'hammer' ? 'bonk' : 'trip', side: type === 'glove' ? side : 0 });
      return { type, t, a, v, lag };
    }
    return null;
  },

  // 심술쟁이 자리(판마다 무작위 — 2026-10-17 사장님 "심술쟁이도 너무 똑같다"): 길가 망루 · 망루 건너편 구름 위
  // ('로아까지 반!' 아치 위도 있었는데 아치를 빼서 없앴다 — 2026-10-18)
  perch(g, Q) {
    const F = g.FN;
    const kind = g.pick(['tower', 'cloud']);
    let spot;
    let side;
    if (kind === 'cloud') {
      const sv = RL * 0.5 + 3;
      side = -1;
      spot = [xc(sv) - (F.half + 3.2), 6.3, zOf(sv)];
    } else {
      side = 1;
      spot = [...F.tower];
    }
    if (F.cloud) {
      F.cloud.visible = kind === 'cloud';
      F.cloud.position.set(spot[0], spot[1] - 0.55, spot[2]);
    }
    Q.vPerch = { kind, spot, side };
    Q.vHand = [spot[0], spot[1] + 1.6, spot[2]];
  },

  // 심술쟁이 대본(달리는 도중 '반려' 도장을 찍은 구명보트 판): 마감 직전 하늘에서 성문 옆(왼쪽·오른쪽 무작위)으로 떨어져
  //   비웃다가 로아 하트에 맞아 날아간다
  villain(g, Q) {
    const F = g.FN;
    const gm = (k) => mood(k, () => g.roll());
    const gs = g.coin();
    const gate = [gs * (F.half + 1.6), 0, zF + 1.8];
    Q.vGate = gate;
    const S = [];
    S.push({ t0: Q.tClose - 1.2, t1: Q.tClose - 0.4, kind: 'jump', from: [gate[0] + 3 * gs, 18, gate[2] + 5], to: gate, h: 0, pose: 'flail', lin: true });
    S.push({ t0: Q.tClose - 0.4, kind: 'stand', x: gate[0], z: gate[2], ry: -0.4 * gs, pose: gm('gloat') });
    S.push({ t0: Q.tLaunch + 0.45, t1: Q.tLaunch + 2.4, kind: 'fly', from: [gate[0], 0.4, gate[2]], v: [5 * gs, 12, 3], spin: 9 * g.coin() });
    return S;
  },

  // 소리·글자·알갱이(at: 장면 이벤트 등록) — 출발 앞 3초부터 마감·하트까지, 우승 장면이면 선물·불꽃까지
  events(g, Q, at) {
    const F = g.FN;
    const go = Q.go;
    const gj = () => g.npcOf('gonju');
    const v = () => g.npcOf('villain');
    if (Q.vGate) at(Q.tClose - 0.4, () => g.sfx('thud', 0));
    at(go, () => {
      g.sfx('gun', 0);
      g.sfx('go', 0);
      g.onMoment?.({ kind: 'go' });
      for (const c of Q.runners) g.dust(c.x, c.z);
    });
    at(go + 0.15, () => g.sfx('rush', 0));
    // 아이템 상자 퐁
    F.boxPos.forEach((b) => {
      for (const t of b.pops) {
        at(t, () => {
          if (g.near(b.x, b.z, 22)) g.sfx('item', 60);
          g.stars(b.x, 1.1, b.z, 6);
        });
      }
    });
    let shown = 0;
    const say = (c, text, color, k = 0.8) => {
      if (shown++ < 10 || g.near(c.x, c.z, 16)) g.fxText(text, c.x, 2.4, c.z, color, k, 1.0);
    };
    for (const ev of Q.items) {
      const { t, a, v: vic } = ev;
      if (ev.type === 'banana') {
        at(t, () => {
          g.sfx('whoosh', 60);
          say(a, '바나나 받아라!', '#ffd23f', 0.7);
        });
        at(t + ev.lag, () => {
          g.sfx('slip', 0);
          g.stars(vic.x, 1, vic.z, 6);
          say(vic, '미끄덩!', '#ffffff', 0.9);
        });
      } else if (ev.type === 'glove') {
        at(t, () => say(a, '펀치!', '#ff5a6e', 0.85));
        at(t + ev.lag, () => {
          g.sfx('punch', 0);
          g.stars(vic.x, 1.2, vic.z, 8);
          say(vic, '퍽!', '#ffffff', 1);
          Q.shake.push([g.tau, 0.12]);
        });
      } else if (ev.type === 'hammer') {
        at(t, () => say(a, '뿅망치!', '#ffd23f', 0.75));
        at(t + ev.lag, () => {
          g.sfx('squeak', 0);
          g.stars(vic.x, 1.8, vic.z, 10);
          say(vic, '뿅!', '#ffffff', 1);
        });
      } else if (ev.type === 'bump') {
        at(t, () => {
          g.sfx('bump', 0);
          g.stars(vic.x, 1, vic.z, 5);
          say(vic, '꽈당!', '#ffffff', 0.85);
        });
      } else if (ev.type === 'boost') {
        at(t, () => {
          g.sfx('boost', 0);
          say(a, '부스터!', '#7df9ff', 0.85);
        });
        for (let k = 0; k < 10; k++) at(t + k * 0.1, () => g.emit(a.x, 0.5, a.z + 0.4, (Math.random() - 0.5) * 0.6, 1.4, 2, 0.14, Math.random() < 0.5 ? 0xffb347 : 0xff5a3c, 0.45, 0.2));
      } else if (ev.type === 'missile') {
        // 미사일: 발사 → 쾅(불꽃 · 충격파 · 흔들림 · 번쩍)
        at(t, () => {
          g.sfx('launch', 0);
          say(a, '미사일 발사!', '#ff8a3c', 0.85);
        });
        at(t + ev.lag, () => {
          g.sfx('boom', 0);
          g.shockwave(vic.x, vic.z, 1.8, 34);
          g.stars(vic.x, 1.4, vic.z, 12);
          for (let k = 0; k < 18; k++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 2 + Math.random() * 3.5;
            g.emit(vic.x, 0.9, vic.z, Math.cos(ang) * sp, 2 + Math.random() * 4, Math.sin(ang) * sp, 0.22, k % 3 ? 0xff8a3c : 0xffe066, 0.55, 0.8);
          }
          say(vic, '쾅!', '#ff5a3c', 1.25);
          Q.shake.push([g.tau, 0.28]);
          Q.flash?.push([g.tau, 0.18]);
        });
      } else if (ev.type === 'bubble') {
        // 물방울: 던지기 → 갇힘(둥실) → 퐁(물보라)
        at(t, () => {
          g.sfx('whoosh', 60);
          say(a, '물방울 받아라!', '#7df9ff', 0.8);
        });
        at(t + ev.lag, () => {
          g.sfx('pop2', 0);
          say(vic, '갇혔다!', '#bff3ff', 0.9);
        });
        at(t + ev.lag + 1.55, () => {
          g.sfx('splash', 0);
          for (let k = 0; k < 20; k++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 1.5 + Math.random() * 2.5;
            g.emit(vic.x, vic.y + 0.8, vic.z, Math.cos(ang) * sp, 1 + Math.random() * 3, Math.sin(ang) * sp, 0.14, k % 2 ? 0x8fe3ff : 0xffffff, 0.6, 1.2);
          }
          say(vic, '퐁!', '#ffffff', 1.1);
        });
      } else if (ev.type === 'villain') {
        at(t, () => {
          g.sfx('whoosh', 0);
          g.say(v(), ev.kind === 'hammer' ? '뿅망치 맛 좀 봐라!' : '바나나 받아라!', 1.2);
        });
        at(t + 0.7, () => {
          g.sfx(ev.kind === 'hammer' ? 'squeak' : 'slip', 0);
          g.stars(vic.x, 1.4, vic.z, 10);
          say(vic, ev.kind === 'hammer' ? '뿅!' : '미끄덩!', '#ffffff', 1);
          Q.shake.push([g.tau, 0.15]);
        });
      }
    }
    // 도착: 1등! 2등! … · 띵
    for (const c of Q.winners) {
      const p = c.fin;
      at(p.T, () => {
        g.sfx('ding', 50);
        if (p.rank < 3) g.fxText(`${p.rank + 1}등!`, c.x, 2.8, c.z, '#ffd23f', 1.1, 1.2);
        else if (p.rank < 12 || g.near(c.x, c.z, 12)) g.fxText('도착!', c.x, 2.5, c.z, '#7dffa8', 0.7, 0.9);
        g.stars(c.x, 1.6, c.z, 6);
      });
    }
    for (const f of Q.flips ?? (Q.flip ? [Q.flip] : [])) at(f, () => g.sfx('celebrate', 0));
    // 늦게 닫히는 성문: 창살이 걸려 끼이익 → 한 명 더 쏙 → (마감 쾅) → 마주 보기
    if (Q.duel) {
      const { b, tStuck, tVs } = Q.duel;
      at(tStuck, () => {
        g.sfx('creak', 0);
        g.sfx('alarm', 0);
      });
      at(b.fin.T - 0.1, () => {
        g.sfx('whoosh', 0);
        g.stars(b.x, 1.2, b.z, 10);
      });
      at(tVs, () => g.sfx('boss', 0));
      at(tVs + 0.4, () => g.fxText('VS', (Q.duel.a.x + b.x) / 2, 2.9, (Q.duel.a.z + b.z) / 2, '#ffd23f', 1.5, 1.6));
    }
    if (Q.close) {
      // 마감: 쇠창살 쾅 → 늦게 온 사람은 부딪혀 벌러덩
      at(Q.tClose, () => {
        g.sfx('gate', 0);
        g.sfx('slam', 0);
        g.shockwave(0, zF + 0.4, 1.4, 30);
      });
      if (Q.vOn) at(Q.tClose + 0.35, () => g.say(v(), '크하하! 마감이다~', 1.5));
      let k = 0;
      for (const c of Q.chals) {
        const near = k++ < 8;
        at(c.fin.T, () => {
          g.sfx('bump', 70);
          g.stars(c.x, 1.6, c.z, 6);
          if (near || g.near(c.x, c.z, 14)) g.fxText('아깝다!', c.x, 2.6, c.z, '#ff5a6e', 0.85, 1.1);
        });
      }
      at(Q.tClose + 0.6, () => g.sfx('aww', 0));
    } else at(Q.tClose, () => g.sfx('celebrate', 0));
    // 로아가 하트로 심술쟁이를 날려 보낸다(심술쟁이가 나온 판) · 없으면 로아가 반긴다
    if (Q.vOn && Q.vGate) {
      at(Q.tLaunch, () => {
        g.say(gj(), '방해꾼은 저리 가요!', 1.4);
        g.sfx('zap', 0);
      });
      at(Q.tLaunch + 0.1, () => {
        const [x, , z] = Q.vGate;
        for (let k = 0; k < 22; k++) {
          const u = k / 22;
          g.emit(lerp(0, x, u), DAIS + 3 + Math.sin(Math.PI * u) * 2, lerp(zG, z, u), (x / 0.4) * 0.01, 0.4, ((z - zG) / 0.4) * 0.01, 0.14, k % 2 ? 0xff6fa8 : 0xffffff, 0.45, 0.05);
        }
        g.fxText('♥', x, 3, z, '#ff6f91', 2, 0.9);
      });
      at(Q.tLaunch + 0.45, () => {
        g.sfx('boing', 0);
        g.say(v(), line('lose', 0), 1.4);
        g.stars(Q.vGate[0], 2, Q.vGate[2], 14);
      });
      at(Q.tLaunch + 2.1, () => g.sfx('twinkle', 0));
    } else at(Q.tLaunch - 0.3, () => g.say(gj(), '어서 와요~♥', 1.4));
    if (Q.gifts) this.party(g, Q, at);
    else {
      // 구명보트 판: 로아 앞에 닿은 사람들 위로 꽃가루
      at(Q.tParty, () => {
        g.sfx('celebrate', 0);
        g.confetti(0, 8, zG + 3.5, 5, 60);
      });
    }
  },

  // 로아의 선물(한 사람씩 날아가 머리 위에) · 불꽃놀이 · 꽃가루 · 끝(우승 장면)
  party(g, Q, at) {
    const gj = () => g.npcOf('gonju');
    at(Q.tGift - 0.35, () => {
      g.sfx('gift', 0);
      g.say(gj(), '선물이에요!', 1.6);
      g.stars(0, DAIS + 3.4, zG, 18);
    });
    g.gifts.forEach((gf, k) =>
      at(gf.t0 + 0.75, () => {
        g.sfx('pop', 40);
        g.stars(gf.c.x, 2.2, gf.c.z, 4);
        if (k === g.gifts.length - 1) g.sfx('celebrate', 0);
      }),
    );
    g.fireworks(at, Q.tParty, 3.2, 0, zG - 4, 9, 9, 0, 8, 13);
    at(Q.tParty + 0.2, () => g.confetti(0, 9, zG + 2, 7, 60));
    at(Q.tParty + 1.4, () => g.confetti(0, 9, zG + 2, 7, 50));
    at(Q.tEnd, () => {
      g.sfx('win', 0);
      g.onMoment?.({ kind: 'end' });
    });
  },

  // 불꽃놀이 카메라(우승 장면의 마지막 — 이 화면에서 멈춘다): 선물을 들고 돌아선 우승자들(앞) · 로아 · 성(뒤)을 한 화면에(side: 왼쪽/오른쪽).
  // 2026-10-18 사장님 "우승자가 정해지고 보이는 화면이 너무 확대되어서 우승자는 안 보이고 로아만 보인다" — 전에는 성문 안쪽 높은 데서
  // 로아·성을 올려다봐서 바로 앞의 우승자들이 화면 아래로 잘렸다.
  //   우승자가 한 줄이면 성문 바로 안쪽 낮은 데서 넓게(우승자 온몸 · 뒤에 로아 · 성 — 단체 사진처럼).
  //   두 줄부터는 성문 너머 높은 데서 쇠창살 위로 넘겨 내려다본다(줄마다 더 높이 · 넓게 — 맨 바깥 줄까지 다 들어오게).
  partyShot(Q, side = 1) {
    const rows = arcRows(Q.nW);
    if (rows <= 1) return { t: Q.tParty, kind: 'look', p0: [1.6 * side, 2.3, zF - 0.9], p1: [1.0 * side, 2.4, zF - 1.0], q0: [0, 2.5, zG - 1], q1: [0, 2.6, zG - 1.2], dur: 4.5, fov: 72, k: 3 };
    const h = 7.5 + (rows - 2) * 1.2;
    return { t: Q.tParty, kind: 'look', p0: [2 * side, h, zF + 1.5], p1: [1.4 * side, h + 0.3, zF + 1.3], q0: [0, 1.4, zG + 1.6], q1: [0, 1.6, zG + 1.4], dur: 4.5, fov: 64 + Math.min(8, (rows - 2) * 3), k: 3 };
  },

  // 카메라: (우승 장면) 로아에서 출발선까지 길 훑기 → 곧바로 출발 · 달리는 동안 뒤·앞·옆·위·한 사람 따라가기(속도선) + 방해 순간 바짝
  //   (구명보트 판은 섬 해변에 내려앉는 장면 뒤 Q.fillFrom 부터 — '반려' 도장·부활 동안(Q.busy)은 그쪽 카메라에 맡긴다)
  //   → 결승: 로아 뒤에서 달려오는 사람들 → 마감(옆에서) → 하트에 날아가는 심술쟁이
  //   → (우승 장면) 선물(로아 둘레) → 불꽃놀이 · (구명보트 판) 로아 앞에 닿은 사람들 둘레
  shots(g, Q) {
    const S = [];
    const go = Q.go;
    const A1 = Q.A1;
    // 길 훑기: 로아 위에서 출발선까지, 또는 출발선에서 로아까지(판마다 무작위)
    const ps = [];
    const qs = [];
    if (g.roll() < 0.5) {
      for (let s = -4; s <= RL + 6; s += 6) {
        ps.push([xc(s), 7.5, zOf(s)]);
        qs.push([xc(s + 10), 1.2, zOf(s + 10)]);
      }
    } else {
      for (let s = RL + 6; s >= -4; s -= 6) {
        ps.push([xc(s), 7.5, zOf(s)]);
        qs.push([xc(s - 10), 1.2, zOf(s - 10)]);
      }
    }
    // 길 훑기(우승 장면만 — 3·2·1 없이 훑기가 끝나면 곧바로 출발)
    if (Q.intro) S.push({ t: go - INTRO, kind: 'path', P: poly(ps), qs, dur: INTRO, fov: 54, k: 8 });
    // 달리는 동안: 앞쪽 무리
    const pack = (tau) => {
      if (Q._pk?.t === tau) return Q._pk;
      const list = Q.runners.map((c) => [sAt(c.fin, tau), c]).sort((a, b) => b[0] - a[0]);
      const k = Math.max(1, Math.round(list.length * 0.3));
      let s = 0;
      let x = 0;
      for (let i = 0; i < k; i++) {
        s += list[i][0];
        x += list[i][1].x - xc(list[i][0]);
      }
      s /= k;
      Q._pk = { t: tau, s, lane: x / k, lead: list[0][1] };
      return Q._pk;
    };
    // 돌림 장면: 판마다 무작위 순서·자리·높이(같은 장면을 잇달아 쓰지 않는다)
    const kinds = ['chase', 'front', 'hero', 'side', 'crane', 'low', 'top', 'tele', 'circle', 'chase', 'hero'];
    const fnShot = (t, kind, heroC, o = {}) => ({
      t,
      kind: 'fn',
      speed: kind !== 'crane' && kind !== 'top',
      k: kind === 'hero' ? 5 : 3.5,
      fn: (tau, pos, tgt) => {
        const P = pack(tau);
        const s = Math.min(P.s, RL - 2);
        const x = xc(s) + P.lane * 0.6;
        const sd = o.side ?? 1;
        const hk = o.hk ?? 1;
        const dk = o.dk ?? 1;
        const u = tau - t;
        if (kind === 'front') {
          const sf = Math.min(s + 9 * dk, RL + 3);
          pos.set(xc(sf) + 1.4 * sd, 1.9 * hk, zOf(sf));
          tgt.set(x, 1.1, zOf(s - 1));
          return 58;
        }
        if (kind === 'side') {
          pos.set(x + sd * (g.FN.half + 3.2), 3.4 * hk, zOf(s) + 1);
          tgt.set(x, 1, zOf(s + 1.5));
          return 54;
        }
        if (kind === 'crane') {
          pos.set(x * 0.7 + sd * 2, 15 * hk, zOf(s) + 7 * dk);
          tgt.set(x, 0, zOf(s + 3.5));
          return 50;
        }
        if (kind === 'low') {
          // 땅바닥에 붙어 뒤에서 올려다보기
          const sb = s - 5 * dk;
          pos.set(xc(sb) + P.lane * 0.6 + sd * 1.6, 0.45, zOf(sb));
          tgt.set(x, 1.7, zOf(s + 3));
          return 64;
        }
        if (kind === 'top') {
          // 바로 위에서 내려다보며 천천히 돈다
          const a = (o.a0 ?? 0) + u * 0.5 * sd;
          pos.set(x + Math.sin(a) * 2.5, 20 * hk, zOf(s) + 1.5 + Math.cos(a) * 2.5);
          tgt.set(x, 0, zOf(s + 1));
          return 48;
        }
        if (kind === 'tele') {
          // 멀리 앞에서 망원으로
          const sf = Math.min(s + 24 * dk, RL - 1);
          pos.set(xc(sf) + sd * 2, 2.8 * hk, zOf(sf));
          tgt.set(x, 1.1, zOf(s - 1));
          return 24;
        }
        if (kind === 'circle') {
          // 무리 둘레를 빙 돌기(야자수 안쪽)
          const a = (o.a0 ?? 0) + u * 0.6 * sd;
          const r = 6 * dk;
          pos.set(x + Math.sin(a) * r, 3.6 * hk, zOf(s) + Math.cos(a) * r);
          tgt.set(x, 0.9, zOf(s));
          return 52;
        }
        if (kind === 'hero' && heroC) {
          pos.set(heroC.x + 2.1 * sd, 2.7 * hk, heroC.z + 4.3 * dk);
          tgt.set(heroC.x, 1.1, heroC.z - 2.4);
          g.hero = heroC;
          return 52;
        }
        const sb = s - 9 * dk;
        pos.set(xc(sb) + Math.sin(tau * 0.6) * 1.2 * sd + (o.off ?? 0), 5.4 * hk, zOf(sb));
        tgt.set(x, 0.6, zOf(s + 4.5));
        return 55;
      },
    });
    const prm = () => ({ side: g.coin(), hk: 0.85 + g.roll() * 0.35, dk: 0.85 + g.roll() * 0.3, a0: (g.roll() - 0.5) * 1.6, off: (g.roll() - 0.5) * 3 });
    // 방해 순간(크게 비출 것 몇 개): 미사일 · 물방울 · 펀치 · 바나나 · 뿅망치 — 2.2초 넘게 떨어진 것만
    const big = [];
    for (const ev of Q.items) {
      if (!['villain', 'glove', 'banana', 'hammer', 'missile', 'bubble'].includes(ev.type)) continue;
      const hit = ev.t + (ev.type === 'villain' ? 0.7 : ev.lag);
      if (hit > A1 - 2.2 || big.some((b) => Math.abs(b.hit - hit) < 2.2)) continue;
      big.push({ ev, hit });
      if (big.length >= 5) break;
    }
    big.sort((a, b) => a.hit - b.hit);
    let t = Q.fillFrom ?? go;
    let hi = 0;
    let prevKind = null;
    // 한 사람 따라가기: 이름 있는 사람 중 무작위(많은 사람이 자기 캐릭터를 볼 수 있게)
    const heroes = Q.runners.filter((c) => c.name && !c.fin.vic).sort(() => g.roll() - 0.5);
    // 스테이지가 따로 비추는 구간(구명보트 판: '반려' 도장 · 수호천사 부활)은 돌림 장면을 넣지 않는다
    const busy = Q.busy ?? [];
    const inBusy = (a, b) => busy.some(([u, v]) => a < v && b > u);
    const fillRun = (a, b) => {
      for (let x = a; b - x > 0.05; ) {
        let len = 1.4 + g.roll() * 1.0;
        if (b - (x + len) < 1.1) len = b - x;
        let kind = g.pick(kinds);
        if (kind === prevKind) kind = g.pick(kinds.filter((k) => k !== prevKind));
        prevKind = kind;
        S.push(fnShot(x, kind, kind === 'hero' ? heroes[hi++ % Math.max(1, heroes.length)] : null, prm()));
        x += len;
      }
    };
    const fill = (a, b) => {
      let x = a;
      for (const [u, v] of [...busy].sort((p, q) => p[0] - q[0])) {
        if (v <= x || u >= b) continue;
        if (u - x >= 1) fillRun(x, u);
        x = Math.max(x, v);
      }
      if (b - x >= 1) fillRun(x, b);
    };
    for (const b of big) {
      const from = b.hit - 0.9;
      if (from < t + 0.6 || inBusy(from, b.hit + 1)) continue;
      fill(t, from);
      const vic = b.ev.v;
      const bs = g.coin();
      S.push({
        t: from,
        kind: 'fn',
        k: 7,
        fn: (tau, pos, tgt) => {
          pos.set(vic.x + 3.2 * bs, 2.2, vic.z + 4.6);
          tgt.set(vic.x, 0.9, vic.z - 0.6);
          return 50;
        },
      });
      t = b.hit + 1.0;
    }
    if (Q.flip && Q.flip > t + 0.6 && Q.flip < A1 - 2 && !inBusy(Q.flip - 0.4, Q.flip + 1.4)) {
      fill(t, Q.flip - 0.4);
      S.push(fnShot(Q.flip - 0.4, 'front', null, prm()));
      t = Q.flip + 1.4;
    }
    fill(t, A1 - 1.6);
    // 결승: 로아 등 뒤에서 달려오는 사람들(로아·성문·길) 또는 성문 안쪽 옆에서 낮게(들어오는 사람들을 옆에서) — 무작위
    const ks = g.coin();
    if (g.roll() < 0.5) S.push({ t: A1 - 1.6, kind: 'look', p0: [3.2 * ks, 4.8, zG - 4.5], p1: [2.2 * ks, 4.2, zG - 3.5], q0: [0, 1.4, zF + 7], q1: [0, 1.2, zF + 3], dur: Q.tClose - A1 + 1.4, fov: 52, k: 6 });
    else S.push({ t: A1 - 1.6, kind: 'look', p0: [ks * (g.FN.half + 3.5), 1.7, zF - 2.2], p1: [ks * (g.FN.half + 2.9), 1.9, zF - 2.6], q0: [0, 1.4, zF + 8], q1: [-ks * 1.5, 1.2, zF - 1], dur: Q.tClose - A1 + 1.4, fov: 56, k: 6 });
    // 마감: 로아 쪽 성문 뒤 위에서 — 쇠창살 너머로 늦게 온 사람들 얼굴
    const cs = g.coin();
    if (Q.close) S.push({ t: Q.tClose - 0.35, kind: 'look', p0: [3 * cs, 6.2, zF - 7], p1: [2 * cs, 5.4, zF - 6], q0: [0, 1.4, zF + 3], q1: [0, 1.2, zF + 2], dur: 1.6, fov: 54 });
    // 하트에 맞아 날아가는 심술쟁이(나온 판만 — 성문 어느 쪽이든 안쪽에서)
    if (Q.vGate) {
      const [vx, , vz] = Q.vGate;
      const gs = Math.sign(vx) || 1;
      S.push({ t: Q.tLaunch - 0.2, kind: 'look', p0: [vx - 7 * gs, 2.6, vz + 7], p1: [vx - 6 * gs, 4, vz + 6], q0: [vx * 0.5, 2.2, (vz + zG) / 2], q1: [vx + 2 * gs, 6, vz - 1], dur: 1.6, fov: 56 });
    }
    // 로아 둘레: 성문 안쪽(로아 쪽)에서 로아와 닿은 사람들 둘레를 돈다 — 쇠창살에 가리지 않게 성문 앞 0.9m 까지만(왼쪽·오른쪽 무작위)
    const r = 6.2 + Math.min(3, Q.nW * 0.08);
    const a1 = Math.acos(clamp((zF - 0.9 - (zG + 1)) / r, -1, 1));
    const os = g.coin();
    if (Q.gifts) {
      S.push({ t: Q.tGift - 0.5, kind: 'orbit', c: [0, 0.8, zG + 1], r, h: 3.2, a0: (a1 + 0.8) * os, a1: a1 * os, dur: Q.tEnd - Q.tGift + 0.5, ty: 1.6, fov: 56 });
      S.push(this.partyShot(Q, g.coin()));
    } else S.push(this.gateShot(Q.vGate ? Q.tLaunch + 1.4 : Q.tLaunch - 0.2, 6, g.coin()));
    return S;
  },

  // 성문 안쪽 위에서 로아 쪽: 로아를 보며 환호하는 닿은 사람들 · 로아 · 성(구명보트 판 끝). side: 움직이는 방향
  gateShot(t, dur, side = 1) {
    return { t, kind: 'look', p0: [3.0 * side, 5.0, zF - 0.9], p1: [-3.0 * side, 5.3, zF - 1.3], q0: [0, 2.0, zG + 1.5], q1: [0, 2.2, zG + 1.2], dur, fov: 60, k: 6 };
  },

  // 로아 옆에서 성문 쪽: 쇠창살 밖에서 아까워하는 늦은 사람들(시상식 처음). side: 움직이는 방향
  barsShot(t, dur, side = 1) {
    return { t, kind: 'look', p0: [-2.2 * side, 3.4, zG + 1.4], p1: [2.2 * side, 3.6, zG + 1.8], q0: [0, 1.3, zF + 1.5], q1: [0, 1.3, zF + 1], dur, fov: 62, k: 6 };
  },

  // 자세(장면 시각만으로 정한다 — 다시 그리기에도 어긋나지 않게). Q: 달리기 상태(우승 장면은 g.rv, 구명보트 판은 g.rv.fin)
  pose(g, c, tau, Q = g.rv) {
    const p = c.fin;
    c.vis = true;
    c.rx = 0;
    c.rz = 0;
    c.s = 1;
    c.y = 0;
    c.ground = 0;
    if (!p) return;
    if (p.kind === 'spec') {
      // 길가 응원: 폴짝폴짝 손 흔들기(사람마다 다르게)
      g.standPose(c);
      const w = Math.sin(tau * (5 + (c.i % 4)) + c.seed);
      if (c.i % 3 === 0) g.cheerPose(c, tau);
      else {
        c.sR = 2.4 + 0.4 * w;
        c.sL = c.i % 3 === 1 ? -0.3 : -2.4 - 0.4 * w;
      }
      c.y = Math.max(0, Math.sin(tau * 6 + c.seed)) * 0.25;
      return;
    }
    // 양보받은 사람: 양보 때까지 숨어 있다가 빛기둥 속에서 빙글빙글 내려와 선다(그 뒤로는 우승자 자세 — 선물도 받는다)
    if (p.appear != null && tau < p.appear) {
      const u = (tau - (p.appear - 1.25)) / 1.25;
      if (u < 0) {
        c.vis = false;
        return;
      }
      c.x = p.gx;
      c.z = p.gz;
      c.y = 9 * (1 - ease(u));
      c.ry = u * Math.PI * 4;
      g.standPose(c);
      c.sL = -2.4;
      c.sR = 2.4;
      c.lL = -0.3;
      c.lR = 0.2;
      return;
    }
    // 양보하는 봇: 로아를 보며 꾸벅 한마디 → 반원 바깥으로 비켜서서 받은 사람에게 박수
    if (p.yieldAt != null && tau >= p.yieldAt) {
      const t = tau - p.yieldAt;
      if (t < Y_STEP) {
        c.x = p.gx;
        c.z = p.gz;
        c.ry = Math.atan2(-p.gx, zG - p.gz);
        g.standPose(c);
        c.rx = 0.22 * Math.min(1, t / 0.3);
        c.sR = 2.3;
        return;
      }
      const u = Math.min(1, (t - Y_STEP) / 0.7);
      c.x = lerp(p.gx, p.ax, ease(u));
      c.z = lerp(p.gz, p.az, ease(u));
      if (u < 1) {
        c.ry = Math.atan2(p.ax - p.gx, p.az - p.gz);
        c.walk = tau * 14;
        g.walkPose(c, 1);
        return;
      }
      c.ry = Math.atan2(p.gx - p.ax, p.gz - p.az);
      g.cheerPose(c, tau);
      c.y = Math.max(0, Math.sin(tau * 5 + c.seed)) * 0.2;
      return;
    }
    // 출발 전: 출발선 뒤(3·2·1 동안 출발 자세)
    if (tau < p.t0) {
      c.x = xc(0) + p.lane;
      c.z = zOf(p.s0);
      c.ry = Math.PI;
      g.standPose(c);
      if (tau > (Q.go ?? GOF) - 3) g.readyPose(c, tau);
      return;
    }
    // 닿은 사람: 결승선을 지나 로아 앞 반원 자리로 → 로아를 보며 환호 → (우승 장면) 선물을 받으면 돌아서서 번쩍
    if (p.kind === 'win' && tau >= p.T) {
      const fx = xc(RL) + p.lane * 0.5;
      const u = clamp((tau - p.T) / 1.1, 0, 1);
      const gift = Q.gifts ? g.gifts?.find((q) => q.c === c) : null;
      if (u < 1) {
        c.x = lerp(fx, p.gx, ease(u));
        c.z = lerp(zF, p.gz, ease(u));
        c.ry = Math.atan2(p.gx - fx, p.gz - zF);
        c.walk = tau * 14;
        g.walkPose(c, 1);
        return;
      }
      c.x = p.gx;
      c.z = p.gz;
      // 마지막 한 자리 가위바위보(늦게 닫힌 성문): 둘이 마주 보고 주먹을 쥔다
      if (p.vs && tau >= p.vsAt) {
        g.standPose(c);
        c.ry = Math.atan2(p.vs.x - c.x, p.vs.z - c.z);
        c.sR = 1.5 + 0.25 * Math.sin(tau * 8 + c.seed);
        c.sL = -0.5;
        c.y = Math.abs(Math.sin(tau * 6 + c.seed)) * 0.12;
        return;
      }
      g.cheerPose(c, tau);
      const got = gift ? tau - (gift.t0 + 0.75) : -1;
      if (got < 0) {
        c.ry = Math.atan2(-p.gx, zG - p.gz) + Math.sin(tau * 0.8 + c.seed) * 0.15;
        c.y = Math.max(0, Math.sin(tau * 5 + c.seed)) * 0.25;
      } else {
        c.ry = Math.atan2(-p.gx, zG - p.gz) + Math.PI * smooth(got / 0.35);
        c.sL = -2.75;
        c.sR = 2.75;
        c.y = Math.max(0, Math.sin(tau * 5 + c.seed)) * 0.45;
      }
      return;
    }
    // 늦은 사람: 마감 뒤 쇠창살에 부딪혀 벌러덩 → 일어나 머리를 감싸 쥐고 아까워한다
    if (p.kind === 'chal' && tau >= p.T) {
      const t = tau - p.T;
      const s = p.sEnd;
      c.x = xc(s) + (p.gLane ?? p.lane);
      c.ry = Math.PI;
      if (t < 0.35) {
        c.z = lerp(zOf(s), zOf(s) + 1.3, ease(t / 0.35));
        c.y = Math.sin((Math.PI * t) / 0.35) * 0.5;
        c.rx = -1.2 * (t / 0.35);
        g.flail(c, tau);
        return;
      }
      c.z = zOf(s) + 1.3;
      if (t < 1.15) {
        c.rx = -1.45;
        c.y = -0.42;
        g.standPose(c);
        c.lL = Math.sin(tau * 14) * 0.4;
        c.lR = -c.lL;
        return;
      }
      if (t < 1.5) {
        c.rx = -1.45 * (1 - (t - 1.15) / 0.35);
        c.y = -0.42 * (1 - (t - 1.15) / 0.35);
        g.standPose(c);
        return;
      }
      // 아깝다…
      g.standPose(c);
      c.aL = -2.5;
      c.aR = -2.5;
      c.sL = -0.55;
      c.sR = 0.55;
      c.ry = Math.PI + Math.sin(tau * 5 + c.seed) * 0.35;
      c.rx = 0.15;
      return;
    }
    // 달리는 중(넘어진 동안은 그 자리에서) — 해변에서 길 입구로 모여들 때는 움직이는 쪽을 본다
    const [x, z, s] = posAt(c, tau);
    c.x = x;
    c.z = z;
    if (p.bx != null && s < 0) {
      const [x2, z2] = posAt(c, tau + 0.05);
      c.ry = Math.hypot(x2 - x, z2 - z) > 1e-4 ? Math.atan2(x2 - x, z2 - z) : headOf(0);
    } else c.ry = headOf(s);
    const q = pauseAt(p, tau);
    if (q) {
      const u = (tau - q.t) / q.d;
      g.standPose(c);
      if (q.kind === 'slip') {
        // 미끄덩: 빙글 돌며 뒤로 벌러덩 → 일어난다
        c.ry += u < 0.35 ? (u / 0.35) * Math.PI * 2.4 : Math.PI * 2.4;
        const lie = u < 0.35 ? u / 0.35 : u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
        c.rx = -1.45 * lie;
        c.y = u < 0.35 ? Math.sin((Math.PI * u) / 0.35) * 0.6 : -0.42 * lie;
        c.aL = -2.4 * lie;
        c.aR = -2.4 * lie;
        c.lL = 0.6 * lie;
        c.lR = 0.3 * lie;
      } else if (q.kind === 'punch') {
        // 펀치: 옆으로 날아가 데굴 → 옆으로 누웠다 일어난다
        const lie = u < 0.3 ? u / 0.3 : u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
        c.rz = -q.side * 1.5 * lie;
        c.y = u < 0.3 ? Math.sin((Math.PI * u) / 0.3) * 0.9 : -0.38 * lie;
        g.flail(c, tau);
      } else if (q.kind === 'blast') {
        // 미사일: 쾅 — 하늘로 튕겨 올라 빙글빙글 → 떨어져 벌러덩 → 벌떡
        const fly = 0.95;
        const k = tau - q.t;
        if (k < fly) {
          c.y = Math.sin((Math.PI * k) / fly) * 2.6;
          c.rx = (k / fly) * Math.PI * 2.2;
          c.rz = Math.sin(k * 9) * 0.3;
          g.flail(c, tau);
        } else {
          const w = (k - fly) / (q.d - fly);
          const lie = w < 0.6 ? 1 : 1 - (w - 0.6) / 0.4;
          c.rx = -1.45 * lie;
          c.y = -0.42 * lie;
          c.aL = -2.4 * lie;
          c.aR = -2.4 * lie;
        }
      } else if (q.kind === 'bubble') {
        // 물방울: 갇혀서 둥실 떠오르며 버둥 → 퐁 터지면 떨어져 내려선다
        const up = 1.55;
        const k = tau - q.t;
        if (k < up) {
          c.y = 1.3 * ease(Math.min(1, (k / up) * 1.6)) + 0.1 * Math.sin(tau * 6);
          c.ry += Math.sin(tau * 2.5) * 0.6;
          g.flail(c, tau);
        } else {
          const w = clamp((k - up) / (q.d - up), 0, 1);
          c.y = 1.3 * (1 - w * w);
        }
      } else if (q.kind === 'bonk') {
        // 뿅: 납작 주저앉아 어질어질
        const k = u < 0.15 ? u / 0.15 : u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
        c.y = -0.25 * k;
        c.lL = -0.9 * k;
        c.lR = -0.9 * k;
        c.sL = -0.7 * k;
        c.sR = 0.7 * k;
        c.ry += Math.sin(tau * 9) * 0.5 * k;
        c.rz = Math.sin(tau * 7) * 0.15 * k;
      } else {
        // 꽈당: 앞으로 넘어졌다가 벌떡
        const lie = u < 0.25 ? u / 0.25 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
        c.rx = 1.45 * lie;
        c.y = -0.46 * lie;
        c.aL = -2.6 * lie;
        c.aR = -2.6 * lie;
      }
      return;
    }
    c.walk = tau * 13 + c.seed;
    g.walkPose(c, 1.25);
  },

  // 로아: 손 흔들기 → 달려오면 폴짝폴짝 → 하트로 심술쟁이 날리기(손 뻗기) → (우승 장면) 두 손 높이(선물) → 환호
  gonjuPose(g, c, tau, Q = g.rv) {
    c.vis = true;
    c.s = c.s0;
    c.x = 0;
    c.z = zG;
    c.ry = 0;
    c.rx = 0;
    c.rz = 0;
    c.ground = DAIS;
    c.y = DAIS;
    g.standPose(c);
    const A1 = Q.winners?.[0]?.fin.T ?? Infinity;
    const launch = Q.vGate && Q.tLaunch != null;
    if (Q.empty) {
      c.sL = -0.3;
      c.sR = 0.3;
      c.rx = 0.2;
    } else if (tau < A1 - 1) {
      c.sR = 2.4 + 0.35 * Math.sin(tau * 6);
      c.sL = -0.25;
    } else if (launch && tau < Q.tLaunch - 0.1) {
      g.cheerPose(c, tau);
      c.y += Math.abs(Math.sin(tau * 5)) * 0.25;
    } else if (launch && tau < Q.tLaunch + 0.6) {
      c.ry = Math.atan2(Q.vGate[0], Q.vGate[2] - zG);
      c.aR = -1.7;
      c.sR = 0.3;
      c.sL = -1;
    } else if (Q.gifts && tau < Q.tGift - 0.4) {
      g.cheerPose(c, tau);
      c.y += Math.abs(Math.sin(tau * 5)) * 0.2;
    } else if (Q.gifts && tau < Q.tGift + (g.gifts?.length ?? 0) * 0.12 + 0.6) {
      c.sL = -2.9;
      c.sR = 2.9;
      c.y += Math.abs(Math.sin(tau * 6)) * 0.12;
    } else {
      g.cheerPose(c, tau);
      c.y += Math.abs(Math.sin(tau * 4)) * 0.2;
    }
    g.gonjuSparkle(c, tau);
  },

  // 우승 장면 한 걸음(구명보트 판은 game3d.js stepRace 가 자세를, stage3d-boat.js draw 가 FINAL.draw 를 부른다)
  step(g, dt) {
    const R = g.rv;
    const F = g.FN;
    if (!R || !F) return;
    const tau = g.tau;
    for (const c of g.chars) {
      if (c.npc === 'gonju') this.gonjuPose(g, c, tau, R);
      else if (!c.npc) this.pose(g, c, tau, R);
    }
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
    g.poseActors(tau);
    this.draw(g, tau, R);
    g.drawGifts(tau);
    g.drawBeams?.(tau);
    if (tau > R.tParty && Math.random() < dt * 24) g.confetti(0, 10, zG + 2, 8, 1);
  },

  // 쇠창살(마감 때 쾅 — 살짝 튀었다가) · 아이템 상자(무지개 색 · 뱅글뱅글 · 지나가면 퐁, 1.6초 뒤 다시) · 바나나·장갑·뿅망치.
  // Q 가 없으면(숫자 고르는 동안 멀리 보이는 섬) 상자만 돈다.
  draw(g, tau, Q) {
    const F = g.FN;
    if (!F) return;
    const tc = Q?.close ? Q.tClose : Infinity;
    const u = (tau - tc) / 0.28;
    // 늦게 닫히는 성문: 맨 뒤 우승자가 닿으면 30% 내려오다 걸려 덜덜 버틴다 → 한 명 더 들어온 뒤 쾅
    const stuck = Q?.duel && tau >= Q.duel.tStuck ? Math.min(1, (tau - Q.duel.tStuck) / 0.18) : 0;
    const top = GATE_H * (1 - 0.3 * stuck);
    F.bars.position.y = u > 0 ? top * (1 - Math.min(1, u)) + (u > 1 && u < 1.6 ? 0.18 * Math.sin(((u - 1) / 0.6) * Math.PI) : 0) : top + (stuck ? 0.05 * Math.sin(tau * 45) : 0);
    F.boxPos.forEach((b, i) => {
      let last = null;
      if (Q) for (const q of b.pops) if (q <= tau) last = q;
      const since = last == null ? 9 : tau - last;
      if (since < 1.6) {
        const k = since < 0.18 ? 1 + since * 3 : 0;
        if (k) {
          _m.makeRotationY(tau * 2 + i).scale({ x: k, y: k, z: k }).setPosition(b.x, 1.05, b.z);
          F.boxes.setMatrixAt(i, _m);
        } else F.boxes.setMatrixAt(i, ZERO);
      } else {
        const k = since < 1.9 ? back((since - 1.6) / 0.3) : 1;
        _m.makeRotationY(tau * 2 + i).scale({ x: k, y: k, z: k }).setPosition(b.x, 1.05 + 0.12 * Math.sin(tau * 3 + i), b.z);
        F.boxes.setMatrixAt(i, _m);
      }
      _c.setHSL((((tau * 0.25 + i * 0.13) % 1) + 1) % 1, 0.85, 0.6);
      F.boxes.setColorAt(i, _c);
    });
    F.boxes.instanceMatrix.needsUpdate = true;
    if (F.boxes.instanceColor) F.boxes.instanceColor.needsUpdate = true;
    if (Q?.items) this.drawItems(g, tau, Q);
  },

  // 바나나(던지면 포물선으로 날아가 길에 놓였다가 미끄러지면 사라진다) · 펀치 장갑(쭉 뻗었다 돌아온다) · 뿅망치
  drawItems(g, tau, Q) {
    const F = g.FN;
    let bi = 0;
    let gi = 0;
    let mi = 0;
    let di = 0;
    let ui = 0;
    const hams = [];
    for (const ev of Q.items) {
      if (ev.type === 'banana' || (ev.type === 'villain' && ev.kind === 'banana')) {
        const t0 = ev.t;
        const hit = ev.t + (ev.type === 'villain' ? 0.7 : ev.lag);
        if (tau < t0 || tau > hit + 0.5 || bi >= 24) continue;
        if (!ev.land) {
          const [lx, lz] = posAt(ev.v, hit);
          const from =
            ev.type === 'villain'
              ? (Q.vHand ?? F.tower)
              : (() => {
                  const [ax, az] = posAt(ev.a, t0);
                  return [ax, 1.2, az];
                })();
          ev.land = [lx, lz];
          ev.from = from;
        }
        const fly = Math.min(1, (tau - t0) / Math.max(0.2, hit - t0 - 0.15));
        const [x0, y0, z0] = ev.from;
        const x = lerp(x0, ev.land[0], fly);
        const z = lerp(z0, ev.land[1], fly);
        const y = lerp(y0, 0.02, fly) + 2.2 * Math.sin(Math.PI * fly) * (fly < 1 ? 1 : 0);
        const k = tau > hit ? 1 - (tau - hit) / 0.5 : 1;
        _m.makeRotationY(tau * (fly < 1 ? 14 : 0) + bi).scale({ x: k * 1.3, y: k * 1.3, z: k * 1.3 }).setPosition(x, y, z);
        F.bananas.setMatrixAt(bi++, _m);
      } else if (ev.type === 'glove') {
        const t1 = ev.t + ev.lag;
        if (tau < ev.t - 0.05 || tau > t1 + 0.35 || gi >= 12) continue;
        const [ax, az] = posAt(ev.a, Math.min(tau, t1));
        const [vx, vz] = posAt(ev.v, Math.min(tau, t1));
        const u = tau < t1 ? clamp((tau - ev.t + 0.05) / (ev.lag + 0.05), 0, 1) : 1 - (tau - t1) / 0.35;
        const x = lerp(ax, vx, u * 0.85);
        const z = lerp(az, vz, u * 0.85);
        _m.makeRotationY(Math.atan2(vx - ax, vz - az)).setPosition(x, 1.0, z);
        F.gloves.setMatrixAt(gi++, _m);
      } else if (ev.type === 'hammer' || (ev.type === 'villain' && ev.kind === 'hammer')) {
        const hit = ev.t + (ev.type === 'villain' ? 0.7 : ev.lag);
        if (!ev.hp) {
          const [x, z] = posAt(ev.v, hit);
          ev.hp = { x, y: MID + 1.3, z, S: 0.9, side: 1, hit };
        }
        hams.push(ev.hp);
      } else if (ev.type === 'missile' && F.missiles) {
        // 미사일: 쏜 사람 손에서 높이 솟았다가 맞을 사람에게 꽂힌다(꼬리 불꽃 · 연기)
        const hit = ev.t + ev.lag;
        if (tau < ev.t || tau > hit || mi >= 10) continue;
        if (!ev.path) {
          const [ax, az] = posAt(ev.a, ev.t);
          const [vx, vz] = posAt(ev.v, hit);
          ev.path = [ax, az, vx, vz];
        }
        const [ax, az, vx, vz] = ev.path;
        const at = (k) => [lerp(ax, vx, k), 1.3 - 0.4 * k + 3.2 * Math.sin(Math.PI * k), lerp(az, vz, k)];
        const u = (tau - ev.t) / ev.lag;
        const [x, y, z] = at(u);
        const [x2, y2, z2] = at(Math.min(1, u + 0.03));
        const yaw = Math.atan2(x2 - x, z2 - z);
        const pitch = -Math.atan2(y2 - y, Math.hypot(x2 - x, z2 - z) || 1e-3);
        _m.makeRotationFromEuler(_e.set(pitch, yaw, 0, 'YXZ')).setPosition(x, y, z);
        F.missiles.setMatrixAt(mi, _m);
        F.flames.setMatrixAt(mi, _m);
        mi++;
        if (g.near(x, z, 34) && Math.random() < 0.6) g.emit(x - Math.sin(yaw) * 0.5, y, z - Math.cos(yaw) * 0.5, (Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4, 0.16, 0xdedede, 0.5, -0.1);
      } else if (ev.type === 'bubble' && F.drops) {
        const hit = ev.t + ev.lag;
        const pop = hit + 1.55;
        if (tau >= ev.t && tau < hit && di < 10) {
          // 던진 물방울: 포물선으로 날아간다
          if (!ev.path) {
            const [ax, az] = posAt(ev.a, ev.t);
            const [vx, vz] = posAt(ev.v, hit);
            ev.path = [ax, az, vx, vz];
          }
          const [ax, az, vx, vz] = ev.path;
          const u = (tau - ev.t) / ev.lag;
          _m.makeScale(0.3, 0.3, 0.3).setPosition(lerp(ax, vx, u), 1.2 + 1.6 * Math.sin(Math.PI * u), lerp(az, vz, u));
          F.drops.setMatrixAt(di++, _m);
        } else if (tau >= hit && tau < pop + 0.12 && ui < 10) {
          // 맞은 사람을 감싼 물방울: 일렁이며 둥실 → 퐁(잠깐 부풀었다 사라진다)
          const v = ev.v;
          const k = tau < hit + 0.18 ? back((tau - hit) / 0.18) : tau > pop ? 1 + ((tau - pop) / 0.12) * 0.6 : 1;
          const w = 1 + 0.06 * Math.sin(tau * 9);
          const r = 0.95 * k;
          _m.makeScale(r * w, r / w, r * w).setPosition(v.x, v.y + 0.75, v.z);
          F.bubbles.setMatrixAt(ui++, _m);
        }
      }
    }
    for (let i = bi; i < (F.bUsed ?? 0); i++) F.bananas.setMatrixAt(i, ZERO);
    for (let i = gi; i < (F.gUsed ?? 0); i++) F.gloves.setMatrixAt(i, ZERO);
    F.bUsed = bi;
    F.gUsed = gi;
    F.bananas.instanceMatrix.needsUpdate = true;
    F.gloves.instanceMatrix.needsUpdate = true;
    if (F.missiles) {
      for (let i = mi; i < (F.mUsed ?? 0); i++) {
        F.missiles.setMatrixAt(i, ZERO);
        F.flames.setMatrixAt(i, ZERO);
      }
      for (let i = di; i < (F.dUsed ?? 0); i++) F.drops.setMatrixAt(i, ZERO);
      for (let i = ui; i < (F.uUsed ?? 0); i++) F.bubbles.setMatrixAt(i, ZERO);
      F.mUsed = mi;
      F.dUsed = di;
      F.uUsed = ui;
      for (const m of [F.missiles, F.flames, F.drops, F.bubbles]) m.instanceMatrix.needsUpdate = true;
    }
    if (hams.length) {
      g.ensureHammers(hams.length);
      g.drawHammers(tau, hams);
    }
  },

  tag(g, c, tau, Q = g.rv) {
    const p = c.fin;
    if (!c.vis || !p) return null;
    if (p.kind === 'spec') return g.head(c, 'name');
    if (p.yieldAt != null && tau >= p.yieldAt + Y_STEP) return g.head(c, 'name'); // 양보한 봇: 우승 표시 대신 이름
    if (p.vs && tau >= p.vsAt) return g.head(c, 'name'); // 마지막 한 자리 가위바위보: 아직 우승이 아니다
    if (p.kind === 'win' && tau >= p.T) return g.head(c, 'win');
    if (p.kind === 'chal' && Q.close && tau >= Q.tClose) return g.head(c, 'out');
    return g.head(c, 'name');
  },

  // 달리는 동안 따라가는 카메라면 속도선
  speedy(g, Q = g.rv) {
    if (!Q || Q.empty || Q.go == null) return 0;
    const tau = g.tau;
    if (tau < Q.go + 0.3 || tau > Q.tClose) return 0;
    const s = g.shotAt(tau);
    return s?.speed ? 0.8 : 0;
  },

  // 실시간 순위(2026-10-17 밤 사장님 "달리기할 때 실시간 순위도 스펙타클하게 오른쪽에서 플로팅으로 보여 줬으면") — 오른쪽에 떠 있는 판:
  // 1·2·3등 금·은·동 · 오르면 초록 ▲ · 내려가면 빨강 ▼(줄이 잠깐 빛난다) · 1등이 바뀌면 테두리가 번쩍('역전!') · 줄은 부드럽게 미끄러진다.
  // 닿은 사람은 도착 순서대로 맨 위('도착!'), '반려' 도장에 맞은 사람은 빠진다. 출발부터 마감 2.5초 뒤까지.
  board(g, t, W, H, Q, tau) {
    if (g.rosterOn) return; // 방장 화면 오른쪽 참가자 목록이 순위를 보인다(app.js updateRoster — 2026-10-18)
    if (!Q?.runners?.length || Q.go == null || tau < Q.go + 0.3 || tau > (Q.tClose ?? Infinity) + 2.5) return;
    const B = (Q.board ??= { y: new Map(), rank: new Map(), mark: new Map(), lead: null, leadAt: -9 });
    const rows = [];
    for (const c of Q.runners) {
      const p = c.fin;
      if (!p || (c.plan?.stamp && tau >= c.plan.stamp.t)) continue;
      const done = p.kind === 'win' && tau >= p.T;
      rows.push({ c, done, key: done ? 1e4 - (p.rank ?? 0) : sAt(p, tau) });
    }
    if (!rows.length) return;
    rows.sort((a, b) => b.key - a.key);
    rows.forEach(({ c }, i) => {
      const prev = B.rank.get(c);
      if (prev != null && prev !== i && Math.min(prev, i) < 10) B.mark.set(c, { t: tau, up: i < prev, n: Math.abs(prev - i) });
      B.rank.set(c, i);
    });
    if (rows[0].c !== B.lead) {
      if (B.lead) B.leadAt = tau;
      B.lead = rows[0].c;
    }
    const N = Math.min(rows.length, H < 600 ? 6 : 8);
    const size = clamp(Math.min(W / 52, H / 34), 12, 21);
    const rowH = Math.round(size * 1.85);
    const bw = clamp(W * 0.21, 190, 300);
    const x0 = W - bw - 12;
    const top = g.topInset + 64;
    const head = size * 2.1;
    const flash = clamp(1 - (tau - B.leadAt) / 0.7, 0, 1);
    Q.boardBox = [x0, top, bw, head + N * rowH + 8]; // 수호천사 이름 띠가 비켜 선다(game3d.js drawRevive)
    t.save();
    t.fillStyle = 'rgba(30, 22, 48, 0.86)';
    t.beginPath();
    t.roundRect(x0, top, bw, head + N * rowH + 8, 10);
    t.fill();
    t.lineWidth = 3 + flash * 4;
    t.strokeStyle = flash > 0 ? `rgba(255, 210, 63, ${0.5 + flash * 0.5})` : 'rgba(255, 255, 255, 0.25)';
    t.stroke();
    t.textBaseline = 'middle';
    t.font = `bold ${Math.round(size * 1.05)}px AppFont, sans-serif`;
    t.textAlign = 'left';
    t.fillStyle = '#ffd23f';
    t.fillText('★ 실시간 순위', x0 + 12, top + head / 2);
    if (flash > 0) {
      t.textAlign = 'right';
      t.fillStyle = `rgba(255, 90, 110, ${flash})`;
      t.fillText('역전!', x0 + bw - 12, top + head / 2);
    }
    const shown = new Set();
    for (let i = 0; i < N; i++) {
      const { c, done } = rows[i];
      shown.add(c);
      const target = top + head + i * rowH;
      const prevY = B.y.get(c);
      const y = prevY == null ? target + rowH * 0.6 : lerp(prevY, target, 0.3);
      B.y.set(c, y);
      const cy = y + rowH / 2;
      const mk = B.mark.get(c);
      const fresh = mk && tau - mk.t < 1.2 ? 1 - (tau - mk.t) / 1.2 : 0;
      if (fresh > 0) {
        t.fillStyle = mk.up ? `rgba(125, 255, 168, ${0.3 * fresh})` : `rgba(255, 90, 110, ${0.24 * fresh})`;
        t.beginPath();
        t.roundRect(x0 + 5, y + 2, bw - 10, rowH - 4, 6);
        t.fill();
      }
      // 순위 배지(1·2·3등 금·은·동)
      const bx = x0 + 12 + size * 0.75;
      t.fillStyle = ['#ffd23f', '#dfe6ee', '#e3a36a'][i] ?? '#6c5f8a';
      t.beginPath();
      t.arc(bx, cy, size * 0.75, 0, Math.PI * 2);
      t.fill();
      t.textAlign = 'center';
      t.font = `bold ${Math.round(size * 0.95)}px AppFont, sans-serif`;
      t.fillStyle = i < 3 ? '#2a1b3d' : '#ffffff';
      t.fillText(String(i + 1), bx, cy + 1);
      t.textAlign = 'left';
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      t.fillStyle = done ? '#7dffa8' : '#ffffff';
      t.fillText(cut(c.name || '?', 11), x0 + 18 + size * 1.6, cy + 1);
      t.textAlign = 'right';
      if (done) {
        t.fillStyle = '#7dffa8';
        t.fillText('도착!', x0 + bw - 12, cy + 1);
      } else if (fresh > 0) {
        t.fillStyle = mk.up ? '#7dffa8' : '#ff5a6e';
        t.fillText(`${mk.up ? '▲' : '▼'}${mk.n}`, x0 + bw - 12, cy + 1);
      }
    }
    for (const c of [...B.y.keys()]) if (!shown.has(c)) B.y.delete(c);
    t.restore();
  },

  // 지금 순위(방장 화면 오른쪽 참가자 목록 — app.js): 로아 앞에 닿은 사람(도착 순) → 달리는 사람(앞선 순) → (마감 뒤) 성문에 막힌 사람
  // → '반려' 도장에 맞은 사람. state: done 도착 · run 달리는 중 · late 마감 · out 반려
  ranking(Q, tau) {
    const rows = [];
    for (const c of Q.runners ?? []) {
      const p = c.fin;
      if (!p) continue;
      const stamped = !!(c.plan?.stamp && tau >= c.plan.stamp.t);
      const done = !stamped && p.kind === 'win' && tau >= p.T;
      const late = !stamped && !done && Q.tClose != null && tau >= Q.tClose;
      rows.push({ c, state: stamped ? 'out' : done ? 'done' : late ? 'late' : 'run', key: stamped ? -1e4 : done ? 1e4 - (p.rank ?? 0) : sAt(p, Math.max(tau, p.t0 ?? tau)) });
    }
    rows.sort((a, b) => b.key - a.key);
    return rows;
  },

  // 현황판 글: 로아 앞 선착순 N명 · 도착 k명
  hud(Q, tau) {
    let arrived = 0;
    for (const c of Q.winners) if (tau >= c.fin.T) arrived++;
    const plus = Q.duel && tau >= Q.duel.tStuck ? ' + 1' : '';
    return `로아 앞 선착순 ${fmt(Q.nW - (Q.duel ? 1 : 0))}명${plus} · 도착 ${fmt(arrived)}명`;
  },

  // 큰 글씨 한 번(외침). count: 3·2·1(튀어나와 줄어든다) · low: 화면 아래쪽 · dur: 보이는 시간(기본 1.1초) · fit: 화면 너비에 맞춰 줄인다(선물 이름처럼 길 수 있는 글)
  call(g, t, call, tau, W, H, big, cy) {
    const dur = call.dur ?? 1.1;
    if (tau < call.at || tau >= call.at + dur) return;
    const u = (tau - call.at) / dur;
    const y = call.low ? g.topInset + (H - g.topInset) * 0.82 : cy;
    if (call.fit) {
      t.font = `bold ${Math.round(big * (call.size ?? 0.62))}px AppFont, sans-serif`;
      const w = t.measureText(call.text).width;
      if (w > W - 48) big *= (W - 48) / w;
    }
    if (call.count) {
      g.bigText(t, call.text, W / 2, y, big * (u < 0.2 ? back(u / 0.2) : 1) * (1 - u * 0.15), call.color ?? '#ffffff', u > 0.8 ? (1 - u) / 0.2 : 1);
      return;
    }
    g.bigText(t, call.text, W / 2, y, big * (call.size ?? 0.62) * (u < 0.15 ? back(u / 0.15) : 1), call.color ?? '#ffd23f', u > 0.75 ? (1 - u) / 0.25 : 1, -0.04);
  },

  // 우승 장면 큰 글씨: 현황판(선착순 W명 · 도착 k명) → 역전! · 마감! · 로아의 선물! → 우승 N명 — '로아에게 달려라!'·3·2·1·'출발!'은 없다(2026-10-17 밤 사장님)
  banner(g, t, W, H) {
    const R = g.rv;
    if (!R) return;
    const tau = g.tau;
    if (R.empty) {
      g.band(t, '우승자가 없어요', '#ffd23f');
      return;
    }
    const big = Math.min(W / 6, H / 4.2);
    const cy = g.topInset + (H - g.topInset) * 0.4;
    for (const call of R.calls) this.call(g, t, call, tau, W, H, big, cy);
    this.board(g, t, W, H, R, tau);
    if (tau >= R.tEnd) {
      const k = tau - R.tEnd;
      const more = R.total > R.nW ? ` (외 ${fmt(R.total - R.nW)}명)` : '';
      g.band(t, `우승 ${fmt(R.total)}명! 축하해요${more}`, '#ffd23f', k < 0.22 ? lerp(1.6, 1, ease(k / 0.22)) : 1);
      return;
    }
    if (R.go != null && tau > R.go + 0.8 && tau < R.tGift) {
      let arrived = 0;
      for (const c of R.winners) if (tau >= c.fin.T) arrived++;
      const text = this.hud(R, tau);
      const size = clamp(Math.min(W / 30, H / 22), 13, 30);
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      const bw = t.measureText(text).width + size * 1.6;
      const bh = size * 1.7;
      const y = g.topInset + 6 + bh / 2;
      g.bandH = bh + 10;
      t.fillStyle = 'rgba(30, 22, 48, 0.8)';
      t.beginPath();
      t.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 8);
      t.fill();
      g.bigText(t, text, W / 2, y + 1, size, arrived >= R.nW ? '#ff8fb8' : '#ffffff');
    }
  },
};
