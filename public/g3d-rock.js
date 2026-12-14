// 돌 굴리기 — 3D 장면(2026-10-19 사장님).
// 처음: "커다랗게 굴러가는 돌에 매달려서 돌이 약 40초간 여러 가지 요소가 있는 맵을 굴러가는 거고 마지막에 우승자만큼 살아남는 컨셉"
//   → "랜덤으로 우승 · 1부터 7까지 멈추지 말고 계속 굴러가며 떨어지게" → "마지막 장면은 보물 신전으로".
// 같은 날 고침: "돌과 함께 사람들도 같이 돌에 붙어서 굴러야 · 각각의 장애물 나오는 단계가 너무 짧다 · 이리저리 돌이 튕기고 꺾이게"
//   → 사람은 돌 표면에 붙은 채 돌과 같이 돈다 · 장애물 구간마다 4~6초(구간 안에 떨어지는 순간이 여러 번) · 구불구불한 길(굽이 넷 + 바위벽 튕김 다섯).
// 같은 날 또(사장님 "너무 단조롭고 효과도 단조롭다" → 추천 중 고르심 "가속도 좋다 · 매판 다른 코스·우승자 발표는 그대로 · 나머지 실행"):
//   언덕 셋(출발 내리막 · 다리 앞 언덕 · 신전 앞 큰 언덕 — 내리막에서 빨라지고 오르막에서 느려진다 · 현황판에 시속) ·
//   구간마다 빛(아침 → 낮 → 어두운 굴 → 물안개 → 노을) · 끝으로 갈수록 조이기(붉은 가장자리 · 심장 소리 · 음악 단계) ·
//   방금 떨어진 사람 이름 띠 · 한꺼번에 떨어지면 비명 · 충돌 효과(돌 조각 · 땅 충격파 고리 · 돌에 금 · 집중선) ·
//   돌 꼬리(땅에 패인 자국 · 흙먼지 · 물살 꼬리 · 굴 천장 불꽃) · 떨어지는 모습 여러 가지(데굴데굴 · 별 · 다리에 매달림 · 덤불에 거꾸로 꽂힘 ·
//   진흙에 얼굴 박기 · 풍차에 실려 돌다 날아감 · 물에서 허우적) · 위기의 한 명 클로즈업 · 정글 반응(새 떼 · 나무 휘청 · 원숭이 · 나뭇잎) ·
//   심술쟁이 등장(점프대 사이 바위기둥 위에서 '반려' 도장을 던진다 — 떨어질 사람은 서버가 정한 그대로, 그림만).
// 누가 어느 장애물에서 떨어지는지는 서버(game.js rockPlan)가 정했다: 큰 화면·3D 폰이 받은 전원 명단 [id, 이름, 떨어지는 장애물(0 = 끝까지), 탈락 1/0].
// 사람마다 그 순간에 그 자리(옆·꼭대기·바닥 …)에 오도록, 돌이 그때까지 구른 만큼 되돌려 돌 위 자리를 고른다.
// 사람마다의 값은 id 로, 장면 연출(클로즈업·심술쟁이)은 장면 주사위로 정한다 — 방송 화면과 참가자 폰이 같은 때 같은 일을 그린다.
// 이 장면은 공통 풀밭을 숨기고 땅을 따로 깐다(낭떠러지 구멍 · 언덕).

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from './vendor/three.min.js';
import { MID, OUT_TAG, ZERO, back, clamp, ease, fmt, hash, lerp, merge, rng, short, smooth, unit } from './g3d-util.js';
import { dropGroup } from './g3d-castle.js';
import { FINAL } from './g3d-finale.js';
import { ENTER_LINES, entrance, line } from './g3d-villain.js';
import { ROCK } from './stages3d.js';

// ── 코스 ─────────────────────────────────────────────────────
// 길(돌 가운데가 지나는 선)을 다리 이어 붙이기로 만든다: go 곧게(m) · arc [반지름, 도(+오른쪽)] 둥글게 · bounce 도 바위벽에 쾅 부딪혀 그 자리에서 꺾임.
// zone: 그 다리가 속한 장애물(0 = ①) · name: 언덕 자리. 출발점 (0, 0)에서 −z 쪽으로 간다.
const ROUTE = [
  { go: 36, name: 'hill1' }, // 출발 언덕 — 꼭대기(10m)에서 내리막으로 출발
  { go: 72, zone: 0 }, // ① 출발 덜컹 — 통나무 둔덕 넷
  { go: 8 },
  { bounce: -50 },
  { go: 40, name: 'hill2' }, // 다리 앞 언덕(6m) — 올라가며 느려졌다가 내리막으로 다리에 빠르게
  { go: 68, zone: 1 }, // ② 흔들 통나무 다리 — 낭떠러지 위에서 좌우로 출렁
  { go: 10 },
  { arc: [30, 70] },
  { arc: [26, -70], zone: 2 }, // ③ 가시 덤불 — S자 굽이(바깥쪽으로 쏠려 덤불에 긁힌다)
  { arc: [26, 70], zone: 2 },
  { go: 8 },
  { bounce: 45 },
  { go: 10 },
  { go: 76, zone: 3 }, // ④ 점프대 — 두 번(진흙 구덩이 · 가시 구덩이 위로) · 심술쟁이
  { go: 8 },
  { bounce: -80 },
  { go: 10 },
  { go: 62, zone: 4 }, // ⑤ 풍차 망치 — 오른쪽 · 왼쪽 · 오른쪽
  { go: 6 },
  { arc: [26, -90], zone: 5 }, // ⑥ 낮은 동굴 — 굽은 굴, 천장 낮은 곳 셋
  { go: 30, zone: 5 },
  { go: 22 },
  { bounce: 60 }, // 개울 속 바위에 튕겨 물길 따라
  { go: 58, zone: 6 }, // ⑦ 개울 — 물살에 지그재그
  { go: 4 },
  { bounce: -45 }, // 개울 끝 바위에 튕겨 신전 쪽으로
  { go: 56, name: 'hill3' }, // 신전 앞 큰 언덕(9m) — 천천히 올라 꼭대기에서 아슬아슬 → 신전으로 곤두박질
  { door: true },
  { go: 80 }, // 보물 방
];
const STEP = 0.25; // 길 표 간격(m)
const PATH = (() => {
  const X = [0];
  const Z = [0];
  const H = [0];
  let h = 0;
  let s = 0;
  const zones = [];
  const bounces = [];
  const arcs = [];
  const named = {};
  let door = 0;
  for (const leg of ROUTE) {
    if (leg.bounce != null) {
      const h0 = h;
      h += (leg.bounce * Math.PI) / 180;
      bounces.push({ s, h0, h1: h });
      continue;
    }
    if (leg.door) {
      door = s;
      continue;
    }
    const turn = leg.arc ? Math.sign(leg.arc[1]) : 0;
    const len = leg.go ?? (leg.arc[0] * Math.abs(leg.arc[1]) * Math.PI) / 180;
    const n = Math.round(len / STEP);
    const s0 = s;
    for (let i = 0; i < n; i++) {
      if (turn) h += (turn * STEP) / leg.arc[0];
      X.push(X[X.length - 1] + Math.sin(h) * STEP);
      Z.push(Z[Z.length - 1] - Math.cos(h) * STEP);
      H.push(h);
      s += STEP;
    }
    if (turn) arcs.push({ s0, s1: s, turn, zone: leg.zone });
    if (leg.zone != null) {
      const z = zones[leg.zone] ?? [s0, s];
      z[1] = s;
      zones[leg.zone] = z;
    }
    if (leg.name) named[leg.name] = [s0, s];
  }
  return { X, Z, H, zones, bounces, arcs, named, door, n: X.length };
})();

// 길 위 s(m) 자리의 틀: 위치(x, z) · 앞(dx, dz) · 오른쪽(rx, rz) · 방향각 h. 길 밖(앞뒤)은 곧게 늘인다
function frame(s, out) {
  const n = PATH.n - 1;
  let h;
  if (s <= 0) {
    h = PATH.H[1];
    out.x = PATH.X[0] + Math.sin(h) * s;
    out.z = PATH.Z[0] - Math.cos(h) * s;
  } else if (s >= n * STEP) {
    h = PATH.H[n];
    const e = s - n * STEP;
    out.x = PATH.X[n] + Math.sin(h) * e;
    out.z = PATH.Z[n] - Math.cos(h) * e;
  } else {
    const f = s / STEP;
    const i = Math.floor(f);
    const u = f - i;
    out.x = lerp(PATH.X[i], PATH.X[i + 1], u);
    out.z = lerp(PATH.Z[i], PATH.Z[i + 1], u);
    h = PATH.H[i + 1];
  }
  out.h = h;
  out.dx = Math.sin(h);
  out.dz = -Math.cos(h);
  out.rx = -out.dz;
  out.rz = out.dx;
  return out;
}

// 언덕(길 따라 땅 높이): 출발 언덕 10m · 다리 앞 언덕 6m · 신전 앞 큰 언덕 9m — 사이는 부드럽게(코사인)
const HILLS = (() => {
  const [a1, b1] = PATH.named.hill1;
  const [a2, b2] = PATH.named.hill2;
  const [a3, b3] = PATH.named.hill3;
  return [
    [-60, 0],
    [-34, 10],
    [a1, 10],
    [b1, 0],
    [a2, 0],
    [a2 + 17, 6],
    [a2 + 21, 6],
    [b2, 0],
    [a3 + 2, 0],
    [a3 + 22, 9],
    [a3 + 26, 9],
    [b3 - 5, 0],
  ];
})();
function gyAt(s) {
  for (let i = 0; i < HILLS.length - 1; i++) {
    const [s0, y0] = HILLS[i];
    const [s1, y1] = HILLS[i + 1];
    if (s >= s0 && s < s1) return lerp(y0, y1, (1 - Math.cos((Math.PI * (s - s0)) / (s1 - s0))) / 2);
  }
  return 0;
}
const slopeAt = (s) => gyAt(s + 0.5) - gyAt(s - 0.5);
const CREST = PATH.named.hill3[0] + 24; // 신전 앞 언덕 꼭대기

const ZN = PATH.zones; // 장애물 구간 [시작, 끝](m)
const DOOR = PATH.door; // 신전 문
const STOP = DOOR + 17; // 보물 방에서 멈추는 곳(돌 가운데)
const GAP = 20; // 멈춘 돌 앞면 ~ 큰 보물 상자
const T0 = 1.6; // 출발(앞 1.6초는 위에서 길을 훑는다)
const GRAV = 18;
const WATER_Y = 0.05; // 개울 물높이

// 빠르기 표: 평지에서는 초속 14m 쪽으로 · 내리막에서 빨라지고 오르막에서 느려진다(굴러가는 돌 — 중력의 5/7 남짓) ·
// 바위벽에 튕길 때마다 확 느려졌다가 다시 · 보물 방에서 미끄러지듯 멈춘다
const DT = 1 / 30;
const VB = 14;
const TAB = (() => {
  const out = [0];
  let s = 0;
  let v = 0;
  let bi = 0;
  for (let i = 1; i < 150 / DT; i++) {
    const t = i * DT;
    if (t >= T0) {
      v += (-9 * slopeAt(s) + (VB - v) / (v < VB ? 3.5 : 8)) * DT;
      if (t > T0 + 0.5) v = Math.max(v, 2.5);
      while (bi < PATH.bounces.length && s >= PATH.bounces[bi].s) {
        v *= 0.62;
        bi++;
      }
      v = Math.min(v, Math.sqrt(2 * 9 * Math.max(0, STOP - s)));
    }
    s = Math.min(STOP, s + v * DT);
    out.push(s);
  }
  return out;
})();
function sAt(t) {
  const f = clamp(t, 0, (TAB.length - 1) * DT) / DT;
  const i = Math.floor(f);
  return lerp(TAB[i], TAB[Math.min(TAB.length - 1, i + 1)], f - i);
}
const vAt = (t) => (sAt(t + DT) - sAt(t)) / DT;
// 처음으로 s 에 닿는 시각
function tAt(s) {
  let lo = 0;
  let hi = TAB.length - 1;
  if (s >= TAB[hi]) return hi * DT;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (TAB[mid] < s) lo = mid;
    else hi = mid;
  }
  const a = TAB[lo];
  const b = TAB[hi];
  return (lo + (b > a ? (s - a) / (b - a) : 0)) * DT;
}
const ZT = ZN.map(([a, b]) => [tAt(a), tAt(b)]); // 구간마다 [들어서는 때, 나가는 때]
const STOP_T = tAt(STOP - 0.05);
// 내리막마다 가장 빠른 빠르기와 그 빠르기에 거의 닿는 순간(큰 글씨 '시속 NNkm!' — 빨라지는 중에)
const SPEEDS = [
  [0, PATH.named.hill1[1] + 12],
  [PATH.named.hill2[0] + 21, PATH.named.hill2[1] + 14],
  [PATH.named.hill3[0] + 26, DOOR],
].map(([a, b]) => {
  let top = 0;
  for (let t = tAt(a); t < tAt(b); t += DT) top = Math.max(top, vAt(t));
  let t = tAt(a);
  while (t < tAt(b) && vAt(t) < top - 1.6) t += DT;
  return { t, kmh: Math.round(top * 3.6) };
});

// 장애물 자리
const HOPS = [8, 24, 40, 56].map((d) => ZN[0][0] + d); // ① 통나무 둔덕(여기서부터 HOP_L 동안 통 튄다)
const HOP_L = 9;
const BR = [ZN[1][0] + 2, ZN[1][1] - 2]; // ② 다리(낭떠러지 위)
const J0 = ZN[3][0] + 4;
const JUMPS = [
  { r0: J0, r1: J0 + 12, h: 3.2, land: J0 + 40, air: 14 }, // ④ 첫 점프(진흙 구덩이 위)
  { r0: J0 + 46, r1: J0 + 54, h: 2.4, land: J0 + 72, air: 10 }, // 둘째(가시 구덩이 위)
];
const MUD = [16, 36]; // 진흙 구덩이(J0 에서 앞으로 m)
const SPIKE = [56, 70]; // 가시 구덩이
const MILLS = [12, 30, 48].map((d, i) => ({ s: ZN[4][0] + d, side: i % 2 ? -1 : 1 })); // ⑤ 풍차(1 오른쪽 · −1 왼쪽)
const MILL_W = (Math.PI * 2) / 3; // 풍차 도는 빠르기(초당)
const LOWS = [12, 34, 56].map((d) => ZN[5][0] + d); // ⑥ 낮은 천장

// 옆으로 쏠림: 다리 위 좌우 출렁 · 가시 덤불 굽이에서 바깥쪽으로 · 개울에서 지그재그
function latAt(s) {
  if (s > BR[0] && s < BR[1]) {
    const u = (s - BR[0]) / (BR[1] - BR[0]);
    return 0.9 * Math.sin((2 * Math.PI * (s - BR[0])) / 18) * Math.min(1, Math.sin(Math.PI * u) * 3);
  }
  for (const a of PATH.arcs) if (a.zone === 2 && s > a.s0 && s < a.s1) return -a.turn * 1.6 * Math.sin((Math.PI * (s - a.s0)) / (a.s1 - a.s0));
  if (s > ZN[6][0] && s < ZN[6][1]) {
    const u = (s - ZN[6][0]) / (ZN[6][1] - ZN[6][0]);
    return 1.2 * Math.sin((2 * Math.PI * (s - ZN[6][0])) / 24) * Math.min(1, Math.sin(Math.PI * u) * 3);
  }
  return 0;
}

// 장애물마다 '떨어지는 순간'과 그때 떨어질 사람이 있어야 할 쪽(want): up 위 · top 꼭대기 · bottom 바닥 · side 옆 · low 옆 아래 · hit 옆 위
const EVENTS = (() => {
  const thorn = PATH.arcs.filter((a) => a.zone === 2);
  return [
    HOPS.map((s) => ({ s: s + HOP_L - 0.5, want: 'up' })),
    [0, 1, 2, 3, 4, 5].map((j) => ({ s: BR[0] + 4.5 + 9 * j, want: 'side', side: j % 2 ? -1 : 1 })),
    [...thorn.map((a) => ({ s: (a.s0 + a.s1) / 2, want: 'low', side: -a.turn })), { s: ZN[2][1] - 5, want: 'low', side: -thorn[thorn.length - 1].turn }],
    JUMPS.flatMap((j) => [
      { s: j.r1, want: 'up' },
      { s: j.land, want: 'up' },
    ]),
    MILLS.map((m) => ({ s: m.s, want: 'hit', side: m.side })),
    LOWS.map((s) => ({ s, want: 'top' })),
    [0, 1, 2, 3, 4].map((j) => ({ s: ZN[6][0] + 6 + 11 * j, want: 'bottom' })),
  ];
})();

// 구간마다 빛(하늘 · 해 · 둘레빛 · 안개): 아침 → 낮 → 어두운 굴 → 물안개 → 노을. 사이는 길 따라 섞는다
const SKY = {
  morning: { top: 0x78c6f5, mid: 0xbfe6fb, bot: 0xfff3dd, sun: 0xfff0d8, sunI: 2.3, sky: 0xfff4e2, gnd: 0x5f9a4c, hemiI: 1.55, fog: 0xe6f2fb, dir: [-0.45, 1, 0.55] },
  day: { top: 0x6ec3f2, mid: 0xa9dcfa, bot: 0xdff3ff, sun: 0xffffff, sunI: 2.2, sky: 0xfffaf0, gnd: 0x5f9a4c, hemiI: 1.6, fog: 0xd6f0ff, dir: [-0.45, 1, 0.55] },
  cave: { top: 0x2b2f3a, mid: 0x3a3d44, bot: 0x4a4a4a, sun: 0xc8d0e0, sunI: 1.0, sky: 0xb4bccc, gnd: 0x4a4638, hemiI: 1.1, fog: 0x24221e, dir: [-0.45, 1, 0.55] },
  mist: { top: 0xa6cfe0, mid: 0xd3e7ee, bot: 0xeef6f6, sun: 0xf2f6ff, sunI: 1.7, sky: 0xf4f8ff, gnd: 0x6d8f7a, hemiI: 1.7, fog: 0xe9f2f2, dir: [-0.45, 1, 0.55] },
  sunset: { top: 0x6a6fb8, mid: 0xff9e6b, bot: 0xffd59a, sun: 0xffa25a, sunI: 2.6, sky: 0xffd0a0, gnd: 0x7a6a3a, hemiI: 1.35, fog: 0xffc89a, dir: [-0.6, 0.38, 0.7] },
  temple: { top: 0x6a6fb8, mid: 0xff9e6b, bot: 0xffd59a, sun: 0xfff0d8, sunI: 2.1, sky: 0xfff4e4, gnd: 0x8a7a5a, hemiI: 1.55, fog: 0xffe2b8, dir: [-0.45, 1, 0.55] },
};
const SKY_KEYS = [
  [-1e9, 'morning'],
  [ZN[1][0] - 15, 'morning'],
  [ZN[1][0], 'day'],
  [ZN[5][0] - 2, 'day'],
  [ZN[5][0] + 6, 'cave'],
  [ZN[5][1] - 4, 'cave'],
  [ZN[5][1] + 12, 'mist'],
  [ZN[6][1], 'mist'],
  [ZN[6][1] + 24, 'sunset'],
  [DOOR - 2, 'sunset'],
  [DOOR + 8, 'temple'],
  [1e9, 'temple'],
];

// 사람 수에 맞춘 돌 반지름: 1,000명이 표면에 다 붙게 — 5 ~ 10m(작으면 너무 빨리 돌아 이름이 안 읽힌다)
export const rockRadius = (n) => clamp(Math.sqrt((Math.max(1, n) * 0.6) / 6.7), 5, 10);
// 돌 표면의 울퉁불퉁(반지름 배수) — 돌 모양과 금 그리기가 같이 쓴다
const rockBump = (x, y, z) => 1 + 0.07 * Math.sin(x * 5.1 + y * 2.7) * Math.cos(z * 3.9 - x * 1.2) + 0.04 * Math.sin(y * 9.3 + z * 6.9);

