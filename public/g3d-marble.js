// 구슬 레이스 — 3D 장면(2026-10-19 사장님).
// "다른 게임도 아이디어 줘봐" → 추천 중 고르심 "구슬 레이스" → "3D 시작 화면에 추가해서 붙일 것" · "코스가 좀 단조롭지 않아?" → 집 안 한 바퀴로 다시 짬 → "ㄱ".
// 같은 날 밤 사장님 "왼쪽의 순위표는 없어도 될거같아. 마지막 코스는 직선이 아니라 회오리 점프대를 만들어줘. 그리고 아이템을 만들어 작동하게 해줘.
// 그리고 고저차를 주고 중력도 적용해서 가속도도 느껴지게해줘" + "맵의 중간중간에 고저차를 주고 뒤로보내기 아이템등을 줘. 이번 게임은 탈락이 없이
// 모두 끝까지 들어오게 하고 우승자를 고르는게 아니라 들어온 순서 중에 방장이 정한 숫자(여러개 입력가능)에 들어온 사람이 이기는걸로".
// 사람마다 투명 공 안에서 쳇바퀴 돌듯 달린다. 거실 책장 꼭대기 통에서 쏟아져 ① 책장 쏟아지기(못 판 — 맨 아래 '?' 칸은 아이템) → ② 소파 쿠션 갈림길 →
// ③ 로봇청소기와 고양이(언덕) → ④ 토스터 발사 → ⑤ 세면대 소용돌이 → ⑥ 샤워기 물줄기 → ⑦ 고리와 점프 → ⑧ 침대 핀볼(심술쟁이 플리퍼) →
// ⑨ 회오리 점프대(용수철 발사대로 꼭대기까지 슝 → 회오리 미끄럼틀을 빙글빙글 내려가며 빨라짐 → 점프대에서 날아 결승선) → 당첨 단상 · 구슬 바구니.
// 떨어져 탈락하는 일은 없다 — 장애물(쿠션 · 범퍼 · 구멍 · 고양이 앞발 · 청소기 · 토스터 · 프라이팬 · 배수구 · 물줄기 · 고리 · 점프 · 플리퍼)은 공을 뒤로 날려 보내고
// 공은 다시 달려온다. 아이템 상자('?')를 지나며 얻은 부스터 · 바나나 · 번개 · 뒤로 보내기 · 방패를 쓴다.
// 빠르기는 중력이 정한다(내리막에서 빨라지고 오르막·고리 꼭대기에서 느려진다 · 구름 마찰과 바람) — 사람마다 '코스 자리 s 에 닿는 때' =
// 기본 빠르기 표의 때 T(s) + 그 사람의 늦음 d(s)(출발 차례 → 결승 늦음으로 부드럽게 · 출렁 · 아이템) + 뒤로 날아간 만큼(한 번 날아갈 때마다 늘어난다).
// 결승선에 들어오는 순서는 서버(game.js marblePlan)가 정한 그대로: 명단 [id, 이름, 0, 꽝 1/당첨 0, 결승 등수] — 방장이 정한 등수로 들어온 사람이 당첨.
// 사람마다 값은 id 로, 장면 연출(클로즈업 · 심술쟁이 · 아이템 · 번개)은 장면 주사위로 — 방송 화면과 폰이 같은 장면.
// 같은 날 밤 더: "당첨 등수 여러 명 · 마지막 회전하면서 내려올 때 다양한 장애물로 순위가 잘 바뀌게 · 아이템도 미사일 · 뒤로 보내기 · 자석 등등" +
// "처음 시작해서 내려올 때 핀볼처럼 툭툭 치는 장애물 · 효과 글자들이 정신없고 잘려 보이니 위에 네모로 표기한 부분에" →
// 회오리에 바람 · 회전 망치 · 범퍼(뒤로)와 함정문(한 바퀴 아래로 — 지름길) · 아이템 미사일 · 자석 · 순간이동 · 얼음 더 · 못 판에 핀볼 범퍼 ·
// 효과 글씨는 공 위에 띄우지 않고 현황판 밑 알림 띠(bar)에만(둘까지 · 띠 너비에 맞춰 줄임). 가운데 큰 글씨는 당첨·우승만.
// 10/20 사장님 "마지막 회오리 부분이 너무 길고 속도도 일정해서 막판 흥미도가 떨어진다 … 마지막에 엎치락뒤치락 빠르게 움직이는 게 중요" →
// 느린 승강기(초속 11 · 3.8초) 대신 용수철 발사대로 슝(1.5초) · 회오리는 좁고 가파르게(반지름 13 → 6.5 · 두 바퀴 4초 남짓) ·
// 발사대부터 결승선까지 사람마다 다른 박자로 앞뒤로 출렁(endg — 결승선에서 0이라 등수는 그대로) · 막판엔 '역전!' 알림을 자주.
// 결승 1~4등은 선두 다툼 고리(p.duel — 핀볼에서 결승 틈대로 모였다가 차례로 치고 나가 1위가 계속 바뀌고 결승선엔 바짝 붙어 들어온다 · 2026-10-20).
// 막판 출렁·다툼은 땅 위 시계(gAt)로만 — 발사대·점프대에서 날아가는 동안은 모두 같은 빠르기(둥둥 떠 보이지 않게).

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from './vendor/three.min.js';
import { MID, OUT_TAG, ZERO, clamp, ease, fmt, hash, lerp, merge, rng, short, smooth, unit } from './g3d-util.js';
import { dropGroup } from './g3d-castle.js';
import { FINAL } from './g3d-finale.js';
import { ENTER_LINES, entrance, line } from './g3d-villain.js';
import { MARBLE } from './stages3d.js';
import { buildPodium, buildSet, stepSet } from './g3d-marble-set.js';

// ── 코스 ─────────────────────────────────────────────────────
export const STEP = 0.25; // 길 표 간격(m)
export const BR = 1.05; // 공 반지름
const CS = 0.66; // 공 안 캐릭터 크기
export const HW = 6; // 레일 반폭(보통)
export const S1 = 56; // ① 못 판을 쏟아져 내려오는 동안(가상 길이 m)
export const BOARD = { z: -1.2, top: 40, bot: 12, hw: 13 }; // 못 판: 판 면 z · 위·아래 높이 · 반폭(가로 26m)
export const SLOTX = [-11.6, -8.7, -5.8, -2.9, 0, 2.9, 5.8, 8.7, 11.6]; // 못 판 맨 아래 칸 9
export const QSLOTS = [1, 4, 7]; // 그 가운데 '?' 아이템 칸(지나는 공이 아이템을 얻는다 — 전에는 휴지통 칸)
const GOOD = [0, 2, 3, 5, 6, 8];
const T0 = 1.6; // 출발(앞 1.6초는 책장 꼭대기 통을 비춘다)
const V1 = 8; // 못 판 빠르기(가상)
const G = 24; // 중력(레일 위 빠르기 · 날아가는 공 — 통통 가볍게)
const MU = 0.012; // 구름 마찰
const DRAG = 0.0011; // 바람 저항(빠를수록 크다)
const VMIN = 4; // 언덕 꼭대기에서도 이만큼은 굴러간다

// 다리 이어 붙이기: go 곧게(m · dy 높이 변화 · ease 부드럽게 · curve 'in' 점점 가파르게(점프대) · hill [높이, 개수] 언덕) ·
// arc [반지름, 도(+오른쪽)] · helix [처음 반지름, 끝 반지름, 바퀴] 회오리(dy 내려감 · 왼쪽으로) · jump 공중(dy · k 볼록 — 빠르기는 포물선에 맞춘다) ·
// loop 세로 한 바퀴(반지름) · finish 결승선 · vb 그 빠르기 쪽으로(물 · 범퍼) · pad 가속 발판 · lift 승강기(일정한 빠르기).
// sec: 구간(1~9) · name: 장식·카메라·장애물을 붙이는 이름. 출발점(못 판 아래 깔때기 입구)에서 +z 쪽으로 간다.
const LEGS = [
  { go: 16, dy: -4, sec: 1, name: 'funnel', w0: BOARD.hw, w1: HW }, // ① 끝 — 못 판 아래 깔때기(넓은 → 좁은)
  { go: 84, dy: -2, sec: 2, name: 'fork' }, // ② 소파 위 세 갈래(쿠션길 · 지그재그길 · 지름길)
  { go: 22, dy: -5.85, sec: 2, name: 'sofaSlide', ease: true }, // 소파에서 바닥으로(쭉 빨라짐)
  { go: 26, sec: 3, name: 'floorA', hill: [2.8, 1] }, // ③ 거실 바닥 — 아이템 상자 · 언덕
  { arc: [32, 90], sec: 3, name: 'floorTurn' }, // 고양이가 낮잠 자는 굽이
  { go: 44, sec: 3, name: 'floorB', hill: [2.2, 2] }, // 로봇청소기가 도는 곳 — 언덕 둘
  { go: 10, sec: 4, name: 'kitchenIn' }, // ④ 부엌 바닥 → 토스터
  { go: 8, sec: 4, name: 'toaster', vb: 6 }, // 토스터 안에서 멈칫
  { jump: 30, dy: 10.85, k: 10, sec: 4, name: 'launch' }, // '띵!' 식탁 위로
  { go: 30, sec: 4, name: 'table' }, // 식탁 위 — 아이템 상자 · 프라이팬
  { arc: [26, -60], dy: -0.8, sec: 4, name: 'tableTurn' },
  { go: 40, dy: -1.6, sec: 4, name: 'straw' }, // 빨대 미끄럼틀로 욕실 세면대까지
  { arc: [12, 300], sec: 5, name: 'sink', hw: 3.6, vb: 8 }, // ⑤ 세면대 물 위로 빙글(배수구) — 물이라 느리게
  { go: 12, dy: -1, sec: 6, name: 'showerA' }, // ⑥ 욕조 가장자리 미끄럼틀 — 샤워기 물줄기
  { arc: [40, -35], dy: -2.2, sec: 6, name: 'showerB' },
  { arc: [40, 35], dy: -2.2, sec: 6, name: 'showerC' },
  { go: 30, dy: -3.25, sec: 6, name: 'showerD', ease: true },
  { go: 10, sec: 7, name: 'bedroomIn', pad: 27 }, // ⑦ 침실 바닥 — 아이템 상자 · 가속 발판
  { loop: 5.5, sec: 7, name: 'loop' }, // 세로 한 바퀴(꼭대기에서 느려진다)
  { go: 14, sec: 7, name: 'afterLoop' },
  { go: 12, dy: 3, sec: 7, name: 'ramp', ease: true },
  { jump: 22, dy: 3.85, k: 3.2, sec: 7, name: 'bedJump' }, // 침대 위로 점프
  { go: 70, dy: -1.2, sec: 8, name: 'pinball', vb: 14 }, // ⑧ 침대 위 핀볼(기울어진 판 · 범퍼)
  { go: 6, sec: 9, name: 'liftIn' }, // ⑨ 회오리 점프대 — 침대 끝 용수철 발사대 앞
  { jump: 30, dy: 24, k: 7, sec: 9, name: 'spring' }, // 용수철 발사대: 슝 — 꼭대기 마루로 높이 날아오른다(오를수록 느려지다 살짝 내려앉음)
  { go: 6, sec: 9, name: 'crest' }, // 꼭대기 마루 — 아이템 상자
  { helix: [13, 6.5, 2], dy: -28, hw: 4.5, sec: 9, name: 'tornado' }, // 회오리: 좁고 가파른 두 바퀴 — 확 빨라진다(레일은 좁게)
  { go: 10, dy: 2.6, sec: 9, name: 'kicker', curve: 'in' }, // 점프대
  { jump: 48, dy: -3.6, k: 7.1, sec: 9, name: 'bigJump' }, // 크게 날아서(점프대 끝 빠르기·기울기에 맞춘 포물선)
  { go: 16, dy: -0.45, sec: 9, name: 'landing' }, // 내려앉아 막판 스퍼트 → 결승선
  { finish: true },
  { go: 30, sec: 9, name: 'podium' }, // 결승선 너머 당첨 단상 · 구슬 바구니
];

// 길(공이 굴러가는 바닥 한가운데 선)을 0.25m 마다 고르게: 자리 · 앞 · 위(공이 붙는 쪽 — 고리에서는 안쪽) · 오른쪽(수평) · 반폭 · 구간 · 공중 ·
// 물·범퍼 빠르기 · 승강기 · 공중 가로 빠르기 · 굽이 반지름(회오리 기울기)
export const PATH = (() => {
  const raw = [];
  let x = 0;
  let y = BOARD.bot;
  let z = 1.6;
  let h = Math.PI; // 방향각(돌 굴리기와 같은 셈: 앞 = (sin h, −cos h)) — π 면 +z
  const named = {};
  const pads = [];
  let finishRaw = -1;
  let helix = null;
  const add = (o) => raw.push({ x, y, z, h, lf: null, vb: 0, lift: 0, airv: 0, rad: 0, hel: 0, ...o });
  add({ sec: 1, air: 0, hw: BOARD.hw });
  for (const L of LEGS) {
    if (L.finish) {
      finishRaw = raw.length - 1;
      continue;
    }
    const i0 = raw.length - 1;
    const vb = L.vb ?? 0;
    if (L.pad) pads.push([i0, L.pad]);
    if (L.loop) {
      const r = L.loop;
      const n = Math.round((2 * Math.PI * r) / STEP);
      const [bx, by, bz] = [x, y, z];
      const fx = Math.sin(h);
      const fz = -Math.cos(h);
      const rx = Math.cos(h);
      const rz = Math.sin(h);
      const lw = 2 * HW + 1.5; // 한 바퀴 도는 동안 옆으로 비켜(들어온 레일과 나가는 레일이 부딪히지 않게)
      for (let i = 1; i <= n; i++) {
        const ph = (2 * Math.PI * i) / n;
        const a = r * Math.sin(ph);
        const lat = (lw * ph) / (2 * Math.PI);
        x = bx + fx * a + rx * lat;
        z = bz + fz * a + rz * lat;
        y = by + r * (1 - Math.cos(ph));
        add({ sec: L.sec, air: 0, hw: HW, lf: ph, vb });
      }
      y = by;
    } else if (L.helix) {
      // 회오리: 가운데(왼쪽으로 r0)를 두고 왼쪽으로 돌며 반지름이 줄고 내려간다 — 끝에서는 들어온 방향 그대로 나간다
      const [r0, r1, turns] = L.helix;
      const tot = 2 * Math.PI * turns;
      const cx = x - Math.cos(h) * r0;
      const cz = z - Math.sin(h) * r0;
      const n = Math.max(8, Math.round((tot * (r0 + r1)) / 2 / (STEP * 0.5)));
      const y0 = y;
      const h0 = h;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        const hh = h0 - tot * u;
        const r = lerp(r0, r1, u);
        x = cx + Math.cos(hh) * r;
        z = cz + Math.sin(hh) * r;
        y = y0 + (L.dy ?? 0) * u;
        h = hh;
        const ends = Math.min(u, 1 - u) * (tot * (r0 + r1)) / 2;
        add({ sec: L.sec, air: 0, hw: lerp(HW, L.hw ?? HW, smooth(ends / 6)), vb, rad: -r, hel: 1 });
      }
      helix = { x: cx, z: cz, r0, r1, top: y0, bot: y };
    } else if (L.arc) {
      const [R, deg] = L.arc;
      const th = (deg * Math.PI) / 180;
      const len = R * Math.abs(th);
      const n = Math.max(1, Math.round(len / STEP));
      const y0 = y;
      for (let i = 1; i <= n; i++) {
        const st = len / n;
        const hm = h + (Math.sign(th) * st) / R / 2;
        x += Math.sin(hm) * st;
        z += -Math.cos(hm) * st;
        h += (Math.sign(th) * st) / R;
        y = y0 + (L.dy ?? 0) * (i / n);
        add({ sec: L.sec, air: 0, hw: L.hw ?? HW, vb, rad: Math.sign(th) * R });
      }
    } else if (L.jump) {
      // 공중: 포물선 — 가로 빠르기는 √(중력 × 길이² ÷ (8 × 볼록)) 로 늘 같다(오를 때 느려지고 내려올 때 빨라진다)
      const vx = Math.sqrt((G * L.jump * L.jump) / (8 * L.k));
      const n = Math.max(1, Math.round(L.jump / STEP));
      const y0 = y;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        x += Math.sin(h) * (L.jump / n);
        z += -Math.cos(h) * (L.jump / n);
        y = y0 + L.dy * u + 4 * L.k * u * (1 - u);
        add({ sec: L.sec, air: 1, hw: HW, airv: vx });
      }
    } else {
      const n = Math.max(1, Math.round(L.go / STEP));
      const y0 = y;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        const f = L.ease ? (1 - Math.cos(Math.PI * u)) / 2 : L.curve === 'in' ? u * u : u;
        x += Math.sin(h) * (L.go / n);
        z += -Math.cos(h) * (L.go / n);
        y = y0 + (L.dy ?? 0) * f + (L.hill ? L.hill[0] * Math.sin(Math.PI * L.hill[1] * u) ** 2 : 0);
        add({ sec: L.sec, air: 0, hw: L.w0 != null ? lerp(L.w0, L.w1, smooth(u)) : (L.hw ?? HW), vb, lift: L.lift ?? 0 });
      }
    }
    if (L.name) named[L.name] = [i0, raw.length - 1];
  }
  // 이어진 길이(3D)
  const d = new Float64Array(raw.length);
  for (let i = 1; i < raw.length; i++) d[i] = d[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y, raw[i].z - raw[i - 1].z);
  const total = d[raw.length - 1];
  const n = Math.floor(total / STEP) + 1;
  const X = new Float32Array(n);
  const Y = new Float32Array(n);
  const Z = new Float32Array(n);
  const H = new Float32Array(n);
  const HWs = new Float32Array(n);
  const SEC = new Uint8Array(n);
  const AIR = new Uint8Array(n);
  const LF = new Float32Array(n).fill(-1);
  const VB = new Float32Array(n);
  const LIFT = new Float32Array(n);
  const AIRV = new Float32Array(n);
  const RAD = new Float32Array(n);
  const HEL = new Uint8Array(n);
  let k = 0;
  for (let j = 0; j < n; j++) {
    const sj = j * STEP;
    while (k < raw.length - 2 && d[k + 1] < sj) k++;
    const a = raw[k];
    const b = raw[k + 1] ?? a;
    const u = d[k + 1] > d[k] ? clamp((sj - d[k]) / (d[k + 1] - d[k]), 0, 1) : 0;
    X[j] = lerp(a.x, b.x, u);
    Y[j] = lerp(a.y, b.y, u);
    Z[j] = lerp(a.z, b.z, u);
    H[j] = lerp(a.h, b.h, u);
    HWs[j] = lerp(a.hw, b.hw, u);
    const c = u < 0.5 ? a : b;
    SEC[j] = b.sec;
    VB[j] = b.vb;
    LIFT[j] = b.lift;
    AIR[j] = a.air && b.air ? 1 : 0;
    AIRV[j] = AIR[j] ? b.airv : 0;
    RAD[j] = b.rad;
    HEL[j] = b.hel;
    if (c.lf != null) LF[j] = c.lf;
  }
  // 앞 · 위 · 오른쪽
  const F = new Float32Array(n * 3);
  const U = new Float32Array(n * 3);
  for (let j = 0; j < n; j++) {
    const a = Math.max(0, j - 1);
    const b = Math.min(n - 1, j + 1);
    let fx = X[b] - X[a];
    let fy = Y[b] - Y[a];
    let fz = Z[b] - Z[a];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl;
    fy /= fl;
    fz /= fl;
    F.set([fx, fy, fz], j * 3);
    if (LF[j] >= 0) {
      const ph = LF[j];
      U.set([-Math.sin(H[j]) * Math.sin(ph), Math.cos(ph), Math.cos(H[j]) * Math.sin(ph)], j * 3);
    } else if (AIR[j]) U.set([0, 1, 0], j * 3);
    else {
      let ux = -fy * fx;
      let uy = 1 - fy * fy;
      let uz = -fy * fz;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul;
      uy /= ul;
      uz /= ul;
      U.set([ux, uy, uz], j * 3);
    }
  }
  const at = (ri) => S1 + d[ri];
  const nm = {};
  for (const [key, [a, b]] of Object.entries(named)) nm[key] = [at(a), at(b)];
  return {
    n,
    X,
    Y,
    Z,
    H,
    HWs,
    SEC,
    AIR,
    LF,
    VB,
    LIFT,
    AIRV,
    RAD,
    HEL,
    F,
    U,
    named: nm,
    pads: pads.map(([ri, v]) => [Math.round(d[ri] / STEP), v]),
    helix,
    finish: at(finishRaw),
    end: S1 + total,
  };
})();

export const NAMED = PATH.named;
export const S_FIN = PATH.finish; // 결승선(코스 자리)
const S_END = PATH.end;
export const HELIX = PATH.helix; // 회오리 가운데 · 반지름 · 꼭대기·바닥 높이

// 구간이 시작하는 자리(코스 자리) — 1번은 0
export const SEC_S = (() => {
  const out = [0, 0];
  for (let k = 2; k <= 9; k++) {
    let j = 0;
    while (j < PATH.n && PATH.SEC[j] !== k) j++;
    out.push(S1 + j * STEP);
  }
  out.push(S_FIN);
  return out;
})();