const _m = new Matrix4();
const _m2 = new Matrix4();
const _c = new Color();
const _c2 = new Color();
const _q1 = new Quaternion();
const _q2 = new Quaternion();
const _qi = new Quaternion();
const _e = new Euler();
const _v1 = new Vector3();
const _v2 = new Vector3();
const _v3 = new Vector3();
const _cc = new Vector3();
const _p = new Vector3();
const _q = new Vector3();
const _up = new Vector3(0, 1, 0);
const _f1 = {};
const _ff = {};
const mkState = () => ({ x: 0, y: 0, z: 0, q: new Quaternion(), f: {} });
const _stR = mkState(); // 사람 자세용
const _stC = mkState(); // 카메라용
const _stP = mkState(); // 계획용
const _stQ = mkState(); // 계획용 둘째
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// 길 따라 띠(흙길 · 길 가장자리 · 굴러간 자국): s0~s1 · 옆 l0~l1 · 땅 높이 + y
function stripGeo(s0, s1, l0, l1, y) {
  const n = Math.max(1, Math.ceil(s1 - s0));
  const pos = new Float32Array((n + 1) * 6);
  const nor = new Float32Array((n + 1) * 6);
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    const f = frame(s, _ff);
    const yy = gyAt(s) + y;
    pos.set([f.x + f.rx * l0, yy, f.z + f.rz * l0, f.x + f.rx * l1, yy, f.z + f.rz * l1], i * 6);
    nor.set([0, 1, 0, 0, 1, 0], i * 6);
    if (i < n) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

// 언덕 둔덕: 꼭대기(길 너비 + 4) · 양옆 비탈(높이 1m 에 1.7m) — 길 따라 1m 마다 단면
function moundGeo(s0, s1, top) {
  const n = Math.max(1, Math.ceil(s1 - s0));
  const sec = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    const f = frame(s, _ff);
    const h = gyAt(s);
    const B = top + 1.7 * h;
    sec.push([
      [f.x - f.rx * B, -0.03, f.z - f.rz * B],
      [f.x - f.rx * top, h, f.z - f.rz * top],
      [f.x + f.rx * top, h, f.z + f.rz * top],
      [f.x + f.rx * B, -0.03, f.z + f.rz * B],
    ]);
  }
  const pos = [];
  for (let i = 0; i < n; i++) {
    const A = sec[i];
    const B = sec[i + 1];
    for (let j = 0; j < 3; j++) pos.push(...A[j], ...A[j + 1], ...B[j], ...A[j + 1], ...B[j + 1], ...B[j]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

// 길 위 자리(옆으로 lat, 높이 y — 언덕 높이는 더하지 않는다)
function onPath(s, lat, y, out) {
  const f = frame(s, _ff);
  return out.set(f.x + f.rx * lat, y, f.z + f.rz * lat);
}

// 틀 안(옆 x, 높이 y, 앞 a) 자리를 세상 자리로: 틀은 {x, z, dx, dz, rx, rz}
const local = (F, x, y, a, out) => out.set(F.x + F.rx * x + F.dx * a, y, F.z + F.rz * x + F.dz * a);

// 점이 틀 안 직사각형(앞 a0~a1 · 옆 −hw~hw)에서 가장자리까지 얼마나 안쪽인가(밖이면 음수)
function rectDepth(F, a0, a1, hw, x, z) {
  const dx = x - F.x;
  const dz = z - F.z;
  const a = dx * F.dx + dz * F.dz;
  const l = dx * F.rx + dz * F.rz;
  return Math.min(a - a0, a1 - a, hw - Math.abs(l));
}

// 원숭이 한 마리(작은 갈색 몸 · 밝은 얼굴 · 귀 · 팔다리 · 꼬리)
function monkeyGroup(mat) {
  const g = new Group();
  const body = mat(0x7a4b2a, true);
  const face = mat(0xe0b48a, true);
  const parts = [
    [new BoxGeometry(0.5, 0.55, 0.38), body, 0, 0.75, 0],
    [new BoxGeometry(0.46, 0.42, 0.42), body, 0, 1.22, 0],
    [new BoxGeometry(0.34, 0.26, 0.06), face, 0, 1.18, 0.21],
    [new BoxGeometry(0.12, 0.16, 0.08), face, -0.27, 1.28, 0],
    [new BoxGeometry(0.12, 0.16, 0.08), face, 0.27, 1.28, 0],
    [new BoxGeometry(0.13, 0.5, 0.13), body, -0.33, 0.78, 0],
    [new BoxGeometry(0.13, 0.5, 0.13), body, 0.33, 0.78, 0],
    [new BoxGeometry(0.15, 0.45, 0.15), body, -0.14, 0.24, 0],
    [new BoxGeometry(0.15, 0.45, 0.15), body, 0.14, 0.24, 0],
    [new CylinderGeometry(0.05, 0.05, 0.7, 5).rotateX(-1), body, 0, 0.7, -0.4],
  ];
  for (const [geo, m, x, y, z] of parts) {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
  }
  return g;
}

export const ROCK3D = {
  // 땅(낭떠러지 구멍 · 언덕) · 흙길 · 정글 · 장애물 7 · 바위벽 다섯 · 심술쟁이 바위기둥 · 보물 신전 · 새 · 원숭이 · 돌 조각 · 돌 —
  // 돌 반지름(g.rockR)에 따라 길 너비·동굴 천장·풍차·문 크기가 바뀐다
  build(g) {
    this.hide(g);
    const r = g.rockR ?? 6;
    const rho = r + 0.5; // 돌 + 사람 한 겹(땅에 닿는 반지름)
    const pw = 2 * rho + 3; // 길 너비
    const chestS = STOP + r + GAP; // 큰 보물 상자(길 따라 거리)
    const grp = new Group();
    g.scene.add(grp);
    const K = (g.RK = { grp, r, rho, pw, chestS, mats: [], anim: {}, cams: {} });
    const mat = (color, opts = {}) => {
      const m = new MeshLambertMaterial({ color, flatShading: !!opts.flat, transparent: opts.opacity != null, opacity: opts.opacity ?? 1, emissive: opts.glow ?? 0x000000 });
      K.mats.push(m);
      return m;
    };
    const basic = (color, opts = {}) => {
      const m = new MeshBasicMaterial({ color, transparent: opts.opacity != null, opacity: opts.opacity ?? 1, depthWrite: opts.opacity == null });
      K.mats.push(m);
      return m;
    };
    const add = (geo, m, x = 0, y = 0, z = 0, parent = grp) => {
      const mesh = new Mesh(geo, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    // 길 틀에 맞춘 묶음(안에서는 옆 = x · 앞 = −z)
    const frameGroup = (F) => {
      const fg = new Group();
      fg.position.set(F.x, 0, F.z);
      fg.rotation.y = -F.h;
      grp.add(fg);
      return fg;
    };
    // 도형을 길 s 자리 틀에 맞춰 놓는다(옆 x · 높이 y · 앞 a)
    const placed = (geo, s, x, y, a = 0) => {
      const f = frame(s, _f1);
      return geo.rotateY(-f.h).translate(f.x + f.rx * x + f.dx * a, y, f.z + f.rz * x + f.dz * a);
    };
    const rnd = rng(hash(Math.round(r * 100) + 11));
    this.tables(K);
    g.grass.visible = false;
    // 빛(구간마다 바꾼다 — 숨길 때 되돌린다)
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

    // ② 낭떠러지(다리 구간을 가로지르는 골짜기 — 길 방향 52m · 옆으로 120m) 둘레만 땅을 깐다
    const CW = 60;
    {
      const F = frame((BR[0] + BR[1]) / 2, {});
      const half = (BR[1] - BR[0]) / 2;
      K.canyon = { F, half, CW };
      const cg = frameGroup(F);
      const grass = mat(0x5aa84a);
      const BIG = 1500;
      const piece = (x0, x1, a0, a1) => add(new PlaneGeometry(x1 - x0, a1 - a0).rotateX(-Math.PI / 2), grass, (x0 + x1) / 2, -0.03, -(a0 + a1) / 2, cg);
      piece(-BIG, BIG, -BIG, -half);
      piece(-BIG, BIG, half, BIG);
      piece(-BIG, -CW, -half, half);
      piece(CW, BIG, -half, half);
      const deep = 34;
      add(new PlaneGeometry(2 * CW, 2 * half).rotateX(-Math.PI / 2), basic(0x0d0a08), 0, -deep, 0, cg);
      const wall = mat(0x5b4330);
      const wallD = mat(0x3a2a1e);
      const lip = mat(0x7a5a3a, { flat: true });
      for (const s of [-1, 1]) {
        add(new PlaneGeometry(2 * CW, deep).rotateY(s > 0 ? 0 : Math.PI), wall, 0, -deep / 2, -s * half, cg);
        add(new PlaneGeometry(2 * CW, deep * 0.45).rotateY(s > 0 ? 0 : Math.PI), wallD, 0, -deep * 0.78, -s * (half - 0.05), cg);
        add(new PlaneGeometry(2 * half, deep).rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2), wall, s * CW, -deep / 2, 0, cg);
        add(new BoxGeometry(2 * CW + 2.4, 0.6, 1.2), lip, 0, -0.28, -s * half, cg);
        add(new BoxGeometry(1.2, 0.6, 2 * half), lip, s * CW, -0.28, 0, cg);
      }
      // 흔들 통나무 다리: 통나무 13개 · 밧줄 난간 · 기둥(돌이 올라타면 가운데가 내려앉으며 좌우로 출렁)
      const bridge = new Group();
      cg.add(bridge);
      const BWH = r * 0.85 + 1.5;
      K.bwh = BWH;
      const logs = [];
      for (let i = 0; i < 13; i++) logs.push(new CylinderGeometry(0.4, 0.42, 2 * half + 1.2, 8).rotateX(Math.PI / 2).translate(-BWH + (i * 2 * BWH) / 12, -0.4, 0));
      add(merge(logs), mat(0x9a6a3c, { flat: true }), 0, 0, 0, bridge);
      const ropes = [];
      for (const side of [-1, 1]) {
        ropes.push(new CylinderGeometry(0.06, 0.06, 2 * half, 6).rotateX(Math.PI / 2).translate(side * (BWH + 0.4), 1.0, 0));
        for (let k = 0; k <= 8; k++) ropes.push(new CylinderGeometry(0.12, 0.12, 1.6, 6).translate(side * (BWH + 0.4), 0.2, -half + (k * 2 * half) / 8));
      }
      add(merge(ropes), mat(0xd9b77a), 0, 0, 0, bridge);
      K.anim.bridge = bridge;
    }

    // 언덕 셋(둔덕 — 비탈은 풀밭)
    {
      const grassH = mat(0x5aa84a);
      const top = pw / 2 + 2;
      K.hillTop = top;
      for (const [a, b] of [
        [-60, PATH.named.hill1[1]],
        [PATH.named.hill2[0], PATH.named.hill2[1]],
        [PATH.named.hill3[0] + 2, PATH.named.hill3[1] - 5],
      ]) {
        add(moundGeo(a, b, top), grassH);
      }
    }

    // 흙길(다리·개울에서는 끊긴다 · 언덕은 따라 오르내린다) · 길 가장자리 · 바위벽 모퉁이 흙 자국
    {
      const dirt = mat(0xc79f6b);
      const edge = mat(0x9c7748);
      let wIn = ZN[6][0];
      let wOut = ZN[6][1];
      for (let s = ZN[5][1]; s < ZN[6][0] + 8; s += 0.5) {
        if (this.waterAt(K, s) > 0.01) {
          wIn = s;
          break;
        }
      }
      for (let s = ZN[6][1] + 30; s > ZN[6][1] - 8; s -= 0.5) {
        if (this.waterAt(K, s) > 0.01) {
          wOut = s;
          break;
        }
      }
      K.wet = [wIn, wOut];
      for (const [a, b] of [
        [-40, BR[0]],
        [BR[1], wIn],
        [wOut, DOOR + 2],
      ]) {
        add(stripGeo(a, b, -pw / 2, pw / 2, 0.012), dirt);
        add(stripGeo(a, b, -pw / 2 - 0.7, -pw / 2, 0.014), edge);
        add(stripGeo(a, b, pw / 2, pw / 2 + 0.7, 0.014), edge);
      }
      for (const b of PATH.bounces) {
        if (this.waterAt(K, b.s) > 0.01) continue;
        const i = Math.round(b.s / STEP);
        add(new CircleGeometry(pw / 2 + 0.7, 24).rotateX(-Math.PI / 2), dirt, PATH.X[i], 0.011, PATH.Z[i]);
      }
      // 굴러간 자국: 땅에 닿아 굴러간 곳만(둔덕·점프로 뜬 곳 · 다리 · 물 빼고) — 돌이 지나간 만큼만 보인다
      K.grooves = [];
      const groove = mat(0x7a5a38);
      const contact = (s) => {
        const i = Math.round(clamp(s / STEP, 0, PATH.n - 1));
        return K.air[i] < 0.05 && K.water[i] < 0.02 && !(s > BR[0] - 1 && s < BR[1] + 1);
      };
      let a = null;
      for (let s = 0.5; s <= STOP; s += 0.5) {
        const on = contact(s);
        if (on && a == null) a = s;
        if ((!on || s >= STOP - 0.01) && a != null) {
          if (s - a > 1.5) {
            const geo = stripGeo(a, s, -0.32 * rho, 0.32 * rho, 0.02);
            const mesh = add(geo, groove);
            K.grooves.push({ mesh, s0: a, s1: s, n: geo.index.count });
            geo.setDrawRange(0, 0);
          }
          a = null;
        }
      }
    }

    // 출발: 언덕 꼭대기 정글 입구 돌기둥 둘
    for (const side of [-1, 1]) {
      const p = onPath(-5, side * (pw / 2 + 2), 0, _p);
      const y = gyAt(-5);
      add(new CylinderGeometry(0.7, 0.9, 7, 7).translate(0, 3.5, 0), mat(0xa9a18c, { flat: true }), p.x, y, p.z);
      add(new BoxGeometry(2.2, 1, 2.2), mat(0x8fa27a, { flat: true }), p.x, y + 7.4, p.z);
    }

    // ① 통나무 둔덕 넷(길을 가로지른 통나무 — 돌이 넘으며 통 튄다)
    add(merge(HOPS.map((s) => placed(new CylinderGeometry(0.7, 0.7, pw, 10).rotateZ(Math.PI / 2), s + 1.5, 0, 0.35))), mat(0x8c6a42, { flat: true }));

    // 바위벽 다섯(튕기는 모퉁이 바깥 — 돌이 벽에 쾅 부딪혀 꺾인다): 큰 바위 셋 + 작은 바위 · 벽 너머 위 카메라 자리
    K.walls = [];
    {
      const big = [];
      const small = [];
      for (const b of PATH.bounces) {
        const i = Math.round(b.s / STEP);
        const cx = PATH.X[i];
        const cz = PATH.Z[i];
        let nx = Math.sin(b.h1) - Math.sin(b.h0);
        let nz = -Math.cos(b.h1) + Math.cos(b.h0);
        const nl = Math.hypot(nx, nz) || 1;
        nx /= nl;
        nz /= nl;
        const tx = -nz;
        const tz = nx;
        const q = rho * 0.75;
        for (const k of [-1, 0, 1]) {
          const qq = q * (k ? 0.8 : 1);
          const d = rho + 0.4 + qq * 0.75;
          big.push(new DodecahedronGeometry(qq, 0).scale(1, 0.95, 1).rotateY(rnd() * 6).translate(cx - nx * d + tx * k * q * 1.25, qq * 0.75, cz - nz * d + tz * k * q * 1.25));
        }
        for (let j = 0; j < 5; j++) {
          const k = (rnd() - 0.5) * 4;
          const qq = 0.6 + rnd() * 1.2;
          const d = rho + 2 + rnd() * 3;
          small.push(new DodecahedronGeometry(qq, 0).translate(cx - nx * d + tx * k * q, qq * 0.6, cz - nz * d + tz * k * q));
        }
        const cam = new Vector3(cx - nx * (rho + 9), 1.2 * rho + 6, cz - nz * (rho + 9));
        K.walls.push({ s: b.s, t: tAt(b.s), x: cx, z: cz, nx, nz, cam });
      }
      add(merge(big), mat(0x8a8072, { flat: true }));
      add(merge(small), mat(0x6f8f4e, { flat: true }));
    }

    // ③ 가시 덤불: S자 굽이 양옆에 빽빽 · 붉은 가시
    {
      const bushes = [];
      const spikes = [];
      for (let s = ZN[2][0] - 4; s < ZN[2][1] + 4; s += 1.4) {
        for (const side of [-1, 1]) {
          const p = onPath(s + (rnd() - 0.5), side * (pw / 2 - 1 + rnd() * 2.6), 0, _p);
          const k = 1.1 + rnd() * 0.9;
          bushes.push(new IcosahedronGeometry(1, 0).scale(k * 1.2, k, k * 1.2).translate(p.x, k * 0.7, p.z));
          for (let j = 0; j < 4; j++) {
            const a = rnd() * Math.PI * 2;
            spikes.push(new ConeGeometry(0.12, 0.7, 4).rotateZ(Math.PI / 2 - 0.4).rotateY(a).translate(p.x + Math.cos(a) * k * 1.1, k * (0.5 + rnd() * 0.6), p.z + Math.sin(a) * k * 1.1));
          }
        }
      }
      add(merge(bushes), mat(0x24592f, { flat: true }));
      add(merge(spikes), mat(0x8e2f2f, { flat: true }));
    }

    // ④ 점프대 둘(나무 오르막 · 받침) · 진흙 구덩이 · 가시 구덩이 · 내려앉는 곳 흙 자국 · 심술쟁이 바위기둥
    {
      const JF = frame(J0, {});
      K.jumpF = JF;
      const jg = frameGroup(JF);
      const parts = [];
      for (const j of JUMPS) {
        const len = j.r1 - j.r0;
        const d0 = j.r0 - J0;
        for (let i = 0; i < 12; i++) {
          const u0 = i / 12;
          const u1 = (i + 1) / 12;
          const y0 = j.h * u0 * u0;
          const y1 = j.h * u1 * u1;
          const zc = -(d0 + (u0 + u1) * 0.5 * len);
          const seg = Math.hypot(len / 12, y1 - y0);
          parts.push(new BoxGeometry(pw - 1, 0.3, seg + 0.05).rotateX(Math.atan2(y1 - y0, len / 12)).translate(0, (y0 + y1) / 2 - 0.15, zc));
          for (const side of [-1, 1]) parts.push(new BoxGeometry(0.3, Math.max(0.2, (y0 + y1) / 2), 0.3).translate(side * (pw / 2 - 0.8), Math.max(0.1, (y0 + y1) / 4), zc));
        }
        add(new SphereGeometry(1, 12, 4).scale(rho * 1.3, 0.05, rho * 1.1), mat(0x8a6a44), 0, 0.02, -(j.land - J0) - 1, jg);
      }
      add(merge(parts), mat(0xb27c47, { flat: true }), 0, 0, 0, jg);
      const pitW = pw + 10;
      K.pitW = pitW;
      add(new PlaneGeometry(pitW, MUD[1] - MUD[0]).rotateX(-Math.PI / 2), mat(0x5e3f22), 0, 0.02, -(MUD[0] + MUD[1]) / 2, jg);
      const mud = [];
      for (let i = 0; i < 26; i++) mud.push(new SphereGeometry(0.3 + rnd() * 0.5, 8, 5).scale(1, 0.35, 1).translate((rnd() - 0.5) * pitW * 0.9, 0.05, -(MUD[0] + 1 + rnd() * (MUD[1] - MUD[0] - 2))));
      add(merge(mud), mat(0x7a5634), 0, 0, 0, jg);
      add(new PlaneGeometry(pitW, SPIKE[1] - SPIKE[0]).rotateX(-Math.PI / 2), mat(0x3b3732), 0, 0.02, -(SPIKE[0] + SPIKE[1]) / 2, jg);
      const spk = [];
      for (let i = 0; i < 70; i++) spk.push(new ConeGeometry(0.22, 1 + rnd() * 0.8, 5).translate((rnd() - 0.5) * pitW * 0.9, 0.5, -(SPIKE[0] + 0.5 + rnd() * (SPIKE[1] - SPIKE[0] - 1))));
      add(merge(spk), mat(0x9aa0a6, { flat: true }), 0, 0, 0, jg);
      // 심술쟁이가 설 바위기둥(점프대 사이 왼쪽 — 꼭대기 높이 6m)
      const vx = -(pitW / 2 + 5);
      const pil = [];
      for (let i = 0; i < 4; i++) pil.push(new DodecahedronGeometry(2.1 - i * 0.2, 0).scale(1, 0.75, 1).translate(vx + (rnd() - 0.5) * 0.6, 0.9 + i * 1.45, -41 + (rnd() - 0.5) * 0.6));
      pil.push(new CylinderGeometry(1.7, 1.9, 0.6, 9).translate(vx, 5.7, -41));
      add(merge(pil), mat(0x8a8072, { flat: true }), 0, 0, 0, jg);
      K.vSpot = local(JF, vx, 6, 41, new Vector3());
      K.vRy = Math.atan2(JF.rx, JF.rz); // 길 쪽(오른쪽)을 본다
    }

    // ⑤ 풍차 망치 셋(오른쪽 · 왼쪽 · 오른쪽): 기둥 · 굴대 · 바퀴(길을 가로지르는 판) · 팔 넷 끝에 나무 망치 — 돌 어깨를 스치며 내려친다
    {
      const L = 7;
      const hy = rho + 2.6;
      const hx = Math.sqrt((L + rho + 1.1) ** 2 - 2.6 ** 2);
      K.mill = { L, hy, hx };
      const armM = mat(0x8a5a30, { flat: true });
      const headM = mat(0xc1834a, { flat: true });
      const iron = mat(0x5f6670);
      const postM = mat(0x7a5634, { flat: true });
      K.anim.mills = MILLS.map((m) => {
        const mg = frameGroup(frame(m.s, {}));
        add(new CylinderGeometry(0.7, 1, hy + 1, 8).translate(0, (hy + 1) / 2, 0), postM, m.side * hx, 0, -3, mg);
        add(new CylinderGeometry(0.35, 0.35, 3, 8).rotateX(Math.PI / 2), iron, m.side * hx, hy, -1.5, mg);
        const wheel = new Group();
        wheel.position.set(m.side * hx, hy, 0);
        mg.add(wheel);
        const arms = [];
        const heads = [];
        const bands = [];
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          const cx = Math.cos(a) * L;
          const cy = Math.sin(a) * L;
          arms.push(new BoxGeometry(L, 0.45, 0.45).translate(L / 2, 0, 0).rotateZ(a));
          heads.push(new BoxGeometry(1.6, 1.6, 3.2).translate(cx, cy, 0));
          bands.push(new BoxGeometry(1.7, 1.7, 0.3).translate(cx, cy, 1.1), new BoxGeometry(1.7, 1.7, 0.3).translate(cx, cy, -1.1));
        }
        add(merge(arms), armM, 0, 0, 0, wheel);
        add(merge(heads), headM, 0, 0, 0, wheel);
        add(merge(bands), iron, 0, 0, 0, wheel);
        add(new CylinderGeometry(0.9, 0.9, 1.2, 12).rotateX(Math.PI / 2), iron, 0, 0, 0, wheel);
        return { wheel, side: m.side, s: m.s, t: tAt(m.s) };
      });
    }

    // ⑥ 낮은 동굴(굽은 굴): 바위 벽 · 천장(사람 한 겹 위 — 밑면은 어둑하게) · 천장 낮은 곳 셋(고드름 바위) · 입구 바위 더미 · 빛나는 수정
    {
      const ceil = 2 * r + 1.6;
      K.ceil = ceil;
      const wx = r + 3.3;
      const rock = [];
      const roof = [];
      for (let s = ZN[5][0]; s < ZN[5][1]; s += 2.5) {
        for (const side of [-1, 1]) rock.push(placed(new BoxGeometry(3, ceil + 2, 2.8), s, side * wx, (ceil + 2) / 2));
        roof.push(placed(new BoxGeometry(2 * wx + 3, 2.2, 2.8), s, 0, ceil + 1.1));
        if (rnd() < 0.7) {
          const k = 1.2 + rnd() * 1.6;
          const p = onPath(s, (rnd() - 0.5) * 2 * wx, 0, _p);
          rock.push(new DodecahedronGeometry(k, 0).translate(p.x, ceil + 2 + rnd(), p.z));
        }
      }
      for (const s of [ZN[5][0], ZN[5][1]]) {
        for (let j = 0; j < 7; j++) {
          const k = 1.5 + rnd() * 2;
          const p = onPath(s + (rnd() - 0.5) * 2, (j - 3) * (wx / 2.2), 0, _p);
          rock.push(new DodecahedronGeometry(k, 0).translate(p.x, j === 0 || j === 6 ? k * 0.7 : ceil + 1.5 + rnd() * 1.5, p.z));
        }
      }
      add(merge(rock), mat(0x5d564c, { flat: true, glow: 0x14100c }));
      add(merge(roof), basic(0x2c2622));
      const drips = [];
      for (const s of LOWS) {
        for (let a = -1.2; a <= 1.2; a += 0.8) {
          for (let x = -0.6 * r; x <= 0.6 * r; x += 1.1) {
            const len = ceil - (2 * r + 0.55) + rnd() * 0.15;
            const p = onPath(s + a, x + (rnd() - 0.5) * 0.4, 0, _p);
            drips.push(new ConeGeometry(0.38, len, 5).rotateX(Math.PI).translate(p.x, ceil - len / 2, p.z));
          }
        }
      }
      add(merge(drips), mat(0x7d7466, { flat: true }));
      const gems = [];
      for (let s = ZN[5][0] + 4; s < ZN[5][1]; s += 5) {
        const p = onPath(s, (rnd() < 0.5 ? -1 : 1) * (wx - 1.6), 0, _p);
        gems.push(new IcosahedronGeometry(0.35 + rnd() * 0.3, 0).scale(1, 1.6, 1).translate(p.x, 1 + rnd() * (ceil - 3), p.z));
      }
      add(merge(gems), basic(0x7df9ff));
    }

    // ⑦ 개울(개울 구간 방향으로 곧게 · 앞뒤로 조금 더): 물 밑바닥 · 물(반투명) · 모래 둑 · 양 끝 바위 더미 · 개울 속 바위 · 물안개
    {
      const RV = K.river;
      const rg = frameGroup(RV.F);
      const len = RV.a1 - RV.a0;
      const zc = -(RV.a0 + RV.a1) / 2;
      add(new PlaneGeometry(2 * RV.hw, len).rotateX(-Math.PI / 2), mat(0x2f6f7a), 0, -0.02, zc, rg);
      K.anim.water = add(new PlaneGeometry(2 * RV.hw, len).rotateX(-Math.PI / 2), mat(0x4dabf7, { opacity: 0.86 }), 0, WATER_Y, zc, rg);
      for (const s of [-1, 1]) add(new BoxGeometry(2.2, 0.5, len + 4), mat(0xe6d39c, { flat: true }), s * (RV.hw + 1.1), 0.03, zc, rg);
      const piles = [];
      for (const a of [RV.a0 - 1.5, RV.a1 + 1.5]) {
        for (let x = -RV.hw; x <= RV.hw; x += 2.6) {
          const k = 1.3 + rnd() * 1.4;
          piles.push(new DodecahedronGeometry(k, 0).translate(x + (rnd() - 0.5), k * 0.6, -a + (rnd() - 0.5) * 2));
        }
      }
      for (let i = 0; i < 14; i++) {
        const k = 0.6 + rnd() * 0.9;
        const side = rnd() < 0.5 ? -1 : 1;
        piles.push(new DodecahedronGeometry(k, 0).scale(1, 0.6, 1).translate(side * (RV.hw - 1.2 - rnd() * 2), 0.15, -(RV.a0 + 8 + rnd() * (len - 16))));
      }
      add(merge(piles), mat(0x8f8a7a, { flat: true }), 0, 0, 0, rg);
      // 물안개: 물 위에 낮게 떠 천천히 흐르는 흰 판
      const mistM = basic(0xffffff, { opacity: 0.16 });
      K.anim.mist = [];
      for (let i = 0; i < 9; i++) {
        const w = 10 + rnd() * 12;
        const m = add(new PlaneGeometry(w, w * 0.5).rotateX(-Math.PI / 2), mistM, (rnd() - 0.5) * RV.hw, 0.9 + rnd() * 1.4, -(RV.a0 + rnd() * len), rg);
        K.anim.mist.push({ m, x0: m.position.x, z0: m.position.z, sp: 0.4 + rnd() * 0.5, ph: rnd() * 6 });
      }
    }

    // 보물 신전(문 자리 틀 안 — 옆 x · 문에서 앞 −z): 앞벽(문 구멍) · 문짝 둘(부서진다) · 기둥 넷 · 지붕 · 해 문양 · 방(바닥·벽·부서진 들보) · 횃불 · 금화 더미 · 보물 상자들
    {
      const TF = frame(DOOR, {});
      K.temple = TF;
      const tg = frameGroup(TF);
      const dw = 2 * r + 3;
      const roomW = Math.max(32, 4 * r + 16);
      const dh = 2 * r + 2.4;
      const fw = Math.max(dw + 26, roomW + 6);
      const fh = dh + 7;
      const stone = mat(0xc9b98f, { flat: true });
      const dark = mat(0x8e7f5c, { flat: true });
      const side = (fw - dw) / 2;
      for (const s of [-1, 1]) add(new BoxGeometry(side, fh, 2.4), stone, s * (dw / 2 + side / 2), fh / 2, -1.2, tg);
      add(new BoxGeometry(dw, fh - dh, 2.4), stone, 0, dh + (fh - dh) / 2, -1.2, tg);
      add(new ConeGeometry(fw / 1.6, 6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.25), dark, 0, fh + 2.6, -1.2, tg);
      for (const x of [-dw / 2 - 5, -dw / 2 - 11, dw / 2 + 5, dw / 2 + 11]) add(new CylinderGeometry(0.9, 1.05, fh, 10).translate(0, fh / 2, 0), mat(0xe2d4ad, { flat: true }), x, 0, 1.4, tg);
      add(new CylinderGeometry(2.3, 2.3, 0.4, 20).rotateX(Math.PI / 2), basic(0xffc93c), 0, dh + (fh - dh) / 2, 0.1, tg);
      const doors = [];
      for (const s of [-1, 1]) {
        const slab = new Group();
        slab.position.set(s * (dw / 4), dh / 2, -0.6);
        tg.add(slab);
        add(new BoxGeometry(dw / 2 - 0.1, dh, 0.8), mat(0x9b6b3d, { flat: true }), 0, 0, 0, slab);
        add(new BoxGeometry(dw / 2 - 1, 0.3, 0.9), mat(0xffc93c), 0, dh * 0.25, 0, slab);
        add(new BoxGeometry(dw / 2 - 1, 0.3, 0.9), mat(0xffc93c), 0, -dh * 0.25, 0, slab);
        doors.push({ slab, s, x0: s * (dw / 4) });
      }
      K.anim.doors = doors;
      const zc = -(chestS - DOOR); // 큰 보물 상자
      const z0 = -2.4;
      const z1 = zc - 14;
      const roomD = z0 - z1;
      const inner = mat(0xe2d3a8, { flat: true, glow: 0x4a3c22 }); // 방 안 벽(해가 안 드는 쪽도 밝게)
      for (const s of [-1, 1]) add(new PlaneGeometry(side, fh).rotateY(Math.PI), inner, s * (dw / 2 + side / 2), fh / 2, z0 - 0.01, tg);
      add(new PlaneGeometry(dw, fh - dh).rotateY(Math.PI), inner, 0, dh + (fh - dh) / 2, z0 - 0.01, tg);
      add(new PlaneGeometry(roomW, roomD).rotateX(-Math.PI / 2), mat(0xc9b68a), 0, 0.03, (z0 + z1) / 2, tg);
      for (const s of [-1, 1]) add(new BoxGeometry(1.6, fh, roomD), inner, s * (roomW / 2 + 0.8), fh / 2, (z0 + z1) / 2, tg);
      add(new BoxGeometry(roomW + 3.2, fh, 1.6), inner, 0, fh / 2, z1 - 0.8, tg);
      for (let i = 0; i < 3; i++) add(new BoxGeometry(roomW + 3.2, 1.2, 1.6), dark, 0, fh - 0.6, z0 - ((i + 1) * roomD) / 4, tg);
      const flames = [];
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const z = z0 - 5 - (i * (roomD - 10)) / 3;
          add(new CylinderGeometry(0.15, 0.2, 3, 6).translate(0, 1.5, 0), mat(0x5c4128), s * (roomW / 2 - 0.6), 0, z, tg);
          flames.push(add(new ConeGeometry(0.45, 1.1, 7).translate(0, 0.55, 0), basic(0xffa23a), s * (roomW / 2 - 0.6), 3, z, tg));
        }
      }
      K.anim.flames = flames;
      const gold = [];
      const gems = [];
      for (let i = 0; i < 80; i++) {
        const k = 0.5 + rnd() * 1.3;
        gold.push(new DodecahedronGeometry(k, 0).scale(1, 0.55, 1).translate((rnd() - 0.5) * (roomW - 6), k * 0.3, zc - 1.5 - rnd() * 11));
      }
      for (let i = 0; i < 30; i++) gems.push(new IcosahedronGeometry(0.3, 0).scale(1, 1.5, 1).translate((rnd() - 0.5) * (roomW - 8), 0.6 + rnd() * 1.4, zc - 2 - rnd() * 9));
      add(merge(gold), mat(0xf2c230, { flat: true }), 0, 0, 0, tg);
      add(merge(gems), mat(0x4dd2ff, { flat: true }), 0, 0, 0, tg);
      const smalls = [];
      for (let i = 0; i < 6; i++) smalls.push(new BoxGeometry(1.8, 1.2, 1.2).translate((i % 2 ? 1 : -1) * (6 + (i >> 1) * 3.2), 0.6, zc - 1 - (i >> 1) * 1.5));
      add(merge(smalls), mat(0x9b6b3d, { flat: true }), 0, 0, 0, tg);
      add(new BoxGeometry(3.6, 2, 2.4).translate(0, 1, 0), mat(0x8b5a2b, { flat: true }), 0, 0, zc, tg);
      add(new BoxGeometry(3.7, 0.3, 2.5).translate(0, 1.2, 0), mat(0xffc93c), 0, 0, zc, tg);
      const lid = new Group();
      lid.position.set(0, 2, zc - 1.2);
      tg.add(lid);
      add(new BoxGeometry(3.7, 0.8, 2.5).translate(0, 0.4, 1.25), mat(0x8b5a2b, { flat: true }), 0, 0, 0, lid);
      add(new BoxGeometry(3.8, 0.25, 0.3).translate(0, 0.45, 2.4), mat(0xffc93c), 0, 0, 0, lid);
      K.anim.lid = lid;
      K.room = { roomW, dw, dh, fw };
      K.chestF = frame(chestS, {});
    }

    // 고정 카메라 자리(그 자리에서 길까지는 나무를 비운다)
    {
      const C = K.cams;
      C.bridge = onPath((BR[0] + BR[1]) / 2, 3.6 * rho + 10, 0.4 * rho + 2, new Vector3());
      C.jump1 = onPath(J0 + 22, 4 * rho + 12, rho + 4, new Vector3());
      C.jump2 = onPath(J0 + 60, -(3.5 * rho + 10), rho + 3, new Vector3());
      C.cave = onPath(ZN[5][0] - 8, 2.5 * rho + 6, rho + 3, new Vector3());
      C.temple = local(K.temple, -(3 * r + 8), 2 * r + 4, -(3 * r + 26), new Vector3());
      C.villain = local(K.jumpF, -(pw / 2 - 1), 4.2, 36, new Vector3()); // 심술쟁이 등장 — 길 가에서 바위기둥 위를 올려다본다
    }

    // 정글: 길 양옆 야자수·넓은 잎 나무·덤불·바위·부서진 돌기둥(인스턴스) — 길(어디든)·낭떠러지·개울·신전·카메라 자리에서 길까지는 비운다.
    // 언덕 비탈에는 그 높이에. 돌이 지나가면 나무가 휘청인다(가까운 나무만 매 순간 다시 놓는다)
    {
      const palms = [];
      const trees = [];
      const bush = [];
      const stones = [];
      const pillars = [];
      const near0 = 1.4 * rho + 4; // 길 가운데에서 나무까지
      const pts = [];
      for (let s = -60; s < DOOR + 40; s += 2) {
        const f = frame(s, _f1);
        pts.push(f.x, f.z, s);
      }
      // 가장 가까운 길 자리(거리 · s)
      const nearest = (x, z) => {
        let bd = 1e18;
        let bs = 0;
        for (let i = 0; i < pts.length; i += 3) {
          const dx = x - pts[i];
          const dz = z - pts[i + 1];
          const d = dx * dx + dz * dz;
          if (d < bd) {
            bd = d;
            bs = pts[i + 2];
          }
        }
        return [Math.sqrt(bd), bs];
      };
      // 그 자리 땅 높이(언덕 비탈)
      const terrain = (d, s) => {
        const h = gyAt(s);
        if (h <= 0.01) return 0;
        const top = K.hillTop;
        const base = top + 1.7 * h;
        if (d <= top) return h;
        if (d >= base) return 0;
        return h * (1 - (d - top) / (base - top));
      };
      K.terrainAt = (x, z) => {
        const [d, s] = nearest(x, z);
        return terrain(d, s);
      };
      const caps = [];
      const capsule = (a, b, rad) => caps.push([a.x, a.z, b.x, b.z, rad]);
      const C = K.cams;
      const pathPt = (s) => onPath(s, 0, 0, new Vector3());
      capsule(C.bridge, pathPt((BR[0] + BR[1]) / 2), 8);
      capsule(C.jump1, pathPt(J0 + 6), 7);
      capsule(C.jump1, pathPt(J0 + 40), 7);
      capsule(C.jump2, pathPt(J0 + 46), 7);
      capsule(C.jump2, pathPt(J0 + 74), 7);
      capsule(C.cave, pathPt(ZN[5][0]), 7);
      capsule(C.temple, local(K.temple, 0, 0, 0, new Vector3()), 9);
      capsule(C.villain, K.vSpot, 9);
      for (const w of K.walls) capsule(w.cam, new Vector3(w.x, 0, w.z), 8);
      const inCap = (x, z) =>
        caps.some(([ax, az, bx, bz, rad]) => {
          const vx = bx - ax;
          const vz = bz - az;
          const u = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
          return Math.hypot(x - ax - vx * u, z - az - vz * u) < rad;
        });
      const tw = Math.max(K.room.fw, K.room.roomW + 4) / 2 + 6;
      const blocked = (x, z) =>
        rectDepth(K.canyon.F, -K.canyon.half - 5, K.canyon.half + 5, CW + 5, x, z) > 0 ||
        rectDepth(K.river.F, K.river.a0 - 5, K.river.a1 + 5, K.river.hw + 5, x, z) > 0 ||
        rectDepth(K.temple, -24, chestS - DOOR + 20, tw, x, z) > 0 ||
        rectDepth(K.jumpF, 36, 46, K.pitW / 2 + 9, x, z) > 0 ||
        inCap(x, z);
      const busy = (s, side) => (s > ZN[2][0] - 3 && s < ZN[2][1] + 3) || (s > ZN[5][0] - 4 && s < ZN[5][1] + 4) || MILLS.some((m) => m.side === side && Math.abs(s - m.s) < 9);
      const put = (list, s, lat, k) => {
        const p = onPath(s, lat, 0, _p);
        if (blocked(p.x, p.z)) return;
        const [d, ns] = nearest(p.x, p.z);
        if (d < Math.min(near0 - 1, Math.abs(lat) - 0.5)) return;
        list.push([p.x, p.z, k, rnd() * 6.28, terrain(d, ns), ns]);
      };
      for (let s = -60; s < DOOR + 30; s += 3.2) {
        for (const side of [-1, 1]) {
          const near = near0 + rnd() * 3;
          if (!busy(s, side) || rnd() > 0.85) {
            const roll = rnd();
            if (roll < 0.45) put(palms, s + (rnd() - 0.5) * 2, side * near, 0.9 + rnd() * 0.7);
            else if (roll < 0.75) put(trees, s + (rnd() - 0.5) * 2, side * (near + 2), 1 + rnd() * 0.8);
            else put(bush, s + (rnd() - 0.5) * 2, side * near, 0.8 + rnd() * 0.9);
            if (rnd() < 0.5) put(bush, s + rnd() * 2, side * (pw / 2 + 1 + rnd() * 1.4), 0.5 + rnd() * 0.6);
            if (rnd() < 0.18) put(stones, s + rnd() * 2, side * (pw / 2 + 1.3 + rnd() * 4), 0.6 + rnd() * 0.9);
            if (rnd() < 0.06) put(pillars, s, side * (near - 1.5 + rnd() * 2), 1 + rnd() * 0.6);
          }
          if (rnd() < 0.8) put(rnd() < 0.5 ? palms : trees, s + rnd() * 3, side * (near + 9 + rnd() * 26), 1.3 + rnd() * 1.2);
        }
      }
      const inst = (geo, m, list) => {
        const im = new InstancedMesh(geo, m, Math.max(1, list.length));
        list.forEach(([x, z, k, ry, y], i) => {
          _m.makeRotationY(ry).scale({ x: k, y: k, z: k }).setPosition(x, y, z);
          im.setMatrixAt(i, _m);
        });
        im.count = list.length;
        grp.add(im);
        return im;
      };
      const trunk = merge([0, 1, 2, 3].map((i) => new CylinderGeometry(0.22 - i * 0.03, 0.26 - i * 0.03, 1.6, 6).translate(i * 0.12, 0.8 + i * 1.55, 0)));
      const leaves = merge(
        [0, 1, 2, 3, 4, 5].map((i) =>
          new ConeGeometry(0.55, 2.8, 4)
            .scale(1, 1, 0.25)
            .rotateZ(Math.PI / 2 + 0.35)
            .translate(1.3, 0, 0)
            .rotateY((i * Math.PI) / 3)
            .translate(0.48, 6.3, 0),
        ),
      );
      const palmT = inst(trunk, mat(0x8a5a34, { flat: true }), palms);
      const palmL = inst(leaves, mat(0x3f9b4f, { flat: true }), palms);
      const treeT = inst(g.G.deco.trunk.clone().scale(1.4, 3.2, 1.4), mat(0x7a5234, { flat: true }), trees);
      const treeC = inst(new IcosahedronGeometry(1.7, 0).translate(0, 4.4, 0), mat(0x2f7d3c, { flat: true }), trees);
      inst(new IcosahedronGeometry(0.9, 0).scale(1.3, 0.8, 1.3).translate(0, 0.5, 0), mat(0x4a9f45, { flat: true }), bush);
      inst(new DodecahedronGeometry(0.8, 0).scale(1, 0.7, 1).translate(0, 0.3, 0), mat(0x8f8a7a, { flat: true }), stones);
      inst(merge([new CylinderGeometry(0.7, 0.8, 4, 8).translate(0, 2, 0), new BoxGeometry(1.8, 0.6, 1.8).translate(0.3, 4.2, 0).rotateZ(0.2)]), mat(0xb3ab94, { flat: true }), pillars);
      // 휘청일 나무(가까운 길 자리 순으로)
      const sway = [];
      palms.forEach((p, i) => sway.push({ meshes: [palmT, palmL], i, p, top: 6.3 * p[2] }));
      trees.forEach((p, i) => sway.push({ meshes: [treeT, treeC], i, p, top: 4.4 * p[2] }));
      sway.sort((a, b) => a.p[5] - b.p[5]);
      K.sway = { list: sway, ss: sway.map((w) => w.p[5]), on: new Set() };

      // 새 떼: 길 가 나무 위에 앉아 있다가 돌이 다가오면 우르르 날아오른다
      const flocks = [];
      for (let s = 30; s < DOOR - 20; s += 38) {
        if ((s > BR[0] - 6 && s < BR[1] + 6) || (s > ZN[5][0] - 4 && s < ZN[5][1] + 4) || rectDepth(K.river.F, K.river.a0 - 8, K.river.a1 + 8, K.river.hw + 8, onPath(s, 0, 0, _p).x, _p.z) > 0) continue;
        const side = flocks.length % 2 ? -1 : 1;
        const p = onPath(s, side * (near0 + 4 + rnd() * 6), 0, new Vector3());
        p.y = K.terrainAt(p.x, p.z) + 6 + rnd() * 2;
        flocks.push({ p, side, s, t: tAt(s - 28) });
      }
      const birds = [];
      for (const fl of flocks) {
        const F = frame(fl.s, {});
        for (let j = 0; j < 10; j++) {
          const sp = 3 + rnd() * 3;
          birds.push({
            x: fl.p.x + (rnd() - 0.5) * 4,
            y: fl.p.y + (rnd() - 0.5) * 1.5,
            z: fl.p.z + (rnd() - 0.5) * 4,
            vx: F.rx * fl.side * sp - F.dx * (1 + rnd() * 2),
            vy: 3 + rnd() * 3,
            vz: F.rz * fl.side * sp - F.dz * (1 + rnd() * 2),
            t0: fl.t + rnd() * 0.4,
            ph: rnd() * 6.28,
          });
        }
      }
      const wing = new BufferGeometry();
      wing.setAttribute('position', new Float32BufferAttribute([0, 0, 0.15, -0.55, 0.05, -0.1, 0, 0, -0.15, 0, 0, 0.15, 0, 0, -0.15, 0.55, 0.05, -0.1], 3));
      wing.computeVertexNormals();
      const birdM = new MeshBasicMaterial({ color: 0x2b2b30, side: 2 });
      K.mats.push(birdM);
      K.birds = { mesh: new InstancedMesh(wing, birdM, Math.max(1, birds.length)), list: birds, flocks };
      K.birds.mesh.count = birds.length;
      grp.add(K.birds.mesh);

      // 원숭이: 길 가 나무에서 돌이 다가오면 뛰어내려 꽥꽥 도망간다
      const monkMat = (color) => {
        const m = new MeshLambertMaterial({ color, flatShading: true });
        K.mats.push(m);
        return m;
      };
      K.monkeys = [];
      for (const s of [ZN[0][0] + 30, ZN[2][1] + 4, ZN[3][0] - 2, ZN[4][0] + 22, ZN[4][1] - 4, PATH.named.hill2[0] + 6]) {
        const side = K.monkeys.length % 2 ? -1 : 1;
        const p = onPath(s, side * (near0 + 1), 0, new Vector3());
        if (blocked(p.x, p.z)) continue;
        const y = K.terrainAt(p.x, p.z);
        const mg = monkeyGroup((c) => monkMat(c));
        mg.position.set(p.x, y + 4.5, p.z);
        mg.scale.setScalar(1.1);
        grp.add(mg);
        const F = frame(s, {});
        K.monkeys.push({ g: mg, x: p.x, y, z: p.z, top: y + 4.5, ox: F.rx * side, oz: F.rz * side, t: tAt(s - 26), ry: Math.atan2(F.rx * side, F.rz * side) });
      }
    }

    // 돌 조각(바위벽·신전 문에 부딪힐 때 깨져 날아간다) · 땅 충격파 고리 · '반려' 도장(심술쟁이가 던진다)
    {
      const chunkM = mat(0x8a8072, { flat: true });
      K.chunks = { mesh: new InstancedMesh(new DodecahedronGeometry(0.55, 0), chunkM, 96), list: [], next: 0 };
      for (let i = 0; i < 96; i++) K.chunks.mesh.setMatrixAt(i, ZERO);
      grp.add(K.chunks.mesh);
      const ringM = basic(0xfff1d0, { opacity: 0.8 });
      K.ring = add(new RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), ringM);
      K.ring.visible = false;
      K.stampMeshes = [];
      for (let i = 0; i < 4; i++) {
        const sg = new Group();
        add(new BoxGeometry(1, 0.35, 1), mat(0xd33b3b, { flat: true }), 0, 0, 0, sg);
        add(new CylinderGeometry(0.16, 0.2, 0.6, 8).translate(0, 0.45, 0), mat(0x5c4128), 0, 0, 0, sg);
        sg.visible = false;
        grp.add(sg);
        K.stampMeshes.push(sg);
      }
    }

    // 돌: 울퉁불퉁한 큰 바위(면마다 회색·갈색·이끼 초록)
    {
      const geo = new IcosahedronGeometry(r, 3);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) / r;
        const y = pos.getY(i) / r;
        const z = pos.getZ(i) / r;
        const k = rockBump(x, y, z);
        pos.setXYZ(i, x * r * k, y * r * k, z * r * k);
      }
      geo.computeVertexNormals();
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i += 3) {
        const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
        const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
        const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
        const n = Math.sin(cx * 0.9) * Math.cos(cz * 0.7) + Math.sin(cy * 1.3 + cx * 0.3);
        if (n > 1.1) _c.set(0x6f8f4e);
        else if (n > 0.2) _c.set(0x9a8f7e);
        else if (n > -0.6) _c.set(0x857a6a);
        else _c.set(0x6e6457);
        for (let k = 0; k < 3; k++) cols.set([_c.r, _c.g, _c.b], (i + k) * 3);
      }
      geo.setAttribute('color', new Float32BufferAttribute(cols, 3));
      const m = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
      K.mats.push(m);
      K.rockMat = m;
      K.rock = add(geo, m, 0, rho, 0);
      K.crackM = basic(0x241e1a);
      K.crackMeshes = [];
      K.shadow = add(new SphereGeometry(1, 16, 6).scale(rho * 0.95, 0.02, rho * 0.95), basic(0x173012, { opacity: 0.28 }), 0, 0.04, 0);
    }
  },

  // 길 0.25m 마다: 돌 밑 높이(언덕 · 둔덕 · 튕김 · 다리 · 점프 · 물) · 뜬 높이(땅에 닿았나) · 물 깊이 · 굴러간 만큼의 돌 회전(쿼터니언) — 돌 크기마다 다르다
  tables(K) {
    const n = PATH.n;
    const r = K.r;
    K.river = { F: frame(ZN[6][0], {}), a0: -6, a1: ZN[6][1] - ZN[6][0] + 10, hw: r + 8 };
    K.lift = new Float32Array(n);
    K.air = new Float32Array(n);
    K.water = new Float32Array(n);
    K.q = new Float32Array(n * 4);
    const f = {};
    for (let i = 0; i < n; i++) {
      const s = i * STEP;
      frame(s, f);
      const l = latAt(s);
      const w = clamp(rectDepth(K.river.F, K.river.a0, K.river.a1, K.river.hw, f.x + f.rx * l, f.z + f.rz * l) / 3, 0, 1);
      K.water[i] = w;
      let y = 0;
      for (const b of HOPS) if (s > b && s < b + HOP_L) y = Math.max(y, 1.4 * Math.sin((Math.PI * (s - b)) / HOP_L));
      for (const b of PATH.bounces) if (s > b.s && s < b.s + 7) y = Math.max(y, 0.9 * Math.sin((Math.PI * (s - b.s)) / 7));
      if (s > BR[0] && s < BR[1]) y = -0.35 * Math.sin((Math.PI * (s - BR[0])) / (BR[1] - BR[0]));
      for (const j of JUMPS) {
        const len = j.r1 - j.r0;
        const k = (2 * j.h) / len; // 끝 기울기
        if (s >= j.r0 && s < j.r1) {
          const u = (s - j.r0) / len;
          y = j.h * u * u + r * (Math.hypot(1, k * u) - 1); // 둥근 돌이 비탈에 파묻히지 않게 기울기만큼 더
        } else if (s >= j.r1 && s < j.land) {
          const u = (s - j.r1) / (j.land - j.r1);
          y = (j.h + r * (Math.hypot(1, k) - 1)) * (1 - u) + j.air * u * (1 - u);
        }
      }
      K.air[i] = y;
      // 언덕: 땅 높이 + 비탈에 둥근 돌이 파묻히지 않게(기울기만큼 더)
      K.lift[i] = y - 0.6 * w + gyAt(s) + K.rho * (Math.hypot(1, slopeAt(s)) - 1);
    }
    // 돌 회전: 굴러간 길이만큼 그때의 오른쪽 축으로(미끄러지지 않게 — 사람 한 겹까지 반지름)
    const q = new Quaternion();
    const dq = new Quaternion();
    const ax = new Vector3();
    for (let i = 0; i < n; i++) {
      K.q[i * 4] = q.x;
      K.q[i * 4 + 1] = q.y;
      K.q[i * 4 + 2] = q.z;
      K.q[i * 4 + 3] = q.w;
      frame(i * STEP + STEP / 2, f);
      dq.setFromAxisAngle(ax.set(f.rx, 0, f.rz), -STEP / K.rho);
      q.premultiply(dq).normalize();
    }
  },

  waterAt(K, s) {
    const f = clamp(s / STEP, 0, PATH.n - 1);
    const i = Math.min(PATH.n - 2, Math.floor(f));
    return lerp(K.water[i], K.water[i + 1], f - i);
  },

  // 길 s 에서 돌의 상태: 가운데(x, y, z) · 회전 q · 길 틀 f
  state(K, s, out) {
    const f = frame(s, out.f);
    const l = latAt(s);
    const fi = clamp(s / STEP, 0, PATH.n - 1);
    const i = Math.min(PATH.n - 2, Math.floor(fi));
    const u = fi - i;
    out.x = f.x + f.rx * l;
    out.z = f.z + f.rz * l;
    out.y = K.rho + lerp(K.lift[i], K.lift[i + 1], u);
    out.q.set(K.q[i * 4], K.q[i * 4 + 1], K.q[i * 4 + 2], K.q[i * 4 + 3]);
    _q2.set(K.q[i * 4 + 4], K.q[i * 4 + 5], K.q[i * 4 + 6], K.q[i * 4 + 7]);
    out.q.slerp(_q2, u);
    return out;
  },

  // 돌에 붙은 사람의 세상 자리(몸 가운데): 돌 가운데 + 회전한 붙은 자리 방향 × (반지름 + 0.34)
  riderAt(K, p, st, out) {
    out.set(p.nl[0], p.nl[1], p.nl[2]).applyQuaternion(st.q);
    return out.multiplyScalar(K.r + 0.34).add(_cc.set(st.x, st.y, st.z));
  },

  // 풍차 망치 머리(가장 먼저 돌 쪽을 가리키는 팔) — 그때 세상 자리
  millHead(K, m, t, out) {
    const F = frame(m.s, _f1);
    const th = (m.side > 0 ? Math.PI : 0) + m.side * (t - m.t) * MILL_W;
    const lx = m.side * K.mill.hx + Math.cos(th) * K.mill.L;
    return out.set(F.x + F.rx * lx, K.mill.hy + Math.sin(th) * K.mill.L, F.z + F.rz * lx);
  },

  hide(g) {
    const K = g.RK;
    if (!K) return;
    dropGroup(g.scene, K.grp);
    for (const m of K.mats) m.dispose();
    if (g.grass) g.grass.visible = true;
    // 빛 · 하늘 되돌리기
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
    g.RK = null;
  },

  // 장면 시작. d.cast: [id, 이름, 떨어지는 장애물(0 = 끝까지), 탈락 1/0] 전원
  // finale: 우승자 발표(done) — 보물 방에서 우승자들이 열린 보물 상자 앞에서 만세(d.winners: 봇 양보까지 반영된 최종 우승자)
  start(g, d, finale = false) {
    const K = g.RK;
    const R = (g.rv = { L: d.last ?? {}, rock: true, finale, still: finale, ev: [], evI: 0, calls: [], shake: [], flash: [], tEnd: Infinity, tOpen: Infinity, impacts: [], closeups: [], tTense: Infinity });
    R.tDoor = tAt(DOOR - K.rho - 0.2); // 돌 앞면이 신전 문에 닿는 때
    for (const m of K.crackMeshes) {
      K.rock.remove(m);
      m.geometry.dispose();
    }
    K.crackMeshes = [];
    const rows = finale ? (d.winners ?? []).map(([id, name]) => [id, name, 0, 0]) : (d.cast ?? []).slice();
    // 큰 화면 명단이 늦으면(드물다) 장애물마다 떨어지는 수(last.counts)에 맞춰 이름 없는 사람으로 채운다
    if (!finale && !rows.length) {
      const counts = R.L.counts ?? [];
      for (let k = 0; k < counts.length; k++) for (let j = 0; j < counts[k]; j++) rows.push([g.anonId(), '', k + 1, 1]);
      for (let j = 0; j < (R.L.survivorCount ?? 1); j++) rows.push([g.anonId(), '', 0, 0]);
    }
    R.winners = rows.filter((row) => !row[2]).length;
    R.total = rows.length;
    // 자리: 돌 표면 전체에 고르게(피보나치) — 사람은 돌과 같이 돈다
    const M = Math.max(rows.length + 20, Math.ceil(rows.length * 1.25));
    const spots = [];
    for (let i = 0; i < M; i++) {
      const y = 1 - (2 * (i + 0.5)) / M;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.39996323;
      spots.push({ x: Math.cos(a) * rad, y, z: Math.sin(a) * rad, used: false });
    }
    const nearest = (x, y, z) => {
      let best = null;
      let bd = -2;
      for (const p of spots) {
        if (p.used) continue;
        const dd = p.x * x + p.y * y + p.z * z;
        if (dd > bd) {
          bd = dd;
          best = p;
        }
      }
      if (best) best.used = true;
      return best ?? { x, y, z };
    };
    // 장애물마다 떨어지는 사람: 그 장애물의 '떨어지는 순간' 하나를 고르고, 그때 알맞은 쪽(옆·꼭대기·바닥 …)에 오는 돌 위 자리를 거꾸로 고른다
    const plans = new Map();
    for (const k of [6, 7, 2, 5, 3, 1, 4]) {
      for (const row of rows) {
        if ((row[2] | 0) !== k) continue;
        const id = row[0];
        const u = unit(Math.abs(id) * 7919 + 13);
        const w = unit(Math.abs(id) * 104729 + 7);
        const evs = EVENTS[k - 1];
        const e = evs[Math.floor(unit(Math.abs(id) * 31 + 5) * evs.length) % evs.length];
        const tf = Math.max(T0 + 0.5, tAt(e.s) + (u - 0.5) * 0.24);
        const st = this.state(K, sAt(tf), _stP);
        const F = st.f;
        let wx = 0;
        let wy = 1;
        let wz = 0;
        let cone = 0.7;
        if (e.want === 'top') cone = 0.22;
        else if (e.want === 'bottom') {
          wy = -1;
          cone = 0.4;
        } else if (e.want === 'side') {
          wx = F.rx * e.side * 0.94;
          wz = F.rz * e.side * 0.94;
          wy = 0.34;
          cone = 0.3;
        } else if (e.want === 'low') {
          wx = F.rx * e.side * 0.82 + F.dx * 0.2;
          wz = F.rz * e.side * 0.82 + F.dz * 0.2;
          wy = -0.5;
          cone = 0.28;
        } else if (e.want === 'hit') {
          wx = F.rx * e.side * 0.72;
          wz = F.rz * e.side * 0.72;
          wy = 0.69;
          cone = 0.28;
        }
        const wv = _v1.set(wx, wy, wz).normalize();
        const side1 = _v2.set(0, 1, 0).cross(wv);
        if (side1.lengthSq() < 1e-4) side1.set(1, 0, 0);
        side1.normalize();
        const side2 = _v3.copy(wv).cross(side1);
        const ang = cone * Math.sqrt(w);
        const rot = u * Math.PI * 2;
        wv.multiplyScalar(Math.cos(ang))
          .addScaledVector(side1, Math.sin(ang) * Math.cos(rot))
          .addScaledVector(side2, Math.sin(ang) * Math.sin(rot));
        wv.applyQuaternion(_qi.copy(st.q).invert());
        const sp = nearest(wv.x, wv.y, wv.z);
        plans.set(id, { e, tf, nl: [sp.x, sp.y, sp.z], u, w });
      }
    }
    // 끝까지 붙어 있을 사람: 남은 자리에 흩어 붙는다
    const free = spots.filter((p) => !p.used);
    let fi = 0;
    for (const row of rows) {
      if (row[2] | 0) continue;
      const id = row[0];
      const sp = free.length ? free[(Math.floor(unit(Math.abs(id) * 977 + 3) * free.length) + fi++ * 7) % free.length] : { x: 0, y: 1, z: 0 };
      plans.set(id, { nl: [sp.x, sp.y, sp.z], u: unit(Math.abs(id) * 7919 + 13), w: 0 });
    }
    // 사람마다 붙은 자세(몸은 돌 표면을 따라 눕고 배는 돌 쪽 — 머리는 그 자리의 위쪽) · 떨어지는 길과 모습
    for (const row of rows) {
      const [id, name, k] = row;
      const P = plans.get(id);
      const c = g.addChar(id, name, 0, 0);
      const [nx, ny, nz] = P.nl;
      const ql = new Quaternion().setFromEuler(_e.set(Math.asin(clamp(ny, -1, 1)), Math.atan2(-nx, -nz), 0, 'YXZ'));
      const plan = { kind: 'rock', k: k | 0, nl: P.nl, ql, seed: P.u * 6.28, tf: Infinity };
      c.plan = plan;
      if (!plan.k) continue;
      plan.tf = P.tf;
      plan.e = P.e;
      this.fall(K, plan, P.u, P.w);
    }
    // 끝까지 붙어 있던 사람(우승자): 돌이 멈추면 뛰어내려 보물 상자 앞에 반원으로(줄마다 4자리씩 늘린다)
    const wins = g.chars.filter((c) => c.plan?.kind === 'rock' && !c.plan.k);
    let row = 0;
    let inRow = 0;
    let rowN = 9;
    let rowStart = 0;
    const xMax = K.room.roomW / 2 - 1.5;
    const chest = K.chestF;
    wins.forEach((c, j) => {
      if (inRow >= rowN) {
        row++;
        inRow = 0;
        rowStart = j;
        rowN += 4;
      }
      const n = Math.min(rowN, wins.length - rowStart);
      const span = Math.min(1.35, 0.33 * (n - 1));
      const a = n > 1 ? lerp(-span, span, inRow / (n - 1)) : 0;
      const rad = 4.5 + row * 1.3;
      inRow++;
      const p = local(chest, clamp(Math.sin(a) * rad, -xMax, xMax), 0, -Math.cos(a) * rad, new Vector3());
      c.plan.hop = { t: STOP_T + 0.4 + Math.min(1.2, j * 0.05), x: p.x, z: p.z, face: Math.atan2(chest.x - p.x, chest.z - p.z) };
    });
    // 떨어지는 때 표(남은 사람 세기 · 이름 띠 · 비명 · 조이기)
    const fallers = g.chars.filter((c) => c.plan?.kind === 'rock' && c.plan.k).sort((a, b) => a.plan.tf - b.plan.tf);
    R.fallT = fallers.map((c) => c.plan.tf);
    R.fallers = fallers;
    if (finale) {
      R.tEnd = 0.6;
      R.ev.push({ t: 0.6, f: () => g.onMoment?.({ kind: 'end' }) });
      const cp = local(chest, 0, 0, -4, new Vector3());
      for (let t = 0.2; t < 8; t += 0.5) R.ev.push({ t, f: () => g.confetti(cp.x, 9, cp.z, 8, 10) });
      return;
    }
    this.villain(g, R);
    this.closeups(g, R);
    this.cracks(g, R);
    this.plan(g, R);
  },

  // 떨어지는 길과 모습(사람마다 id 로): 날아가는 빠르기 · 내려앉는 곳 · 모습(데굴데굴 · 별 · 매달림 · 거꾸로 꽂힘 · 얼굴 박기 · 실려 돌기 · 허우적)
  fall(K, plan, u, w) {
    const st = this.state(K, sAt(plan.tf), _stP);
    const F = st.f;
    const pos = this.riderAt(K, plan, st, new Vector3());
    const a = this.riderAt(K, plan, this.state(K, sAt(plan.tf - 0.02), _stQ), new Vector3());
    const vs = this.riderAt(K, plan, this.state(K, sAt(plan.tf + 0.02), _stQ), new Vector3()).sub(a).multiplyScalar(1 / 0.04);
    const n = new Vector3(plan.nl[0], plan.nl[1], plan.nl[2]).applyQuaternion(st.q);
    const side = plan.e?.side ?? 1;
    let v;
    let ground = 0;
    let style = 'tumble';
    let t1 = plan.tf; // 날아가기 시작하는 때(매달림 · 실려 돌기는 그 뒤)
    let P = pos;
    const k = plan.k;
    const sideN = Math.sign(n.x * F.rx + n.z * F.rz) || (u < 0.5 ? -1 : 1); // 그 사람이 있는 쪽(오른쪽 +)
    plan.sideN = sideN;
    if (k === 1) {
      v = vs.multiplyScalar(0.55).addScaledVector(n, 1.5 + w).add(_v2.set(F.rx * sideN * (5 + 4 * w), 3.5 + 2 * u, F.rz * sideN * (5 + 4 * w)));
      style = u < 0.5 ? 'tumble' : 'dizzy';
    } else if (k === 2) {
      ground = -60; // 낭떠러지 아래로
      if (w < 0.4) {
        // 다리 끝 밧줄에 매달려 버둥 → 툭
        style = 'hang';
        const e = onPath(sAt(plan.tf), side * (K.bwh + 0.35), 0, new Vector3());
        plan.hangAt = [e.x, e.z, Math.atan2(-F.rx * side, -F.rz * side)];
        t1 = plan.tf + 0.45 + 0.6 + w * 0.9;
        P = new Vector3(e.x, -0.95 - 0.35 * Math.sin((Math.PI * (sAt(t1) - BR[0])) / (BR[1] - BR[0])) * (sAt(t1) < BR[1] ? 1 : 0), e.z);
        v = new Vector3(F.rx * side * 0.8, -0.5, F.rz * side * 0.8);
      } else {
        style = 'fly';
        v = vs.multiplyScalar(0.6).add(_v2.set(F.rx * side * (3.5 + 2.5 * w), 1.5 + u, F.rz * side * (3.5 + 2.5 * w)));
      }
    } else if (k === 3) {
      v = vs.multiplyScalar(0.4).add(_v2.set(F.rx * side * (1.5 + 1.5 * w), 2 + u, F.rz * side * (1.5 + 1.5 * w)));
      style = u < 0.6 ? 'stuck' : 'tumble';
    } else if (k === 4) {
      v = vs.multiplyScalar(0.55).addScaledVector(n, 2 + 2 * w).add(_v2.set(F.rx * sideN * (6 + 4 * w), 3 + 3 * u, F.rz * sideN * (6 + 4 * w)));
    } else if (k === 5) {
      const m = K.anim.mills.find((x) => Math.abs(x.s - plan.e.s) < 1) ?? K.anim.mills[0];
      if (u < 0.35) {
        // 풍차 망치 머리에 실려 반 바퀴 돌다 날아감
        style = 'ride';
        plan.ride = m;
        t1 = plan.tf + 0.5;
        P = this.millHead(K, m, t1, new Vector3());
        const P2 = this.millHead(K, m, t1 + 0.02, new Vector3());
        v = P2.sub(P).multiplyScalar(1 / 0.02).add(_v2.set(F.rx * m.side * 5, 3, F.rz * m.side * 5));
        P.y += 0.6;
      } else {
        style = 'fly';
        v = vs.multiplyScalar(0.7).add(_v2.set(F.rx * side * (8 + 5 * w), 4 + 3 * u, F.rz * side * (8 + 5 * w)));
      }
    } else if (k === 6) {
      v = new Vector3(F.dx * (1 + w), -0.5, F.dz * (1 + w)); // 천장에 걸려 그 자리에 툭
      style = 'dizzy';
    } else {
      v = new Vector3(F.dx * (2 + w), 1.5 + u, F.dz * (2 + w)); // 물살에 쓸려 뒤로
      ground = WATER_Y;
      style = u < 0.6 ? 'swim' : 'float';
    }
    plan.at = [pos.x, pos.y, pos.z];
    plan.P = [P.x, P.y, P.z];
    plan.v = [v.x, v.y, v.z];
    plan.t1 = t1;
    plan.ground = ground;
    plan.drift = k === 7 ? [K.river.F.dx * 1.2, K.river.F.dz * 1.2] : [0, 0];
    plan.spin = [(u - 0.5) * 14, (w - 0.5) * 10];
    plan.style = style;
    this.landing(K, plan);
  },

  // 내려앉는 때(날아가기 시작해서) · 점프대 구간은 진흙(얼굴 박기)·가시 구덩이(거꾸로 꽂힘)에 떨어졌나
  landing(K, plan) {
    const [x, y, z] = plan.P;
    const [vx, vy, vz] = plan.v;
    const land = plan.ground < -10 ? -14 : plan.k === 7 ? WATER_Y : plan.ground + 0.3;
    plan.tl = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAV * (y - land)))) / GRAV;
    if (plan.k === 4) {
      const lx = x + vx * plan.tl;
      const lz = z + vz * plan.tl;
      const JF = K.jumpF;
      const a = (lx - JF.x) * JF.dx + (lz - JF.z) * JF.dz;
      const l = Math.abs((lx - JF.x) * JF.rx + (lz - JF.z) * JF.rz);
      if (l < K.pitW / 2 && a > MUD[0] && a < MUD[1]) plan.style = 'face';
      else if (l < K.pitW / 2 && a > SPIKE[0] && a < SPIKE[1]) plan.style = 'stuck';
      else plan.style = plan.seed > 3 ? 'tumble' : 'dizzy';
    }
  },

  // 심술쟁이: 점프대 구간 앞 바위벽에 부딪힌 직후 바위기둥 위로 등장(장면 주사위로 방식 — 기둥 위라 땅속·달리기는 뺀다) →
  // 점프대에서 떨어질 사람 서넛에게 '반려' 도장을 던진다(맞는 사람은 원래 점프대에서 떨어질 사람 — 떨어지는 때도 그대로 · 날아가는 쪽만 심술쟁이 반대쪽으로) →
  // 크하하 → 로켓 타고 날아감
  villain(g, R) {
    const K = g.RK;
    const [tA, tB] = ZT[3];
    const tLand = tA - 0.1;
    const pool = R.fallers.filter((c) => c.plan.k === 4 && c.plan.tf > tLand + 1.05 && c.plan.tf < tB - 0.2);
    if (!pool.length) return;
    const picks = [];
    for (const c of pool) if (!picks.length || c.plan.tf - picks[picks.length - 1].plan.tf > 0.75) picks.push(c);
    const hits = picks.slice(0, 4);
    const V = K.vSpot;
    const ry = K.vRy;
    const kind = g.pick(['drop', 'umbrella', 'rocket', 'poof']);
    const E = entrance(kind, tLand, [V.x, V.y, V.z], ry);
    const steps = [...E.steps];
    let t = tLand + (E.hold ?? 0.3);
    const stand = (t0, t1, pose) => steps.push({ t0, t1, kind: 'stand', x: V.x, y: V.y, z: V.z, ry, pose });
    R.stamps = [];
    hits.forEach((c, i) => {
      const p = c.plan;
      const ts = p.tf;
      const t0 = ts - 0.75;
      if (t0 > t) stand(t, t0, i ? 'laugh' : 'taunt');
      steps.push({ t0, t1: ts - 0.35, kind: 'throw', x: V.x, y: V.y, z: V.z, ry: Math.atan2(p.P[0] - V.x, p.P[2] - V.z) });
      t = ts - 0.35;
      // 맞은 사람: 심술쟁이 반대쪽으로 날아간다
      const dx = p.P[0] - V.x;
      const dz = p.P[2] - V.z;
      const dl = Math.hypot(dx, dz) || 1;
      p.v = [(dx / dl) * 6, 5 + p.seed * 0.4, (dz / dl) * 6];
      p.style = 'tumble';
      this.landing(K, p);
      R.stamps.push({ c, t0: ts - 0.45, t1: ts, from: new Vector3(V.x, V.y + 2.4, V.z), to: new Vector3(...p.P), mesh: K.stampMeshes[i] });
    });
    const tFly = tB + 0.6;
    stand(t, tFly, 'laugh');
    steps.push({ t0: tFly, t1: tFly + 1.4, kind: 'jump', from: [V.x, V.y, V.z], to: [V.x - K.jumpF.rx * 10, V.y + 30, V.z - K.jumpF.rz * 10], h: 1, pose: 'rocket', prop: 'jet', lin: true, ry });
    steps.push({ t0: tFly + 1.4, kind: 'hide' });
    const vc = g.actorIn('villain', steps);
    // 등장 화면: 바위벽에 쾅 하는 화면이 끝난 뒤부터(겹치면 벽 화면을 살린다)
    let s0 = tLand - 0.9;
    for (const w of K.walls) if (w.t + 0.8 > s0 && w.t - 1.2 < tLand + 1) s0 = Math.max(s0, w.t + 0.8);
    R.villain = { c: vc, tLand, kind, hits, shot: s0 < tLand + 0.4 ? [s0, tLand + 1.0] : null };
    const at = (tt, f) => R.ev.push({ t: tt, f });
    for (const [tt, name] of E.fx) at(tt, () => g.villainFx(name, V.x, V.z, V.y));
    const lines = ENTER_LINES[kind] ?? ['쿵! 내가 왔다!'];
    at(tLand + 0.1, () => g.say(vc, lines[Math.floor(Math.random() * lines.length)], 1.1));
    for (const h of R.stamps) {
      at(h.t0 - 0.2, () => g.say(vc, line('snipe'), 0.8));
      at(h.t0, () => g.sfx('whoosh', 0));
      at(h.t1, () => {
        g.sfx('stamp', 0);
        g.sfx('boing', 80);
        g.fxText('반려!', h.to.x, h.to.y + 1.2, h.to.z, '#ff3b47', 1.3, 1);
        R.shake.push([g.tau, 0.4]);
      });
    }
    at(tB + 0.1, () => g.say(vc, line('laugh'), 1.2));
    at(tFly, () => g.villainFx('rocket', V.x, V.z, V.y));
  },

  // 위기의 한 명 클로즈업(장면 주사위로 — 참가자 이름을 먼저, 없으면 봇): 통나무 둔덕 · 다리 · 가시 덤불 · 풍차에서 떨어지는 사람 하나씩 +
  // 개울에서 끝까지 버티는 사람 하나. 다가오는 돌 → '위기!' → 날아감 → '탈락!'
  closeups(g, R) {
    const K = g.RK;
    const human = (c) => c.name && !c.name.startsWith('[조교]');
    const busy = (t0, t1) =>
      K.walls.some((w) => t1 > w.t - 1.2 && t0 < w.t + 0.8) || R.closeups.some((x) => t1 > x.t0 && t0 < x.t1) || (R.villain?.shot && t1 > R.villain.shot[0] && t0 < R.villain.shot[1]);
    for (const k of [1, 2, 3, 5]) {
      const [tA, tB] = ZT[k - 1];
      let list = R.fallers.filter((c) => c.plan.k === k && c.name && c.plan.tf > tA + 1.2 && c.plan.tf < tB - 0.3);
      if (list.some(human)) list = list.filter(human);
      if (!list.length) continue;
      const c = list[Math.floor(g.roll() * list.length)];
      const p = c.plan;
      const t0 = p.tf - 1.15;
      const t1 = p.t1 + 0.9;
      if (busy(t0, t1)) continue;
      const s = sAt(p.tf);
      const st = this.state(K, s, _stP);
      const side = p.sideN ?? 1;
      let cam = null;
      if (k === 2) {
        // 다리: 낭떠러지 위 옆에서 조금 앞(매달렸다 떨어지는 것까지)
        const at = this.riderAt(K, p, st, new Vector3());
        cam = onPath(s + 0.8 * K.rho, side * (K.rho + 8), 0, new Vector3());
        cam.y = at.y + 0.5;
      }
      R.closeups.push({ c, t0, t1, tf: p.tf, side, cam, kind: 'out' });
      R.calls.push({ at: t0 + 0.15, text: `${short(c.name, 8)} 위기!`, color: '#ffd23f', size: 0.4, dur: 1.0, mid: true });
      R.calls.push({ at: p.tf + 0.05, text: `${short(c.name, 8)} 탈락!`, color: '#ff5a6e', size: 0.44, dur: 1.1, mid: true });
    }
    // 개울에서 끝까지 버티는 사람: 돌 옆(굴대 쪽)에 붙은 사람 — 물에 잠기지 않고 돌과 같이 빙글빙글. 돌 옆을 나란히 따라가며
    let wins = g.chars.filter((c) => c.plan?.kind === 'rock' && !c.plan.k && c.name);
    if (wins.some(human)) wins = wins.filter(human);
    const t = tAt((ZN[6][0] + ZN[6][1]) / 2);
    const st = this.state(K, sAt(t), _stP);
    const F = st.f;
    const sideOf = (c) => {
      const v = _v1.set(c.plan.nl[0], c.plan.nl[1], c.plan.nl[2]).applyQuaternion(st.q);
      return v.x * F.rx + v.z * F.rz;
    };
    const good = wins.filter((c) => Math.abs(sideOf(c)) > 0.7);
    if (good.length) wins = good;
    if (wins.length && !busy(t - 0.9, t + 0.9)) {
      const c = wins[Math.floor(g.roll() * wins.length)];
      R.closeups.push({ c, t0: t - 0.9, t1: t + 0.9, side: Math.sign(sideOf(c)) || 1, kind: 'hold' });
      R.calls.push({ at: t - 0.7, text: `${short(c.name, 8)} 버틴다!`, color: '#7df9a0', size: 0.44, dur: 1.4, mid: true });
    }
  },

  // 돌에 금: 바위벽에 부딪힐 때마다 그 자리에서 갈라져 나가는 금(돌과 같이 돈다) · 신전 문에서 크게
  cracks(g, R) {
    const K = g.RK;
    const r = K.r;
    const rnd = rng(hash(R.total * 31 + 7));
    const hits = K.walls.map((w) => ({ t: w.t, dx: -w.nx, dy: 0.15, dz: -w.nz, big: false }));
    const fd = frame(DOOR, _f1);
    hits.push({ t: R.tDoor, dx: fd.dx, dy: 0.25, dz: fd.dz, big: true });
    for (const h of hits) {
      const st = this.state(K, sAt(h.t), _stP);
      const p0 = new Vector3(h.dx, h.dy, h.dz).normalize().applyQuaternion(_qi.copy(st.q).invert());
      const parts = [];
      const walk = (start, dir, len) => {
        let p = start.clone();
        let d = dir.clone();
        for (let i = 0; i < len; i++) {
          // 표면을 따라 한 걸음(돌 반지름에 맞춰) — 조금씩 꺾인다
          const axis = _v1.copy(p).cross(d).normalize();
          d.applyAxisAngle(p.clone().normalize(), (rnd() - 0.5) * 0.9);
          const q = p.clone().applyAxisAngle(axis, (0.7 + rnd() * 0.4) / r);
          const a = p.clone().normalize();
          const b = q.clone().normalize();
          const pa = a.clone().multiplyScalar(r * rockBump(a.x, a.y, a.z) * 1.012);
          const pb = b.clone().multiplyScalar(r * rockBump(b.x, b.y, b.z) * 1.012);
          const mid = pa.clone().add(pb).multiplyScalar(0.5);
          const zA = pb.clone().sub(pa);
          const L = zA.length();
          zA.normalize();
          const yA = mid.clone().normalize();
          const xA = yA.clone().cross(zA).normalize();
          const yB = zA.clone().cross(xA).normalize();
          const geo = new BoxGeometry(h.big ? 0.22 : 0.14, 0.08, L + 0.05);
          geo.applyMatrix4(_m2.makeBasis(xA, yB, zA).setPosition(mid));
          parts.push(geo);
          d = b.clone().cross(axis.clone()).normalize().negate();
          if (d.dot(zA) < 0) d.negate();
          p = q;
        }
      };
      const tangent = new Vector3(0, 1, 0).cross(p0);
      if (tangent.lengthSq() < 1e-4) tangent.set(1, 0, 0);
      tangent.normalize();
      const branches = h.big ? 5 : 3;
      for (let b = 0; b < branches; b++) {
        const dir = tangent.clone().applyAxisAngle(p0, (b / branches) * Math.PI * 2 + rnd());
        walk(p0, dir, h.big ? 9 + Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 3));
      }
      const mesh = new Mesh(merge(parts), K.crackM);
      mesh.visible = false;
      K.rock.add(mesh);
      K.crackMeshes.push(mesh);
      R.impacts.push({ t: h.t, mesh });
    }
  },

  // 큰 글씨 · 소리 · 흔들림 · 먼지 · 물보라 · 신전 문 · 보물 상자 · 조이기 · 끝 알림
  plan(g, R) {
    const K = g.RK;
    const r = K.r;
    const rho = K.rho;
    const at = (t, f) => R.ev.push({ t, f });
    const call = (t, text, color = '#ffd23f', size = 0.62, dur = 1.5, extra = {}) => R.calls.push({ at: t, text, color, size, dur, ...extra });
    const S = (t, name, gap = 0) => at(t, () => g.sfx(name, gap));
    const ground = (s, lat = 0) => onPath(s, lat, gyAt(s), new Vector3());
    const W = R.winners;
    at(T0, () => {
      g.sfx('rumble', 0);
      g.onMoment?.({ kind: 'go' });
      g.onMoment?.({ kind: 'tension', level: 1 });
    });
    for (let t = T0 + 1.5; t < R.tDoor; t += 2.6) S(t, 'rumble', 400);
    // 끝으로 갈수록 조이기: 남은 사람이 우승 자리에 가까워지거나 신전 앞 언덕에 오르면 — 붉은 가장자리 · 심장 소리(점점 빨리) · 음악 맨 위 단계
    const leftAt = (t) => R.total - this.fallenBy(R, t);
    let tTense = tAt(PATH.named.hill3[0]);
    for (let t = ZT[6][0] - 0.5; t < tTense; t += 0.1) {
      if (leftAt(t) <= W + Math.max(3, W)) {
        tTense = t;
        break;
      }
    }
    R.tTense = Math.min(tTense, R.tDoor - 1);
    at(R.tTense, () => g.onMoment?.({ kind: 'tension', level: 6 }));
    for (let t = R.tTense; t < R.tDoor; ) {
      S(t, 'heart', 200);
      t += lerp(0.85, 0.48, clamp((t - R.tTense) / Math.max(1, R.tDoor - R.tTense), 0, 1));
    }
    const fell = (k) => R.fallers.filter((c) => c.plan.k === k).length;
    ZT.forEach(([tA, tB], i) => {
      call(tA - 0.4, `${i + 1}. ${ROCK.stops[i]}!`, '#ffd23f', 0.36, 1.8, { hi: true });
      const lv = tA >= R.tTense ? 6 : [1, 2, 2, 3, 4, 4, 5][i];
      at(tA, () => g.onMoment?.({ kind: 'tension', level: lv }));
      const n = fell(i + 1);
      if (n) call(tB + 0.2, `${fmt(n)}명 떨어졌다!`, '#ff8fa3', 0.42, 1.3, { mid: true });
    });
    // 내리막마다 가장 빠른 순간: 시속 글씨 · 바람 소리
    for (const sp of SPEEDS) {
      if (sp.kmh < 40) continue;
      call(sp.t - 0.1, `시속 ${sp.kmh}km!`, '#ffb347', 0.44, 1.3, { mid: true });
      S(sp.t - 0.2, 'whoosh', 300);
    }
    // 한꺼번에 떨어지면 비명(0.5초 안에 넷 이상 — 1.5초에 한 번까지)
    const F = R.fallT;
    for (let i = 0, last = -9; i + 3 < F.length; i++) {
      if (F[i + 3] - F[i] < 0.5 && F[i] - last > 1.5) {
        last = F[i];
        S(F[i] + 0.05, 'scream', 600);
      }
    }
    // 바위벽에 쾅: 소리 · 흔들림 · 번쩍 · 돌 조각 · 충격파 고리 · 돌가루 · 나뭇잎 · '쾅!'
    for (const w of K.walls) {
      at(w.t, () => {
        g.sfx('slam', 0);
        g.sfx('boom', 60);
        g.sfx('crack', 120);
        R.shake.push([g.tau, 1.0]);
        g.flashAt(g.tau, 0.25);
        const bx = w.x - w.nx * (rho + 0.4);
        const bz = w.z - w.nz * (rho + 0.4);
        this.burstChunks(g, bx, rho * 0.8, bz, w.nx, w.nz, 14, 1);
        this.ringAt(g, w.x, 0.08, w.z, rho * 3.2);
        g.shockwave(w.x, w.z, 1.4, 36);
        for (let i = 0; i < 30; i++) {
          g.emit(bx + (Math.random() - 0.5) * rho, 1 + Math.random() * rho, bz + (Math.random() - 0.5) * rho, w.nx * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3, 2 + Math.random() * 4, w.nz * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3, 0.24, 0x9a8f7e, 1.2, 1);
        }
        for (let i = 0; i < 24; i++) g.emit(bx + (Math.random() - 0.5) * 12, 8 + Math.random() * 4, bz + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 1.5, -0.6, (Math.random() - 0.5) * 1.5, 0.16, Math.random() < 0.5 ? 0x3f9b4f : 0x6fbf5a, 3, 0.08);
        g.fxText('쾅!', bx, rho * 1.4 + 1, bz, '#ffffff', 1.3, 0.9);
      });
    }
    // ① 둔덕마다 쿵
    for (const b of HOPS) {
      at(tAt(b + HOP_L), () => {
        const p = ground(b + HOP_L);
        g.sfx('thud', 0);
        g.dust(p.x, p.z, 0.2);
        R.shake.push([g.tau, 0.5]);
      });
    }
    // ② 다리: 삐걱 · 떨어지는 비명
    for (let s = BR[0]; s < BR[1]; s += 9) S(tAt(s), 'creak', 300);
    for (const e of EVENTS[1]) S(tAt(e.s) + 0.1, 'fall', 200);
    // ③ 가시 덤불: 긁힘 · '따끔!'
    for (const e of EVENTS[2]) {
      S(tAt(e.s) - 0.2, 'slip', 200);
      at(tAt(e.s) + 0.3, () => {
        const p = ground(e.s, e.side * (K.pw / 2 + 1));
        g.fxText('따끔!', p.x, 2.6, p.z, '#ff5a6e', 1.1, 1.1);
        g.sfx('aww', 300);
      });
    }
    // ④ 점프: 붕 → 쿵(충격파)
    for (const j of JUMPS) {
      S(tAt(j.r1), 'launch');
      at(tAt(j.land), () => {
        const p = ground(j.land);
        g.sfx('boom', 0);
        R.shake.push([g.tau, 0.9]);
        this.ringAt(g, p.x, 0.08, p.z, rho * 2.6);
        R.impacts.push({ t: g.tau });
        for (let i = 0; i < 4; i++) g.dirt(p.x + Math.cos(i * 1.6) * rho * 0.6, p.z + Math.sin(i * 1.6) * rho * 0.6, 12, 4);
      });
    }
    // ⑤ 풍차: 휙 → 쾅
    for (const m of MILLS) {
      S(tAt(m.s) - 0.4, 'whoosh');
      at(tAt(m.s), () => {
        g.sfx('punch', 0);
        g.sfx('boing', 120);
        R.shake.push([g.tau, 0.7]);
        g.flashAt(g.tau, 0.25);
      });
    }
    // ⑥ 낮은 천장: 드르륵 · 돌 부스러기 · 불꽃
    for (const s of LOWS) {
      at(tAt(s) - 0.1, () => {
        const p = ground(s);
        g.sfx('crack', 0);
        g.sfx('thud', 80);
        R.shake.push([g.tau, 0.4]);
        for (let i = 0; i < 18; i++) g.emit(p.x + (Math.random() - 0.5) * r, K.ceil - 0.3, p.z + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 3, -1, (Math.random() - 0.5) * 3, 0.16, 0x8a8172, 1, 1);
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * Math.PI * 2;
          g.emit(p.x + (Math.random() - 0.5) * r * 0.8, K.ceil - 0.4, p.z + (Math.random() - 0.5) * r * 0.8, Math.cos(a) * 6, -1 + Math.random() * 3, Math.sin(a) * 6, 0.07, Math.random() < 0.6 ? 0xffc04d : 0xfff3a0, 0.35, 1.2);
        }
      });
    }
    // ⑦ 개울: 첨벙
    for (const e of EVENTS[6]) S(tAt(e.s), 'splash', 200);
    S(tAt(K.wet[0]), 'splash', 0);
    // 떨어진 사람이 땅·물에 닿을 때 먼지·물보라·진흙(많으면 몇 명만) · 별(어지러움 — 앞 40명)
    let landed = 0;
    let dizzy = 0;
    for (const c of R.fallers) {
      const p = c.plan;
      if (p.ground < -10) continue;
      if (p.style === 'dizzy' && dizzy++ < 40) p.stars = true;
      if (landed++ > 70) continue;
      at(p.t1 + p.tl, () => {
        if (p.k === 7) {
          for (let i = 0; i < 8; i++) g.emit(c.x, 0.1, c.z, (Math.random() - 0.5) * 2, 3 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.14, 0xbfe6ff, 0.8, 1);
        } else if (p.style === 'face') {
          for (let i = 0; i < 10; i++) g.emit(c.x, 0.2, c.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.16, 0x5e3f22, 0.8, 1);
          g.sfx('splash', 250);
        } else g.dust(c.x, c.z, 0.15);
      });
    }
    // 새 떼: 날아오를 때 푸드덕(돌 둘레 무리만)
    for (const fl of K.birds.flocks) S(fl.t, 'flap', 500);
    for (const mk of K.monkeys) S(mk.t, 'squeak', 400);
    // 신전 앞 언덕 꼭대기: 거의 멈출 듯 → 곤두박질
    S(tAt(CREST) - 0.2, 'creak', 0);
    // 보물 신전: 문을 쾅(돌이 크게 갈라짐) → 보물 방에서 멈춤 → 뛰어내림 → 상자 열림 · 선물 · 돌아서서 만세 · 우승 N명!
    call(R.tDoor - 1.6, '보물 신전!', '#ffc93c', 0.5, 1.4, { hi: true });
    at(R.tDoor, () => {
      g.sfx('slam', 0);
      g.sfx('break', 40);
      g.sfx('boom', 60);
      g.sfx('crack', 100);
      R.shake.push([g.tau, 1.2]);
      g.flashAt(g.tau, 0.35);
      const dp = local(K.temple, 0, K.room.dh * 0.4, 0, new Vector3());
      const F0 = frame(DOOR, _f1);
      this.burstChunks(g, dp.x, dp.y, dp.z, -F0.dx, -F0.dz, 20, 1.3);
      this.ringAt(g, dp.x, 0.08, dp.z, rho * 3.6);
      for (let i = 0; i < 40; i++) {
        const p = local(K.temple, (Math.random() - 0.5) * K.room.dw, Math.random() * K.room.dh, 0, _p);
        g.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6, 0.22, 0xc9b98f, 1.3, 1);
      }
    });
    at(STOP_T, () => {
      g.sfx('thud', 0);
      R.shake.push([g.tau, 0.4]);
    });
    S(STOP_T + 0.45, 'jump');
    const tOpen = STOP_T + 1.9;
    R.tOpen = tOpen;
    const cp = local(K.chestF, 0, 0, 0, new Vector3());
    at(tOpen, () => {
      g.sfx('gift', 0);
      g.sfx('chime', 120);
      g.onMoment?.({ kind: 'tension', level: 0 });
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * Math.PI * 2;
        g.emit(cp.x + Math.cos(a) * 0.8, 2.2, cp.z + Math.sin(a) * 0.5, Math.cos(a) * 2.5, 7 + Math.random() * 5, Math.sin(a) * 1.5, 0.2, i % 4 ? 0xffd23f : 0xffffff, 1.6, 1);
      }
    });
    call(tOpen - 0.1, '보물 발견!', '#ffc93c', 0.66, 1.3);
    const gift = g.data?.gift;
    if (gift) call(tOpen + 1.3, gift, '#ffd23f', 0.5, 2.6, { low: true, fit: true });
    const tWin = tOpen + (gift ? 4.1 : 1.6);
    call(tWin, `우승 ${fmt(R.winners)}명!`, '#ffffff', 0.7, 2.6);
    at(tWin, () => {
      g.sfx('fanfare', 0);
      g.sfx('cheer', 200);
    });
    const cf = local(K.chestF, 0, 0, -4, new Vector3());
    for (let t = tWin; t < tWin + 2.4; t += 0.4) at(t, () => g.confetti(cf.x, 9, cf.z, 8, 18));
    R.tEnd = tWin + 2.8;
    at(R.tEnd, () => g.onMoment?.({ kind: 'end' }));
    R.ev.sort((a, b) => a.t - b.t);
  },

  // t 까지 떨어진 사람 수
  fallenBy(R, t) {
    const F = R.fallT;
    let lo = 0;
    let hi = F.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (F[m] <= t) lo = m + 1;
      else hi = m;
    }
    return lo;
  },

  // 돌 조각 n 개: (x, y, z)에서 (nx, nz) 쪽과 위로 튄다
  burstChunks(g, x, y, z, nx, nz, n, power) {
    const C = g.RK.chunks;
    for (let i = 0; i < n; i++) {
      const j = C.next++ % C.mesh.count;
      const sp = (4 + Math.random() * 7) * power;
      C.list[j] = {
        t0: g.tau,
        x: x + (Math.random() - 0.5) * 2,
        y: y + (Math.random() - 0.5) * 2,
        z: z + (Math.random() - 0.5) * 2,
        vx: nx * sp + (Math.random() - 0.5) * 6,
        vy: 4 + Math.random() * 7 * power,
        vz: nz * sp + (Math.random() - 0.5) * 6,
        k: 0.5 + Math.random() * 1.1,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
      };
    }
  },

  ringAt(g, x, y, z, size) {
    const K = g.RK;
    K.ringT = { t0: g.tau, x, y, z, size };
  },

  // 매 순간: 돌(구르기) · 다리 출렁 · 풍차 · 물결 · 횃불 · 문 · 상자 · 빛 · 꼬리 · 돌 조각 · 고리 · 새 · 원숭이 · 나무 휘청 · 도장 · 사람
  step(g, dt) {
    const R = g.rv;
    const K = g.RK;
    if (!R?.rock || !K) return;
    const tau = g.tau;
    const T = R.still ? STOP_T + 30 : tau;
    const s = sAt(T);
    const st = this.state(K, s, _stR);
    K.rock.position.set(st.x, st.y, st.z);
    K.rock.quaternion.copy(st.q);
    const fi = Math.round(clamp(s / STEP, 0, PATH.n - 1));
    const gy = gyAt(s);
    const air = K.air[fi];
    K.airNow = air > 1.5;
    const wet = this.waterAt(K, s);
    K.shadow.position.set(st.x, gy + 0.04, st.z);
    const k = 1 / (1 + Math.max(0, air) * 0.25);
    K.shadow.scale.set(k, 1, k);
    K.shadow.visible = !(s > BR[0] - K.rho * 0.5 && s < BR[1] + K.rho * 0.5) && wet < 0.05 && Math.abs(slopeAt(s)) < 0.12;
    g.fogRef.set(st.x, 0, st.z); // 안개는 돌 둘레를 기준으로(멀리 갈수록 흐려지게)
    // 다리: 돌이 올라탄 동안 가운데가 내려앉으며 좌우로 출렁
    const on = s > BR[0] && s < BR[1];
    K.anim.bridge.position.y = on ? st.y - K.rho : 0;
    K.anim.bridge.rotation.z = on ? Math.sin(tau * 9) * 0.04 * Math.sin((Math.PI * (s - BR[0])) / (BR[1] - BR[0])) : 0;
    // 풍차: 쉬지 않고 돈다 — 돌이 지나가는 순간 팔 하나가 돌 쪽을 가리키며 내려친다
    for (const m of K.anim.mills) m.wheel.rotation.z = (m.side > 0 ? Math.PI : 0) + m.side * (tau - m.t) * MILL_W;
    K.anim.water.position.y = WATER_Y + 0.03 * Math.sin(tau * 2);
    for (const m of K.anim.mist) {
      m.m.position.x = m.x0 + Math.sin(tau * 0.3 + m.ph) * 3;
      m.m.position.z = m.z0 - ((tau * m.sp) % 20);
    }
    K.anim.flames.forEach((f, i) => f.scale.set(1, 0.8 + 0.3 * Math.abs(Math.sin(tau * 9 + i * 1.7)), 1));
    // 문: 쾅 — 안쪽으로 넘어지며 날아간다
    const td = R.still ? 9 : tau - R.tDoor;
    for (const d of K.anim.doors) {
      if (td <= 0) {
        d.slab.position.set(d.x0, K.room.dh / 2, -0.6);
        d.slab.rotation.set(0, 0, 0);
      } else {
        const u = Math.min(td, 1.2);
        d.slab.position.set(d.x0 + d.s * u * 5, Math.max(0.4, K.room.dh / 2 + 5 * u - 9 * u * u), -0.6 - u * 5);
        d.slab.rotation.set(-Math.min(1.5, u * 2.4), 0, d.s * u * 0.8);
      }
    }
    K.anim.lid.rotation.x = R.still ? -1.9 : tau > R.tOpen ? -1.9 * back(Math.min(1, (tau - R.tOpen) / 0.45)) : 0;
    this.sky(g, K, s);
    // 돌에 금(부딪힌 뒤부터)
    for (const h of R.impacts) if (h.mesh) h.mesh.visible = R.still || tau >= h.t;
    // 굴러간 자국(지나간 만큼)
    for (const gr of K.grooves) gr.mesh.geometry.setDrawRange(0, s <= gr.s0 ? 0 : Math.floor((clamp((s - gr.s0) / (gr.s1 - gr.s0), 0, 1) * gr.n) / 6) * 6);
    // 꼬리: 땅에서는 흙먼지·흙덩이(빠를수록 많이) · 물에서는 물살 꼬리
    if (!R.still && tau > T0) {
      const v = vAt(tau);
      const F = st.f;
      if (wet > 0.3) {
        for (let i = 0; i < 3; i++) {
          const side = i % 2 ? 1 : -1;
          g.emit(st.x + F.rx * side * K.r * 0.95 - F.dx * K.r * 0.3, WATER_Y + 0.1, st.z + F.rz * side * K.r * 0.95 - F.dz * K.r * 0.3, F.rx * side * (2 + Math.random() * 2) - F.dx * 2, 2 + Math.random() * 3, F.rz * side * (2 + Math.random() * 2) - F.dz * 2, 0.16, Math.random() < 0.5 ? 0xffffff : 0xbfe6ff, 0.9, 1);
        }
      } else if (air < 0.05 && !on && Math.random() < dt * (6 + v * 1.4)) {
        const bx = st.x - F.dx * K.rho * 0.7 + (Math.random() - 0.5) * K.r;
        const bz = st.z - F.dz * K.rho * 0.7 + (Math.random() - 0.5) * K.r;
        g.dust(bx, bz, gy + 0.2);
        if (v > 13 && Math.random() < 0.6) g.emit(bx, gy + 0.3, bz, -F.dx * v * 0.3 + (Math.random() - 0.5) * 2, 2 + Math.random() * 3, -F.dz * v * 0.3 + (Math.random() - 0.5) * 2, 0.14, 0x8a6440, 0.7, 1);
      }
    }
    this.stepChunks(g, K);
    this.stepRing(g, K);
    this.stepBirds(g, K, tau);
    this.stepMonkeys(g, K, tau);
    this.stepSway(g, K, st, tau);
    // 심술쟁이 도장(날아가는 동안만)
    for (const h of R.stamps ?? []) {
      const u = (tau - h.t0) / (h.t1 - h.t0);
      h.mesh.visible = u >= 0 && u < 1;
      if (!h.mesh.visible) continue;
      h.mesh.position.lerpVectors(h.from, h.to, u);
      h.mesh.position.y += 3 * Math.sin(Math.PI * u);
      h.mesh.rotation.set(tau * 12, tau * 7, 0);
    }
    g.poseActors(tau);
    // 클로즈업 중인 사람(이름표를 늘 보이고 앞에 세운다)
    let cn = null;
    for (const x of R.closeups) if (tau >= x.t0 && tau < x.t1) cn = x.c;
    R.closeNow = cn;
    g.hero = cn;
    for (const c of g.chars) this.pose(g, c, tau, T, st);
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
  },

  // 빛 · 하늘(길 따라 섞는다)
  sky(g, K, s) {
    let i = 0;
    while (i < SKY_KEYS.length - 2 && s >= SKY_KEYS[i + 1][0]) i++;
    const [s0, a] = SKY_KEYS[i];
    const [s1, b] = SKY_KEYS[i + 1];
    const u = a === b ? 0 : smooth((s - s0) / (s1 - s0));
    const A = SKY[a];
    const B = SKY[b];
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
    const cave = (a === 'cave' ? 1 - u : 0) + (b === 'cave' ? u : 0);
    if (K.rockMat) K.rockMat.emissive.setHex(0x2a2218).multiplyScalar(cave);
    const css = `linear-gradient(180deg, ${hex(mix(A.top, B.top).getHex())} 0%, ${hex(mix(A.mid, B.mid).getHex())} 45%, ${hex(mix(A.bot, B.bot).getHex())} 100%)`;
    if (css !== K.skyCss && g.el) {
      K.skyCss = css;
      g.el.style.background = css;
    }
  },

  stepChunks(g, K) {
    const C = K.chunks;
    let dirty = false;
    for (let i = 0; i < C.list.length; i++) {
      const q = C.list[i];
      if (!q) continue;
      const t = g.tau - q.t0;
      dirty = true;
      if (t < 0 || t > 2.6) {
        C.mesh.setMatrixAt(i, ZERO);
        if (t > 2.6) C.list[i] = null;
        continue;
      }
      let x = q.x + q.vx * t;
      let y = q.y + q.vy * t - 0.5 * GRAV * t * t;
      let z = q.z + q.vz * t;
      const gh = K.terrainAt ? K.terrainAt(x, z) : 0;
      let rot = t;
      if (y < gh + q.k * 0.4) {
        // 땅에 닿으면 그 자리에 멈춰 굴러 쉰다
        const th = (q.vy + Math.sqrt(Math.max(0, q.vy * q.vy + 2 * GRAV * (q.y - gh - q.k * 0.4)))) / GRAV;
        x = q.x + q.vx * th;
        z = q.z + q.vz * th;
        y = gh + q.k * 0.4;
        rot = th;
      }
      const sc = q.k * (t > 2.2 ? (2.6 - t) / 0.4 : 1);
      _e.set(q.rx + rot * 5, q.ry + rot * 3, 0);
      _q1.setFromEuler(_e);
      _m.compose(_p.set(x, y, z), _q1, _v1.set(sc, sc, sc));
      C.mesh.setMatrixAt(i, _m);
    }
    if (dirty) C.mesh.instanceMatrix.needsUpdate = true;
  },

  stepRing(g, K) {
    const q = K.ringT;
    const t = q ? g.tau - q.t0 : 9;
    K.ring.visible = t >= 0 && t < 0.55;
    if (!K.ring.visible) return;
    const u = t / 0.55;
    const sc = 1 + ease(u) * q.size;
    K.ring.position.set(q.x, (K.terrainAt ? K.terrainAt(q.x, q.z) : 0) + q.y, q.z);
    K.ring.scale.set(sc, 1, sc);
    K.ring.material.opacity = 0.8 * (1 - u);
  },

  stepBirds(g, K, tau) {
    const B = K.birds;
    let i = 0;
    for (const b of B.list) {
      const t = tau - b.t0;
      if (t > 5) {
        B.mesh.setMatrixAt(i++, ZERO);
        continue;
      }
      let x = b.x;
      let y = b.y;
      let z = b.z;
      let flap = 0.25;
      let ry = 0;
      if (t > 0) {
        x += b.vx * t;
        y += b.vy * t + 0.6 * t * t;
        z += b.vz * t;
        flap = 0.2 + 0.8 * Math.abs(Math.sin(t * 22 + b.ph));
        ry = Math.atan2(b.vx, b.vz);
      }
      _e.set(0, ry, 0);
      _q1.setFromEuler(_e);
      _m.compose(_p.set(x, y, z), _q1, _v1.set(1.3, flap * 1.6, 1.3));
      B.mesh.setMatrixAt(i++, _m);
    }
    B.mesh.instanceMatrix.needsUpdate = true;
  },

  stepMonkeys(g, K, tau) {
    for (const m of K.monkeys) {
      const t = tau - m.t;
      const grp = m.g;
      if (t > 3.2) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      if (t < 0) {
        grp.position.set(m.x, m.top + Math.abs(Math.sin(tau * 3 + m.x)) * 0.1, m.z);
        grp.rotation.set(0, m.ry + Math.PI + Math.sin(tau * 2 + m.z) * 0.4, 0);
        continue;
      }
      if (t < 0.6) {
        // 나무에서 뛰어내린다(꽥!)
        const u = t / 0.6;
        grp.position.set(m.x + m.ox * u * 2, lerp(m.top, m.y, u) + 2 * Math.sin(Math.PI * u), m.z + m.oz * u * 2);
        grp.rotation.set(-u * 0.5, m.ry, Math.sin(t * 20) * 0.3);
        continue;
      }
      // 길 반대쪽으로 깡충깡충 도망
      const u = t - 0.6;
      grp.position.set(m.x + m.ox * (2 + u * 7), m.y + Math.abs(Math.sin(u * 11)) * 0.6, m.z + m.oz * (2 + u * 7));
      grp.rotation.set(0.25, m.ry, Math.sin(u * 22) * 0.15);
    }
  },

  // 돌이 지나가면 가까운 나무가 휘청(돌에서 멀어지는 쪽으로 기울었다 흔들리며 돌아온다) · 나뭇잎이 떨어진다
  stepSway(g, K, st, tau) {
    const S = K.sway;
    const s = sAt(R_TAU(g));
    // 가까운 길 자리 ±40m 안 나무만
    let lo = 0;
    let hi = S.ss.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (S.ss[m] < s - 40) lo = m + 1;
      else hi = m;
    }
    const now = new Set();
    const touched = new Set();
    for (let j = lo; j < S.list.length && S.ss[j] < s + 40; j++) {
      const w = S.list[j];
      const [x, z, k, ry, y] = w.p;
      const dx = x - st.x;
      const dz = z - st.z;
      const d = Math.hypot(dx, dz);
      if (d > 26) continue;
      now.add(w);
      const amp = 0.32 * (1 - d / 26);
      const ang = amp * (0.6 + 0.4 * Math.sin(tau * 7 + x));
      const ax = dz / (d || 1);
      const az = -dx / (d || 1);
      _q1.setFromAxisAngle(_v2.set(ax, 0, az), ang);
      _q2.setFromAxisAngle(_up, ry);
      _q1.multiply(_q2);
      _m.compose(_p.set(x, y, z), _q1, _v1.set(k, k, k));
      for (const mesh of w.meshes) {
        mesh.setMatrixAt(w.i, _m);
        touched.add(mesh);
      }
      if (d < 16 && Math.random() < 0.02) g.emit(x, y + w.top, z, (Math.random() - 0.5) * 1.5, -0.4, (Math.random() - 0.5) * 1.5, 0.15, Math.random() < 0.5 ? 0x3f9b4f : 0x7fc35a, 2.6, 0.08);
    }
    // 멀어진 나무는 똑바로
    for (const w of S.on) {
      if (now.has(w)) continue;
      const [x, z, k, ry, y] = w.p;
      _m.makeRotationY(ry).scale(_v1.set(k, k, k)).setPosition(x, y, z);
      for (const mesh of w.meshes) {
        mesh.setMatrixAt(w.i, _m);
        touched.add(mesh);
      }
    }
    S.on = now;
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  },

  // 사람 자세: 돌에 붙어 같이 돈다(배는 돌 쪽 · 팔다리 버둥) → 떨어짐(매달림 · 실려 돌기 → 날아가 구른다) → 모습(데굴데굴 · 별 · 거꾸로 꽂힘 · 얼굴 박기 · 허우적 · 둥둥) ·
  // 끝까지 붙어 있던 사람은 뛰어내려 보물 상자를 보고 섰다가 → 상자가 열리면 돌아서서 만세
  pose(g, c, tau, T, st) {
    const p = c.plan;
    if (!p || p.kind !== 'rock') return;
    const K = g.RK;
    const R = g.rv;
    c.s = 1;
    c.vis = true;
    if (p.k && tau >= p.tf) {
      // 매달림: 다리 끝 밧줄을 붙잡고 버둥
      if (p.style === 'hang' && tau < p.t1) {
        const [x, z, ry] = p.hangAt;
        const hy = K.anim.bridge.position.y - 0.95 - MID;
        const u = (tau - p.tf) / 0.45;
        if (u < 1) {
          // 돌 옆에서 미끄러져 다리 끝으로
          c.x = lerp(p.at[0], x, u);
          c.z = lerp(p.at[2], z, u);
          c.y = lerp(p.at[1] - MID, hy, u * u);
          c.rx = 0;
          c.rz = 0;
          c.ry = ry;
          c.ground = -60;
          g.flail(c, tau);
          return;
        }
        c.x = x;
        c.z = z;
        c.y = hy + Math.sin(tau * 9 + p.seed) * 0.05;
        c.rx = 0;
        c.rz = Math.sin(tau * 6 + p.seed) * 0.12;
        c.ry = ry;
        c.ground = -60;
        g.standPose(c);
        c.sL = -2.8;
        c.sR = 2.8;
        c.aL = -0.2;
        c.aR = -0.2;
        c.lL = Math.sin(tau * 16 + p.seed) * 0.8;
        c.lR = -c.lL;
        return;
      }
      // 실려 돌기: 풍차 망치 머리에 붙어 같이 돈다
      if (p.style === 'ride' && tau < p.t1) {
        const h = this.millHead(K, p.ride, tau, _p);
        const u = clamp((tau - p.tf) / 0.15, 0, 1);
        c.x = lerp(p.at[0], h.x, u);
        c.y = lerp(p.at[1], h.y + 0.6, u) - MID;
        c.z = lerp(p.at[2], h.z, u);
        c.rx = tau * 6;
        c.rz = 0;
        c.ground = -50;
        g.flail(c, tau);
        return;
      }
      const t = tau - p.t1;
      const [x0, y0, z0] = p.P;
      const [vx, vy, vz] = p.v;
      if (t < p.tl) {
        c.x = x0 + vx * t;
        c.z = z0 + vz * t;
        c.y = y0 + vy * t - 0.5 * GRAV * t * t - MID;
        c.rx = p.spin[0] * t * 0.3;
        c.rz = p.spin[1] * t * 0.3;
        c.ground = p.ground < -10 ? -60 : Math.max(0, p.ground);
        g.flail(c, tau);
        if (p.ground < -10 && c.y < -14) c.vis = false;
        return;
      }
      if (p.ground < -10) {
        c.vis = false;
        return;
      }
      const tt = t - p.tl;
      const lx = x0 + vx * p.tl;
      const lz = z0 + vz * p.tl;
      c.ground = 0;
      c.rz = 0;
      g.standPose(c);
      if (p.k === 7) {
        // 물: 허우적(가슴까지 잠겨 팔을 휘저음) · 둥둥(등을 대고) — 물살 따라 떠내려간다
        c.x = lx + p.drift[0] * tt;
        c.z = lz + p.drift[1] * tt;
        c.ry = p.seed;
        if (p.style === 'swim') {
          c.y = WATER_Y - MID - 0.55 + 0.06 * Math.sin(tau * 5 + p.seed);
          c.rx = 0.2;
          c.sL = -2.4 + Math.sin(tau * 12 + p.seed) * 0.8;
          c.sR = 2.4 + Math.sin(tau * 12 + p.seed + 1.5) * 0.8;
          c.aL = Math.sin(tau * 9) * 0.5;
          c.aR = -c.aL;
          if (Math.random() < 0.03) g.emit(c.x, WATER_Y + 0.1, c.z, (Math.random() - 0.5) * 2, 2, (Math.random() - 0.5) * 2, 0.1, 0xffffff, 0.5, 1);
        } else {
          c.y = WATER_Y - MID + 0.06 * Math.sin(tau * 3 + p.seed);
          c.rx = -1.45;
          c.sL = -1.2;
          c.sR = 1.2;
        }
        return;
      }
      c.x = lx;
      c.z = lz;
      c.ry = p.seed;
      if (p.style === 'tumble' && tt < 0.9) {
        // 데굴데굴: 두 번 통통 튀며 구른다
        const u = tt / 0.9;
        c.x = lx + vx * 0.25 * tt;
        c.z = lz + vz * 0.25 * tt;
        c.y = -0.42 + Math.abs(Math.sin(u * Math.PI * 2)) * 0.7 * (1 - u);
        c.rx = -1.45 + u * Math.PI * 4;
        g.flail(c, tau);
        return;
      }
      if (p.style === 'tumble') {
        c.x = lx + vx * 0.25 * 0.9;
        c.z = lz + vz * 0.25 * 0.9;
      }
      if (p.style === 'stuck') {
        // 거꾸로 꽂혀 다리만 버둥
        c.y = -0.35;
        c.rx = Math.PI;
        c.lL = Math.sin(tau * 18 + p.seed) * 0.9;
        c.lR = -c.lL;
        c.sL = -0.4;
        c.sR = 0.4;
        return;
      }
      if (p.style === 'face') {
        // 진흙에 얼굴 박고 엉덩이 들썩
        c.y = -0.45;
        c.rx = 1.45;
        c.lL = Math.sin(tau * 14 + p.seed) * 0.6;
        c.lR = -c.lL;
        c.sL = -1.5;
        c.sR = 1.5;
        return;
      }
      // 등을 대고 눕기(어지러우면 머리 위에 별)
      c.y = -0.42 + (tt < 0.25 ? 0.25 * Math.sin((Math.PI * tt) / 0.25) : 0);
      c.rx = -1.45;
      c.rz = 0.2 * Math.sin(p.seed);
      c.aL = -0.4;
      c.aR = 0.4;
      c.sL = -1.2;
      c.sR = 1.2;
      c.lL = 0.2;
      c.lR = -0.2;
      if (p.stars && tt < 4.5 && Math.floor((tt + p.seed) / 1.2) !== p.starN) {
        p.starN = Math.floor((tt + p.seed) / 1.2);
        g.stars(c.x, 0.9, c.z, 4);
      }
      return;
    }
    // 끝까지 붙어 있던 사람: 돌이 멈추면 뛰어내려 보물 상자 앞으로
    if (!p.k && p.hop && T >= p.hop.t) {
      const u = clamp((T - p.hop.t) / 1.1, 0, 1);
      if (u < 1) {
        const a = this.riderAt(K, p, this.state(K, STOP, _stP), _p);
        c.x = lerp(a.x, p.hop.x, u);
        c.z = lerp(a.z, p.hop.z, u);
        c.y = lerp(a.y - MID, 0, u) + 5 * Math.sin(Math.PI * u);
        c.rx = 0;
        c.rz = 0;
        c.ry = p.hop.face + Math.PI * 2 * u;
        c.ground = 0;
        g.flail(c, tau);
        return;
      }
      c.x = p.hop.x;
      c.z = p.hop.z;
      c.ground = 0;
      c.rx = 0;
      c.rz = 0;
      if (R.still || tau >= R.tOpen + 0.9) {
        c.ry = p.hop.face + Math.PI; // 돌아서서(카메라 쪽) 만세
        c.y = Math.abs(Math.sin(tau * 6 + p.seed)) * 0.35;
        g.cheerPose(c, tau);
      } else {
        c.ry = p.hop.face;
        c.y = 0;
        g.standPose(c);
      }
      return;
    }
    // 돌에 붙어 같이 돈다: 자리 = 돌 가운데 + 돌 회전 × 붙은 자리 · 몸 = 돌 회전 × 붙은 자세
    const pos = this.riderAt(K, p, st, _p);
    c.x = pos.x;
    c.y = pos.y - MID;
    c.z = pos.z;
    _e.setFromQuaternion(_q1.copy(st.q).multiply(p.ql), 'YXZ');
    c.rx = _e.x;
    c.ry = _e.y;
    c.rz = _e.z;
    c.ground = -50;
    _v1.set(p.nl[0], p.nl[1], p.nl[2]).applyQuaternion(st.q);
    c.nx = _v1.x;
    c.ny = _v1.y;
    c.nz = _v1.z;
    const air = K.airNow;
    const w = tau * (air ? 14 : 7) + p.seed;
    c.sL = -2.45 + Math.sin(w) * (air ? 0.6 : 0.3);
    c.sR = 2.45 + Math.sin(w + 1.6) * (air ? 0.6 : 0.3);
    c.aL = Math.sin(w * 0.8) * 0.3;
    c.aR = -c.aL;
    c.lL = Math.sin(w * 1.1) * (air ? 0.9 : 0.55);
    c.lR = -c.lL;
  },

  // 이름표: 붙어 있는 동안 이름(돌 너머 사람은 숨김 — 내 캐릭터는 늘) · 떨어지면 빨간 ✗(잠깐) · 끝까지 붙어 있던 사람은 뛰어내린 뒤 금색
  tag(g, c, tau) {
    const p = c.plan;
    if (!c.vis) return null;
    if (!p) return g.head(c, 'name');
    if (p.k && tau >= p.tf) {
      const k = tau - p.tf;
      return k < OUT_TAG + 1.5 ? g.head(c, 'out', 1 - clamp((k - 1.5) / OUT_TAG, 0, 1)) : null;
    }
    if (!p.k && (g.rv?.still || tau >= (p.hop?.t ?? Infinity))) return g.head(c, 'win');
    if (c.id !== g.meId && c !== g.rv?.closeNow && c.nx != null) {
      const cp = g.camera.position;
      if (c.nx * (cp.x - c.x) + c.ny * (cp.y - c.y - MID) + c.nz * (cp.z - c.z) < 0) return null;
    }
    return g.head(c, 'name');
  },

  // 내가 떨어지는 때(참가자 폰 — 이름표가 빨개지는 순간과 같다)
  outAt(c) {
    return c.plan?.k ? c.plan.tf : Infinity;
  },

  // 화면 속도선 세기: 따라가는 카메라 · 붕 뜬 동안 · 쾅 부딪힌 직후(집중선) · 빠를수록 세게
  speedy(g) {
    const R = g.rv;
    const K = g.RK;
    if (!R?.rock || !K || R.still || g.tau < T0 + 1) return 0;
    for (const h of R.impacts) if (g.tau >= h.t && g.tau < h.t + 0.35) return 1;
    const s = sAt(g.tau);
    if (K.air[Math.round(clamp(s / STEP, 0, PATH.n - 1))] > 2) return 0.9;
    const v = vAt(g.tau);
    if (v > 15) return 0.85;
    return /^rock(Chase|Crane|Front)/.test(g.shotId) ? 0.5 : 0;
  },

  // 끝으로 갈수록 조이기: 화면 가장자리 붉게(심장 박동처럼)
  red(g) {
    const R = g.rv;
    if (!R?.rock || R.still || !(g.tau >= R.tTense) || g.tau > R.tDoor + 0.4) return 0;
    const k = Math.min(1, (g.tau - R.tTense) / 1.5);
    return k * (0.1 + 0.2 * Math.abs(Math.sin(g.clock * 6.5)));
  },

  // 우승자 앞(보물 상자 앞 반원을 앞에서): 각 a 만큼 좌우로
  frontView(g, K, a, pos, tgt) {
    local(K.chestF, Math.sin(a) * 13 * g.fitK(), 6.5, -3 - Math.cos(a) * 13, pos);
    local(K.chestF, 0, 1.6, -2.5, tgt);
  },

  // 카메라: 언덕 위에서 훑기 → 돌 뒤 따라가기 · 위기의 한 명 클로즈업 · 심술쟁이 등장 · 바위벽 너머에서 쾅 · 장애물 구간마다 그 장애물이 잘 보이는 자리
  // (앞에서 · 옆에서 · 위에서 · 굴 안에서 · 물가에서) · 신전 앞 언덕 꼭대기 → 신전 앞 → 보물 방 안 → 우승자 앞. 따라가는 카메라는 길 위(나무 없는 띠)에만 둔다
  shot(g, pos, tgt) {
    const K = g.RK;
    const R = g.rv;
    if (!K || !R?.rock) return null;
    const tau = g.tau;
    const r = K.r;
    const rho = K.rho;
    if (R.still) {
      this.frontView(g, K, Math.sin(tau * 0.12) * 0.5, pos, tgt);
      return { id: 'rockFinale', fov: 50, k: 3 };
    }
    const s = sAt(tau);
    const st = this.state(K, s, _stC);
    const F = st.f;
    // 길 위 앞(+)·뒤(−) ahead 자리, 옆 lat, 돌 높이 + h(그 자리 땅보다는 높게)
    const rel = (ahead, lat, h) => {
      onPath(s + ahead, lat, 0, pos);
      pos.y = Math.max(st.y + h, gyAt(s + ahead) + 1.5);
    };
    const look = (ahead = 0, up = 0) => tgt.set(st.x + F.dx * ahead, st.y + up, st.z + F.dz * ahead);
    if (tau < T0 + 1.0) {
      const u = ease(tau / (T0 + 1.0));
      pos.set(lerp(6 * r, 0, u), lerp(3 * r + 28, st.y + rho + 4, u), lerp(9 * r, 3.2 * rho, u));
      tgt.set(0, lerp(0.6 * r + 10, st.y + 0.2 * rho, u), lerp(-70, -2.2 * rho, u));
      return { id: 'rockIntro', fov: 52, k: 4, cut: true };
    }
    // 신전
    if (tau >= STOP_T + 1.6) {
      this.frontView(g, K, -0.45 + Math.min(0.9, (tau - STOP_T - 1.6) * 0.09), pos, tgt);
      return { id: 'rockTreasure', fov: 50, k: 3, cut: true };
    }
    if (tau >= R.tDoor - 0.3) {
      // 보물 방 안 옆에서: 문이 부서지며 돌이 들어온다 → 멈추면 우승자가 뛰어내려 보물 상자로 가는 동안 카메라도 상자 앞으로(먼저 앞으로 · 그다음 옆으로)
      const T = K.temple;
      local(T, K.room.roomW / 2 - 3, 0.8 * r + 3, 14, _v1);
      this.frontView(g, K, -0.45, _v2, _v3);
      const uz = smooth((tau - STOP_T) / 1.0);
      const ux = smooth((tau - STOP_T - 0.4) / 1.2);
      const ax = (v) => (v.x - T.x) * T.rx + (v.z - T.z) * T.rz;
      const az = (v) => (v.x - T.x) * T.dx + (v.z - T.z) * T.dz;
      local(T, lerp(ax(_v1), ax(_v2), ux), lerp(_v1.y, _v2.y, uz), lerp(az(_v1), az(_v2), uz), pos);
      tgt.set(lerp(st.x, _v3.x, uz), lerp(st.y - 0.4 * rho, _v3.y, uz), lerp(st.z, _v3.z, uz));
      return { id: 'rockRoom', fov: 56, k: 6, cut: true };
    }
    const tc = tAt(CREST);
    if (tau >= Math.max(R.tDoor - 3.0, tc + 0.6)) {
      pos.copy(K.cams.temple);
      const d = local(K.temple, 0, 0, 0, _v1);
      const kd = g.W < g.H ? 0.25 : 0.6; // 세로 화면(폰)은 돌 쪽을 더 본다
      tgt.set(lerp(st.x, d.x, kd), lerp(st.y, 0.9 * r + 2, kd), lerp(st.z, d.z, kd));
      return { id: 'rockTemple', fov: 54, k: 5, cut: true };
    }
    // 위기의 한 명 클로즈업: 그 사람이 떨어질 자리 바깥에서
    for (let i = 0; i < R.closeups.length; i++) {
      const x = R.closeups[i];
      if (tau < x.t0 || tau >= x.t1) continue;
      if (x.kind === 'hold') {
        const d = Math.max(rho + 9, 2.2 * rho);
        pos.set(st.x + F.rx * x.side * d + F.dx * 0.4 * rho, WATER_Y + 0.5 * rho + 1, st.z + F.rz * x.side * d + F.dz * 0.4 * rho);
        tgt.set((x.c.x + st.x + F.rx * x.side * 0.7 * rho) / 2, (x.c.y + MID + st.y) / 2, (x.c.z + st.z + F.rz * x.side * 0.7 * rho) / 2);
        return { id: `rockClose${i}`, fov: 50, k: 8, cut: true };
      }
      if (x.cam) pos.copy(x.cam);
      else {
        // 그 사람 쪽 돌 뒤 위에서 따라가다 떨어지는 순간 멈춘다(돌은 앞으로 굴러가고 떨어진 사람을 지켜본다)
        const s2 = sAt(Math.min(tau, x.tf + 0.15));
        const st2 = this.state(K, s2, _stQ);
        const F2 = st2.f;
        pos.set(st2.x - F2.dx * 1.6 * rho + F2.rx * x.side * 1.1 * rho, st2.y + 1.1 * rho + 2, st2.z - F2.dz * 1.6 * rho + F2.rz * x.side * 1.1 * rho);
        pos.y = Math.max(pos.y, gyAt(s2 - 1.6 * rho) + 2);
      }
      tgt.set(x.c.x, x.c.y + MID, x.c.z);
      return { id: `rockClose${i}`, fov: 48, k: 9, cut: true };
    }
    // 심술쟁이 등장
    if (R.villain?.shot && tau >= R.villain.shot[0] && tau < R.villain.shot[1]) {
      pos.copy(K.cams.villain);
      tgt.set(K.vSpot.x, K.vSpot.y + 1.8, K.vSpot.z);
      return { id: 'rockVillain', fov: 50, k: 6, cut: true };
    }
    // 바위벽에 쾅 — 벽 너머 위에서: 다가오는 돌 → 쾅 → 튕겨 나가는 돌
    for (let i = 0; i < K.walls.length; i++) {
      const w = K.walls[i];
      if (tau < w.t - 1.2 || tau >= w.t + 0.8) continue;
      pos.copy(w.cam);
      tgt.set(st.x, st.y, st.z);
      return { id: `rockWall${i}`, fov: 56, k: 7, cut: true };
    }
    // 신전 앞 언덕 꼭대기: 내리막 쪽 아래에서 올려다보기(돌이 꼭대기에 아슬아슬 올라섰다가 곤두박질)
    if (tau >= tc - 1.8 && tau < tc + 0.6) {
      onPath(CREST + 3 * rho, 0.9 * rho, 0, pos);
      pos.y = gyAt(CREST + 3 * rho) + 0.6 * rho;
      tgt.set(st.x, st.y + 0.3 * rho, st.z);
      return { id: 'rockCrest', fov: 54, k: 6, cut: true };
    }
    // 장애물 구간
    const PRE = [0.6, 0.8, 0.5, 0.5, 0.5, 1.4, 0.4];
    const POST = [0.4, 0.3, 0.3, 0.6, 0.3, 0.5, 0.3];
    const z = ZT.findIndex(([a, b], i) => tau >= a - PRE[i] && tau < b + POST[i]);
    if (z >= 0) {
      const [tA, tB] = ZT[z];
      const u = (tau - tA) / (tB - tA);
      const front = (id) => {
        rel(3.2 * rho, 0.6 * rho, 0.8 * rho + 3);
        look();
        return { id: `rockFront${id}`, fov: 54, k: 6, cut: true };
      };
      const frontLow = (id) => {
        rel(3.8 * rho, 0.5 * rho, 0.5 * rho + 2);
        look();
        return { id: `rockFront${id}`, fov: 54, k: 6, cut: true };
      };
      const crane = (id) => {
        rel(-1.2 * rho, 0, 2.4 * rho + 8);
        look(rho);
        return { id: `rockCrane${id}`, fov: 54, k: 5, cut: true };
      };
      const fixed = (p, id) => {
        pos.copy(p);
        look();
        return { id, fov: 54, k: 6, cut: true };
      };
      if (z === 0) {
        if (u < 0.45) return front('0');
        rel(-2.8 * rho, 0, 0.4 * rho + 2);
        look(rho);
        return { id: 'rockChaseLow0', fov: 54, k: 6, cut: true };
      }
      if (z === 1) return u < 0.55 ? fixed(K.cams.bridge, 'rockBridge') : crane('1');
      if (z === 2) return u < 0.5 ? front('2') : crane('2');
      if (z === 3) return tau < tAt(JUMPS[0].land) + 0.4 ? fixed(K.cams.jump1, 'rockJump1') : fixed(K.cams.jump2, 'rockJump2');
      if (z === 4) return frontLow('4');
      if (z === 5) {
        if (tau < tA + 0.5) {
          pos.copy(K.cams.cave);
          onPath(ZN[5][0] + 4, 0, rho, tgt);
          tgt.lerp(_v1.set(st.x, st.y, st.z), smooth((tau - tA + 1.4) / 1.9));
          return { id: 'rockCave', fov: 54, k: 6, cut: true };
        }
        rel(-2.4 * rho, 0, 0.25 * rho);
        look(2 * rho, 0.2 * rho);
        return { id: 'rockCaveIn', fov: 58, k: 7, cut: true };
      }
      if (u < 0.6) {
        onPath(s + 0.4 * rho, -(rho + 11), 0.5 * rho + 2, pos);
        look();
        return { id: 'rockRiver', fov: 54, k: 6, cut: true };
      }
      return frontLow('6');
    }
    // 그 밖: 돌 뒤 위에서 따라가기(튕겨 꺾일 때 크게 휘돈다)
    rel(-3.2 * rho, Math.sin(tau * 0.35) * 0.3 * rho, rho + 4);
    look(2.2 * rho, 0.2 * rho);
    return { id: 'rockChase', fov: 52, k: 4 };
  },

  // 참가자 폰: 돌 뒤 가까이에서 따라간다(내 캐릭터 이름표 '나'는 돌 너머여도 늘 보인다) — 떨어지면 잠깐 내 캐릭터를 따라가다
  // (3초 뒤 방송 화면과 같은 카메라 — game3d meGone) · 끝까지 붙어 있었으면 뛰어내린 나를
  follow(g, pos, tgt) {
    const K = g.RK;
    const c = g.meId ? g.byId.get(g.meId) : null;
    const p = c?.plan;
    if (!K || !c || p?.kind !== 'rock' || !c.vis || g.rv?.still) return null;
    const tau = g.tau;
    if (!p.k && p.hop && tau >= p.hop.t) {
      const T = K.temple;
      pos.set(c.x - T.dx * 7 + T.rx * 2.5, 3.6, c.z - T.dz * 7 + T.rz * 2.5);
      tgt.set(c.x, 1.2, c.z);
      return { id: 'follow', fov: 56, k: 4.5 };
    }
    if (p.k && tau >= p.tf) {
      const f = frame(sAt(p.tf), _ff);
      pos.set(c.x - f.dx * 6, Math.max(2, c.y + 5), c.z - f.dz * 6);
      tgt.set(c.x, Math.max(0.3, c.y), c.z);
      return { id: 'follow', fov: 56, k: 4 };
    }
    if (tau < T0 + 1.0) return null;
    const s = sAt(tau);
    const st = this.state(K, s, _stC);
    onPath(s - 2.2 * K.rho - 3, 0.4 * K.rho, 0, pos);
    pos.y = Math.max(st.y + K.rho + 3, gyAt(s - 2.2 * K.rho - 3) + 2);
    tgt.set(st.x + st.f.dx * K.rho, st.y, st.z + st.f.dz * K.rho);
    return { id: 'follow', fov: 58, k: 5 };
  },

  // 위쪽 현황판(남은 사람 · 시속 · 다음 장애물 / 조일 때는 우승 자리) · 큰 글씨 · 방금 떨어진 사람 이름 띠 · 우승자 발표 띠
  banner(g, t, W, H) {
    const R = g.rv;
    if (!R?.rock) return;
    const tau = g.tau;
    if (R.still) {
      g.band(t, `우승 ${fmt(R.winners)}명! 축하해요`, '#ffd23f');
      return;
    }
    this.hud(g, t, W, H);
    this.marker(g, t, W, H);
    // 큰 글씨: 장애물 이름은 현황판 바로 아래(돌과 사람을 가리지 않게) · 시속·위기·떨어짐은 아래쪽 · 나머지는 가운데
    const big = Math.min(W / 6, H / 4.2);
    const cy = g.topInset + (H - g.topInset) * 0.4;
    const low = g.topInset + (H - g.topInset) * 0.7;
    const top = g.topInset + (g.bandH || 0) + 8;
    for (const call of R.calls) FINAL.call(g, t, call, tau, W, H, big, call.hi ? top + big * call.size * 0.62 : call.mid ? low : cy);
    this.ticker(g, t, W, H);
  },

  // 위쪽 현황판: 남은 사람 · 시속 · 다음 장애물(조일 때는 우승 자리)
  hud(g, t, W, H) {
    const R = g.rv;
    const tau = g.tau;
    if (tau < T0 + 0.6 || tau >= R.tOpen + 1) return;
    const left = R.total - this.fallenBy(R, tau);
    const kmh = Math.round(vAt(tau) * 3.6);
    const next = ZT.findIndex(([a]) => a > tau);
    const tail = tau >= R.tDoor ? '보물 신전' : tau >= R.tTense ? `우승 ${fmt(R.winners)}자리` : next >= 0 ? `다음 ${next + 1}. ${ROCK.stops[next]}` : '곧 보물 신전';
    const text = `남은 ${fmt(left)}명 · 시속 ${kmh}km · ${tail}`;
    let size = clamp(Math.min(W / 30, H / 22), 13, 30);
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    let tw = t.measureText(text).width;
    if (tw + size * 1.6 > W - 24) {
      size = Math.max(11, (size * (W - 24)) / (tw + size * 1.6));
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      tw = t.measureText(text).width;
    }
    const bw = tw + size * 1.6;
    const bh = size * 1.7;
    const y = g.topInset + 6 + bh / 2;
    g.bandH = bh + 10;
    t.fillStyle = tau >= R.tTense ? 'rgba(90, 16, 30, 0.85)' : 'rgba(30, 22, 48, 0.8)';
    t.beginPath();
    t.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 8);
    t.fill();
    g.bigText(t, text, W / 2, y + 1, size, kmh >= 50 ? '#ffd23f' : '#ffffff');
  },

  // 클로즈업 중인 사람 머리 위 화살표와 이름(1,000명 속에서도 누군지 보이게) — 떨어지기 전 노랑 · 떨어진 뒤 빨강 · 방송 화면 클로즈업 때만
  marker(g, t, W, H) {
    const c = g.rv.closeNow;
    if (!c || !c.vis || !/^rockClose/.test(g.shotId ?? '')) return;
    const sp = g.toScreen(c.x, c.y + (MID + 1.9) * (c.s || 1), c.z);
    if (!sp) return;
    const out = c.plan.k && g.tau >= c.plan.tf;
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

  // 방금 떨어진 사람 이름 띠(아래): 2.6초 안에 떨어진 사람 — 이름 다섯까지 + '외 N명' · 그 장애물
  ticker(g, t, W, H) {
    const R = g.rv;
    const tau = g.tau;
    const n1 = this.fallenBy(R, tau);
    const n0 = this.fallenBy(R, tau - 2.6);
    if (n1 <= n0) return;
    const recent = R.fallers.slice(n0, n1);
    const last = recent[recent.length - 1];
    const names = [];
    for (let i = recent.length - 1; i >= 0 && names.length < 5; i--) if (recent[i].name) names.push(short(recent[i].name, 7));
    const extra = recent.length - names.length;
    const head = `${ROCK.stops[last.plan.k - 1]}에서 ↓`;
    const text = `${head} ${names.join(' · ')}${extra > 0 ? ` 외 ${fmt(extra)}명` : ''}`;
    let size = clamp(Math.min(W / 36, H / 26), 12, 24);
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    let tw = t.measureText(text).width;
    if (tw + size * 1.6 > W - 24) {
      size = Math.max(10, (size * (W - 24)) / (tw + size * 1.6));
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      tw = t.measureText(text).width;
    }
    const bw = tw + size * 1.6;
    const bh = size * 1.7;
    const y = H - 10 - bh / 2;
    const age = tau - last.plan.tf;
    t.globalAlpha = age > 2.2 ? Math.max(0, (2.6 - age) / 0.4) : 1;
    t.fillStyle = 'rgba(60, 12, 20, 0.82)';
    t.beginPath();
    t.roundRect(W / 2 - bw / 2, y - bh / 2, bw, bh, 8);
    t.fill();
    t.globalAlpha = 1;
    g.bigText(t, text, W / 2, y + 1, size, '#ffe1e1', age > 2.2 ? Math.max(0, (2.6 - age) / 0.4) : 1);
  },
};

// 나무 휘청 계산에 쓰는 장면 시각(우승자 발표 장면은 멈춘 때)
const R_TAU = (g) => (g.rv?.still ? STOP_T + 30 : g.tau);