// 기본 빠르기 표(코스 자리 0.25m 마다) — 중력: 내려가면 빨라지고 올라가면 느려진다(v² 가 2 × 중력 × 높이만큼) · 구름 마찰 · 바람 저항.
// 못 판은 초속 8 · 공중은 포물선 빠르기 · 승강기는 일정 · 물·범퍼는 그 빠르기 쪽으로 · 가속 발판 · 토스터는 '띵!' 포물선 빠르기로 튀어 나간다
const I1 = Math.round(S1 / STEP);
const NC = I1 + PATH.n;
const SPD = (() => {
  const V = new Float32Array(NC);
  const T = new Float64Array(NC);
  const pad = new Map(PATH.pads);
  let v = V1;
  let air = 0;
  for (let i = 0; i < NC; i++) {
    if (i < I1) v = V1;
    else {
      const j = i - I1;
      const j2 = Math.min(PATH.n - 1, j + 1);
      if (PATH.AIR[j]) {
        const dxz = Math.hypot(PATH.X[j2] - PATH.X[j], PATH.Z[j2] - PATH.Z[j]) || 1e-6;
        const sl = (PATH.Y[j2] - PATH.Y[j]) / dxz;
        v = PATH.AIRV[j] * Math.sqrt(1 + sl * sl);
        air = PATH.AIRV[j];
      } else if (PATH.LIFT[j] > 0) {
        v = PATH.LIFT[j];
        air = 0;
      } else {
        if (air) v = air * 0.95; // 내려앉으면 가로 빠르기만 남는다
        air = 0;
        if (pad.has(j)) v = Math.max(v, pad.get(j));
        const dy = PATH.Y[j2] - PATH.Y[j];
        const v2 = v * v - 2 * G * dy - 2 * MU * G * STEP - 2 * DRAG * v * v * STEP;
        v = Math.sqrt(Math.max(VMIN * VMIN, v2));
        if (PATH.VB[j] > 0) v += (PATH.VB[j] - v) * Math.min(1, STEP / 2.5);
      }
    }
    V[i] = v;
    T[i] = i === 0 ? T0 : T[i - 1] + STEP / ((V[i - 1] + v) / 2);
  }
  return { V, T };
})();

// 기본 빠르기로 코스 자리 s 에 닿는 때
export function tAt(s) {
  const f = clamp(s / STEP, 0, NC - 1);
  const i = Math.min(NC - 2, Math.floor(f));
  return lerp(SPD.T[i], SPD.T[i + 1], f - i);
}
const vAt = (s) => SPD.V[clamp(Math.round(s / STEP), 0, NC - 1)];
const T_FIN = tAt(S_FIN);
const TSPAN = T_FIN - T0;
const uOf = (t) => clamp((t - T0) / TSPAN, 0, 1);

// 땅 위 시계(기본 빠르기 때 기준 · 공중에서는 멈춘다): 막판 출렁·선두 다툼은 이 시계로 움직인다 — 날아가는 동안 빨라지거나 느려지면
// 공이 둥둥 떠 보이니까(점프대 · 발사대에서는 모두 같은 빠르기로 날고 땅에서 다툰다). 뛰어오르기 0.35초 앞부터 천천히 멈추고 내려앉은 뒤 0.35초에 걸쳐 다시
const GCK = (() => {
  const T = SPD.T;
  const air = new Uint8Array(NC);
  for (let i = I1; i < NC - 1; i++) air[i] = PATH.AIR[Math.min(PATH.n - 1, i - I1)];
  const near = new Float64Array(NC).fill(1e9);
  let last = -1e9;
  for (let i = 0; i < NC; i++) {
    if (air[i]) last = T[i];
    near[i] = T[i] - last;
  }
  last = 1e9;
  for (let i = NC - 1; i >= 0; i--) {
    if (air[i]) last = T[i];
    near[i] = Math.min(near[i], last - T[i]);
  }
  const out = new Float64Array(NC);
  for (let i = 1; i < NC; i++) out[i] = out[i - 1] + (air[i] ? 0 : smooth(near[i] / 0.35)) * (T[i] - T[i - 1]);
  return out;
})();
function gAt(s) {
  const f = clamp(s / STEP, 0, NC - 1);
  const i = Math.min(NC - 2, Math.floor(f));
  return lerp(GCK[i], GCK[i + 1], f - i);
}
const GC0 = gAt(PATH.named.pinball[0]); // 막판 뒤집기가 벌어지기 시작하는 때(핀볼)
const GE0 = gAt(PATH.named.spring[0]); // 막판 엎치락뒤치락이 시작하는 때(발사대)
const GFIN = gAt(S_FIN);

// 회오리 기울기: 빠를수록·좁을수록 바깥(오른쪽)이 높다(원심력 — 40도까지) · 들어가고 나올 때 6m 동안 부드럽게
const BANK = (() => {
  const B = new Float32Array(PATH.n);
  let a = -1;
  let b = -1;
  for (let j = 0; j < PATH.n; j++) {
    if (!PATH.HEL[j]) continue;
    if (a < 0) a = j;
    b = j;
    const v = SPD.V[I1 + j];
    const r = Math.abs(PATH.RAD[j]) || 1e9;
    B[j] = -Math.sign(PATH.RAD[j]) * Math.min(0.7, Math.atan((v * v) / (G * r)));
  }
  if (a >= 0) {
    for (let j = Math.max(0, a - 24); j <= Math.min(PATH.n - 1, b + 24); j++) {
      const k = Math.min(1, (j - (a - 24)) / 48, (b + 24 - j) / 48);
      const near = j < a ? B[a] : j > b ? B[b] : B[j];
      B[j] = near * smooth(k);
    }
  }
  return B;
})();

// 코스 자리 s(못 판 0 ~ 끝)의 틀: 자리(x, y, z — 레일 바닥 가운데) · 앞(fx, fy, fz) · 위(ux, uy, uz) · 오른쪽(rx, rz) · 반폭 hw · 구간 sec · 공중 air · 기울기 bank
export function frame(s, out) {
  const j = clamp((s - S1) / STEP, 0, PATH.n - 1);
  const i = Math.min(PATH.n - 2, Math.floor(j));
  const u = j - i;
  const P = PATH;
  out.x = lerp(P.X[i], P.X[i + 1], u);
  out.y = lerp(P.Y[i], P.Y[i + 1], u);
  out.z = lerp(P.Z[i], P.Z[i + 1], u);
  const h = lerp(P.H[i], P.H[i + 1], u);
  out.h = h;
  out.rx = Math.cos(h);
  out.rz = Math.sin(h);
  const k = (u < 0.5 ? i : i + 1) * 3;
  out.fx = P.F[k];
  out.fy = P.F[k + 1];
  out.fz = P.F[k + 2];
  out.ux = lerp(P.U[i * 3], P.U[i * 3 + 3], u);
  out.uy = lerp(P.U[i * 3 + 1], P.U[i * 3 + 4], u);
  out.uz = lerp(P.U[i * 3 + 2], P.U[i * 3 + 5], u);
  out.hw = lerp(P.HWs[i], P.HWs[i + 1], u);
  out.sec = s < S1 ? 1 : P.SEC[u < 0.5 ? i : i + 1];
  out.air = P.AIR[i] && P.AIR[i + 1] ? 1 : 0;
  out.bank = s < S1 ? 0 : lerp(BANK[i], BANK[i + 1], u);
  return out;
}

// 기운 길(회오리): 오른쪽 · 위를 앞 축으로 bank 만큼 돌린 것(bx, by, bz · bux, buy, buz)
function banked(f, o) {
  const cb = Math.cos(f.bank);
  const sb = Math.sin(f.bank);
  o.bx = f.rx * cb + f.ux * sb;
  o.by = f.uy * sb;
  o.bz = f.rz * cb + f.uz * sb;
  o.bux = f.ux * cb - f.rx * sb;
  o.buy = f.uy * cb;
  o.buz = f.uz * cb - f.rz * sb;
  return o;
}

const idxOf = (s) => clamp(Math.round((s - S1) / STEP), 0, PATH.n - 1);
// 공이 내려앉거나 아이템을 쓸 수 있는 땅(공중 · 고리 · 승강기 · 못 판 · 결승선 바로 앞은 아니다)
function groundOk(s) {
  if (s < S1 + 3 || s > S_FIN - 4) return false;
  const j = idxOf(s);
  return !PATH.AIR[j] && PATH.LF[j] < 0 && !PATH.LIFT[j];
}
function spanOk(a, b) {
  for (let s = a; s < b; s += 1) if (!groundOk(s)) return false;
  return groundOk(b);
}

// 방 사이 벽이 길을 가로지르는 자리(뒤로 날아갈 때 벽을 넘지 않게): 거실·부엌 · 부엌·욕실(빨대 구멍) · 욕실·침실
export const WALL_S = (() => {
  const f = {};
  const zW = frame(NAMED.straw[0], f).z + 6;
  let s = NAMED.straw[0];
  while (s < NAMED.straw[1] && frame(s, f).z < zW) s += 0.5;
  return [NAMED.kitchenIn[0] + 6, s, NAMED.bedroomIn[0] + 3];
})();

// 장애물(구간마다 뒤로 날려 보내는 자리): style · s 그 자리 · back [최소, 최대] 뒤로 몇 m(또는 to: 내려앉는 자리) · tau 날아가는 시간 · h 높이
// warp 지름길 구멍(쏙 → 갈림길 입구 관에서 퐁) · cushion 쿠션에 튕김 · bumper 범퍼 기둥 · swat 고양이 앞발 · vacuum 로봇청소기(빨아들였다 뒤로 퉤) ·
// miss 토스터에서 빗나가 다시 토스터로 · pan 프라이팬 손잡이 · drain 배수구(쏙 → 수도꼭지에서 퐁) · jet 샤워기 물줄기 · loopdrop 고리 꼭대기에서 툭 ·
// short 점프가 모자라 경사로로 · smack 핀볼 플리퍼(심술쟁이)
const N_ = NAMED;
const at = (name, u) => lerp(N_[name][0], N_[name][1], u);
export const SPOTS = [
  null,
  [],
  [
    ...[22, 36, 50, 64].map((dd) => ({ s: N_.fork[0] + dd, style: 'warp', branch: 2, to: N_.fork[0] + 3, tau: 1.0 })),
    ...[19, 37, 55].map((dd) => ({ s: N_.fork[0] + dd, style: 'cushion', branch: 0, back: [14, 20], tau: 1.1, h: 6 })),
    ...[25, 40, 56].map((dd) => ({ s: N_.fork[0] + dd, style: 'bumper', branch: 1, back: [8, 12], tau: 0.8, h: 2.5 })),
  ],
  [
    ...[0.3, 0.55, 0.8].map((u) => ({ s: at('floorTurn', u), style: 'swat', back: [16, 22], tau: 1.1, h: 6 })),
    ...[8, 20, 32].map((dd) => ({ s: N_.floorB[0] + dd, style: 'vacuum', back: [12, 16], tau: 1.3, h: 5 })),
  ],
  [
    { s: at('launch', 0.5), style: 'miss', to: N_.toaster[0] + 0.5, tau: 1.0, h: 1 },
    { s: at('launch', 0.62), style: 'miss', to: N_.toaster[0] + 0.5, tau: 1.0, h: 1 },
    ...[10, 24, 38].map((dd) => ({ s: N_.table[0] + dd, style: 'pan', back: [10, 14], tau: 0.9, h: 4 })),
  ],
  [0.25, 0.45, 0.65].map((u) => ({ s: at('sink', u), style: 'drain', to: N_.sink[0] + 1.5, tau: 1.7, h: 4 })),
  [
    { s: at('showerB', 0.6), style: 'jet', back: [10, 16], tau: 0.9, h: 3 },
    { s: at('showerC', 0.5), style: 'jet', back: [10, 16], tau: 0.9, h: 3 },
    { s: N_.showerD[0] + 10, style: 'jet', back: [10, 16], tau: 0.9, h: 3 },
  ],
  [
    { s: at('loop', 0.5), style: 'loopdrop', to: N_.loop[0] - 5, tau: 0.9, h: 0.5 },
    { s: at('bedJump', 0.55), style: 'short', to: N_.ramp[0] + 0.5, tau: 1.0, h: 1 },
  ],
  [12, 25, 38, 51, 63].map((dd) => ({ s: N_.pinball[0] + dd, style: 'smack', back: [18, 26], tau: 1.1, h: 5 })),
  // ⑨ 회오리: 바람(뒤로 — 위로 날림) · 회전 망치(뒤로) · 함정문(한 바퀴 아래 레일로 쏙 — 지름길) · 범퍼(조금 뒤로)
  [
    ...[0.22, 0.47, 0.72].map((u) => ({ s: at('tornado', u), style: 'gust', back: [14, 22], tau: 1.1, h: 4 })),
    ...[0.32, 0.57, 0.84].map((u) => ({ s: at('tornado', u), style: 'hammer', back: [10, 16], tau: 1.0, h: 5 })),
    ...[0.17, 0.3, 0.42].map((u) => ({ s: at('tornado', u), style: 'trap', to: at('tornado', u + 0.5), tau: 1.0, h: 0, fwd: true })),
    ...[0.62, 0.9].map((u) => ({ s: at('tornado', u), style: 'tbump', back: [6, 10], tau: 0.7, h: 2.5 })),
  ],
];
// ① 못 판 핀볼 범퍼(판 위 자리 x · 높이 y): 지나가던 공을 툭 쳐서 위로 튕긴다(2026-10-19 밤 사장님 "처음 시작해서 내려올 때 핀볼처럼 툭툭")
export const BUMPERS = [
  { x: -7.25, y: 32.7 },
  { x: 4.35, y: 32.7 },
  { x: -1.45, y: 28.4 },
  { x: 7.25, y: 26.25 },
  { x: -8.7, y: 23.0 },
  { x: 1.45, y: 21.95 },
];
// 날아갈 때(뒤로 · 앞으로): 소리 · 알림 띠 말 · 끝말
const HIT = {
  pbump: ['bump', '핀볼 범퍼에 튕겨', '위로!'],
  warp: ['fall', '지름길 구멍에 쏙', '처음으로!'],
  cushion: ['spring', '쿠션에 튕겨', '뒤로!'],
  bumper: ['bump', '범퍼에 튕겨', '뒤로!'],
  swat: ['punch', '고양이 앞발에', '뒤로!'],
  vacuum: ['vacuum', '청소기에 빨려', '뒤로!'],
  miss: ['thud', '토스터에서 빗나가', '다시!'],
  pan: ['gate', '프라이팬에 걸려', '뒤로!'],
  drain: ['whoosh', '배수구로 쏙', '다시!'],
  jet: ['splash', '물줄기에 밀려', '뒤로!'],
  loopdrop: ['whoosh', '고리 꼭대기에서 툭', '다시!'],
  short: ['thud', '점프가 모자라', '다시!'],
  smack: ['punch', '심술쟁이 플리퍼에', '뒤로!'],
  send: ['whoosh', '뒤로 보내기에', '뒤로!'],
  missile: ['boom', '미사일에 맞아', '뒤로!'],
  gust: ['whoosh', '회오리 바람에', '뒤로!'],
  hammer: ['punch', '회전 망치에 맞아', '뒤로!'],
  tbump: ['bump', '범퍼에 튕겨', '뒤로!'],
  trap: ['trapdoor', '함정문으로 쏙', '지름길!'],
  tele: ['zip', '순간이동으로', '앞으로!'],
};

// 아이템 상자('?'): 못 판 맨 아래 '?' 칸 · 거실 바닥 · 식탁 · 침실 입구 · 회오리 꼭대기 — 상자마다 레일 위 다섯 칸
export const QBOX = [S1 - 0.5, N_.floorA[0] + 4, N_.table[0] + 4, N_.bedroomIn[0] + 1.5, N_.crest[0] + 3];
export const QLAT = [-0.7, -0.35, 0, 0.35, 0.7];

// 방마다 빛(해 · 둘레빛 · 안개 · 화면 뒤 벽 색): 거실(오후 햇살) → 부엌(밝은 낮) → 욕실(푸른 타일) → 침실(노을빛) → 회오리(먹구름) → 결승(파티)
const ROOM = {
  living: { top: 0xf6e3c4, bot: 0xe3c79f, sun: 0xfff0d8, sunI: 2.2, sky: 0xfff4e2, gnd: 0x8a6a4a, hemiI: 1.55, fog: 0xf1dcbc, dir: [-0.45, 1, 0.55] },
  kitchen: { top: 0xeef7fa, bot: 0xd4e6ec, sun: 0xffffff, sunI: 2.3, sky: 0xf6fbff, gnd: 0x7f8f95, hemiI: 1.7, fog: 0xe4f0f4, dir: [-0.3, 1, 0.4] },
  bath: { top: 0xdff2fb, bot: 0xb9dcee, sun: 0xeaf6ff, sunI: 2.0, sky: 0xe6f6ff, gnd: 0x6f9fb0, hemiI: 1.7, fog: 0xd2ecf7, dir: [-0.35, 1, 0.5] },
  bed: { top: 0x8f7fc9, bot: 0xf2c6b6, sun: 0xffc890, sunI: 2.3, sky: 0xffe2c8, gnd: 0x8a6a7a, hemiI: 1.45, fog: 0xf0cfc4, dir: [-0.6, 0.55, 0.65] },
  storm: { top: 0x3b3f73, bot: 0x9a96c8, sun: 0xd8dcff, sunI: 1.9, sky: 0xc9cdff, gnd: 0x4a4a6a, hemiI: 1.5, fog: 0x9a9cc4, dir: [-0.4, 1, 0.5] },
  party: { top: 0x5b4a9e, bot: 0xd9a6c2, sun: 0xffe2b0, sunI: 2.0, sky: 0xffe8d0, gnd: 0x8a6a7a, hemiI: 1.6, fog: 0xd8b8c8, dir: [-0.45, 1, 0.55] },
};
const ROOM_KEYS = [
  [-1e9, 'living'],
  [SEC_S[4] - 6, 'living'],
  [SEC_S[4] + 10, 'kitchen'],
  [SEC_S[5] - 18, 'kitchen'],
  [SEC_S[5] - 2, 'bath'],
  [SEC_S[7] - 6, 'bath'],
  [SEC_S[7] + 8, 'bed'],
  [N_.spring[0] + 6, 'bed'],
  [N_.crest[0], 'storm'],
  [N_.landing[0], 'storm'],
  [S_FIN + 6, 'party'],
  [1e9, 'party'],
];

// 결승선을 지나는 때(1등 0초부터): 등수마다 사이를 두되 당첨 등수 앞뒤는 더 벌린다(누가 그 자리로 들어오는지 보이게) ·
// 마지막 당첨 등수 뒤로는 빨리 들어온다(모두 들어오게) · 1~DUEL등(막판 선두 다툼 무리)은 바짝 붙어 들어온다(사진 판정처럼)
const DUEL = 4;
function finishDelays(N, ranks) {
  const W = new Set(ranks);
  const last = Math.max(1, ...ranks);
  const S = clamp(0.34 * (N - 1), 0, 11);
  const g0 = N > 1 ? S / (N - 1) : 0;
  const pre = clamp(4 / ranks.length, 0.22, 0.42);
  const post = clamp(3 / ranks.length, 0.12, 0.28);
  const tail = Math.min(g0, 3.5 / Math.max(1, N - last));
  const D = new Float64Array(N + 2);
  for (let r = 2; r <= N; r++) {
    const top = r <= DUEL;
    let gap = Math.max(0.004, top ? Math.min(g0, 0.07) : r <= last ? g0 : tail);
    if (W.has(r)) gap += top ? Math.min(pre, 0.06) : pre;
    if (W.has(r - 1)) gap += top ? Math.min(post, 0.04) : post;
    D[r] = D[r - 1] + gap;
  }
  return D;
}

const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _v1 = new Vector3();
const _v2 = new Vector3();
const _s1 = new Vector3();
const _c = new Color();
const _c2 = new Color();
const _f = {};
const _f2 = {};
const _f3 = {};
const _bk = {};
const _bx = new Vector3();
const _by = new Vector3();
const _bz = new Vector3();
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const TINT = [null, 0xffa04a, 0x8f9cff, 0xffe066, 0xff6b6b, 0xcff4ff]; // 1 부스터(주황) · 2 번개 맞음(푸르스름) · 3 방패(금빛) · 4 자석(빨강) · 5 얼음(하늘)

// 공 위치(가운데)와 그 자리의 앞 · 위 · 오른쪽 — 사람마다 다른 옆 자리(lane)·갈림길(br)
const _P = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, ux: 0, uy: 1, uz: 0, rx: 1, ry: 0, rz: 0, water: 0, vis: true, scale: 1, spin: 0 };

export const MARBLE3D = {
  // 집 한 채(거실 · 부엌 · 욕실 · 침실)와 레일 · 못 판 · 가구 · 장애물(g3d-marble-set.js) · 공(투명 공 · 띠 · 그림자 — 사람 수만큼 인스턴스) · 아이템 모양
  build(g) {
    this.hide(g);
    const grp = new Group();
    g.scene.add(grp);
    const K = (g.MK = { grp, mats: [], anim: {}, cams: {} });
    const mat = (color, opts = {}) => {
      const m = new MeshLambertMaterial({
        color,
        flatShading: !!opts.flat,
        transparent: opts.opacity != null,
        opacity: opts.opacity ?? 1,
        emissive: opts.glow ?? 0x000000,
        side: opts.double ? 2 : 0,
        depthWrite: opts.opacity == null || opts.opacity > 0.9,
      });
      K.mats.push(m);
      return m;
    };
    const basic = (color, opts = {}) => {
      const m = new MeshBasicMaterial({ color, transparent: opts.opacity != null, opacity: opts.opacity ?? 1, depthWrite: opts.opacity == null, side: opts.double ? 2 : 0 });
      K.mats.push(m);
      return m;
    };
    const add = (geo, m, x = 0, y = 0, z = 0, parent = grp) => {
      const mesh = new Mesh(geo, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    K.mat = mat;
    K.basic = basic;
    K.add = add;
    g.grass.visible = false;
    // 빛(방마다 바꾼다 — 숨길 때 되돌린다)
    K.hemi = g.scene.children.find((o) => o.isHemisphereLight);
    K.sun = g.scene.children.find((o) => o.isDirectionalLight);
    K.light0 = {
      hemiC: K.hemi?.color.getHex(),
      hemiG: K.hemi?.groundColor.getHex(),
      hemiI: K.hemi?.intensity,
      sunC: K.sun?.color.getHex(),
      sunI: K.sun?.intensity,
      sunP: K.sun?.position.clone(),
      fog: g.scene.fog?.color.getHex(),
    };
    this.buildTrack(K);
    buildSet(g, K);
    // 공: 투명 껍질 · 굴러가는 띠(옷 색) · 그림자
    const max = 1100;
    const shellM = new MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, emissive: 0x222222 });
    const bandM = new MeshLambertMaterial({ color: 0xffffff });
    const shadowM = new MeshBasicMaterial({ color: 0x1b1420, transparent: true, opacity: 0.22, depthWrite: false });
    const shieldM = new MeshLambertMaterial({ color: 0xffd23f, transparent: true, opacity: 0.32, depthWrite: false, emissive: 0x5a4400 });
    K.mats.push(shellM, bandM, shadowM, shieldM);
    K.shell = new InstancedMesh(new SphereGeometry(BR, 18, 12), shellM, max);
    K.band = new InstancedMesh(new TorusGeometry(BR * 0.99, 0.085, 5, 26), bandM, max);
    K.ring = new InstancedMesh(new TorusGeometry(BR * 0.99, 0.06, 4, 26), bandM, max);
    K.shade = new InstancedMesh(new CircleGeometry(0.95, 14).rotateX(-Math.PI / 2), shadowM, max);
    K.shield = new InstancedMesh(new SphereGeometry(BR * 1.45, 16, 10), shieldM, 96);
    for (const im of [K.shell, K.band, K.ring, K.shade, K.shield]) {
      for (let i = 0; i < im.count; i++) im.setMatrixAt(i, ZERO);
      im.count = im === K.shield ? 96 : 0;
      im.frustumCulled = false;
      grp.add(im);
    }
    K.shell.renderOrder = 2;
    K.shield.renderOrder = 3;
    // 바나나 껍질(레일 위에 떨어져 있다가 밟히면 휙) · 뒤로 보내기 구슬(쏜 공 → 맞을 공)
    const peelM = mat(0xffd23f, { flat: true });
    const tipM = mat(0x6a4a20, { flat: true });
    K.peels = [];
    for (let i = 0; i < 16; i++) {
      const pg = new Group();
      for (let k = 0; k < 3; k++) {
        const a = (k * 2 * Math.PI) / 3;
        add(new SphereGeometry(0.55, 8, 6).scale(1.6, 0.35, 0.6).translate(0.75, 0, 0).rotateY(a), peelM, 0, 0.18, 0, pg);
      }
      add(new CylinderGeometry(0.14, 0.18, 0.5, 6), tipM, 0, 0.42, 0, pg);
      pg.visible = false;
      grp.add(pg);
      K.peels.push(pg);
    }
    // 뒤로 보내기 · 얼음 구슬(쏜 공 → 맞을 공 — 쓸 때마다 색을 바꾼다)
    K.orbs = [];
    for (let i = 0; i < 10; i++) {
      const og = new Group();
      const core = basic(0xb36bff);
      const halo = basic(0xe6ccff, { opacity: 0.35 });
      add(new SphereGeometry(0.55, 12, 8), core, 0, 0, 0, og);
      add(new SphereGeometry(1.0, 12, 8), halo, 0, 0, 0, og);
      og.userData = { core, halo };
      og.visible = false;
      grp.add(og);
      K.orbs.push(og);
    }
    // 미사일(흰 몸통 · 빨간 머리 · 날개 — 앞이 +z)
    K.missiles = [];
    const mBody = mat(0xffffff, { flat: true });
    const mRed = mat(0xe24b4a, { flat: true });
    for (let i = 0; i < 8; i++) {
      const mg = new Group();
      add(new CylinderGeometry(0.24, 0.24, 1.5, 10).rotateX(Math.PI / 2), mBody, 0, 0, 0, mg);
      add(new ConeGeometry(0.24, 0.6, 10).rotateX(Math.PI / 2), mRed, 0, 0, 1.05, mg);
      for (const a of [0, Math.PI / 2]) add(new BoxGeometry(0.9, 0.06, 0.4).rotateZ(a), mRed, 0, 0, -0.6, mg);
      mg.visible = false;
      grp.add(mg);
      K.missiles.push(mg);
    }
    // 자석(빨간 말굽 · 은색 끝 — 공 위에 떠서 앞 공 쪽으로 끌려간다)
    K.magnets = [];
    const gRed = mat(0xe24b4a, { flat: true });
    const gSteel = mat(0xd8dde3, { flat: true });
    for (let i = 0; i < 14; i++) {
      const g2 = new Group();
      for (const sx of [-1, 1]) {
        add(new BoxGeometry(0.42, 1.0, 0.42), gRed, sx * 0.5, 0.2, 0, g2);
        add(new BoxGeometry(0.44, 0.32, 0.44), gSteel, sx * 0.5, -0.42, 0, g2);
      }
      add(new BoxGeometry(1.42, 0.42, 0.42), gRed, 0, 0.71, 0, g2);
      g2.visible = false;
      grp.add(g2);
      K.magnets.push(g2);
    }
    // 얼음(공을 감싸는 투명한 하늘색 상자)
    const iceM = new MeshLambertMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.5, depthWrite: false, emissive: 0x2a4a5a });
    K.mats.push(iceM);
    K.ice = new InstancedMesh(new BoxGeometry(2.7, 2.7, 2.7), iceM, 48);
    for (let i = 0; i < 48; i++) K.ice.setMatrixAt(i, ZERO);
    K.ice.frustumCulled = false;
    K.ice.renderOrder = 3;
    grp.add(K.ice);
  },

  // 레일: 구간마다 색(거실 주황 · 부엌 청록 · 욕실 흰색과 파랑 테두리 · 침실 보라 · 회오리 점프대 남보라) · 양옆 낮은 벽 · 높은 곳은 받침 기둥
  // (갈림길·세면대는 g3d-marble-set.js 가 따로 — 공중(점프)은 레일 없음 · 회오리는 바깥이 높게 기운다)
  buildTrack(K) {
    const COL = { 1: 0xff8a2a, 2: 0xff8a2a, 3: 0xff8a2a, 4: 0x22b3a0, 5: 0xf4f8fb, 6: 0xf4f8fb, 7: 0x9b6bff, 8: 0x9b6bff, 9: 0x6c5cff };
    const RAIL = { 1: 0xffc23a, 2: 0xffc23a, 3: 0xffc23a, 4: 0x8ef0e0, 5: 0x4aa3df, 6: 0x4aa3df, 7: 0xffd166, 8: 0xffd166, 9: 0x7df9ff };
    const skip = (s) => (s >= NAMED.fork[0] + 6 && s <= NAMED.fork[1] - 6) || (s >= NAMED.sink[0] && s <= NAMED.sink[1]);
    const runs = [];
    let cur = null;
    for (let j = 0; j < PATH.n; j++) {
      const s = S1 + j * STEP;
      const ok = !PATH.AIR[j] && !skip(s);
      const sec = PATH.SEC[j];
      if (ok && cur && cur.sec === sec) cur.b = j;
      else {
        if (cur && cur.b > cur.a) runs.push(cur);
        cur = ok ? { a: Math.max(0, j - 1), b: j, sec } : null;
      }
    }
    if (cur && cur.b > cur.a) runs.push(cur);
    const sup = [];
    const f = {};
    for (const r of runs) {
      const floor = [];
      const rail = [];
      const pos = [];
      const nor = [];
      const rp = [];
      const rn = [];
      for (let j = r.a; j <= r.b; j++) {
        const s = S1 + j * STEP;
        frame(s, f);
        banked(f, _bk);
        const { x, y, z, hw } = f;
        pos.push(x - _bk.bx * hw, y - _bk.by * hw, z - _bk.bz * hw, x + _bk.bx * hw, y + _bk.by * hw, z + _bk.bz * hw);
        nor.push(_bk.bux, _bk.buy, _bk.buz, _bk.bux, _bk.buy, _bk.buz);
        for (const sd of [-1, 1]) {
          const ex = x + _bk.bx * hw * sd;
          const ey = y + _bk.by * hw * sd;
          const ez = z + _bk.bz * hw * sd;
          rp.push(ex, ey, ez, ex + _bk.bux * 0.9, ey + _bk.buy * 0.9, ez + _bk.buz * 0.9);
          rn.push(-_bk.bx * sd, -_bk.by * sd, -_bk.bz * sd, -_bk.bx * sd, -_bk.by * sd, -_bk.bz * sd);
        }
        // 받침 기둥(가구 위가 아니고 높이 뜬 곳 · 12m 마다 — 회오리는 가운데 기둥에서 팔을 뻗어 받친다)
        const onFurn = ['fork', 'table', 'tableTurn', 'sink', 'pinball', 'liftIn', 'tornado', 'podium', 'loop'].some((k) => s >= NAMED[k][0] - 1 && s <= NAMED[k][1] + 1);
        if (!onFurn && y > 1.4 && PATH.LF[j] < 0 && j % 48 === 0) sup.push(new CylinderGeometry(0.35, 0.45, y - 0.2, 7).translate(x, (y - 0.2) / 2, z));
      }
      const n = r.b - r.a + 1;
      const idx = [];
      for (let i = 0; i < n - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
      const g1 = new BufferGeometry();
      g1.setAttribute('position', new Float32BufferAttribute(pos, 3));
      g1.setAttribute('normal', new Float32BufferAttribute(nor, 3));
      g1.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
      floor.push(g1);
      // 벽: 양옆 띠(같은 쪽끼리 이어 붙인다)
      for (const sd of [0, 1]) {
        const p2 = [];
        const n2 = [];
        for (let i = 0; i < n; i++) {
          const o = (i * 2 + sd) * 6;
          p2.push(...rp.slice(o, o + 6));
          n2.push(...rn.slice(o, o + 6));
        }
        const g2 = new BufferGeometry();
        g2.setAttribute('position', new Float32BufferAttribute(p2, 3));
        g2.setAttribute('normal', new Float32BufferAttribute(n2, 3));
        g2.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
        rail.push(g2);
      }
      K.add(merge(floor), K.mat(COL[r.sec], { double: true }));
      K.add(merge(rail), K.mat(RAIL[r.sec], { double: true }));
    }
    if (sup.length) K.add(merge(sup), K.mat(0xd9c7a8, { flat: true }));
  },

  hide(g) {
    const K = g.MK;
    if (!K) return;
    dropGroup(g.scene, K.grp);
    for (const m of K.mats) m.dispose();
    if (g.grass) g.grass.visible = true;
    const L = K.light0;
    if (K.hemi && L) {
      K.hemi.color.setHex(L.hemiC);
      K.hemi.groundColor.setHex(L.hemiG);
      K.hemi.intensity = L.hemiI;
    }
    if (K.sun && L) {
      K.sun.color.setHex(L.sunC);
      K.sun.intensity = L.sunI;
      K.sun.position.copy(L.sunP);
    }
    if (g.scene.fog && L?.fog != null) g.scene.fog.color.setHex(L.fog);
    if (g.el) g.el.style.background = '';
    g.hero = null;
    g.MK = null;
  },

  // 장면 시작. d.cast: [id, 이름, 0, 꽝 1/당첨 0, 결승 등수] 전원 · d.last.ranks: 당첨 등수
  // finale: 우승자 발표(done) — 당첨 단상에서 우승자(d.winners: [id, 이름, 들어온 등수] — 봇 양보까지 반영)가 만세
  start(g, d, finale = false) {
    const K = g.MK;
    const L = d.last ?? {};
    const R = (g.rv = {
      L,
      marble: true,
      finale,
      still: finale,
      ev: [],
      evI: 0,
      calls: [],
      shake: [],
      flash: [],
      tEnd: Infinity,
      tPop: Infinity,
      closeups: [],
      tTense: Infinity,
      balls: [],
      hits: [],
      blocks: [],
      peels: [],
      sends: [],
      zap: null,
    });
    R.seed = 1 + Math.floor(g.roll() * 2147483000);
    let rows = finale ? (d.winners ?? []).map(([id, name, pick], i) => [id, name, 0, 0, Number(pick) || i + 1]) : (d.cast ?? []).slice();
    // 큰 화면 명단이 늦으면(드물다) 이름 없는 공으로 채운다(등수 차례로 · 당첨 등수는 last.ranks)
    if (!finale && !rows.length) {
      const rs = L.ranks ?? [1];
      for (let r = 1; r <= Math.max(2, L.entrants ?? 2); r++) rows.push([g.anonId(), '', 0, rs.includes(r) ? 0 : 1, r]);
    }
    rows = rows.map(([id, name, , out, rank]) => [id, name, out | 0, rank | 0]);
    // 등수가 비거나 겹치면(옛 명단 · 드물다) 차례로 다시 매긴다
    if (!finale) {
      rows.sort((a, b) => (a[3] || 1e9) - (b[3] || 1e9) || a[0] - b[0]);
      rows.forEach((r, i) => (r[3] = i + 1));
    }
    R.total = rows.length;
    R.winners = rows.filter((r) => !r[2]).length;
    R.ranks = finale ? rows.map((r) => r[3]) : (L.ranks?.length ? L.ranks.slice() : rows.filter((r) => !r[2]).map((r) => r[3]));
    // 통에 담기는 자리: id 로 섞은 차례 — 앞(못 판 쪽) 아래층부터 쏟아진다
    const order = rows.map((r) => r[0]).sort((a, b) => unit(Math.abs(a) * 7919 + 13) - unit(Math.abs(b) * 7919 + 13));
    const slotOf = new Map(order.map((id, q) => [id, q]));
    const N = rows.length;
    for (const [id, name, out, rank] of rows) {
      const c = g.addChar(id, name, 0, 0);
      c.s = CS;
      const u1 = unit(Math.abs(id) * 7919 + 13);
      const u2 = unit(Math.abs(id) * 104729 + 7);
      const u3 = unit(Math.abs(id) * 31 + 5);
      const u4 = unit(Math.abs(id) * 2654435 + 17);
      const q = slotOf.get(id);
      const col = q % 20;
      const rowI = Math.floor(q / 20);
      const deep = rowI % 10;
      const layer = Math.floor(rowI / 10);
      c.plan = {
        kind: 'marble',
        out,
        rank,
        seed: u1 * 6.28,
        hop: [(col - 9.5) * 1.3 + (layer % 2) * 0.6, BOARD.top + 1.6 + layer * 1.25, BOARD.z - 2.2 - deep * 1.3],
        hx: (col - 9.5) * 1.22,
        D0: (3.6 * (deep + layer * 1.6 + u2 * 0.6)) / Math.max(1, Math.min(10, Math.ceil(N / 20)) + Math.floor(N / 200) * 1.6 + 0.6),
        A: 0.22 + 0.22 * u3,
        lamT: 11 + 8 * u4,
        ph: u2 * 6.28,
        llam: 90 + 70 * u3,
        lph: u4 * 6.28,
        Bend: 0.13 + 0.07 * unit(Math.abs(id) * 7121 + 3),
        Pend: 2.8 + 0.8 * unit(Math.abs(id) * 3301 + 9),
        phE: unit(Math.abs(id) * 9029 + 1) * 6.28,
        E: 0,
        items: [],
        backs: [],
        off: [0],
        branches: [1],
        br: 1,
        run: 0,
        s: 0,
        fly: null,
        tCross: Infinity,
        tint: 0,
      };
      const p = c.plan;
      // 못 판 맨 아래 칸: 셋에 하나쯤은 '?' 아이템 칸, 나머지는 가까운 칸
      const pickNear = (list) => list.reduce((b, i) => (Math.abs(SLOTX[i] - p.hx) < Math.abs(SLOTX[b] - p.hx) ? i : b), list[0]);
      p.slot = u3 < 0.35 ? pickNear(QSLOTS) : pickNear(GOOD.filter((i) => Math.abs(SLOTX[i] - p.hx) < 7.5 || u3 > 0.85));
      p.xEnd = SLOTX[p.slot] + (u4 - 0.5) * 1.6;
      p.l0 = clamp(-p.xEnd / (BOARD.hw - BR - 0.35), -0.95, 0.95);
      R.balls.push(c);
    }
    if (finale) {
      this.finale(g, R);
      return;
    }
    this.plans(g, R);
    R.finishList = R.balls.slice().sort((a, b) => a.plan.tCross - b.plan.tCross);
    R.finT = R.finishList.map((c) => c.plan.tCross);
    R.tFin1 = R.finT[0];
    R.tFinAll = R.finT[R.finT.length - 1];
    const wins = R.finishList.filter((c) => !c.plan.out);
    R.tWinLast = wins.length ? wins[wins.length - 1].plan.tCross : R.tFin1;
    R.winList = wins;
    this.parking(g, K, R);
    this.villain(g, R);
    this.closeups(g, R);
    this.plan(g, R);
    R.rankAt = -9;
  },

  // ── 사람마다 길 ───────────────────────────────────────────
  // 늦음 d(s) = 출발 차례 D0 → (결승 늦음에서 아이템·뒤로 날아간 만큼을 뺀) E 로 부드럽게(기본 빠르기 때 기준) + 출렁 + 아이템(부스터 − · 바나나 · 번개 +)
  d(p, s) {
    return this.dBase(p, s) + this.endg(p, s);
  },
  dBase(p, s) {
    const t = tAt(s);
    const u = uOf(t);
    let v = p.D0 + (p.E - p.D0) * smooth(u) + p.A * Math.sin((2 * Math.PI * t) / p.lamT + p.ph) * Math.sin(Math.PI * u);
    for (const it of p.items) if (s > it.s0) v += it.amt * smooth((s - it.s0) / it.len);
    return v;
  },

  // 막판: ① 뒤집기 — 핀볼(⑧)에서 천천히 벌어졌다가(Kend + 면 뒤로 · − 면 앞으로) 발사대부터 결승선까지 다시 좁혀진다(당첨될 공은 뒤에서 치고 올라오게)
  //       ② 엎치락뒤치락 — 발사대부터 사람마다 다른 박자(Pend)·크기(Bend)로 앞뒤로 출렁
  //       ③ 선두 다툼(2026-10-20 사장님 "마지막에 엎치락뒤치락 빠르게 움직이는 게 중요") — 결승 1~4등이 한 박자 고리에 앉아
  //          차례로 쭉 치고 나갔다 밀려난다(1위가 계속 바뀌고 1등은 결승선 바로 앞에서 앞선다). 셋 다 결승선에서 0이라 등수는 서버가 정한 그대로
  endg(p, s) {
    if (s <= N_.pinball[0] || s >= S_FIN) return 0;
    const gk = gAt(s);
    const v = (gk - GE0) / (GFIN - GE0);
    const gw = smooth((gk - GC0) / (GE0 - GC0));
    let e = (p.Kend ?? 0) * gw * (1 - smooth(v));
    if (v > 0) e += p.Bend * Math.sin((2 * Math.PI * (gk - GE0)) / p.Pend + p.phE) * smooth(v / 0.18) * (1 - smooth((v - 0.82) / 0.18));
    const D = p.duel;
    if (D) {
      // 모으기(선두 다툼 무리는 핀볼 뒤로 날아가는 일이 없다 — 마지막 길의 off)
      e -= gw * (this.dBase(p, s) + p.off[p.backs.length] - p.Dt);
      if (gk > GE0 - 1) e += D.A * Math.sin(D.om * (gk - GE0) + D.ph) * smooth((gk - GE0 + 1) / 1.4) * (1 - smooth((v - 0.8) / 0.2));
    }
    return e;
  },

  // d 의 기울기(코스 1m 에 몇 초)
  dd(p, s) {
    const t = tAt(s);
    const tv = 1 / vAt(s);
    const u = uOf(t);
    const du = u > 0 && u < 1 ? tv / TSPAN : 0;
    const w = (2 * Math.PI) / p.lamT;
    let g = (p.E - p.D0) * 6 * u * (1 - u) * du;
    g += p.A * (Math.cos(w * t + p.ph) * w * tv * Math.sin(Math.PI * u) + Math.sin(w * t + p.ph) * Math.cos(Math.PI * u) * Math.PI * du);
    for (const it of p.items) {
      const x = (s - it.s0) / it.len;
      if (x > 0 && x < 1) g += (it.amt * 6 * x * (1 - x)) / it.len;
    }
    if (s > N_.pinball[0] - 0.1 && s < S_FIN + 0.1) g += (this.endg(p, s + 0.05) - this.endg(p, s - 0.05)) / 0.1;
    return g;
  },

  // 달리는 j 번째 길(뒤로 날아간 횟수 j)에서 코스 자리 s 에 닿는 때
  tRun(p, j, s) {
    return tAt(s) + this.d(p, s) + p.off[j];
  },

  // 처음 그 자리를 지나는 때(아이템 · 아이템 상자)
  passT(p, s) {
    const B = p.backs;
    for (let j = 0; j <= B.length; j++) {
      const lo = j ? B[j - 1].sb : 0;
      const hi = j < B.length ? B[j].sa : S_END;
      if (s >= lo && s <= hi) return this.tRun(p, j, s);
    }
    return Infinity;
  },

  // E(늦음의 끝)를 풀고 뒤로 날아가는 때 · 길마다 덧붙는 늦음(off) · 결승선을 지나는 때를 정한다(결승 늦음 Dt 에 꼭 맞게)
  solve(p) {
    const sm = (s) => smooth(uOf(tAt(s)));
    const wob = (s) => {
      const t = tAt(s);
      return p.A * Math.sin((2 * Math.PI * t) / p.lamT + p.ph) * Math.sin(Math.PI * uOf(t));
    };
    const Ib = (s) => {
      let v = 0;
      for (const it of p.items) if (s > it.s0) v += it.amt * smooth((s - it.s0) / it.len);
      return v;
    };
    let Itot = 0;
    for (const it of p.items) Itot += it.amt;
    let B = 0;
    let C = 0;
    for (const k of p.backs) {
      B += sm(k.sa) - sm(k.sb);
      C += k.tau + tAt(k.sa) - tAt(k.sb) + wob(k.sa) - wob(k.sb) + Ib(k.sa) - Ib(k.sb) + this.endg(p, k.sa) - this.endg(p, k.sb);
    }
    p.E = (p.Dt - Itot - C + p.D0 * B) / (1 + B);
    p.off = [0];
    p.backs.forEach((k, j) => {
      k.ta = this.tRun(p, j, k.sa);
      k.tb = k.ta + k.tau;
      p.off.push(k.tb - tAt(k.sb) - this.d(p, k.sb));
    });
    p.tCross = this.tRun(p, p.backs.length, S_FIN);
  },

  // 너무 몰아붙이지 않나: 부스터 자리에서 기본 빠르기의 3배 가까이 넘게 빨라지지 않게(나머지 아이템은 늦추기만 한다) · 늦음 끝이 너무 멀지 않게
  sane(p) {
    if (Math.abs(p.E - p.D0) > 10) return false;
    for (const it of p.items) {
      if (it.kind !== 'boost' && it.kind !== 'magnet') continue;
      for (let s = it.s0; s < it.s0 + it.len; s += 1) {
        const tv = 1 / vAt(s);
        if (tv + this.dd(p, s) < 0.35 * tv) return false;
      }
    }
    return true;
  },

  // 막판 출렁이 너무 세지 않나(기본 빠르기의 30% 밑으로 늦어지거나 거꾸로 가지 않게 — 2m 마다)
  saneEnd(p) {
    for (let s = N_.pinball[0]; s < S_FIN; s += 2) {
      const tv = 1 / vAt(s);
      if (tv + this.dd(p, s) < 0.3 * tv) return false;
    }
    return true;
  },

  // 사람마다: 결승 늦음(등수) → 회오리 장애물(셋에 둘쯤 — 마지막에 순위가 자주 바뀌게) · 못 판 핀볼 범퍼 · 나머지 구간 장애물·뒤로 보내기·미사일
  // (많이 늦어야 하는 사람일수록) · 바나나·얼음(조금 늦어야) · 부스터·자석·순간이동(앞당겨야) · 방패 → 번개(회오리 들어갈 때 선두 몇 명) ·
  // 쏜 사람·떨군 사람 · 아이템 상자를 지나는 때. 날아가는 일(backs)은 뒤로(sb < sa)도 앞으로(sb > sa — 함정문·순간이동)도 된다
  plans(g, R) {
    const N = R.balls.length;
    const DT = finishDelays(N, R.ranks);
    const sMax = N_.crest[0] - 10; // 아이템은 꼭대기 전까지(회오리는 번개·장애물 차례)
    // 선두 다툼 고리: 1·3·4·2등 차례로 박자를 90°씩 — 고리 이웃끼리 결승 틈이 작아 누구나 한 번씩 앞설 수 있게 ·
    // 크기는 그 틈만큼(0.22~0.42초) · 빠르기는 기본의 약 0.6~2배 안에서 · 1등이 회오리 끝 무렵 가장 앞서게(점프대로는 그 차례대로 날아간다)
    const KD = Math.min(DUEL, N);
    const ring = KD >= 4 ? [1, 3, 4, 2] : KD === 3 ? [1, 2, 3] : [1, 2];
    let adj = 0;
    for (let i = 0; i < KD; i++) adj = Math.max(adj, Math.abs(DT[ring[i]] - DT[ring[(i + 1) % KD]]));
    const dA = clamp(0.8 * adj + 0.1, 0.22, 0.42);
    const dOm = Math.min((2 * Math.PI) / 3, 0.48 / dA);
    const dPh = 1.5 * Math.PI - dOm * 0.93 * (GFIN - GE0);
    const dEdge = DT[KD] - 0.3;
    R.dEdge = dEdge;
    for (const c of R.balls) {
      const p = c.plan;
      const r = rng(hash(Math.abs(c.id) * 7919 + R.seed));
      p.Dt = DT[p.rank] ?? 0;
      const clash = (a, b) =>
        p.backs.some((k) => a < Math.max(k.sa, k.sb) + 3 && b > Math.min(k.sa, k.sb) - 3) || p.items.some((it) => a < it.s0 + it.len + 8 && b > it.s0 - 8);
      const push = (e) => {
        p.backs.push(e);
        p.backs.sort((a, b) => a.sa - b.sa);
        return e;
      };
      const cost = (e) => e.tau + tAt(e.sa) - tAt(e.sb);
      // 뒤로 날아가는 일: 구간 k 의 장애물(style 을 정하면 그것만) · 아니면 넷에 하나쯤 남이 쏜 뒤로 보내기·미사일
      const addBack = (k, style = null) => {
        const list = SPOTS[k].filter((x) => !x.fwd && (!style || x.style === style));
        let sa;
        let sb;
        let spot;
        if (!style && (r() < 0.25 || !list.length)) {
          for (let tr = 0; tr < 10 && sa == null; tr++) {
            const s = lerp(SEC_S[k] + 6, SEC_S[k + 1] - 6, r());
            if (groundOk(s)) sa = s;
          }
          if (sa == null) return null;
          const ms = r() < 0.5;
          sb = sa - (ms ? lerp(14, 22, r()) : lerp(20, 32, r()));
          spot = ms ? { style: 'missile', tau: 1.2, h: 8 } : { style: 'send', tau: 1.2, h: 7 };
        } else {
          if (!list.length) return null;
          spot = list[Math.floor(r() * list.length) % list.length];
          sa = spot.s;
          sb = spot.to ?? sa - lerp(spot.back[0], spot.back[1], r());
        }
        for (const w of WALL_S) if (sa > w && sb < w + 3) sb = w + 3;
        sb = Math.max(sb, S1 + 4);
        for (let gd = 0; gd < 400 && !groundOk(sb); gd++) sb -= 0.5;
        if (sb > sa - 4 || clash(sb, sa)) return null;
        return push({ k, style: spot.style, sa, sb, tau: spot.tau, h: spot.h ?? 3, branch: spot.branch, spin: (r() - 0.5) * 20 });
      };
      // 앞으로 뛰는 일: 회오리 함정문(한 바퀴 아래 레일로 쏙 — 지름길) · 순간이동(18~32m 앞으로 — 방 벽은 넘지 않게)
      const addFwd = (kind) => {
        let sa;
        let sb;
        let tau;
        let h;
        let k;
        if (kind === 'trap') {
          const pool = SPOTS[9].filter((x) => x.style === 'trap');
          const spot = pool[Math.floor(r() * pool.length) % pool.length];
          sa = spot.s;
          sb = spot.to;
          tau = spot.tau;
          h = spot.h;
          k = 9;
        } else {
          for (let tr = 0; tr < 12 && sb == null; tr++) {
            const a = lerp(S1 + 30, sMax - 40, r());
            const e = a + lerp(18, 32, r());
            if (!groundOk(a) || !groundOk(e) || WALL_S.some((w) => w > a - 3 && w < e + 3) || (p.duel && e > N_.pinball[0] - 3)) continue;
            sa = a;
            sb = e;
          }
          if (sb == null) return null;
          tau = 0.7;
          h = 1;
          k = frame(sa, _f).sec;
        }
        if (clash(sa, sb)) return null;
        return push({ k, style: kind, sa, sb, tau, h, spin: (r() - 0.5) * 10 });
      };
      // 못 판 핀볼 범퍼: 내 공이 지나는 길 가까이 있는 범퍼에 툭 — 옆으로 밀리며 위로 튕겼다가 다시 내려온다
      const addPinball = () => {
        for (const b of BUMPERS) {
          const u = (BOARD.top + BR - b.y) / (BOARD.top - BOARD.bot);
          if (u < 0.08 || u > 0.85) continue;
          const x = lerp(p.hx, p.xEnd, smooth(u)) + 1.1 * Math.sin(2 * Math.PI * (u * 6.5) + p.seed) * Math.sqrt(1 - u);
          if (Math.abs(x - b.x) > 2.6) continue;
          const sa = u * S1 - 0.6;
          const sb = Math.max(3, sa - lerp(4, 9, r()));
          if (clash(sb, sa)) continue;
          return push({ k: 1, style: 'pbump', sa, sb, tau: 0.6, h: 2.2, spin: (r() - 0.5) * 16, bump: BUMPERS.indexOf(b), side: x < b.x ? -1 : 1 });
        }
        return null;
      };
      const addItem = (kind, amt) => {
        for (let tr = 0; tr < 14; tr++) {
          const s0 = lerp(S1 + 24, sMax, r());
          let vm = 0;
          for (let s = s0; s < s0 + 40; s += 2) vm = Math.max(vm, vAt(s));
          const len = amt < 0 ? clamp(3.2 * Math.abs(amt) * vm, 16, 70) : kind === 'freeze' ? 3.5 : 9;
          if (s0 + len > sMax || !spanOk(s0 - 2, s0 + len + 2) || clash(s0, s0 + len)) continue;
          p.items.push({ kind, s0, len, amt });
          return true;
        }
        return false;
      };
      const uk = unit(Math.abs(c.id) * 5813 + 7);
      p.Kend = p.out ? lerp(-0.25, 0.6, uk) : 0.4 + 0.25 * uk;
      const di = KD >= 2 ? ring.indexOf(p.rank) : -1;
      p.duel = di >= 0 ? { A: dA, om: dOm, ph: dPh + (2 * Math.PI * di) / KD } : null;
      if (p.duel) {
        p.Kend = -0.3;
        p.Bend = 0;
      }
      let need = p.Dt - p.D0;
      // ① 회오리(⑨): 늦어야 하면 바람·회전 망치·범퍼(뒤로) · 앞당겨야 하면 함정문(한 바퀴 아래로) — 선두 다툼 무리는 빼고
      if (!p.duel && r() < 0.65) {
        const fwd = need < -0.5 || r() < 0.3;
        let e = fwd ? addFwd('trap') : addBack(9, ['gust', 'hammer', 'tbump'][Math.floor(r() * 3) % 3]);
        // 뒤로 날아갈 공은 그만큼 앞서 있어야 한다 — 선두 다툼 무리보다 0.3초 넘게 앞서 달아나지 않을 때만(멀리 혼자 앞서 1위를 오래 차지하지 않게)
        if (e && !fwd && p.Dt - cost(e) < dEdge) {
          p.backs.splice(p.backs.indexOf(e), 1);
          e = null;
        }
        if (e) need -= cost(e);
      }
      // ② 못 판 핀볼 범퍼: 늦어도 되면 자주 · 아니어도 가끔
      if (r() < (need > 0.3 ? 0.75 : 0.3)) {
        const e = addPinball();
        if (e) need -= cost(e);
      }
      // ③ 나머지 구간 장애물 · 뒤로 보내기 · 미사일(한 번에 2~3초쯤 늦어진다): 많이 늦어야 하면 많이(3번까지) · 조금 늦어도 가끔 한 번
      let nSet = need > 2.4 ? Math.min(3, Math.floor((need - 0.4) / 2.7)) : 0;
      if (!nSet && need > 0.6 && r() < 0.3) nSet = 1;
      const secs = p.duel ? [2, 3, 4, 5, 6, 7] : [2, 3, 4, 5, 6, 7, 8];
      for (let i = secs.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [secs[i], secs[j]] = [secs[j], secs[i]];
      }
      secs.length = nSet;
      for (const k of secs) {
        const e = addBack(k);
        if (e) need -= cost(e);
      }
      // ④ 조금 늦어야 하면 바나나 · 얼음(남이 던진 얼음 구슬에 꽁꽁)
      if (need > 0.9 && r() < 0.6) {
        const a = lerp(0.5, 0.8, r());
        if (addItem(r() < 0.6 ? 'banana' : 'freeze', a)) need -= a;
      }
      // ⑤ 앞당겨야 하면 부스터 · 자석 · 순간이동(3번까지) — 가끔은 그냥
      let nB = need < -0.5 ? Math.min(3, Math.ceil((-need - 0.2) / 0.75)) : r() < 0.18 ? 1 : 0;
      while (nB-- > 0) {
        const x = r();
        if (x < 0.22) {
          const e = addFwd('tele');
          if (e) {
            need -= cost(e);
            continue;
          }
        }
        const a = lerp(0.55, 0.85, r());
        if (addItem(x < 0.6 ? 'boost' : 'magnet', -a)) need += a;
      }
      p.items.sort((a, b) => a.s0 - b.s0);
      // 갈림길: 그 구간 장애물이 정한 갈래, 아니면 옆 자리대로(지름길은 덜 붐비게) — 지름길 구멍에 빠졌다 나오면 다른 갈래로
      const l = this.laneAt(p, N_.fork[0]);
      let b0 = l < -0.33 ? 0 : l > 0.33 ? 2 : 1;
      if (b0 === 2 && unit(Math.abs(c.id) * 61 + 3) < 0.5) b0 = 1;
      const hit2 = p.backs.find((k) => k.k === 2 && k.branch != null);
      if (hit2) b0 = hit2.branch;
      p.branches = [b0];
      for (const k of p.backs) {
        const prev = p.branches[p.branches.length - 1];
        p.branches.push(k.style === 'warp' ? (l < 0 ? 0 : 1) : prev);
      }
      p.br = p.branches[0];
      this.solve(p);
      // 너무 몰아붙이면(드물다) 아이템을 덜고 다시 — 그래도 안 되면 날아가는 일을 하나씩 덜어 낸다
      for (let tr = 0; tr < 6 && !this.sane(p); tr++) {
        if (p.items.length) p.items.pop();
        else if (p.backs.length) {
          p.backs.pop();
          p.branches.pop();
        }
        this.solve(p);
      }
      for (let tr = 0; tr < 3 && !this.saneEnd(p); tr++) {
        p.Bend *= 0.5;
        p.Kend *= 0.6;
        if (p.duel) p.duel.A *= 0.75;
        this.solve(p);
      }
    }
    this.leadGrid(R);
    this.lightning(g, R);
    this.links(g, R);
  },

  // 앞장선 공이 코스 자리 s 에 닿는 때(8m 마다 미리 — 구간 이름 · 아이템 상자 · '앞쪽' 판정)
  leadGrid(R) {
    const n = Math.ceil(S_FIN / 8) + 1;
    const T = new Float64Array(n).fill(Infinity);
    for (const c of R.balls) {
      const p = c.plan;
      for (let i = 0; i < n; i++) {
        const t = this.passT(p, Math.min(S_FIN, i * 8));
        if (t < T[i]) T[i] = t;
      }
    }
    R.leadT = T;
    R.secT = SEC_S.map((s) => this.leadAt(R, s));
  },
  leadAt(R, s) {
    const f = clamp(s / 8, 0, R.leadT.length - 1);
    const i = Math.min(R.leadT.length - 2, Math.floor(f));
    return lerp(R.leadT[i], R.leadT[i + 1], f - i);
  },

  // 그때 그 공이 있는 코스 자리(장면을 짤 때 — 지금 자리를 건드리지 않는다)
  sAtT(p, t) {
    const B = p.backs;
    let j = 0;
    while (j < B.length && t >= B[j].ta) j++;
    if (j > 0 && t < B[j - 1].tb) return { s: lerp(B[j - 1].sa, B[j - 1].sb, (t - B[j - 1].ta) / B[j - 1].tau), fly: true, run: j };
    return { s: this.solveS(p, j, t, j ? B[j - 1].sb : 0), fly: false, run: j };
  },

  // 번개(회오리에 들어설 때): 그때 앞선 몇 명이 맞아 작아지고 느려진다 — 맞을 사람은 그만큼 앞에 있다가 맞는다(결승 순서는 그대로).
  // 쏜 사람은 그 뒤 무리 가운데 한 명(참가자 이름 먼저)
  lightning(g, R) {
    const N = R.balls.length;
    const K = N >= 12 ? clamp(Math.round(N * 0.05), 2, 5) : N >= 4 ? 1 : 0;
    if (!K) return;
    const sL = N_.tornado[0] + 22;
    const tL = this.leadAt(R, sL) + 0.15;
    const pos = R.balls.map((c) => ({ c, ...this.sAtT(c.plan, tL) })).filter((x) => !x.fly && x.s > N_.spring[1] && x.s < S_FIN - 120);
    pos.sort((a, b) => b.s - a.s);
    const free = (p, s) => !p.backs.some((k) => Math.max(k.sa, k.sb) > s - 5 && Math.min(k.sa, k.sb) < s + 70) && !p.items.some((it) => it.s0 + it.len > s - 5 && it.s0 < s + 70);
    const pend = (p, s) => p.backs.reduce((a, k) => a + (k.sa > s && k.sb < k.sa ? k.tau + tAt(k.sa) - tAt(k.sb) : 0), 0);
    const ok = (x) => !x.c.plan.duel && x.c.plan.Dt - 0.8 - pend(x.c.plan, x.s) >= (R.dEdge ?? -9);
    const hits = pos.filter(ok).slice(0, K * 2).filter((x) => free(x.c.plan, x.s)).slice(0, K);
    if (!hits.length) return;
    const human = (c) => c.name && !c.name.startsWith('[조교]');
    const pool = pos.slice(K + 1, K + 14);
    const user = pool.find((x) => human(x.c))?.c ?? pool[0]?.c ?? null;
    for (const { c } of hits) {
      const p = c.plan;
      const it = { kind: 'zap', s0: Infinity, len: 40, amt: 0.8 };
      p.items.push(it);
      this.solve(p);
      const s = this.sAtT(p, tL).s;
      it.s0 = s;
      it.len = clamp(vAt(s) * 1.8, 20, Math.max(20, S_FIN - 8 - s));
      this.solve(p);
    }
    R.zap = { t: tL, s: sL, user, hits: hits.map((x) => x.c) };
  },

  // 아이템을 쓴 사람(뒤로 보내기 · 바나나)과 때 · 아이템 상자를 지나는 때 · 장애물에 맞는 때(장식 움직임) · 방패
  links(g, R) {
    const balls = R.balls;
    const N = balls.length;
    const human = (c) => c.name && !c.name.startsWith('[조교]');
    const sample = (k) => {
      if (N <= k) return balls;
      const out = [];
      const r = rng(R.seed + k * 31 + out.length);
      for (let i = 0; i < k; i++) out.push(balls[Math.floor(r() * N)]);
      return out;
    };
    for (const c of balls) {
      const p = c.plan;
      // 빠르기 아이템이 언제 · 어디서
      for (const it of p.items) {
        if (it.kind === 'zap') {
          it.t0 = R.zap.t;
          it.t1 = this.passT(p, it.s0 + it.len);
        } else {
          it.t0 = this.passT(p, it.s0);
          it.t1 = this.passT(p, it.s0 + it.len);
        }
        it.front = it.t0 - this.leadAt(R, it.s0) < 1.2;
      }
      // 날아가는 처음·끝 자리(그 길의 갈래로)
      p.backs.forEach((k, j) => {
        p.br = p.branches[j];
        const A = this.pos(p, k.sa, { ..._P });
        p.br = p.branches[j + 1] ?? p.branches[j];
        const B = this.pos(p, k.sb, { ..._P });
        k.P0 = [A.x, A.y, A.z];
        k.P1 = [B.x, B.y, B.z];
        k.c = c;
        k.front = k.ta - this.leadAt(R, k.sa) < 1.5;
        R.hits.push(k);
      });
      p.br = p.branches[0];
    }
    R.hits.sort((a, b) => a.ta - b.ta);
    R.hitT = R.hits.map((h) => h.ta);
    R.springT = balls
      .map((c) => this.passT(c.plan, N_.spring[0]))
      .filter((t) => Number.isFinite(t))
      .sort((a, b) => a - b);
    // 뒤로 보내기 · 미사일 · 얼음을 쏜 사람: 그때 맞을 공 뒤 3~45m 에 있던 공(참가자 이름 먼저)
    const shooter = (victim, s, t) => {
      let best = null;
      for (const o of sample(60)) {
        if (o === victim || o.plan.tCross <= t) continue;
        const q = this.sAtT(o.plan, t);
        if (q.fly) continue;
        const gap = s - q.s;
        if (gap < 3 || gap > 45) continue;
        if (!best || (human(o) && !human(best))) best = o;
        if (human(best)) break;
      }
      return best;
    };
    for (const h of R.hits) {
      if (h.style !== 'send' && h.style !== 'missile') continue;
      const lead = h.style === 'missile' ? 0.5 : 0.35;
      R.sends.push({ kind: h.style, t: h.ta, lead, c: h.c, front: h.front, user: shooter(h.c, h.sa, h.ta - lead) });
    }
    for (const c of balls) for (const it of c.plan.items) if (it.kind === 'freeze') R.sends.push({ kind: 'freeze', t: it.t0, lead: 0.35, c, front: it.front, user: shooter(c, it.s0, it.t0 - 0.35) });
    R.sends.sort((a, b) => a.t - b.t);
    // 바나나를 떨군 사람: 미끄러질 사람보다 0.6~4초 먼저 그 자리를 지난 공
    for (const c of balls) {
      for (const it of c.plan.items) {
        if (it.kind !== 'banana') continue;
        let drop = null;
        for (const o of sample(80)) {
          if (o === c) continue;
          const t = this.passT(o.plan, it.s0);
          if (t > it.t0 - 4 && t < it.t0 - 0.6 && (!drop || (human(o) && !human(drop.o)))) drop = { o, t };
        }
        const f = frame(it.s0, _f);
        const lat = this.laneAt(c.plan, it.s0) * Math.max(0.4, f.hw - BR - 0.35);
        R.peels.push({ c, it, by: drop?.o ?? null, tDrop: drop ? drop.t : it.t0 - 3, x: f.x + f.rx * lat, y: f.y, z: f.z + f.rz * lat, h: f.h });
      }
    }
    R.peels.sort((a, b) => a.tDrop - b.tDrop);
    // 아이템 상자: 상자마다(레일 위 다섯 칸) 지나는 때 — '?' 칸(못 판)은 그 칸으로 내려온 공
    R.qcross = QBOX.map(() => QLAT.map(() => []));
    for (const c of balls) {
      const p = c.plan;
      QBOX.forEach((s, q) => {
        if (q === 0) {
          if (!QSLOTS.includes(p.slot)) return;
          R.qcross[0][QSLOTS.indexOf(p.slot)].push(this.passT(p, s));
          return;
        }
        const l = this.laneAt(p, s);
        let bi = 0;
        for (let i = 1; i < QLAT.length; i++) if (Math.abs(QLAT[i] - l) < Math.abs(QLAT[bi] - l)) bi = i;
        R.qcross[q][bi].push(this.passT(p, s));
      });
    }
    for (const row of R.qcross) for (const list of row) list.sort((a, b) => a - b);
    // 방패: 뒤로 날아가는 일이 없는 몇 명 — 고양이 앞발 · 플리퍼 · 프라이팬 · 물줄기를 '팅!' 하고 막는다(얻은 상자부터 막을 때까지 금빛 막)
    for (const c of balls) {
      const p = c.plan;
      if (unit(Math.abs(c.id) * 389 + (R.seed % 9973)) > 0.2) continue;
      const cand = [...SPOTS[3].filter((x) => x.style === 'swat'), ...SPOTS[4].filter((x) => x.style === 'pan'), ...SPOTS[6], ...SPOTS[8]].filter((x) => !p.backs.some((k) => x.s > k.sb - 3 && x.s < k.sa + 3));
      if (!cand.length) continue;
      const spot = cand[Math.floor(unit(Math.abs(c.id) * 47 + 1) * cand.length) % cand.length];
      const t1 = this.passT(p, spot.s);
      let q0 = 0;
      for (let q = 1; q < QBOX.length; q++) if (QBOX[q] < spot.s - 10) q0 = q;
      R.blocks.push({ c, style: spot.style, s: spot.s, t0: this.passT(p, QBOX[q0]), t1, front: t1 - this.leadAt(R, spot.s) < 1.5 });
    }
    R.blocks.sort((a, b) => a.t1 - b.t1);
  },

  // 달리는 j 번째 길에서 그때 t 의 코스 자리(뉴턴 — 안 되면 반으로 쪼개 찾기)
  solveS(p, j, t, guess) {
    const B = p.backs;
    const lo = j ? B[j - 1].sb : 0;
    const hi = j < B.length ? B[j].sa : S_END;
    const off = p.off[j];
    const f = (s) => tAt(s) + this.d(p, s) + off - t;
    if (j === 0 && t <= T0 + p.D0) return 0;
    let s = clamp(guess, lo, hi);
    let fs = f(s);
    for (let it = 0; it < 6; it++) {
      const df = 1 / vAt(s) + this.dd(p, s);
      if (!(df > 1e-4)) break;
      let s2 = s - fs / df;
      if (Math.abs(s2 - s) > 40) s2 = s + Math.sign(s2 - s) * 40;
      s = clamp(s2, lo, hi);
      fs = f(s);
      if (Math.abs(fs) < 1e-4) return s;
    }
    if (Math.abs(fs) < 4e-4) return s;
    let a = lo;
    let b = hi;
    if (f(a) >= 0) return a;
    if (f(b) <= 0) return b;
    for (let it = 0; it < 40; it++) {
      const m = (a + b) / 2;
      if (f(m) < 0) a = m;
      else b = m;
    }
    return (a + b) / 2;
  },

  // 지금 코스 자리(p.s) · 날아가는 중이면 p.fly(그동안 자리는 날아가는 처음과 끝 사이)
  progress(p, t) {
    const B = p.backs;
    let j = 0;
    while (j < B.length && t >= B[j].ta) j++;
    if (j > 0 && t < B[j - 1].tb) {
      const F = B[j - 1];
      p.fly = F;
      p.run = j;
      p.s = lerp(F.sa, F.sb, (t - F.ta) / F.tau);
      return p.s;
    }
    p.fly = null;
    if (p.run !== j) {
      p.run = j;
      p.s = j ? B[j - 1].sb : 0;
    }
    p.br = p.branches[Math.min(j, p.branches.length - 1)];
    p.s = this.solveS(p, j, t, p.s ?? 0);
    return p.s;
  },

  laneAt(p, s) {
    const k = clamp((s - S1) / 30, 0, 1);
    return clamp(p.l0 + 0.24 * Math.sin((2 * Math.PI * s) / p.llam + p.lph) * k, -1, 1);
  },

  // 공 가운데 자리(out = _P 꼴): 못 판(쏟아져 내려옴) · 갈림길 · 세면대(물에 떠서) · 회오리(기운 길) · 그 밖은 레일 위 옆 자리
  pos(p, s, out) {
    if (s < S1) return this.boardPos(p, s, out);
    const f = frame(s, _f);
    const hw = f.hw;
    let lat = this.laneAt(p, s) * Math.max(0.4, hw - BR - 0.35);
    let hop = 0;
    const [a, b] = NAMED.fork;
    if (s > a && s < b) {
      const v = s - a;
      const len = b - a;
      const w = smooth(v / 12) * (1 - smooth((v - (len - 12)) / 12));
      const br = p.br ?? 1;
      const lb = clamp((this.laneAt(p, s) - [-0.66, 0, 0.66][br]) / 0.34, -1, 1);
      let bl = (br - 1) * 11 + lb * 2.4;
      if (br === 1) bl += 2.1 * Math.sin((2 * Math.PI * (v - 10)) / 15) * w;
      if (br === 0 && v > 10 && v < len - 10) hop = 2.2 * Math.abs(Math.sin((Math.PI * (v - 10)) / 9)) * w;
      lat = lerp(lat, bl, w);
    }
    out.water = s >= NAMED.sink[0] && s <= NAMED.sink[1] ? 1 : 0;
    const up = out.water ? BR * 0.35 : BR + hop;
    banked(f, _bk);
    out.x = f.x + _bk.bx * lat + _bk.bux * up;
    out.y = f.y + _bk.by * lat + _bk.buy * up;
    out.z = f.z + _bk.bz * lat + _bk.buz * up;
    out.fx = f.fx;
    out.fy = f.fy;
    out.fz = f.fz;
    out.ux = _bk.bux;
    out.uy = _bk.buy;
    out.uz = _bk.buz;
    out.rx = _bk.bx;
    out.ry = _bk.by;
    out.rz = _bk.bz;
    out.air = f.air;
    return out;
  },

  // ① 못 판: 통 → 판 위 → 못에 통통 튀며 지그재그로 내려와 → 맨 아래 칸('?' 칸은 아이템) → 깔때기
  boardPos(p, s, out) {
    const u = s / S1;
    const zig = 1.1 * Math.sin(2 * Math.PI * (u * 6.5) + p.seed) * Math.sqrt(1 - u);
    const x = lerp(p.hx, p.xEnd, smooth(u)) + zig * (u > 0.05 ? 1 : u / 0.05);
    let y = lerp(BOARD.top + BR, BOARD.bot + BR, u) + 0.55 * Math.abs(Math.sin(Math.PI * (u * 14 + p.seed)));
    let z = BOARD.z + BR + 0.15;
    if (u < 0.04) {
      // 통에서 판 위로 굴러 떨어짐
      const k = u / 0.04;
      y = lerp(p.hop[1], BOARD.top + BR, k) + 1.2 * Math.sin(Math.PI * k);
      z = lerp(p.hop[2], z, k);
      out.x = lerp(p.hop[0], p.hx, k);
    } else out.x = x;
    if (u > 0.9) z = lerp(z, 1.6 + 0.05, smooth((u - 0.9) / 0.1));
    out.y = y;
    out.z = z;
    out.fx = 0;
    out.fy = -1;
    out.fz = 0;
    out.ux = 0;
    out.uy = 0;
    out.uz = 1;
    out.rx = -1;
    out.ry = 0;
    out.rz = 0;
    out.water = 0;
    out.air = 0;
    return out;
  },

  // 뒤로 날아가는 공의 그때 자리(그리고 보이나 · 크기 · 돌기): 구멍·청소기·배수구는 빨려 들어갔다가 다른 곳에서 퐁, 나머지는 크게 포물선
  flyPos(g, p, F, t, out) {
    const K = g.MK;
    const k = clamp((t - F.ta) / F.tau, 0, 1);
    out.vis = true;
    out.scale = 1;
    out.spin = (t - F.ta) * F.spin;
    const [x0, y0, z0] = F.P0;
    const [x1, y1, z1] = F.P1;
    const arc = (ax, ay, az, kk, hh) => {
      out.x = lerp(ax, x1, kk);
      out.z = lerp(az, z1, kk);
      out.y = lerp(ay, y1, kk) + 4 * hh * kk * (1 - kk);
    };
    if (F.style === 'warp') {
      if (k < 0.3) {
        const q = k / 0.3;
        out.x = x0;
        out.z = z0;
        out.y = y0 - q * 1.6;
        out.scale = 1 - q * 0.8;
      } else if (k < 0.78) {
        out.vis = false;
        out.x = x1;
        out.y = y1;
        out.z = z1;
      } else {
        const q = (k - 0.78) / 0.22;
        out.x = x1;
        out.z = z1;
        out.y = y1 - 1.6 * (1 - q) + 2.2 * Math.sin(Math.PI * q);
        out.scale = 0.3 + 0.7 * q;
      }
      return out;
    }
    if (F.style === 'vacuum') {
      const V = K.anim.vacPos?.(F.ta) ?? { x: x0, z: z0 };
      if (k < 0.3) {
        const q = ease(k / 0.3);
        out.x = lerp(x0, V.x, q);
        out.z = lerp(z0, V.z, q);
        out.y = lerp(y0, 1.2, q);
        out.scale = 1 - 0.85 * q;
      } else {
        const q = (k - 0.3) / 0.7;
        arc(V.x, 1.6, V.z, q, F.h);
        out.scale = Math.min(1, 0.15 + q * 3);
      }
      return out;
    }
    if (F.style === 'drain' && K.sinkC) {
      const S = K.sinkC;
      if (k < 0.5) {
        const q = k / 0.5;
        const a0 = Math.atan2(z0 - S.z, x0 - S.x);
        const r0 = Math.hypot(x0 - S.x, z0 - S.z);
        const a = a0 + q * 7;
        const r = r0 * (1 - q);
        out.x = S.x + Math.cos(a) * r;
        out.z = S.z + Math.sin(a) * r;
        out.y = y0 - q * q * 2.5;
        out.scale = 1 - q * 0.7;
        out.vis = q < 0.97;
      } else {
        const q = (k - 0.5) / 0.5;
        const A = K.faucet ?? S;
        arc(A.x, A.y, A.z, q, F.h);
        out.scale = Math.min(1, 0.3 + q * 2);
      }
      return out;
    }
    if (F.style === 'trap') {
      // 함정문으로 쏙 — 한 바퀴 아래 레일로 떨어진다(점점 빨리)
      out.x = lerp(x0, x1, k);
      out.z = lerp(z0, z1, k);
      out.y = y0 + (y1 - y0) * k * k;
      return out;
    }
    if (F.style === 'tele') {
      // 순간이동: 작아지며 사라졌다가 앞에서 커지며 나타난다
      if (k < 0.3) {
        out.x = x0;
        out.y = y0;
        out.z = z0;
        out.scale = 1 - k / 0.3;
      } else if (k < 0.7) {
        out.vis = false;
        out.x = x1;
        out.y = y1;
        out.z = z1;
      } else {
        out.x = x1;
        out.y = y1;
        out.z = z1;
        out.scale = (k - 0.7) / 0.3;
      }
      out.spin = (t - F.ta) * 30;
      return out;
    }
    arc(x0, y0, z0, k, F.h);
    // 못 판 범퍼: 옆으로 툭 밀리며 위로 튕긴다(판 위에서)
    if (F.style === 'pbump') out.x += (F.side ?? 1) * 1.6 * Math.sin(Math.PI * k);
    return out;
  },

  // 결승선을 지난 공: 당첨된 공은 단상(들어온 등수 판)으로, 나머지는 구슬 바구니에 차례로 쌓인다
  parking(g, K, R) {
    const PF = frame(NAMED.podium[0] + 26, {});
    K.podF = PF;
    const face = Math.atan2(-PF.fx, -PF.fz);
    const win = R.finishList.filter((c) => !c.plan.out);
    const m = Math.min(win.length, 9);
    const ped = [];
    win.forEach((c, i) => {
      const p = c.plan;
      let lx;
      let la;
      let ly = 0;
      if (i < 9) {
        lx = (i - (m - 1) / 2) * 3.9;
        la = 0;
        ly = m === 1 ? 3.0 : 2.4;
        ped.push({ lx, h: ly, label: `${fmt(p.rank)}등` });
      } else {
        const q = i - 9;
        lx = ((q % 8) - 3.5) * 2.6;
        la = -4.5 - Math.floor(q / 8) * 2.6;
      }
      p.park = { x: PF.x + PF.rx * lx + PF.fx * la, y: PF.y + ly, z: PF.z + PF.rz * lx + PF.fz * la, face };
    });
    buildPodium(K, ped);
    const B = K.basket;
    const rest = R.finishList.filter((c) => c.plan.out);
    const per = Math.max(12, Math.floor(((B.r - 1.3) / 1.05) ** 2 * 0.82));
    rest.forEach((c, i) => {
      const layer = Math.floor(i / per);
      const q = i % per;
      const rr = (B.r - 1.3) * Math.sqrt((q + 0.5) / per);
      const a = q * 2.39996 + layer * 0.7;
      c.plan.park = { x: B.x + Math.cos(a) * rr, y: B.y + layer * 1.8, z: B.z + Math.sin(a) * rr, face };
    });
    R.tPop = R.tWinLast + 1.4;
  },

  // 심술쟁이: 침대 핀볼 옆 베개 위로 등장(장면 주사위로 방식 — 높은 곳이라 땅속·달리기는 뺀다) → 핀볼에서 플리퍼로 서넛을 '딱!' 쳐서 뒤로 날려 보낸다
  // (맞는 사람·때는 장면이 정한 그대로) → 크하하 → 로켓 타고 날아감
  villain(g, R) {
    const K = g.MK;
    const tA = R.secT[8];
    const tB = R.secT[9];
    const tLand = tA - 0.4;
    const pool = R.hits.filter((h) => h.style === 'smack' && h.ta > tLand + 1.1);
    if (!pool.length || !K.vSpot) return;
    const picks = [];
    for (const h of pool) if (!picks.length || h.ta - picks[picks.length - 1].ta > 0.7) picks.push(h);
    const hits = picks.slice(0, 4);
    const V = K.vSpot;
    const ry = K.vRy;
    const kind = g.pick(['drop', 'umbrella', 'rocket', 'poof']);
    const E = entrance(kind, tLand, [V.x, V.y, V.z], ry);
    const steps = [...E.steps];
    let t = tLand + (E.hold ?? 0.3);
    const stand = (t0, t1, pose) => steps.push({ t0, t1, kind: 'stand', x: V.x, y: V.y, z: V.z, ry, pose });
    hits.forEach((h, i) => {
      const t0 = h.ta - 0.45;
      if (t0 > t) stand(t, t0, i ? 'laugh' : 'taunt');
      steps.push({ t0: Math.max(t, t0), t1: h.ta - 0.05, kind: 'lever', x: V.x, y: V.y, z: V.z, ry });
      t = h.ta - 0.05;
    });
    const tFly = Math.max(t + 0.8, tB + 0.2);
    stand(t, tFly, 'laugh');
    steps.push({ t0: tFly, t1: tFly + 1.4, kind: 'jump', from: [V.x, V.y, V.z], to: [V.x + K.vOut[0] * 10, V.y + 30, V.z + K.vOut[1] * 10], h: 1, pose: 'rocket', prop: 'jet', lin: true, ry });
    steps.push({ t0: tFly + 1.4, kind: 'hide' });
    const vc = g.actorIn('villain', steps);
    R.villain = { c: vc, tLand, kind, hits, shot: [tLand - 0.9, tLand + 1.0] };
    const ev = (tt, f) => R.ev.push({ t: tt, f });
    for (const [tt, name] of E.fx) ev(tt, () => g.villainFx(name, V.x, V.z, V.y));
    const lines = ENTER_LINES[kind] ?? ['쿵! 내가 왔다!'];
    ev(tLand + 0.1, () => g.say(vc, lines[Math.floor(Math.random() * lines.length)], 1.1));
    ev(tLand + 1.0, () => g.say(vc, '핀볼은 내가 친다~!', 1.2));
    R.calls.push({ at: tLand + 0.2, text: '심술쟁이 등장! 핀볼 플리퍼를 잡았다', color: '#ff8fa3', dur: 1.6, prio: 4, bar: true });
    for (const h of hits) {
      if (h.c.name) R.calls.push({ at: h.ta + 0.05, text: `딱! 심술쟁이가 ${short(h.c.name, 7)} 뒤로`, color: '#ff8fa3', dur: 1.2, prio: 3, bar: true });
      ev(h.ta - 0.3, () => g.say(vc, line('snipe'), 0.7));
      ev(h.ta, () => {
        g.sfx('punch', 0);
        g.sfx('boing', 60);
        R.shake.push([g.tau, 0.35]);
      });
    }
    ev(tB + 0.1, () => g.say(vc, line('laugh'), 1.1));
    ev(tFly, () => g.villainFx('rocket', V.x, V.z, V.y));
  },

  // 위기의 한 명 클로즈업(장면 주사위 — 참가자 이름 먼저, 없으면 봇): 갈림길 · 고양이/청소기 · 토스터·프라이팬 · 샤워기 · 핀볼에서 뒤로 날아가는 사람 하나씩.
  // 그 사람 공 뒤 위에서 따라가다 날아가는 동안 옆에서 지켜본다 — 머리 위 화살표와 이름(공이 많으면 하지 않는다)
  closeups(g, R) {
    if (R.total > 150) return;
    const human = (c) => c.name && !c.name.startsWith('[조교]');
    const busy = (t0, t1) => R.closeups.some((x) => t1 > x.t0 && t0 < x.t1) || (R.villain?.shot && t1 > R.villain.shot[0] && t0 < R.villain.shot[1]);
    for (const k of [2, 3, 4, 6, 8]) {
      let list = R.hits.filter((h) => h.k === k && h.c.name && h.ta > R.secT[k] + 1.2 && h.ta < R.secT[k + 1] + 1.5);
      if (list.some((h) => human(h.c))) list = list.filter((h) => human(h.c));
      if (!list.length) continue;
      const h = list[Math.floor(g.roll() * list.length)];
      const t0 = h.ta - 1.3;
      const t1 = h.tb + 0.9;
      if (busy(t0, t1)) continue;
      R.closeups.push({ c: h.c, h, t0, t1, tf: h.ta, side: this.laneAt(h.c.plan, h.sa) < 0 ? -1 : 1 });
      R.calls.push({ at: t0 + 0.15, text: `${short(h.c.name, 8)} 위기!`, color: '#ffd23f', dur: 1.0, prio: 3, bar: true });
      R.calls.push({ at: h.ta + 0.05, text: `${short(h.c.name, 8)} ${HIT[h.style]?.[1] ?? ''} ${HIT[h.style]?.[2] ?? '뒤로!'}`, color: '#ff8fa3', dur: 1.3, prio: 3, bar: true });
    }
  },

  // 알림 띠 · 소리 · 흔들림 · 장애물·아이템 효과 · 조이기 · 결승(당첨 등수 — 가운데 큰 글씨) · 시상.
  // 효과 글씨는 공 위에 띄우지 않고 위쪽 알림 띠(bar)에만 — 같은 때 둘까지(중요한 것은 늘) · 가운데 큰 글씨는 당첨·우승·선물만
  plan(g, R) {
    const K = g.MK;
    const ev = (t, f) => R.ev.push({ t, f });
    const center = (t, text, color = '#ffd23f', size = 0.62, dur = 1.5, extra = {}) => R.calls.push({ at: t, text, color, size, dur, fit: true, ...extra });
    const msgs = [];
    const say = (t, text, color = '#ffffff', prio = 1, dur = 1.5) => msgs.push({ at: t, text, color, dur, prio, bar: true });
    const S = (t, name, gap = 0) => ev(t, () => g.sfx(name, gap));
    const W = R.winners;
    const rnd = Math.random;
    ev(T0, () => {
      g.sfx('gate', 0);
      g.sfx('rumble', 80);
      g.onMoment?.({ kind: 'go' });
      g.onMoment?.({ kind: 'tension', level: 1 });
    });
    // 못 판: 딸깍딸깍(못에 부딪히는 소리)
    for (let t = T0 + 0.3; t < R.secT[2] + 1.5; t += 0.12) S(t, 'tick', 60);
    // 구간마다: 이름 · 음악 단계(⑨ 회오리 점프대부터 맨 위 — 붉은 가장자리 · 심장 소리)
    const LV = [0, 1, 1, 2, 2, 3, 3, 4, 5, 6];
    for (let k = 1; k <= 9; k++) {
      const tA = k === 1 ? T0 : R.secT[k];
      say(tA - (k === 1 ? 0 : 0.4), `${k}. ${MARBLE.stops[k - 1]}!`, '#ffd23f', 4, 1.8);
      if (k > 1) ev(tA, () => g.onMoment?.({ kind: 'tension', level: LV[k] }));
    }
    R.tTense = R.secT[9];
    for (let t = R.tTense; t < R.tWinLast; ) {
      S(t, 'heart', 200);
      t += lerp(0.85, 0.45, clamp((t - R.tTense) / Math.max(1, R.tWinLast - R.tTense), 0, 1));
    }
    // 아이템 상자(앞장선 공이 닿기 조금 전)
    for (let q = 1; q < QBOX.length; q++) say(this.leadAt(R, QBOX[q]) - 0.7, '? 아이템 상자!', '#7df9ff', 2, 1.2);
    // 용수철 발사대: 슝(공마다 발판이 튄다) · 꼭대기 · 회오리 · 점프대
    ev(this.leadAt(R, N_.spring[0]), () => {
      g.sfx('spring', 0);
      g.sfx('launch', 60);
      R.shake.push([g.tau, 0.3]);
    });
    for (const t of R.springT ?? []) S(t, 'spring', 110);
    say(this.leadAt(R, N_.spring[0]) - 0.2, '용수철 발사대! 슝~', '#7df9ff', 4, 1.4);
    say(this.leadAt(R, N_.crest[0]) + 0.2, '이제부터 엎치락뒤치락!', '#ffd23f', 4, 1.4);
    ev(this.leadAt(R, N_.tornado[0]), () => {
      g.sfx('whoosh', 0);
      g.sfx('rumble', 100);
    });
    say(this.leadAt(R, N_.tornado[0]) + 0.3, '회오리 속으로! 순위가 마구 바뀐다', '#7df9ff', 4, 1.6);
    ev(this.leadAt(R, N_.bigJump[0]), () => {
      g.sfx('launch', 0);
      R.shake.push([g.tau, 0.3]);
    });
    say(this.leadAt(R, N_.bigJump[0]) - 0.1, '점프!', '#ffd23f', 4, 1.0);
    // 날아감(뒤로 · 앞으로): 소리 · 알갱이 · 흔들림 · 알림(앞쪽 공 · 이름 있을 때)
    let pb = 0;
    for (const h of R.hits) {
      const [snd, phrase, tail] = HIT[h.style] ?? HIT.send;
      const fwd = h.sb > h.sa;
      const dx = h.P1[0] - h.P0[0];
      const dz = h.P1[2] - h.P0[2];
      const dl = Math.hypot(dx, dz) || 1;
      ev(h.ta, () => {
        g.sfx(snd, h.style === 'pbump' ? 70 : 120);
        if (h.style === 'swat') g.sfx('meow', 300);
        if (h.style === 'hammer' || h.style === 'tbump' || h.style === 'pbump') g.sfx('boing', 140);
        const [x, y, z] = h.P0;
        if (h.style === 'missile') {
          for (let i = 0; i < 14; i++) g.emit(x, y + 0.5, z, (rnd() - 0.5) * 8, 2 + rnd() * 5, (rnd() - 0.5) * 8, 0.18 + rnd() * 0.1, i % 3 ? 0xffa04a : 0xfff27a, 0.6, 0.5);
          if (h.front) g.shockwave(x, z, 0.6, 16, y - BR);
        } else if (h.style === 'tele') {
          for (let i = 0; i < 10; i++) g.emit(x, y, z, (rnd() - 0.5) * 4, (rnd() - 0.5) * 4, (rnd() - 0.5) * 4, 0.12, 0xd9a6ff, 0.5, 0);
        } else if (h.style === 'gust') {
          for (let i = 0; i < 12; i++) g.emit(x + (rnd() - 0.5) * 3, y + rnd() * 2, z + (rnd() - 0.5) * 3, (dx / dl) * 14, 0.5, (dz / dl) * 14, 0.1, 0xffffff, 0.45, 0);
        } else if (!['warp', 'drain', 'vacuum', 'trap'].includes(h.style)) {
          for (let i = 0; i < 6; i++) g.emit(x, y, z, (rnd() - 0.5) * 6, 2 + rnd() * 3, (rnd() - 0.5) * 6, 0.12, 0xffffff, 0.5, 0.6);
        }
        if (!fwd && !['warp', 'drain', 'pbump'].includes(h.style)) R.shake.push([g.tau, h.front ? 0.18 : 0.08]);
      });
      ev(h.tb, () => {
        if (h.style === 'warp' || h.style === 'drain' || h.style === 'tele') {
          g.sfx(h.style === 'tele' ? 'twinkle' : 'pop', 140);
          for (let i = 0; i < 8; i++) g.emit(h.P1[0], h.P1[1], h.P1[2], (rnd() - 0.5) * 4, 1 + rnd() * 3, (rnd() - 0.5) * 4, 0.12, h.style === 'tele' ? 0xd9a6ff : 0x7dffa8, 0.5, 0.3);
        } else if (h.style !== 'pbump') {
          g.sfx('thud', 140);
          g.dust(h.P1[0], h.P1[2], h.P1[1] - BR + 0.15);
        }
      });
      if (h.style === 'pbump') {
        if (!pb++) say(h.ta, '툭툭! 핀볼 범퍼에 튕긴다', '#ffb347', 2, 1.4);
        continue;
      }
      if (h.style === 'smack' || R.closeups.some((x) => x.h === h)) continue; // 심술쟁이 · 클로즈업이 따로
      if (h.front && h.c.name) say(h.ta + 0.05, `${short(h.c.name, 7)} ${phrase} ${tail}`, fwd ? '#7dffa8' : '#ff8fa3', h.k === 9 ? 3 : 2, 1.3);
    }
    // 아이템(앞쪽 공만 알림): 부스터 · 자석 · 바나나 · 얼음(깨질 때 와장창)
    for (const c of R.balls) {
      for (const it of c.plan.items) {
        const nm = c.name ? short(c.name, 7) : '';
        if (it.kind === 'boost') {
          S(it.t0, 'boost', 160);
          if (it.front && nm) say(it.t0, `부스터! ${nm} 쭉`, '#ffb347', 2);
        } else if (it.kind === 'magnet') {
          S(it.t0, 'item', 160);
          if (it.front && nm) say(it.t0, `자석! ${nm} 앞 공에 철컥`, '#ff6b6b', 2);
        } else if (it.kind === 'banana') {
          S(it.t0, 'slip', 150);
          if (it.front && nm) say(it.t0, `미끌! ${nm} 바나나`, '#ffe066', 2);
        } else if (it.kind === 'freeze') {
          S(it.t0, 'lock', 150);
          ev(it.t1, () => {
            g.sfx('break', 150);
            const q = c.plan;
            for (let i = 0; i < 8; i++) g.emit(q.cx, q.cy, q.cz, (rnd() - 0.5) * 5, 2 + rnd() * 3, (rnd() - 0.5) * 5, 0.12, i % 2 ? 0xffffff : 0xbfe6ff, 0.5, 0.6);
          });
          if (it.front && nm) say(it.t0, `꽁꽁! ${nm} 얼음`, '#7fdcff', 2);
        }
      }
    }
    for (const pe of R.peels) if (pe.by) ev(pe.tDrop, () => g.sfx('item', 200));
    // 쏜 사람 → 맞을 사람(뒤로 보내기 · 미사일 · 얼음)
    const SEND = { send: ['뒤로 보내기!', '#d9a6ff'], missile: ['미사일!', '#ffb347'], freeze: ['얼음!', '#7fdcff'] };
    for (const sd of R.sends) {
      S(sd.t - sd.lead, sd.kind === 'missile' ? 'launch' : 'zip', 150);
      if (!sd.front || !sd.c.name) continue;
      const who = sd.user?.name ? `${short(sd.user.name, 6)} → ` : '';
      say(sd.t - sd.lead, `${SEND[sd.kind][0]} ${who}${short(sd.c.name, 6)}`, SEND[sd.kind][1], 3, 1.4);
    }
    // 방패: '팅!' 하고 막는다
    for (const b of R.blocks) {
      ev(b.t1, () => {
        g.sfx('clack', 120);
        const q = b.c.plan;
        for (let i = 0; i < 8; i++) g.emit(q.cx, q.cy + 0.8, q.cz, (rnd() - 0.5) * 5, 2 + rnd() * 3, (rnd() - 0.5) * 5, 0.11, 0xffe066, 0.6, 0.5);
      });
      if (b.front && b.c.name) say(b.t1, `방패! ${short(b.c.name, 7)} 팅!`, '#ffd23f', 2, 1.1);
    }
    // 번개(회오리에 들어설 때)
    if (R.zap) {
      const Z = R.zap;
      ev(Z.t - 0.5, () => g.sfx('alarm', 0));
      ev(Z.t, () => {
        g.sfx('zap', 0);
        g.sfx('boom', 80);
        g.flashAt(g.tau, 0.6);
        R.shake.push([g.tau, 0.45]);
      });
      say(Z.t - 0.4, `번개!${Z.user?.name ? ` ${short(Z.user.name, 6)}의 번개에` : ''} ${Z.hits.length}명 찌릿!`, '#fff27a', 5, 1.6);
    }
    // 결승: 들어올 때마다 딸깍 · 당첨 등수(앞뒤로 벌어진 틈) — 번쩍 · 가운데 '7등 당첨! ○○' · 꽃가루 · 바로 앞뒤 등수는 '아깝다!'
    const Wset = new Set(R.ranks);
    const FP = frame(S_FIN, {});
    const wl = R.winList;
    let callEnd = -9;
    R.finishList.forEach((c, i) => {
      const r = i + 1;
      const t = c.plan.tCross;
      if (Wset.has(r)) {
        ev(t, () => {
          g.sfx('fanfare', 0);
          g.sfx('twinkle', 100);
          g.flashAt(g.tau, 0.5);
          g.confetti(FP.x, FP.y + 8, FP.z, 6, 30);
        });
        const nx = wl[wl.indexOf(c) + 1];
        const at = Math.max(t + 0.03, callEnd + 0.04);
        const dur = nx ? clamp(nx.plan.tCross - at - 0.05, 0.8, 2.0) : 2.0;
        center(at, `${fmt(r)}등 당첨! ${short(c.name || '???', 8)}`, '#ffd23f', 0.6, dur);
        callEnd = at + dur;
      } else {
        S(t, r <= 3 ? 'ding' : 'tick', 50);
        if (Wset.has(r - 1) || Wset.has(r + 1)) say(t, `${fmt(r)}등 — 아깝다!`, '#ffb347', 3, 1.0);
      }
      if (r === 1 && !Wset.has(1)) say(t + 0.03, `1등 ${short(c.name || '???', 8)}!`, '#ffffff', 4, 1.4);
    });
    // 시상: 당첨된 공이 '펑' 열리고 단상에 · 선물 · 우승 N명! · 꽃가루
    const tPop = R.tPop;
    ev(tPop, () => {
      g.sfx('lidpop', 0);
      g.sfx('cheer', 120);
      g.onMoment?.({ kind: 'tension', level: 0 });
      for (const c of R.winList) {
        const q = c.plan.park;
        for (let i = 0; i < 10; i++) g.emit(q.x, q.y + BR, q.z, (rnd() - 0.5) * 5, 3 + rnd() * 4, (rnd() - 0.5) * 5, 0.12, i % 2 ? 0xffffff : 0xbfe6ff, 0.7, 1);
      }
    });
    const gift = g.data?.gift;
    if (gift) center(tPop + 1.1, gift, '#ffd23f', 0.5, 2.6, { low: true });
    const tWin = tPop + (gift ? 3.9 : 1.2);
    center(tWin, `우승 ${fmt(W)}명!`, '#ffffff', 0.7, 2.6);
    ev(tWin, () => {
      g.sfx('fanfare', 0);
      g.sfx('cheer', 200);
    });
    const PF = K.podF;
    for (let t = tWin; t < tWin + 2.4; t += 0.4) ev(t, () => g.confetti(PF.x, PF.y + 10, PF.z, 8, 18));
    R.tEnd = Math.max(tWin + 2.8, R.tFinAll + 2.2);
    ev(R.tEnd, () => g.onMoment?.({ kind: 'end' }));
    R.ev.sort((a, b) => a.t - b.t);
    // 알림 띠: 같은 때 둘까지(중요한 것은 늘) — 나머지는 뺀다
    msgs.sort((a, b) => a.at - b.at || b.prio - a.prio);
    const kept = [...R.calls.filter((x) => x.bar)];
    for (const m of msgs) {
      const busy = kept.filter((k) => k.at <= m.at && m.at < k.at + k.dur).length;
      if (busy < 2 || m.prio >= 4) kept.push(m);
    }
    R.calls.push(...kept.filter((m) => !R.calls.includes(m)));
  },

  // 우승자 발표(done): 당첨 단상에 우승자가 서서 만세
  finale(g, R) {
    const K = g.MK;
    R.finishList = R.balls.slice().sort((a, b) => a.plan.rank - b.plan.rank);
    R.winList = R.finishList;
    R.hits = [];
    R.hitT = [];
    this.parking(g, K, R);
    R.tPop = -1;
    R.tEnd = 0.6;
    R.ev.push({ t: 0.6, f: () => g.onMoment?.({ kind: 'end' }) });
    const PF = K.podF;
    for (let t = 0.2; t < 8; t += 0.5) R.ev.push({ t, f: () => g.confetti(PF.x, PF.y + 10, PF.z, 8, 10) });
  },

  crossedBy(R, t) {
    const F = R.finT ?? [];
    let lo = 0;
    let hi = F.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (F[m] <= t) lo = m + 1;
      else hi = m;
    }
    return lo;
  },

  // 매 순간: 공(자리 · 굴러가는 띠 · 그림자 · 안의 사람 · 아이템 모양) · 순위 · 선두 · 방 빛 · 장애물 움직임 · 정해 둔 일
  step(g, dt) {
    const R = g.rv;
    const K = g.MK;
    if (!R?.marble || !K) return;
    const tau = g.tau;
    if (R.still) return this.stepFinale(g, K, R, tau);
    // 클로즈업 중인 사람(이름표를 늘 보이고 앞에 세운다)
    let cn = null;
    for (const x of R.closeups) if (tau >= x.t0 && tau < x.t1) cn = x.c;
    R.closeNow = cn;
    g.hero = cn;
    let lead = null;
    let leadS = -1;
    let i = 0;
    let flames = 0;
    const Q = R.Q ?? (R.Q = { ..._P });
    for (const c of R.balls) {
      const p = c.plan;
      let x;
      let y;
      let z;
      let vis = true;
      let scale = 1;
      let roll = 0;
      let air = false;
      let inside = 'run';
      let spin = 0;
      let tint = 0;
      if (tau >= p.tCross) {
        // 결승선을 지나 단상·바구니로(조금 더 굴러가다 포물선으로)
        const k = clamp((tau - p.tCross) / 1.9, 0, 1);
        const F = frame(S_FIN, _f2);
        const lat = this.laneAt(p, S_FIN) * (F.hw - BR - 0.35);
        const ax = F.x + F.rx * lat;
        const az = F.z + F.rz * lat;
        const ay = F.y + BR;
        const q = p.park;
        const mx = ax + F.fx * 12;
        const mz = az + F.fz * 12;
        const my = Math.max(ay, q.y + BR) + (p.out ? 7 : 3);
        const e = ease(k);
        const a1 = 1 - e;
        x = a1 * a1 * ax + 2 * a1 * e * mx + e * e * q.x;
        y = a1 * a1 * ay + 2 * a1 * e * my + e * e * (q.y + BR);
        z = a1 * a1 * az + 2 * a1 * e * mz + e * e * q.z;
        roll = (S_FIN + 14 * e) / BR;
        inside = tau >= R.tPop && !p.out ? 'pop' : 'stop';
        Q.fx = F.fx;
        Q.fy = 0;
        Q.fz = F.fz;
        Q.ux = 0;
        Q.uy = 1;
        Q.uz = 0;
        Q.rx = F.rx;
        Q.ry = 0;
        Q.rz = F.rz;
        Q.water = 0;
        p.s = S_FIN + 14 * e;
        p.fly = null;
      } else {
        const s = tau < T0 + p.D0 ? 0 : this.progress(p, tau);
        if (p.fly) {
          const q = this.flyPos(g, p, p.fly, tau, Q);
          x = q.x;
          y = q.y;
          z = q.z;
          vis = q.vis;
          scale = q.scale;
          roll = p.fly.sa / BR + q.spin;
          inside = 'fly';
          // 날아가는 공도 선두를 다툰다(날아가는 동안 자리 — 선두 둘이 함께 날아가도 카메라가 뒤로 튀지 않게)
          if (s > leadS) {
            leadS = s;
            lead = c;
          }
          const dx = p.fly.P1[0] - p.fly.P0[0];
          const dz = p.fly.P1[2] - p.fly.P0[2];
          const l = Math.hypot(dx, dz);
          Q.fx = l > 0.5 ? dx / l : 0;
          Q.fy = 0;
          Q.fz = l > 0.5 ? dz / l : 1;
          Q.ux = 0;
          Q.uy = 1;
          Q.uz = 0;
          Q.rx = -Q.fz;
          Q.ry = 0;
          Q.rz = Q.fx;
          Q.water = 0;
        } else if (s <= 0) {
          // 통 안에서 기다린다
          [x, y, z] = p.hop;
          inside = 'wait';
          Q.fx = 0;
          Q.fy = 0;
          Q.fz = 1;
          Q.ux = 0;
          Q.uy = 1;
          Q.uz = 0;
          Q.rx = -1;
          Q.ry = 0;
          Q.rz = 0;
          Q.water = 0;
        } else {
          this.pos(p, s, Q);
          x = Q.x;
          y = Q.y;
          z = Q.z;
          air = !!Q.air;
          roll = s / BR;
          if (s > leadS) {
            leadS = s;
            lead = c;
          }
          // 아이템이 듣는 동안: 부스터(주황빛 · 뒤로 불꽃) · 바나나(빙글) · 번개(작아지고 푸르스름 · 찌릿)
          for (const it of p.items) {
            if (tau < it.t0 || tau > it.t1) continue;
            if (it.kind === 'boost') {
              tint = 1;
              if (flames++ < 26) {
                const r = Math.random;
                g.emit(x - Q.fx * 1.3, y - Q.fy * 1.3 + 0.2, z - Q.fz * 1.3, -Q.fx * 4 + (r() - 0.5) * 2, 1 + r(), -Q.fz * 4 + (r() - 0.5) * 2, 0.16 + r() * 0.1, r() < 0.5 ? 0xff7a2a : 0xffd23f, 0.35, 0.2);
              }
            } else if (it.kind === 'magnet') {
              // 자석: 빨갛게 · 앞에서 끌어당기는 알갱이
              tint = 4;
              if (flames++ < 26 && Math.random() < 0.6) g.emit(x + Q.fx * 5 + (Math.random() - 0.5) * 2, y + 0.8, z + Q.fz * 5 + (Math.random() - 0.5) * 2, -Q.fx * 9, 0, -Q.fz * 9, 0.1, Math.random() < 0.5 ? 0xff6b6b : 0xffffff, 0.45, 0);
            } else if (it.kind === 'freeze') tint = 5;
            else if (it.kind === 'banana') spin = 5 * Math.PI * smooth((tau - it.t0) / Math.max(0.05, it.t1 - it.t0));
            else if (it.kind === 'zap') {
              scale = 0.62;
              tint = 2;
              if (Math.random() < 0.15) g.emit(x, y + 0.6, z, (Math.random() - 0.5) * 3, 2, (Math.random() - 0.5) * 3, 0.1, 0xbfe6ff, 0.35, 0.3);
            }
          }
        }
      }
      p.cx = x;
      p.cy = y;
      p.cz = z;
      // 카메라 바로 앞(9m · 회오리를 도는 카메라는 14m · 폰은 5m 안)을 지나는 공은 감춘다(내 공 · 클로즈업 공은 빼고) — 회오리를 도는 카메라 앞으로
      // 발사대 공 무리가 날아가면 커다란 투명 공이 화면을 가렸다(회오리 레일 위 공은 그 카메라에서 19m 넘게 떨어져 있다)
      if (vis && c !== cn && c.id !== g.meId) {
        const cp = g.camPos;
        const nr = g.follow ? 25 : g.shotId === 'marbleTornado' ? 196 : 81;
        if (cp && (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2 < nr) vis = false;
      }
      p.vis = vis;
      // 껍질 · 띠 · 그림자
      const pop = inside === 'pop';
      const shellOn = vis && !pop;
      if (shellOn) {
        _m.makeScale(scale, scale, scale).setPosition(x, y, z);
        K.shell.setMatrixAt(i, _m);
        // 띠: 오른쪽 축을 품고 굴러간 만큼 돈다(바나나에 미끄러지면 위 축으로 빙글)
        _bx.set(Q.rx, Q.ry ?? 0, Q.rz).normalize();
        if (spin) _bx.applyAxisAngle(_v2.set(Q.ux, Q.uy, Q.uz), spin);
        _v1.set(Q.fx, Q.fy, Q.fz).multiplyScalar(Math.cos(roll));
        _v2.set(Q.ux, Q.uy, Q.uz).multiplyScalar(Math.sin(roll));
        _bz.copy(_v1).add(_v2).normalize();
        _by.crossVectors(_bz, _bx).normalize();
        _bz.crossVectors(_bx, _by).normalize();
        _m.makeBasis(_bx, _by, _bz).scale(_s1.set(scale, scale, scale)).setPosition(x, y, z);
        K.band.setMatrixAt(i, _m);
        // 둘레 띠(적도): 공의 위·아래가 보이게 — 굴러가는 띠와 직각
        _bz.copy(_bx);
        _bx.copy(_by);
        _by.crossVectors(_bz, _bx).normalize();
        _m.makeBasis(_bx, _by, _bz).scale(_s1.set(scale, scale, scale)).setPosition(x, y, z);
        K.ring.setMatrixAt(i, _m);
      } else {
        K.shell.setMatrixAt(i, ZERO);
        K.band.setMatrixAt(i, ZERO);
        K.ring.setMatrixAt(i, ZERO);
      }
      // 그림자(레일·바닥 위 — 고리·공중·물·기운 길·날아가는 동안은 없음)
      if (shellOn && inside !== 'fly' && !air && Q.uy > 0.9 && !Q.water) {
        _m.makeScale(scale, 1, scale).setPosition(x - Q.ux * (BR - 0.04), y - Q.uy * (BR - 0.04), z - Q.uz * (BR - 0.04));
        K.shade.setMatrixAt(i, _m);
      } else K.shade.setMatrixAt(i, ZERO);
      if (!c.colored) {
        c.colored = true;
        _c.set(c.look?.outfit?.main ?? '#ffffff');
        K.band.setColorAt(i, _c);
        K.ring.setColorAt(i, _c.clone().lerp(_c2.set(0xffffff), 0.45));
        K.shell.setColorAt(i, _c.clone().lerp(_c2.set(0xffffff), 0.7));
        p.shellCol = _c.clone().lerp(_c2.set(0xffffff), 0.7).getHex();
        K.dirtyColor = true;
      }
      if (tint !== p.tint) {
        p.tint = tint;
        K.shell.setColorAt(i, _c.setHex(tint ? TINT[tint] : p.shellCol));
        K.dirtyColor = true;
      }
      this.pose(g, c, tau, x, y, z, Q, vis, scale, inside, air, spin);
      i++;
    }
    for (const im of [K.shell, K.band, K.ring, K.shade]) {
      im.count = R.balls.length;
      im.instanceMatrix.needsUpdate = true;
    }
    if (K.dirtyColor) {
      K.dirtyColor = false;
      for (const im of [K.shell, K.band, K.ring]) if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    R.lead = lead;
    R.leadS = leadS;
    this.items(g, K, R, tau);
    this.leaderCalls(g, R, tau);
    this.sky(g, K, Math.max(leadS, R.lastLeadS ?? 0));
    if (leadS > 0) R.lastLeadS = leadS;
    if (tau - R.rankAt > 0.25) {
      R.rankAt = tau;
      R.rank = this.rankRows(R, tau);
    }
    stepSet(g, K, R, tau);
    g.poseActors(tau);
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
  },

  // 아이템 모양: 방패(금빛 막) · 바나나 껍질(떨군 때부터 밟힐 때까지 — 밟히면 휙) · 쏜 공 → 맞을 공(뒤로 보내기 보라 구슬 · 얼음 하늘색 구슬 ·
  // 미사일 — 연기 꼬리) · 자석(공 위) · 얼음 상자(공을 감쌈)
  items(g, K, R, tau) {
    let n = 0;
    for (const b of R.blocks) {
      if (tau < b.t0 || tau > b.t1 || n >= 96) continue;
      const p = b.c.plan;
      if (!p.vis || tau >= p.tCross) continue;
      const k = 1 + 0.06 * Math.sin(tau * 9 + p.seed);
      _m.makeScale(k, k, k).setPosition(p.cx, p.cy, p.cz);
      K.shield.setMatrixAt(n++, _m);
    }
    for (let i = n; i < 96; i++) K.shield.setMatrixAt(i, ZERO);
    K.shield.instanceMatrix.needsUpdate = true;
    let m = 0;
    for (const pe of R.peels) {
      if (tau < pe.tDrop || tau > pe.it.t0 + 0.4) continue;
      if (m >= K.peels.length) break;
      const o = K.peels[m++];
      o.visible = true;
      const k = clamp((tau - pe.it.t0) / 0.4, 0, 1);
      o.position.set(pe.x + k * 3, pe.y + (k ? 3 * Math.sin(Math.PI * k) : 0), pe.z + k * 2);
      o.rotation.set(k * 6, -pe.h + k * 9, 0);
    }
    for (let i = m; i < K.peels.length; i++) K.peels[i].visible = false;
    let o = 0;
    let ms = 0;
    for (const sd of R.sends) {
      const t0 = sd.t - sd.lead;
      if (tau < t0 || tau > sd.t) continue;
      const v = sd.c.plan;
      const u = sd.user?.plan;
      if (v.cx == null) continue;
      const k = (tau - t0) / sd.lead;
      const F = frame(clamp(v.s ?? S1, S1, S_FIN), _f3);
      const own = u?.vis && u.cx != null;
      const sx = own ? u.cx : v.cx - F.fx * 14;
      const sy = own ? u.cy + 1.2 : v.cy + 4;
      const sz = own ? u.cz : v.cz - F.fz * 14;
      const px = lerp(sx, v.cx, k);
      const py = lerp(sy, v.cy, k) + 2 * Math.sin(Math.PI * k);
      const pz = lerp(sz, v.cz, k);
      if (sd.kind === 'missile') {
        if (ms >= K.missiles.length) continue;
        const mm = K.missiles[ms++];
        mm.visible = true;
        mm.position.set(px, py, pz);
        mm.lookAt(v.cx, v.cy, v.cz);
        if (Math.random() < 0.8) g.emit(px, py, pz, Math.random() - 0.5, 0.6, Math.random() - 0.5, 0.16, Math.random() < 0.5 ? 0xd0d0d0 : 0xffb347, 0.5, -0.05);
      } else {
        if (o >= K.orbs.length) continue;
        const orb = K.orbs[o++];
        const ice = sd.kind === 'freeze';
        orb.visible = true;
        orb.position.set(px, py, pz);
        orb.scale.setScalar(0.8 + 0.3 * Math.sin(tau * 30));
        orb.userData.core.color.setHex(ice ? 0x7fdcff : 0xb36bff);
        orb.userData.halo.color.setHex(ice ? 0xe6faff : 0xe6ccff);
        if (Math.random() < 0.6) g.emit(px, py, pz, 0, 0.5, 0, 0.12, ice ? 0xcff4ff : 0xd9a6ff, 0.3, 0);
      }
    }
    for (let i = o; i < K.orbs.length; i++) K.orbs[i].visible = false;
    for (let i = ms; i < K.missiles.length; i++) K.missiles[i].visible = false;
    let mg = 0;
    let ic = 0;
    for (const c of R.balls) {
      const p = c.plan;
      if (!p.items.length || !p.vis || p.fly || tau >= p.tCross) continue;
      for (const it of p.items) {
        if (tau < it.t0 || tau > it.t1) continue;
        if (it.kind === 'magnet' && mg < K.magnets.length) {
          const mm = K.magnets[mg++];
          mm.visible = true;
          mm.position.set(p.cx, p.cy + 2.3 + 0.15 * Math.sin(tau * 8), p.cz);
          mm.rotation.set(0, tau * 3, 0);
        } else if (it.kind === 'freeze' && ic < 48) {
          _m.makeRotationY(p.seed).setPosition(p.cx, p.cy, p.cz);
          K.ice.setMatrixAt(ic++, _m);
        }
      }
    }
    for (let i = mg; i < K.magnets.length; i++) K.magnets[i].visible = false;
    for (let i = ic; i < 48; i++) K.ice.setMatrixAt(i, ZERO);
    K.ice.instanceMatrix.needsUpdate = true;
  },

  // 선두가 바뀌면 '선두 교체! ○○' · 선두가 뒤로 날아가면 '선두가 뒤로!' (2.5초에 한 번까지 · 못 판을 지난 뒤 · 1등 결승 전까지) ·
  // 막판(⑨)엔 '역전! ○○ 1위'를 0.6초에 한 번까지(알림 띠가 차 있어도) — 너무 잦아 못 띄운 바뀜은 잠깐(막판 0.8초 · 그 전 1.2초) 기다렸다가
  // 그때도 그 공이 1위면 띄운다
  leaderCalls(g, R, tau) {
    const c = R.lead;
    if (!c || tau < R.secT[2] + 1.5 || tau > R.tFin1 - 0.6) {
      R.leadId = c?.id;
      R.leadPend = null;
      return;
    }
    if (R.leadId != null && R.leadId !== c.id) {
      const prev = R.balls.find((b) => b.id === R.leadId);
      const pf = prev?.plan.fly;
      R.leadPend = { c, prev, fell: !!pf && pf.sb < pf.sa && tau - pf.ta < 0.6, at: tau };
    }
    R.leadId = c.id;
    const P = R.leadPend;
    if (!P) return;
    const end = tau >= R.secT[9];
    if (P.c !== c || tau - P.at > (end ? 0.8 : 1.2)) {
      R.leadPend = null;
      return;
    }
    // '선두가 뒤로!'는 그때만 — 늦어지면 새 1위 소식으로
    if (P.fell && tau - P.at > 0.4) P.fell = false;
    const busy = R.calls.filter((x) => x.bar && tau >= x.at && tau < x.at + x.dur).length >= 2;
    if ((!busy || end) && tau - (R.leadCallAt ?? -9) > (end ? 0.6 : P.fell ? 1.2 : 2.6)) {
      R.leadCallAt = tau;
      R.leadPend = null;
      if (P.fell) R.calls.push({ at: tau, text: `선두가 뒤로! ${short(P.prev.name || '???', 7)}`, color: '#ff5a6e', dur: 1.3, prio: 2, bar: true });
      if (end) R.calls.push({ at: tau, text: `역전! ${short(c.name || '???', 7)} 1위`, color: '#ffd23f', dur: 1.0, prio: 3, bar: true });
      else if (!P.fell) R.calls.push({ at: tau, text: `선두 교체! ${short(c.name || '???', 7)}`, color: '#7df9ff', dur: 1.3, prio: 2, bar: true });
      if (!P.fell || end) g.sfx('tickHi', end ? 120 : 300);
    }
  },

  // 순위 [{c, state}]: 결승선에 들어온 공(들어온 차례 — 당첨 win · 나머지 done) → 달리는 공(앞선 순 — 날아가는 공은 날아가는 자리)
  rankRows(R, tau) {
    const done = [];
    const run = [];
    for (const c of R.balls) {
      if (tau >= c.plan.tCross) done.push(c);
      else run.push(c);
    }
    done.sort((a, b) => a.plan.tCross - b.plan.tCross);
    run.sort((a, b) => (b.plan.s ?? 0) - (a.plan.s ?? 0));
    return [...done.map((c) => ({ c, state: c.plan.out ? 'done' : 'win' })), ...run.map((c) => ({ c, state: 'run' }))];
  },

  // 방장 화면 오른쪽 순위 목록(app.js rosterView 'rank')
  ranking(g) {
    const R = g.rv;
    if (!R?.rank) return [];
    return R.rank.map(({ c, state }) => [c.id, c.name, state]);
  },

  // 공 안 사람: 쳇바퀴 돌듯 달린다(공 위쪽을 머리로 · 앞을 보며) · 공중·날아가면 버둥 · 결승 뒤 멈춰 섬 → 단상에서 만세
  pose(g, c, tau, x, y, z, Q, vis, scale, inside, air, spin = 0) {
    const p = c.plan;
    c.vis = vis && scale > 0.2;
    c.ground = -50;
    c.s = CS * scale;
    if (inside === 'pop') {
      // 공에서 나와 단상 위에서 만세
      const q = p.park;
      c.x = q.x;
      c.z = q.z;
      c.y = q.y + Math.abs(Math.sin(tau * 6 + p.seed)) * 0.35;
      c.s = 1;
      c.rx = 0;
      c.rz = 0;
      c.ry = q.face;
      c.ground = q.y;
      g.cheerPose(c, tau);
      return;
    }
    // 몸 방향: 위 = 레일 위(공이 붙은 쪽) · 앞 = 굴러가는 쪽
    _by.set(Q.ux, Q.uy, Q.uz);
    _bz.set(Q.fx, Q.fy, Q.fz);
    if (spin) _bz.applyAxisAngle(_by, spin);
    _bx.crossVectors(_by, _bz).normalize();
    _bz.crossVectors(_bx, _by).normalize();
    _m.makeBasis(_bx, _by, _bz);
    _q.setFromRotationMatrix(_m);
    _e.setFromQuaternion(_q, 'YXZ');
    c.rx = _e.x;
    c.ry = _e.y;
    c.rz = _e.z;
    c.x = x - Q.ux * 0.06;
    c.y = y - Q.uy * 0.06 - MID * c.s;
    c.z = z - Q.uz * 0.06;
    if (inside === 'fly' || air) {
      g.flail(c, tau);
      return;
    }
    g.standPose(c);
    if (inside === 'wait' || inside === 'stop') {
      c.aL = Math.sin(tau * 3 + p.seed) * 0.2;
      c.aR = -c.aL;
      return;
    }
    const w = Math.sin(tau * 15 + p.seed);
    c.lL = w * 0.9;
    c.lR = -w * 0.9;
    c.aL = -w * 0.8;
    c.aR = w * 0.8;
    c.rx += 0.18;
  },

  stepFinale(g, K, R, tau) {
    let i = 0;
    for (const c of R.balls) {
      const q = c.plan.park;
      for (const im of [K.shell, K.band, K.ring, K.shade]) im.setMatrixAt(i, ZERO);
      c.vis = true;
      c.s = 1;
      c.x = q.x;
      c.z = q.z;
      c.y = q.y + Math.abs(Math.sin(tau * 6 + c.plan.seed)) * 0.35;
      c.rx = 0;
      c.rz = 0;
      c.ry = q.face;
      c.ground = q.y;
      g.cheerPose(c, tau);
      i++;
    }
    for (const im of [K.shell, K.band, K.ring, K.shade]) {
      im.count = R.balls.length;
      im.instanceMatrix.needsUpdate = true;
    }
    this.sky(g, K, S_END);
    stepSet(g, K, R, tau);
    g.poseActors(tau);
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
  },

  // 방 빛(길 따라 섞는다)
  sky(g, K, s) {
    let i = 0;
    while (i < ROOM_KEYS.length - 2 && s >= ROOM_KEYS[i + 1][0]) i++;
    const [s0, a] = ROOM_KEYS[i];
    const [s1, b] = ROOM_KEYS[i + 1];
    const u = a === b ? 0 : smooth((s - s0) / (s1 - s0));
    const A = ROOM[a];
    const B = ROOM[b];
    const mix = (x, y) => _c.setHex(x).lerp(_c2.setHex(y), u);
    if (K.hemi) {
      K.hemi.color.copy(mix(A.sky, B.sky));
      K.hemi.groundColor.copy(mix(A.gnd, B.gnd));
      K.hemi.intensity = lerp(A.hemiI, B.hemiI, u);
    }
    if (K.sun) {
      K.sun.color.copy(mix(A.sun, B.sun));
      K.sun.intensity = lerp(A.sunI, B.sunI, u);
      K.sun.position.set(lerp(A.dir[0], B.dir[0], u), lerp(A.dir[1], B.dir[1], u), lerp(A.dir[2], B.dir[2], u));
    }
    if (g.scene.fog) g.scene.fog.color.copy(mix(A.fog, B.fog));
    const top = hex(mix(A.top, B.top).getHex());
    const bot = hex(mix(A.bot, B.bot).getHex());
    const css = `linear-gradient(180deg, ${top} 0%, ${bot} 100%)`;
    if (css !== K.skyCss && g.el) {
      K.skyCss = css;
      g.el.style.background = css;
    }
  },

  // 이름표: 공 위에 · 당첨된 공은 결승선을 지나면 금색 · 나머지는 잠깐 뒤 사라짐(폰은 내 공이 꽝이면 빨간 ✗ — 꽝 화면)
  tag(g, c, tau) {
    const p = c.plan;
    const R = g.rv;
    if (!p || p.kind !== 'marble' || !c.vis) return c.vis ? g.head(c, 'name') : null;
    const top = (style, alpha = 1) => {
      if (R?.still || (tau >= p.tCross && tau >= R.tPop && !p.out)) return { x: c.x, y: c.y + (MID + 1.05) * c.s, z: c.z, style, alpha };
      return { x: c.x, y: c.y + MID * c.s + BR + 0.5, z: c.z, style, alpha };
    };
    if (R?.still) return top('win');
    if (tau >= p.tCross) {
      if (!p.out) return top('win');
      const k = tau - p.tCross;
      if (c.id && c.id === g.meId) return k < OUT_TAG + 1.5 ? top('out', 1 - clamp((k - 1.5) / OUT_TAG, 0, 1)) : null;
      return k < 1.6 ? top('name', 1 - clamp((k - 1.0) / 0.6, 0, 1)) : null;
    }
    return top('name');
  },

  // 내가 꽝이 되는 때(폰 — 당첨 등수가 아닌 자리로 결승선을 지나는 때) · 당첨이면 없음
  outAt(c) {
    const p = c.plan;
    if (!p) return Infinity;
    return p.out ? p.tCross : Infinity;
  },

  // 화면 속도선: 빠를 때(내리막 · 회오리 · 점프) · 쾅 직후
  speedy(g) {
    const R = g.rv;
    if (!R?.marble || R.still || !R.lead) return 0;
    const v = vAt(R.leadS);
    if (v > 24) return 0.85;
    if (frame(R.leadS, _f3).air) return 0.9;
    return /^marble(Chase|Front|Tornado|Hill)/.test(g.shotId) && v > 15 ? 0.45 : 0;
  },

  red(g) {
    const R = g.rv;
    if (!R?.marble || R.still || !(g.tau >= R.tTense) || g.tau > R.tWinLast + 0.3) return 0;
    const k = Math.min(1, (g.tau - R.tTense) / 1.5);
    return k * (0.08 + 0.17 * Math.abs(Math.sin(g.clock * 6.5)));
  },

  // 단상 앞(우승자를 앞에서): 각 a 만큼 좌우로 — 결승선 깃발 밑까지 물러나지 않게(단상이 많으면 화각을 넓힌다 · podFov)
  frontView(g, K, a, pos, tgt) {
    const F = K.podF;
    const fk = g.fitK();
    const back = Math.min(23, 18 * fk);
    pos.set(F.x - F.fx * back + F.rx * Math.sin(a) * 14 * fk, F.y + 9, F.z - F.fz * back + F.rz * Math.sin(a) * 14 * fk);
    tgt.set(F.x, F.y + 3.2, F.z);
  },
  podFov(g) {
    const m = Math.min(9, g.rv?.winList?.length ?? 1);
    return 50 + Math.max(0, m - 4) * 4;
  },

  // 카메라: 책장 꼭대기 통 → 못 판 앞 → 선두 무리를 따라가다 구간마다 그 장애물이 잘 보이는 자리 · 클로즈업 · 심술쟁이 · 발사대 · 회오리 · 점프 · 결승선 · 단상
  shot(g, pos, tgt) {
    const K = g.MK;
    const R = g.rv;
    if (!K || !R?.marble) return null;
    const tau = g.tau;
    if (R.still) {
      this.frontView(g, K, Math.sin(tau * 0.12) * 0.45, pos, tgt);
      return { id: 'marbleFinale', fov: this.podFov(g), k: 3 };
    }
    // 단상
    if (tau >= R.tPop - 0.6) {
      this.frontView(g, K, -0.35 + Math.min(0.7, (tau - R.tPop) * 0.08), pos, tgt);
      return { id: 'marblePodium', fov: this.podFov(g), k: 3, cut: true };
    }
    // 결승선: 옆에서 — 들어오는 공들(당첨 등수가 다 들어올 때까지)
    if (tau >= R.tFin1 - 0.9) {
      const F = frame(S_FIN, _f3);
      pos.set(F.x - F.rx * 14 + F.fx * 12, F.y + 8, F.z - F.rz * 14 + F.fz * 12);
      tgt.set(F.x - F.fx * 5, F.y + 0.8, F.z - F.fz * 5);
      return { id: 'marbleFinish', fov: 50, k: 6, cut: true };
    }
    // 시작: 책장 꼭대기 통
    if (tau < T0 + 1.0) {
      const u = ease(tau / (T0 + 1.0));
      pos.set(lerp(4, 0, u), lerp(BOARD.top + 24, BOARD.top - 2, u), lerp(14, 40, u));
      tgt.set(0, lerp(BOARD.top + 1, BOARD.top - 8, u), lerp(BOARD.z - 8, BOARD.z, u));
      return { id: 'marbleIntro', fov: 54, k: 4, cut: true };
    }
    const lead = R.lead;
    const ls = R.leadS;
    // 못 판: 앞에서 — 쏟아져 내려오는 무리(가운데 높이를 따라 내려간다)
    if (ls < S1 + 4 || !lead) {
      const u = clamp((tau - T0) / (R.secT[2] - T0 + 1), 0, 1);
      const yc = lerp(BOARD.top - 6, BOARD.bot + 4, u);
      pos.set(0, yc + 6, 44);
      tgt.set(0, yc, BOARD.z);
      return { id: 'marbleBoard', fov: 56, k: 3, cut: true };
    }
    // 클로즈업: 날아가기 전에는 공 뒤 위 · 날아가는 동안은 옆에서 · 내려앉은 뒤에는 그 자리
    for (let i = 0; i < R.closeups.length; i++) {
      const x = R.closeups[i];
      if (tau < x.t0 || tau >= x.t1) continue;
      const p = x.c.plan;
      const h = x.h;
      if (tau < h.ta) {
        const F = frame(Math.max(S1, p.s ?? h.sa), _f3);
        const hx = Math.sin(F.h);
        const hz = -Math.cos(F.h);
        pos.set(p.cx - hx * 11 + F.rx * x.side * 5, p.cy + 7, p.cz - hz * 11 + F.rz * x.side * 5);
      } else {
        const mx = (h.P0[0] + h.P1[0]) / 2;
        const mz = (h.P0[2] + h.P1[2]) / 2;
        const dx = h.P1[0] - h.P0[0];
        const dz = h.P1[2] - h.P0[2];
        const l = Math.hypot(dx, dz) || 1;
        const far = 10 + l * 0.55;
        pos.set(mx - (dz / l) * far * x.side, Math.max(h.P0[1], h.P1[1]) + 5, mz + (dx / l) * far * x.side);
      }
      tgt.set(p.cx, p.cy, p.cz);
      return { id: `marbleClose${i}`, fov: 50, k: 7, cut: true };
    }
    // 심술쟁이 등장
    if (R.villain?.shot && tau >= R.villain.shot[0] && tau < R.villain.shot[1] && K.cams.villain) {
      pos.copy(K.cams.villain);
      tgt.set(K.vSpot.x, K.vSpot.y + 2, K.vSpot.z);
      return { id: 'marbleVillain', fov: 50, k: 6, cut: true };
    }
    const L = this.pos(lead.plan, ls, { ..._P });
    const F = frame(ls, _f3);
    const inN = (name, pre = 0, post = 0) => ls >= NAMED[name][0] - pre && ls < NAMED[name][1] + post;
    const fixed = (p, id, up = 0, fov = 52) => {
      pos.copy(p);
      tgt.set(L.x, L.y + up, L.z);
      return { id, fov, k: 5, cut: true };
    };
    const C = K.cams;
    if (inN('fork', 4, 0)) {
      const mid = frame(lerp(NAMED.fork[0], NAMED.fork[1], 0.5), _f2);
      pos.set(L.x - F.fx * 16, mid.y + 22, L.z - F.fz * 16);
      tgt.set(L.x + F.fx * 10, L.y, L.z + F.fz * 10);
      return { id: 'marbleFork', fov: 56, k: 5, cut: true };
    }
    if (inN('floorA', 0, 0)) {
      // 언덕: 옆에서 — 오르막에서 느려지고 내리막에서 빨라지는 무리
      const M = frame(lerp(NAMED.floorA[0], NAMED.floorA[1], 0.5), _f2);
      pos.set(M.x - M.rx * 24, M.y + 6, M.z - M.rz * 24);
      tgt.set(L.x, L.y + 0.5, L.z);
      return { id: 'marbleHill', fov: 54, k: 6, cut: true };
    }
    if (inN('floorTurn', 6, 0) && C.cat) return fixed(C.cat, 'marbleCat');
    if (inN('floorB', 0, 2)) {
      pos.set(L.x + F.fx * 16 + F.rx * 6, L.y + 3.5, L.z + F.fz * 16 + F.rz * 6);
      tgt.set(L.x, L.y, L.z);
      return { id: 'marbleFrontVac', fov: 54, k: 6, cut: true };
    }
    if ((inN('kitchenIn', 0, 0) || inN('toaster') || inN('launch')) && C.toaster) return fixed(C.toaster, 'marbleToaster', 1);
    if (inN('table', 0, 0) || inN('tableTurn')) {
      pos.set(L.x + F.fx * 15 + F.rx * 4, L.y + 4, L.z + F.fz * 15 + F.rz * 4);
      tgt.set(L.x, L.y, L.z);
      return { id: 'marbleFrontTable', fov: 54, k: 6, cut: true };
    }
    if (inN('sink', 2, 0) && C.sink) {
      pos.copy(C.sink);
      tgt.set(lerp(K.sinkC.x, L.x, 0.5), K.sinkC.y, lerp(K.sinkC.z, L.z, 0.5));
      return { id: 'marbleSink', fov: 56, k: 5, cut: true };
    }
    if (inN('showerA') || inN('showerB') || inN('showerC') || inN('showerD')) {
      // 침실 벽을 넘지 않게(문 앞까지만)
      const C2 = frame(Math.min(ls + 15, NAMED.bedroomIn[0] - 1), _f2);
      pos.set(C2.x - C2.rx * 3, C2.y + 6.5, C2.z - C2.rz * 3);
      tgt.set(L.x, L.y + 0.6, L.z);
      return { id: 'marbleShower', fov: 56, k: 6, cut: true };
    }
    if ((inN('bedroomIn', 6) || inN('loop') || inN('afterLoop', 0, -6)) && C.loop) return fixed(C.loop, 'marbleLoop', 1);
    if ((inN('afterLoop', -6) || inN('ramp') || inN('bedJump', 0, 4)) && C.jump) return fixed(C.jump, 'marbleJump', 1);
    if (inN('pinball')) {
      pos.set(L.x - F.fx * 14 - F.rx * 3, L.y + 13, L.z - F.fz * 14 - F.rz * 3);
      tgt.set(L.x + F.fx * 8, L.y, L.z + F.fz * 8);
      return { id: 'marblePinball', fov: 56, k: 5, cut: true };
    }
    if ((inN('liftIn') || inN('spring')) && C.spring) return fixed(C.spring, 'marbleSpring', 0.5, 56);
    if (inN('crest', 0, 2) && C.crest) return fixed(C.crest, 'marbleCrest', 0, 56);
    const H = HELIX;
    if (inN('tornado') && H) {
      // 회오리 바깥에서 선두를 따라 같이 돈다(선두보다 조금 앞 · 위) — 위에서 내려다보면 레일이 겹쳐 공이 가린다
      const u = (ls - NAMED.tornado[0]) / (NAMED.tornado[1] - NAMED.tornado[0]);
      const a = Math.atan2(L.z - H.z, L.x - H.x) - 0.45;
      const far = lerp(H.r0 + 30, H.r1 + 26, u) * g.fitK();
      pos.set(H.x + Math.cos(a) * far, L.y + lerp(9, 5, u), H.z + Math.sin(a) * far);
      tgt.set(lerp(L.x, H.x, 0.25), L.y, lerp(L.z, H.z, 0.25));
      return { id: 'marbleTornado', fov: 56, k: 3, cut: u < 0.02 };
    }
    if ((inN('kicker') || inN('bigJump') || inN('landing')) && C.bigJump) return fixed(C.bigJump, 'marbleBigJump', 0.5, 54);
    // 그 밖: 선두 뒤 위에서 따라가기
    pos.set(L.x - F.fx * 11 + F.rx * Math.sin(tau * 0.4) * 2, L.y + 6.5, L.z - F.fz * 11 + F.rz * Math.sin(tau * 0.4) * 2);
    tgt.set(L.x + F.fx * 7, L.y + 0.5, L.z + F.fz * 7);
    return { id: 'marbleChase', fov: 56, k: 4 };
  },

  // 참가자 폰: 내 공 뒤 가까이에서 따라간다 — 날아가면 날아가는 쪽 뒤에서 · 결승선을 지났으면 방송 화면과 같은 카메라
  follow(g, pos, tgt) {
    const K = g.MK;
    const R = g.rv;
    const c = g.meId ? g.byId.get(g.meId) : null;
    const p = c?.plan;
    if (!K || !c || p?.kind !== 'marble' || R?.still) return null;
    const tau = g.tau;
    if (tau >= p.tCross + 1.5) return null;
    if (tau < T0 + 1.0) return null;
    if (p.fly) {
      const F = p.fly;
      const dx = F.P1[0] - F.P0[0];
      const dz = F.P1[2] - F.P0[2];
      const l = Math.hypot(dx, dz) || 1;
      pos.set(p.cx - (dx / l) * 9, p.cy + 5, p.cz - (dz / l) * 9);
      tgt.set(p.cx, p.cy, p.cz);
      return { id: 'follow', fov: 58, k: 4 };
    }
    const s = p.s ?? 0;
    if (s < S1) {
      pos.set(c.x, c.y + 4, c.z + 14);
      tgt.set(c.x, c.y - 1, c.z);
      return { id: 'follow', fov: 56, k: 5 };
    }
    const F = frame(Math.min(s, S_FIN), _f3);
    pos.set(c.x - F.fx * 8, c.y + 4.5, c.z - F.fz * 8);
    tgt.set(c.x + F.fx * 4, c.y, c.z + F.fz * 4);
    return { id: 'follow', fov: 58, k: 5 };
  },

  // 위쪽 현황판 · 알림 띠 · 가운데 큰 글씨(당첨 · 우승 · 선물) · 클로즈업 화살표 · 번개 · 결승 셈 · (폰) 내 구슬 등수
  banner(g, t, W, H) {
    const R = g.rv;
    if (!R?.marble) return;
    const tau = g.tau;
    if (R.still) {
      g.band(t, `우승 ${fmt(R.winners)}명! 축하해요`, '#ffd23f');
      return;
    }
    this.hud(g, t, W, H);
    this.board(g, t, W, H);
    this.marker(g, t, W, H);
    this.bolts(g, t, W, H);
    this.bar(g, t, W, H);
    const big = Math.min(W / 6, H / 4.2);
    const cy = g.topInset + (H - g.topInset) * 0.42;
    for (const call of R.calls) if (!call.bar) FINAL.call(g, t, call, tau, W, H, big, cy);
    if (tau >= R.tFin1 - 0.2 && tau < R.tPop) this.count(g, t, W, H);
  },

  // 알림 띠(2026-10-19 밤 사장님 "각종 효과를 안내해 주는 글자들이 너무 정신없이 보이고 글자도 잘려서 … 위에 네모로 표기한 부분에"):
  // 현황판 바로 밑 — 가장 최근 알림 둘(위가 새것 · 아래는 조금 작고 흐리게) · 띠 너비에 맞춰 글자를 줄인다(잘리지 않게) · 폰은 '내 구슬' 밑
  bar(g, t, W, H) {
    const R = g.rv;
    const tau = g.tau;
    const act = [];
    for (const c of R.calls) if (c.bar && tau >= c.at && tau < c.at + c.dur) act.push(c);
    if (!act.length) return;
    act.sort((a, b) => b.at - a.at || (b.prio ?? 0) - (a.prio ?? 0));
    const fsP = clamp(Math.round(Math.min(W / 46, H / 30)), 11, 20);
    let y = g.topInset + (g.bandH || 0) + 6 + (g.follow ? fsP * 1.8 + 6 : 0);
    const maxW = Math.min(W - 24, Math.max(300, W * 0.72));
    act.slice(0, 2).forEach((c, i) => {
      const age = tau - c.at;
      const a = Math.min(1, age / 0.15, (c.at + c.dur - tau) / 0.3) * (i ? 0.8 : 1);
      let size = clamp(Math.min(W / 28, H / 22), 13, 32) * (i ? 0.82 : 1);
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      let tw = t.measureText(c.text).width;
      if (tw + size * 1.6 > maxW) {
        size = Math.max(9, (size * maxW) / (tw + size * 1.6));
        t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
        tw = t.measureText(c.text).width;
      }
      const pop = !i && age < 0.18 ? 1 + 0.1 * Math.sin((Math.PI * age) / 0.18) : 1;
      const bw = (tw + size * 1.6) * pop;
      const bh = size * 1.6;
      t.save();
      t.globalAlpha = a;
      t.fillStyle = 'rgba(24, 16, 40, 0.86)';
      t.beginPath();
      t.roundRect(W / 2 - bw / 2, y, bw, bh, 10);
      t.fill();
      t.strokeStyle = c.color ?? '#ffffff';
      t.lineWidth = 2;
      t.stroke();
      t.restore();
      g.bigText(t, c.text, W / 2, y + bh / 2 + 1, size * pop, c.color ?? '#ffffff', a);
      y += bh + 5;
    });
  },

  // 위쪽 현황판: 사람 수 · 선두 시속 · 다음 구간 → 결승 때는 들어온 수 · 다음 당첨 등수
  hud(g, t, W, H) {
    const R = g.rv;
    const tau = g.tau;
    if (tau < T0 + 0.6 || tau >= R.tPop) return;
    let text;
    let hot = false;
    if (tau >= R.tFin1 - 0.2) {
      const n = this.crossedBy(R, tau);
      const next = R.ranks.find((r) => r > n);
      text = `들어온 ${fmt(n)} / ${fmt(R.total)}명 · ${next ? `다음 당첨 ${fmt(next)}등` : `당첨 끝! 우승 ${fmt(R.winners)}명`}`;
      hot = !!next;
    } else {
      const kmh = Math.round(vAt(R.leadS ?? 0) * 3.6);
      let next = 0;
      while (next < 9 && SEC_S[next + 1] <= (R.leadS ?? 0)) next++;
      const tail = next < 9 ? `다음 ${next + 1}. ${MARBLE.stops[next]}` : '곧 결승선';
      text = `${fmt(R.total)}명 · 시속 ${kmh}km · ${tail} · 당첨 ${R.ranks.slice(0, 6).map((r) => fmt(r)).join('·')}${R.ranks.length > 6 ? '…' : ''}등`;
      hot = kmh >= 70;
    }
    let size = clamp(Math.min(W / 30, H / 22), 13, 30);
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    let tw = t.measureText(text).width;
    if (tw + size * 1.6 > W - 24) {
      size = Math.max(10, (size * (W - 24)) / (tw + size * 1.6));
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      tw = t.measureText(text).width;
    }
    const bw = tw + size * 1.6;
    const bh = size * 1.7;
    const y = g.topInset + 6 + bh / 2;
    g.bandH = bh + 10;
    t.fillStyle = tau >= R.tTense && tau < R.tWinLast ? 'rgba(90, 16, 30, 0.85)' : 'rgba(30, 22, 48, 0.8)';
    t.beginPath();
    t.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 8);
    t.fill();
    g.bigText(t, text, W / 2, y + 1, size, hot ? '#ffd23f' : '#ffffff');
  },

  // 폰: 내 구슬 등수(지금 · 들어오면 몇 등으로 · 당첨인지) — 방송 화면 왼쪽 순위판은 뺐다(2026-10-19 사장님 "왼쪽의 순위표는 없어도 될거같아")
  board(g, t, W, H) {
    const R = g.rv;
    const tau = g.tau;
    if (!g.follow || !R.rank || tau < R.secT[2] || tau >= R.tPop) return;
    const me = g.meId ? R.rank.findIndex((r) => r.c.id === g.meId) : -1;
    if (me < 0) return;
    t.save();
    t.textAlign = 'left';
    const x0 = 12;
    const y0 = g.topInset + (g.bandH || 0) + 10;
    const fs = clamp(Math.round(Math.min(W / 46, H / 30)), 11, 20);
    t.font = `bold ${fs}px AppFont, sans-serif`;
    const st = R.rank[me].state;
    const text = st === 'win' ? `내 구슬 ${fmt(me + 1)}등 · 당첨!` : st === 'done' ? `내 구슬 ${fmt(me + 1)}등 도착` : `내 구슬 ${fmt(me + 1)}등`;
    const w = t.measureText(text).width + fs * 1.4;
    t.fillStyle = st === 'win' ? 'rgba(120, 90, 10, 0.88)' : 'rgba(30, 22, 48, 0.82)';
    t.beginPath();
    t.roundRect(x0, y0, w, fs * 1.8, 8);
    t.fill();
    t.fillStyle = st === 'win' ? '#ffd23f' : '#ffffff';
    t.fillText(text, x0 + fs * 0.7, y0 + fs * 0.92);
    t.restore();
  },

  // 클로즈업 중인 사람 머리 위 화살표와 이름 — 날아가기 전 노랑 · 날아간 뒤 빨강 · 방송 화면 클로즈업 때만
  marker(g, t, W, H) {
    const c = g.rv.closeNow;
    if (!c || !c.vis || !/^marbleClose/.test(g.shotId ?? '')) return;
    const sp = g.toScreen(c.x, c.y + MID * c.s + BR + 1.6, c.z);
    if (!sp) return;
    const x0 = g.rv.closeups.find((x) => x.c === c);
    const out = x0 && g.tau >= x0.tf;
    const k = clamp(Math.min(W, H) / 22, 16, 40);
    const x = sp[0];
    const y = sp[1] - Math.abs(Math.sin(g.clock * 7)) * k * 0.35;
    t.save();
    t.fillStyle = out ? '#ff3b47' : '#ffd23f';
    t.strokeStyle = '#2a1b3d';
    t.lineWidth = Math.max(2, k * 0.12);
    t.beginPath();
    t.moveTo(x, y);
    t.lineTo(x - k * 0.55, y - k * 0.8);
    t.lineTo(x + k * 0.55, y - k * 0.8);
    t.closePath();
    t.fill();
    t.stroke();
    const fs = Math.round(k * 0.62);
    t.font = `bold ${fs}px AppFont, sans-serif`;
    const text = short(c.name, 8);
    const w = t.measureText(text).width + fs;
    const h = fs * 1.5;
    const by = y - k * 0.8 - h / 2 - 4;
    t.beginPath();
    t.roundRect(x - w / 2, by - h / 2, w, h, 6);
    t.fill();
    t.stroke();
    t.fillStyle = out ? '#ffffff' : '#2a1b3d';
    t.fillText(text, x, by + 1);
    t.restore();
  },

  // 번개: 하늘(화면 위)에서 맞은 공까지 지그재그 빛줄기 0.45초
  bolts(g, t, W, H) {
    const Z = g.rv.zap;
    const tau = g.tau;
    if (!Z || tau < Z.t || tau > Z.t + 0.45) return;
    const a = 1 - (tau - Z.t) / 0.45;
    t.save();
    t.lineCap = 'round';
    t.lineJoin = 'round';
    const flick = Math.floor(tau * 24);
    for (const c of Z.hits) {
      const p = c.plan;
      const sp = g.toScreen(p.cx, p.cy, p.cz);
      if (!sp) continue;
      const r = rng(hash(Math.abs(c.id) * 13 + flick));
      const pts = [[sp[0] + (r() - 0.5) * W * 0.2, g.topInset]];
      const n = 7;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        pts.push([lerp(pts[0][0], sp[0], k) + (r() - 0.5) * W * 0.05, lerp(g.topInset, sp[1], k)]);
      }
      pts.push([sp[0], sp[1]]);
      for (const [lw, col] of [
        [Math.max(6, W / 120), `rgba(255, 242, 122, ${0.45 * a})`],
        [Math.max(2.5, W / 380), `rgba(255, 255, 255, ${a})`],
      ]) {
        t.strokeStyle = col;
        t.lineWidth = lw;
        t.beginPath();
        pts.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
        t.stroke();
      }
    }
    t.restore();
  },

  // 결승 셈(아래 가운데): 몇 번째로 들어왔나 · 다음 당첨 등수까지
  count(g, t, W, H) {
    const R = g.rv;
    const tau = g.tau;
    const n = this.crossedBy(R, tau);
    const next = R.ranks.find((r) => r > n);
    const size = clamp(Math.min(W / 16, H / 10), 22, 64);
    const y = H - 14 - size * 0.9;
    const text = `${fmt(n)}명 들어옴`;
    t.save();
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    const tw = t.measureText(text).width;
    const sub = next ? `다음 당첨 ${fmt(next)}등 — ${fmt(next - n)}명 남음` : '당첨 등수가 다 들어왔어요!';
    const ss = Math.round(size * 0.42);
    t.font = `bold ${ss}px AppFont, sans-serif`;
    const sw = t.measureText(sub).width;
    const bw = Math.max(tw, sw) + size * 0.9;
    const bh = size * 1.75;
    t.fillStyle = next && next - n <= 1 ? 'rgba(120, 20, 36, 0.86)' : 'rgba(30, 22, 48, 0.82)';
    t.beginPath();
    t.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 12);
    t.fill();
    t.restore();
    g.bigText(t, text, W / 2, y - size * 0.18, size, '#ffffff');
    g.bigText(t, sub, W / 2, y + size * 0.5, ss, next ? '#ffd23f' : '#7dffa8');
  },
};
