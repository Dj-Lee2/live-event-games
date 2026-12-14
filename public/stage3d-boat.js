// 3단계 구명보트 — 3D 레이스 스테이지(game3d.js 가 부른다). (2026-10-17 사장님)
// 사장님: "사람들이 달려가서 구명보트를 타고 멀리 보이는 공주에게 날아간다. 가는 중에 구명보트가 바닥으로 빠진다."
//   + "배가 바다에 풍덩하는 것도 역동적으로" + "로아 앞에 도착하는 건 처음에 정해 놓은 수의 사람만 — 지금은 살아남은 사람 전부가 도착한다".
// 선착장 물 위에 번호를 단 하늘 나는 구명보트(머리 위 프로펠러)가 칸마다 떠 있다. 15초 안에 고른 번호 배로 달려가 폴짝 올라탄다.
// 결과 장면(사장님 "결과 이펙트를 20초 정도로 길게 — 내 캐릭터가 살았는지 죽었는지 확인할 수 있게"):
//   프로펠러가 돌며 배가 떠오른다(정원 초과 배는 낮게 비틀대며 경고등) → 떠 있는 배 명단 훑기
//   → 혼자 탄 배들이 바다 건너 로아 섬 해변으로 날고, 정원 초과 배는 따라가다 하나씩 뒤집혀 풍덩(배마다 다른 카메라 · 튕겨 나간 사람 따라가기)
//   → 해변에 내려앉아 배에서 뛰어내리자마자 로아에게 달린다(g3d-finale.js — 사장님 "구명보트에서 살아남은 사람은 환호를 할 게 아니라
//     같이 달리기 게임에 참가하는 거야" + "로아 섬에 도착하자마자 달리는 시스템이야, 각각의 판이 아니라" — 출발선에 다시 줄 서기·3·2·1 없음)
//     해변에서 길 입구로 우르르 모여 아이템으로 서로 방해하며 긴 길을 달려 정해진 수만 로아 앞에(누가 닿는지는 서버가 무작위로 정했다)
//     · (통과한 사람이 적은 판) 달리기가 시작되자마자 수호천사가 되살린 사람을 출발선 앞 길 위에 내려 주고, 그 사람들은 뒤따라 달린다
//     · (너무 많이 살아남은 판) 달리는 도중 심술쟁이가 길가 자리(망루·아치·구름)에 나타나 '반려' 도장으로 몇 명을 쾅(g3d-stamp.js)
//     → 마감! 쇠창살 쾅(늦은 사람은 부딪혀 벌러덩) · (심술쟁이가 나온 판) 성문 옆에서 비웃던 심술쟁이는 로아 하트에 날아간다 → 결과 도장.
// 풍덩: 바다에 부딪는 순간 물기둥·물보라·두 겹 물결, 탄 사람들은 밖으로 튕겨 나가 하나씩 풍덩, 배는 한 번 출렁인 뒤 뱃머리부터 가라앉는다.
// 가장 늦게 낸 사람의 배도 그렇게 떨어진다. 시간 초과는 떠나는 배를 쫓아 뛰어들다 풍덩.
// '결과 공개!'·'로아에게 출발!' 같은 안내 글자와 느린 화면은 없다(2026-10-17 밤 사장님 "자연스럽게 넘어가게 · 슬로우모션도 하지 말고").
// 하늘 맵(맵 잇기 — 2026-10-18 사장님 "줄다리기판에서 하늘로 올라가는데 하늘에 배를 놓아 줘 — 그렇게 해야 바로 달려가서 배를 탈 수 있을 것 같아"):
//   2단계 동아줄에서 올라온 다음 층 발판 앞에 다리와 선착장이 있고, 구명보트는 구름 바다 위에 떠 있다(바다 → 구름 바다, 로아 섬도 구름 위).
//   정원 초과 배는 구름 바다로 풍덩 빠진다. 다음 층에서 곧바로 달려가 올라탄다(game3d.js buildWorld 의 link).
//   2단계 맵에도 이 무대를 미리 세워 둔다(game3d.js buildSkyPreview — 다음 층에 올라오면 다리 너머 구름 위에 구명보트가 보인다).
let skyMode = false; // 지금 맵이 하늘 맵인가(물보라·물결 색을 구름빛으로)
const CLOUD_C = new Color(0xf3efff);

import {
  Color,
  CylinderGeometry,
  Euler,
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
import { CW, GO, NumberTags, OUT_TAG, T, ZERO, box, clamp, ease, easeIn, fmt, lerp, merge, smooth, turn, unit } from './g3d-util.js';
import { GONJU_LOOK, GONJU_NAME, giftMesh } from './g3d-castle.js';
import { FINAL, RL as ROAD, xc } from './g3d-finale.js';

const _m = new Matrix4();
const _r = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, 'XYZ');
const _p = new Vector3();
const _s = new Vector3(1, 1, 1);
const _c = new Color();
const FOAM = new Color(0xffffff);
const SEA_C = new Color(0x3d9fe0);

const DECK = 0.2; // 물 위에 뜬 배 바닥(사람이 앉는 곳) 높이
const MAST_Z = -0.62; // 프로펠러 기둥(뱃머리 쪽)
const ROTOR_Y = 2.25; // 프로펠러 높이(배 기준)
const LAND = 0.03; // 로아 섬 해변에 내려앉은 배 바닥 높이(섬 땅 = 0)
const SEA_GAP = 22; // 선착장 끝 ~ 로아 섬 해변 끝 사이 바다(정원 초과 배가 여기서 떨어진다)
const G = 14; // 떨어지는 빠르기
const SEA = 0x3d9fe0;
const WATER = ['#4aa9e6', '#43a0dc'];
const BIG = 12; // 크게 튀기는 풍덩(물기둥·연기·사람 튕김 물보라)은 먼저 떨어지는 배 몇 척만 — 알갱이가 모자라지 않게

// 레이스가 끝난 뒤(R.end)의 결과 장면 시각(초)
const FIN = {
  LIFT: 0.35, // 프로펠러가 돌기 시작해 떠오를 때까지
  HOVER: 2.6, // 혼자 탄 배가 떠 있는 높이
  LOW: 1.4, // 정원 초과 배가 겨우 뜨는 높이
  ROLL: 1.6, // 떠 있는 배 명단 훑기
  ROLL_DUR: 3.4,
  NEXT: 5.0, // 명단 훑기 다음: 출발
  FLY: 6.0, // 출발 → 섬에 내려앉기
  SLOW: 8, // 정원 초과 배가 낮게 따라가는 빠르기(m/초) — 선착장을 벗어나 바다 위에서 떨어진다
  DROP0: 0.6, // 출발 → 첫 정원 초과 배가 떨어지기
  DROPS: 3.2, // 첫 → 마지막 떨어짐(배 수에 맞춰)
  HOP: 0.3, // 내린 뒤 배에서 뛰어내리기까지
  SINK: 2, // 물에 닿은 뒤 다 가라앉을 때까지
};

// 로아 섬 해변 한 줄에 내려앉는 배 수(섬 반 너비 X)
const beachCols = (X) => clamp(Math.floor((2 * X - 8) / 2.3), 4, 24);

const RK = { empty: 'empty', safe: 'solo', clash: 'over', late: 'late', void: 'void', sniped: 'sniped' };

// 심술쟁이가 해변 모퉁이에서 보는 방향(출발선 쪽 카메라를 보며 섬 안쪽으로 살짝)
const FACE = -0.6;

// 배 한 척: 주황 선체(바닥·옆벽·뒷벽·뾰족한 뱃머리) · 흰 테 · 기둥 · 두 날 프로펠러 · 경고등. 바닥 가운데 = 원점, 뱃머리 = −z
function boatGeos() {
  return {
    hull: merge([
      box(1.1, 0.22, 1.7, 0, 0, 0),
      box(0.12, 0.42, 1.8, -0.5, 0.17, 0),
      box(0.12, 0.42, 1.8, 0.5, 0.17, 0),
      box(1.1, 0.42, 0.12, 0, 0.17, 0.86),
      new CylinderGeometry(0.56, 0.56, 0.42, 4).rotateY(Math.PI / 4).scale(1, 1, 0.72).translate(0, 0.17, -0.86),
    ]),
    rim: merge([box(0.15, 0.08, 1.84, -0.5, 0.41, 0), box(0.15, 0.08, 1.84, 0.5, 0.41, 0), box(1.14, 0.08, 0.15, 0, 0.41, 0.86)]),
    mast: new CylinderGeometry(0.05, 0.06, ROTOR_Y - 0.25, 6).translate(0, (ROTOR_Y - 0.25) / 2 + 0.25, MAST_Z),
    rotor: merge([box(2.1, 0.03, 0.15, 0, 0, 0), box(0.15, 0.03, 2.1, 0, 0, 0), new CylinderGeometry(0.12, 0.12, 0.12, 8)]),
    ring: new RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2),
    alarm: new SphereGeometry(0.17, 8, 6).translate(0, ROTOR_Y + 0.2, MAST_Z),
  };
}

function kit(g) {
  if (!g._boat) {
    g._boat = {
      geo: boatGeos(),
      hull: new MeshLambertMaterial({ color: 0xff7a1a }),
      rim: new MeshLambertMaterial({ color: 0xffffff }),
      mast: new MeshLambertMaterial({ color: 0xa3abb5 }),
      rotor: new MeshLambertMaterial({ color: 0xe8edf2 }),
      ring: new MeshBasicMaterial({ color: 0xffffff }),
      alarm: new MeshBasicMaterial({ color: 0xff2a3d }),
    };
  }
  return g._boat;
}

// 같이 탄 사람 자리: 바닥에 넷(2×2)까지 앉고, 더 오면 그 위에 서서 쌓인다(사람 탑)
const SEATS = [
  [-0.24, 0.02],
  [0.24, 0.02],
  [-0.24, 0.48],
  [0.24, 0.48],
];
function seatOf(i, m) {
  if (m === 1) return { ox: 0, oz: 0.22, lv: 0 };
  const [ox, oz] = SEATS[i % 4];
  return { ox, oz, lv: Math.floor(i / 4) };
}
// 자리 높이(발밑): 0층은 앉아서 엉덩이가 바닥에, 1층부터는 아래 사람 머리 위에 선다
const seatY = (lv) => (lv === 0 ? DECK - 0.24 : DECK + 1.0 + (lv - 1) * 1.32);

// 물에 닿을 때 튕겨 나간 사람이 다시 물에 떨어지기까지(초)와 그 자리
function thrown(c, p, h) {
  const a = c.seed;
  const v = 2.2 + (c.i % 5) * 0.45;
  const up = 4 + (c.i % 3) * 0.8 + p.lv * 0.6;
  const y0 = 0.3 + p.lv * 0.9;
  const tl = (up + Math.sqrt(up * up + 2 * 12 * y0)) / 12; // y0 + up·t − 6t² = 0
  return { a, v, up, y0, tl, x: h.ix + p.ox + Math.cos(a) * v * tl, z: h.iz + p.oz + Math.sin(a) * v * tl };
}

// 배 한 척의 지금 모습(위치·기울기·프로펠러 각도·경고등). 한 장면 시각에 한 번만 계산한다.
function boat(g, h, tau, R) {
  if (h._t === tau) return h;
  h._t = tau;
  const k = h.k;
  const E = R ? R.end : Infinity;
  let sag = 0;
  const boards = R ? h.boards : null;
  if (boards) for (let i = 1; i < boards.length; i++) sag += 0.07 * smooth((tau - boards[i]) / 0.25);
  if (R && h.rk === 'sniped' && tau >= h.snipeAt) sag += 0.5 * smooth((tau - h.snipeAt) / 0.2); // 심술쟁이가 올라타면 쑥
  sag = Math.min(0.6, sag);
  let x = h.x;
  let z = h.z;
  let y = 0.035 * Math.sin(tau * 1.7 + k * 1.3) - sag;
  let pitch = 0;
  let roll = 0.03 * Math.sin(tau * 1.3 + k);
  let spin = 0;
  h.gone = false;
  h.alarm = false;
  const rise = (t0, alt) => alt * ease(clamp((tau - t0) / 1.2, 0, 1));
  if (R && tau >= E && h.rk !== 'empty') {
    const run = tau - E;
    if (h.rk === 'solo' || (h.rk === 'sniped' && tau < h.drop)) {
      spin = run * 30 * ease(run / 0.7);
      if (tau >= h.lift) {
        y += rise(h.lift, FIN.HOVER) + 0.12 * Math.sin(tau * 2.4 + k);
        roll = 0.05 * Math.sin(tau * 2 + k);
        if (h.rk === 'sniped' && tau >= h.snipeAt) {
          roll += 0.22 * Math.sin(tau * 11 + k); // 무거워 비틀
          pitch = 0.1 * Math.sin(tau * 9 + k);
          h.alarm = true;
        }
      }
      if (h.rk === 'solo' && tau >= h.depart) {
        const u = clamp((tau - h.depart) / (h.land - h.depart), 0, 1);
        x = lerp(h.x, h.lx ?? h.x, smooth(u));
        z = lerp(h.z, h.lz ?? h.z, smooth(u));
        y = lerp(FIN.HOVER, LAND, u) + h.alt * Math.sin(Math.PI * u) ** 0.6;
        pitch = -0.13 * Math.sin(Math.PI * u);
        roll = 0.05 * Math.sin(tau * 2 + k);
        if (u >= 1) {
          y = LAND;
          pitch = 0;
          roll = 0;
          spin = (h.land - E) * 30 + 15 * (1 - Math.exp(-(tau - h.land) * 2)); // 내린 뒤 천천히 멈춘다
        }
      }
    } else if (h.rk === 'void') {
      // 무효 판: 떠오르려다 너무 무거워 도로 내려앉는다
      const u = clamp((tau - h.lift) / 1.6, 0, 1);
      spin = Math.min(run, h.lift - E + 1.6) * 22;
      y += 0.8 * Math.sin(Math.PI * u) + (u > 0 && u < 1 ? 0.08 * Math.sin(tau * 13 + k) : 0);
      roll += u > 0 && u < 1 ? 0.15 * Math.sin(tau * 9 + k) : 0;
    } else {
      // 정원 초과 · 가장 늦게 낸 사람 · 저격당한 배(떨어진 뒤): 낮게 비틀대며(경고등) 따라가다 프로펠러가 멈추고 뒤집혀 떨어진다
      spin = Math.min(run, h.drop - E) * 18 + Math.sin(tau * 40) * 0.3;
      if (tau < h.drop) {
        if (tau >= h.lift) {
          y += rise(h.lift, FIN.LOW) + 0.15 * Math.sin(tau * 11 + k);
          roll = 0.22 * Math.sin(tau * 9 + k);
          pitch = 0.05 * Math.sin(tau * 7 + k);
          h.alarm = true;
          if (tau >= R.depart) z -= (tau - R.depart) * FIN.SLOW;
        }
      } else if (tau < h.splashAt) {
        const t = tau - h.drop;
        y = h.yD - 0.5 * G * t * t;
        z = h.zD - 2 * t;
        pitch = -Math.min(1.1, t * 2.4);
        roll = h.rollD + t * 1.8;
      } else {
        // 물에 닿았다: 쑥 잠겼다 한 번 출렁 떠오른 뒤 뱃머리부터 가라앉는다
        const t = tau - h.splashAt;
        x = h.ix;
        z = h.iz;
        const p0 = -Math.min(1.1, (h.splashAt - h.drop) * 2.4);
        if (t < 0.5) {
          y = -0.6 * Math.sin((Math.PI * t) / 0.5);
          pitch = lerp(p0, -0.25, ease(t / 0.5));
          roll = h.rollD * 0.5 + 0.25 * Math.sin(t * 20) * (1 - t / 0.5);
        } else if (t < 0.85) {
          y = 0.18 * Math.sin((Math.PI * (t - 0.5)) / 0.35);
          pitch = -0.25;
          roll = 0.15 * Math.sin(t * 9);
        } else {
          const u = clamp((t - 0.85) / (FIN.SINK - 0.85), 0, 1);
          y = -3 * easeIn(u);
          pitch = lerp(-0.25, -1.3, ease(u));
          roll = lerp(0, 0.5, u);
        }
        h.gone = t >= FIN.SINK;
      }
    }
  }
  h.bx = x;
  h.by = y;
  h.bz = z;
  h.pitch = pitch;
  h.roll = roll;
  h.spin = spin;
  return h;
}

// 배 묶음·경고등·물결 고리·연기·거품 그리기(대기 화면 idle 은 물 위에서 살랑)
function render(g, tau, idle) {
  const W = g.world;
  const P = g.BT;
  if (!P?.hull || !W.n) return;
  const R = idle ? null : g.rv;
  const blink = Math.floor(tau * 6) % 2 === 0;
  for (let k = 1; k <= W.n; k++) {
    const h = W.holes[k];
    if (idle) h._t = -1;
    boat(g, h, tau, R);
    const i = k - 1;
    if (h.gone) {
      for (const key of ['hull', 'rim', 'mast', 'rotor', 'alarm']) P[key].setMatrixAt(i, ZERO);
      P.tags.set(k, 0, 0, 0, false);
      continue;
    }
    _e.set(h.pitch, 0, h.roll, 'XYZ');
    _q.setFromEuler(_e);
    _p.set(h.bx, h.by, h.bz);
    _m.compose(_p, _q, _s);
    P.hull.setMatrixAt(i, _m);
    P.rim.setMatrixAt(i, _m);
    P.mast.setMatrixAt(i, _m);
    P.alarm.setMatrixAt(i, h.alarm && blink ? _m : ZERO);
    _r.makeRotationY(h.spin).setPosition(0, ROTOR_Y, MAST_Z);
    _r.premultiply(_m);
    P.rotor.setMatrixAt(i, _r);
    P.tags.set(k, h.bx, h.by + 0.52, h.bz + 0.98, h.by > -0.6);
  }
  // 물결 고리: 풍덩한 자리마다 두 겹이 퍼지며 흰빛이 바다색으로 옅어진다(시간 초과 사람은 작게 한 겹)
  let ri = 0;
  const ring = (x, z, t0, size) => {
    const t = tau - t0;
    if (t < 0 || t > 1.5 || ri >= P.ringCap) return;
    const r = 0.5 + size * ease(t / 1.5);
    _m.makeScale(r, 1, r).setPosition(x, 0.03, z);
    P.ring.setMatrixAt(ri, _m);
    _c.copy(FOAM).lerp(skyMode ? CLOUD_C : SEA_C, clamp(t / 1.5, 0, 1));
    P.ring.setColorAt(ri, _c);
    ri++;
  };
  if (R) {
    for (const h of R.falls) {
      if (tau < h.splashAt) continue;
      ring(h.ix, h.iz, h.splashAt, 4.6);
      ring(h.ix, h.iz, h.splashAt + 0.2, 3.2);
    }
    for (const c of R.timeouts) if (c.plan.splashAt != null) ring(c.plan.cx, c.plan.cz - 1.2, c.plan.splashAt, 1.8);
    // 떨어지는 배 연기(프로펠러에서), 가라앉는 배 거품 — 먼저 떨어지는 몇 척만
    R.falls.forEach((h, j) => {
      if (j >= BIG || tau < h.drop || h.gone) return;
      if (tau < h.splashAt) {
        if (Math.random() < 0.3) g.emit(h.bx + (Math.random() - 0.5) * 0.4, h.by + ROTOR_Y * 0.8, h.bz - 0.3, (Math.random() - 0.5) * 0.6, 1.2, 1.5, 0.12 + Math.random() * 0.1, Math.random() < 0.5 ? 0xe9edf1 : 0xd2d8de, 0.45, -0.15);
      } else if (tau > h.splashAt + 0.85 && Math.random() < 0.5) {
        g.emit(h.ix + (Math.random() - 0.5) * 1.2, 0.05, h.iz + (Math.random() - 0.5) * 1.2, 0, 1.4 + Math.random(), 0, 0.06 + Math.random() * 0.05, 0xffffff, 0.5, -0.2);
      }
    });
  }
  for (let i = ri; i < (P.ringUsed ?? 0); i++) P.ring.setMatrixAt(i, ZERO);
  P.ringUsed = ri;
  P.ring.instanceMatrix.needsUpdate = true;
  if (ri) P.ring.instanceColor.needsUpdate = true;
  for (const key of ['hull', 'rim', 'mast', 'rotor', 'alarm']) P[key].instanceMatrix.needsUpdate = true;
  P.tags.commit();
}

// 크게 풍덩: 가운데 물기둥 · 둘레로 퍼지는 물보라 · 물 위 거품
function bigSplash(g, x, z, k = 1) {
  const r = Math.random;
  const tint = skyMode ? 0xe6ddff : 0xbfe6ff; // 하늘 맵은 구름빛 물보라
  const tint2 = skyMode ? 0xd9ceff : 0x9fd8ff;
  for (let i = 0; i < 30 * k; i++) g.emit(x + (r() - 0.5) * 0.6, 0.2, z + (r() - 0.5) * 0.6, (r() - 0.5) * 2.2, 8 + r() * 6, (r() - 0.5) * 2.2, 0.14 + r() * 0.12, r() < 0.6 ? 0xffffff : tint, 1.3, 1);
  for (let i = 0; i < 18 * k; i++) {
    const a = (i / (18 * k)) * Math.PI * 2 + r() * 0.2;
    const v = 3.5 + r() * 2;
    g.emit(x + Math.cos(a) * 0.7, 0.15, z + Math.sin(a) * 0.7, Math.cos(a) * v, 3 + r() * 2.5, Math.sin(a) * v, 0.1 + r() * 0.07, r() < 0.5 ? 0xffffff : tint2, 0.95, 1);
  }
  for (let i = 0; i < 10 * k; i++) {
    const a = r() * Math.PI * 2;
    g.emit(x + Math.cos(a) * 1.2, 0.05, z + Math.sin(a) * 1.2, Math.cos(a) * 1.2, 0.8 + r(), Math.sin(a) * 1.2, 0.08, 0xffffff, 0.8, 0.5);
  }
}

// 작게 풍덩(사람 하나)
function smallSplash(g, x, z) {
  const r = Math.random;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.emit(x + Math.cos(a) * 0.3, 0.1, z + Math.sin(a) * 0.3, Math.cos(a) * 2, 2.5 + r() * 2, Math.sin(a) * 2, 0.08, r() < 0.5 ? 0xffffff : skyMode ? 0xd9ceff : 0x9fd8ff, 0.8, 0.9);
  }
}

// 떨어지기 시작한 자리·높이 → 물에 닿는 때·자리(장면마다 같은 값이 나오게 미리 정한다)
function planFall(h, R, yD, zD) {
  h.yD = yD;
  h.zD = zD;
  h.rollD = 0.22 * Math.sin(h.drop * 9 + h.k);
  h.splashAt = h.drop + Math.sqrt((2 * Math.max(0.2, h.yD)) / G);
  h.ix = h.x;
  h.iz = h.zD - 2 * (h.splashAt - h.drop);
  R.falls.push(h);
}

export const BOAT3D = {
  id: 'boat',
  fieldColor: WATER,
  harbor: true, // 들판 뒤는 바다(숲을 심지 않는다)

  // 칸마다: 물 위 배 자리 양옆으로 나무 잔교, 기둥
  paintCell(g, ctx, h, ppm, cx, cz) {
    const W = g.world;
    const plank = (x0, z0, w, d) => {
      ctx.fillStyle = '#c99a62';
      ctx.fillRect(x0, z0, w, d);
      ctx.strokeStyle = 'rgba(110, 70, 30, 0.45)';
      ctx.lineWidth = Math.max(1, 0.03 * ppm);
      for (let zz = z0 + 0.35 * ppm; zz < z0 + d; zz += 0.35 * ppm) {
        ctx.beginPath();
        ctx.moveTo(x0, zz);
        ctx.lineTo(x0 + w, zz);
        ctx.stroke();
      }
    };
    const hw = (CW / 2) * ppm;
    const hd = 1.3 * ppm;
    const pw = 0.5 * ppm;
    const inRow = h.r === W.rows - 1 ? W.n - h.r * W.cols : W.cols;
    plank(cx - hw - pw / 2, cz - hd, pw, 2 * hd);
    if (h.c === inRow - 1) plank(cx + hw - pw / 2, cz - hd, pw, 2 * hd);
    if (h.r === 0) {
      ctx.fillStyle = '#c99a62';
      ctx.fillRect(cx - hw - pw / 2, cz + hd - 0.25 * ppm, 2 * hw + pw, 0.5 * ppm);
    }
    ctx.fillStyle = '#6b4523';
    for (const [dx, dz] of [
      [-1, -1],
      [-1, 1],
    ]) {
      ctx.beginPath();
      ctx.arc(cx + dx * hw, cz + dz * (hd - 0.2 * ppm), 0.12 * ppm, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  // 들판 뒤 땅을 물로(바다로 이어진다)
  paintMore(g, ctx, Xp, Zp, X, z0) {
    const F = g.world;
    ctx.fillStyle = WATER[0];
    ctx.fillRect(Xp(-F.hw - 0.9), Zp(z0), (F.hw * 2 + 1.8) * (Xp(1) - Xp(0)), Zp(-F.hd + 0.3) - Zp(z0));
  },

  build(g) {
    const W = g.world;
    const K = kit(g);
    g.BT = g.BT ?? {};
    const P = g.BT;
    const n = W.n;
    const cap = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, n))));
    if (!P.hull || P.cap < n || !P.alarm) {
      for (const key of ['hull', 'rim', 'mast', 'rotor', 'ring', 'alarm']) g.drop(P[key]);
      P.hull = g.inst(K.geo.hull, K.hull, cap, false);
      P.rim = g.inst(K.geo.rim, K.rim, cap, false);
      P.mast = g.inst(K.geo.mast, K.mast, cap, false);
      P.rotor = g.inst(K.geo.rotor, K.rotor, cap, false);
      P.alarm = g.inst(K.geo.alarm, K.alarm, cap, false);
      P.ring = g.inst(K.geo.ring, K.ring, cap * 2);
      P.cap = cap;
      P.ringCap = cap * 2;
    }
    // 맵 잇기: 2단계에 미리 세우며 옮겨·숨겨 둔 배 묶음을 제자리로(미리 세울 때는 build 뒤에 scenery 로 다시 옮긴다)
    this.scenery(g, null);
    for (const key of ['hull', 'rim', 'mast', 'rotor', 'ring', 'alarm']) P[key].visible = true;
    for (const key of ['hull', 'rim', 'mast', 'rotor', 'ring', 'alarm']) {
      for (let i = 0; i < (key === 'ring' ? P.ringCap : P.cap); i++) P[key].setMatrixAt(i, ZERO);
      P[key].instanceMatrix.needsUpdate = true;
    }
    P.ringUsed = 0;
    P.tags = P.tags ?? new NumberTags();
    P.tags.ensure(g, n);
    P.tags.clear();
    P.tags.visible = true;
    // 바다(풀밭 대신) — 하늘 맵(맵 잇기 3단계)이면 구름 바다
    skyMode = !!W.sky;
    if (!P.sea) {
      P.sea = new Mesh(new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: SEA }));
      P.sea.position.y = -0.04;
      g.scene.add(P.sea);
    }
    P.sea.material.color.set(skyMode ? 0xf3efff : SEA);
    P.sea.visible = true;
    this.puffs(g, skyMode);
    if (!P.gift) {
      P.gift = giftMesh(); // 로아가 들고 있는 선물상자
      g.scene.add(P.gift);
    }
    P.gift.visible = true;
    g.grass.visible = false;
    // 바다 건너 로아 섬(우승 장면과 같은 섬, g3d-finale.js): 해변 → 출발선 → 로아에게 가는 긴 길 → 성문 → 로아 단 → 성.
    // 길 너비는 섬에 닿을 사람 어림(배 수의 40%)으로, 해변 깊이는 내려앉을 배 줄 수로 정한다.
    const expect = Math.max(4, Math.round(n * 0.4));
    const Wr = clamp(5 + expect * 0.18, 7, 13);
    const beach = clamp(Math.ceil(Math.max(4, n * 0.6) / beachCols(FINAL.halfWidth(Wr))) * 2.5 + 5.5, 12, 26);
    FINAL.world(g, Wr, clamp(Math.round(Wr / 1.9), 3, 6), { oz: -(W.hd + SEA_GAP + beach + ROAD / 2), sea: false, beach });
    for (let k = 1; k <= n; k++) Object.assign(W.holes[k], { rk: 'empty', boards: null, lift: Infinity, depart: Infinity, land: Infinity, drop: Infinity, splashAt: Infinity, snipeAt: Infinity, alt: 0, lx: null, lz: null, _t: -1 });
    render(g, 0, true);
  },

  hide(g) {
    const P = g.BT;
    if (!P) return;
    for (const key of ['hull', 'rim', 'mast', 'rotor', 'ring', 'alarm']) {
      if (!P[key]) continue;
      for (let i = 0; i < (key === 'ring' ? P.ringCap : P.cap); i++) P[key].setMatrixAt(i, ZERO);
      P[key].instanceMatrix.needsUpdate = true;
    }
    if (P.tags) P.tags.visible = false;
    if (P.sea) P.sea.visible = false;
    if (P.puffs) P.puffs.visible = false;
    if (P.gift) P.gift.visible = false;
    if (g.grass) g.grass.visible = true;
  },

  // 맵 잇기: 2단계 동아줄 맵에 미리 세운 3단계 하늘 맵(배·번호표·뭉게구름·로아 섬)을 다음 층 앞쪽 하늘로 옮긴다(link 가 없으면 제자리).
  // 미리 세운 모습에는 바다를 깔지 않는다(동아줄 맵의 구름 바다가 대신한다). 로아 선물상자는 3단계에서 로아와 함께 나온다.
  scenery(g, link) {
    const P = g.BT;
    if (!P) return;
    const dy = link?.dy ?? 0;
    const dz = link?.dz ?? 0;
    for (const key of ['hull', 'rim', 'mast', 'rotor', 'ring', 'alarm', 'puffs']) P[key]?.position.set(0, dy, dz);
    P.tags?.mesh?.position.set(0, dy, dz);
    g.FN?.grp.position.set(0, dy, dz);
    if (!link?.preview) return;
    if (P.sea) P.sea.visible = false;
    if (P.gift) P.gift.visible = false;
  },

  // 미리 세운 하늘 맵 보이기/숨기기(game3d.js skyPreShow — 2단계 다음 층 장면부터 보인다)
  show(g, on) {
    const P = g.BT;
    if (!P) return;
    for (const key of ['hull', 'rim', 'mast', 'rotor', 'alarm', 'puffs']) if (P[key]) P[key].visible = on;
    if (P.tags) P.tags.visible = on;
    if (g.FN) g.FN.grp.visible = on;
  },

  // 하늘 맵: 구름 바다 위 군데군데 뭉게구름(선착장·다리 양옆, 로아 섬 가는 하늘 길 양옆 — 가운데 길은 비운다)
  puffs(g, on) {
    const P = g.BT;
    if (!on) {
      if (P.puffs) P.puffs.visible = false;
      return;
    }
    const W = g.world;
    const list = [];
    let seed = (W.n * 7919 + 13) >>> 0;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const X = Math.max(W.hw, W.link?.prevHw != null ? W.link.prevHw + 2.6 : W.cwHalf) + 3; // 하늘 맵: 다음 층 발판 너비(미리 세운 모습과 같게)
    const zIsle = -(W.hd + SEA_GAP + 30);
    for (let i = 0; i < 110; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const x = side * (X + 1.5 + rnd() * 26);
      const z = lerp(zIsle - 20, W.zS + 10, rnd());
      list.push([x, z, 1.6 + rnd() * 3.2]);
    }
    for (let i = 0; i < 26; i++) list.push([(rnd() - 0.5) * 2 * (X + 4), lerp(-W.hd - 4, -W.hd - SEA_GAP + 2, rnd()) - rnd() * 6, 0.9 + rnd() * 1.4]);
    if (!P.puffs || P.puffCap < list.length) {
      if (P.puffs) g.drop(P.puffs);
      P.puffs = g.inst(new SphereGeometry(1, 10, 8), new MeshLambertMaterial({ color: 0xffffff, emissive: 0x9a9aa8 }), list.length, false);
      P.puffCap = list.length;
    }
    list.forEach(([x, z, s], i) => {
      _m.makeScale(s * 1.35, s * 0.42, s).setPosition(x, -0.25, z);
      P.puffs.setMatrixAt(i, _m);
    });
    for (let i = list.length; i < P.puffCap; i++) P.puffs.setMatrixAt(i, ZERO);
    P.puffs.instanceMatrix.needsUpdate = true;
    P.puffs.visible = true;
  },

  // 로아(섬 로아 단 위에서 선물상자를 두 손에 들고 서 있다)
  cast(g) {
    if (g.npcOf('gonju')) return;
    g.addNpc(GONJU_LOOK, GONJU_NAME, 1.8);
  },

  poseNpc(g, c, tau) {
    const P = g.BT;
    const R = g.mode === 'race' ? g.rv : null;
    if (R?.fin && tau >= R.firstLand) {
      // 로아에게 달리기: 손 흔들기 → 달려오면 폴짝폴짝 → 하트로 심술쟁이 날리기(선물은 우승 장면에서 준다)
      if (P?.gift) P.gift.visible = false;
      FINAL.gonjuPose(g, c, tau, R.fin);
      return;
    }
    const I = FINAL.spots(g);
    // 맵 잇기: 2단계에서 이어 온 장면은 카메라를 그대로 잡고 있는 동안 로아가 아직 없다(2단계에 미리 세운 섬에는 로아가 없었다) — 첫 장면이 바뀔 때 나온다
    c.vis = !!g.FN && !(R?.link && tau < R.link.hold);
    c.x = 0;
    c.z = I.zG;
    c.ry = 0;
    c.s = c.s0;
    c.ground = I.dais;
    g.standPose(c);
    // 두 손으로 선물상자를 앞에 들고 살랑살랑
    c.aL = -0.95 + 0.05 * Math.sin(tau * 3);
    c.aR = c.aL;
    c.sL = 0.42;
    c.sR = -0.42;
    c.y = I.dais + Math.abs(Math.sin(tau * 2.2)) * 0.06;
    if (P?.gift) {
      P.gift.visible = c.vis;
      P.gift.scale.setScalar(c.s * 0.95);
      P.gift.position.set(c.x, c.y + 0.42 * c.s, c.z + 0.45 * c.s);
      P.gift.rotation.y = 0;
    }
    g.gonjuSparkle(c, tau);
  },

  // 숫자 고르는 동안: 배가 물 위에서 살랑(멀리 로아 섬의 아이템 상자도 뱅글뱅글)
  idle(g, tau) {
    render(g, tau, true);
    FINAL.draw(g, tau, null);
  },

  // 배 옆 잔교에 도착해서 폴짝 올라탄다
  approach(g, c, h) {
    const side = c.x < h.x ? -1 : 1;
    return { end: [h.x + side * 0.92, h.z + 0.1], laneX: h.x + (side * CW) / 2, laneZ: h.z };
  },

  // 시간 초과한 사람이 서성일 곳: 잔교 위(배 사이)
  wanderTarget(g, rnd) {
    const W = g.world;
    const ci = Math.floor(rnd() * (W.cols + 1));
    return [(ci - W.cols / 2) * CW, W.hd - 2.6 * (0.5 + Math.floor(rnd() * Math.max(1, W.rows)))];
  },

  plan(g, R, rnd) {
    const W = g.world;
    const L = R.L;
    const E = R.end;
    const I = FINAL.spots(g);
    R.calls = [];
    R.falls = [];
    R.solos = [];
    R.firstLand = Infinity;
    R.depart = Infinity;
    R.fin = null;
    R.stamp = null;
    // 심술쟁이 저격(방장이 부른 판)은 로아 섬 해변에 내린 뒤 '반려' 도장으로(g3d-stamp.js) — 그 전까지 저격당할 사람은 생존자와 똑같이 날아간다
    R.vCalled = !!L.villain?.length;
    for (let k = 1; k <= W.n; k++) {
      if (W.holes[k].kind !== 'sniped') continue;
      W.holes[k].kind = 'safe';
      R.safeHoles++;
    }
    for (const c of R.runners) if (c.plan.kind === 'sniped') Object.assign(c.plan, { kind: 'safe', vic: true });
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      Object.assign(h, { rk: RK[h.kind] ?? 'empty', boards: null, lift: Infinity, depart: Infinity, land: Infinity, drop: Infinity, splashAt: Infinity, snipeAt: Infinity, alt: 0, lx: null, lz: null, _t: -1 });
    }
    const byHole = new Map();
    for (const c of R.runners) {
      const list = byHole.get(c.pick) ?? [];
      list.push(c);
      byHole.set(c.pick, list);
    }
    for (const [k, list] of byHole) {
      const h = W.holes[k];
      list.sort((a, b) => a.plan.A - b.plan.A);
      h.boards = list.map((c) => c.plan.A + T.DIVE);
      h.riders = list;
      list.forEach((c, i) => Object.assign(c.plan, seatOf(i, list.length), { gi: i, ryArrive: Math.atan2(c.plan.px[16] - c.plan.px[15], c.plan.pz[16] - c.plan.pz[15]) }));
    }
    if (L.idle) {
      R.tEnd = GO + 1.4;
      return;
    }
    // 프로펠러가 돌며 떠오른다(혼자 탄 배는 높이, 정원 초과 배는 낮게 비틀대며)
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      if (h.rk === 'empty') continue;
      h.lift = E + FIN.LIFT + h.ripple * 0.25 + (h.rk === 'solo' || h.rk === 'sniped' ? 0 : 0.15);
      if (h.rk === 'solo') {
        h.alt = 6 + 2 * unit(k * 7 + 3);
        R.solos.push(h);
      }
    }
    const t = E + FIN.NEXT;
    // 로아에게 출발! — 혼자 탄 배는 바다 건너 섬으로, 정원 초과 배는 따라가다 하나씩 떨어진다(무효 판은 아무도 못 뜬다)
    if (!L.voided) {
      R.depart = t;
    }
    for (const h of R.solos) {
      h.depart = t + 0.2 + h.ripple * 0.3;
      h.land = h.depart + FIN.FLY;
      R.firstLand = Math.min(R.firstLand, h.land);
    }
    // 로아 섬 해변에 내려앉을 자리: 출발선 뒤 모래밭에 줄지어 — 선착장 앞쪽 배가 출발선 가까이(날아가는 길이 엇갈리지 않게)
    if (R.solos.length) {
      const cols = Math.min(R.solos.length, beachCols(I.X));
      const rows = Math.ceil(R.solos.length / cols);
      const dz = rows > 1 ? Math.min(2.5, (I.beach - 5.5) / (rows - 1)) : 0;
      const list = [...R.solos].sort((a, b) => a.z - b.z || a.x - b.x);
      for (let r = 0; r < rows; r++) {
        const row = list.slice(r * cols, (r + 1) * cols).sort((a, b) => a.x - b.x);
        row.forEach((h, i) => Object.assign(h, { lx: (i - (row.length - 1) / 2) * 2.3, lz: I.zS + 3.2 + r * dz }));
      }
    }
    const over = [];
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      if (h.rk === 'over' || h.rk === 'late') over.push(h);
      else if (h.rk === 'void') h.lift = E + FIN.LIFT + 0.15 + h.ripple * 0.2;
    }
    // 선착장(빈 배들)을 벗어나 바다 위에 나온 차례로 떨어진다(뒷줄 배부터) — 너무 늦지 않게 출발 5.5초 안에,
    // 로아 섬 해변에 닿기 전 바다에서(latest)
    for (const h of over) h.outT = t + (h.z + W.hd + 4) / FIN.SLOW + 0.3 * unit(h.k * 5 + 1);
    over.sort((a, b) => a.outT - b.outT);
    const gap = over.length > 1 ? Math.min(0.45, FIN.DROPS / (over.length - 1)) : 0;
    const seaEnd = I.z1 + 2.5;
    over.forEach((h, i) => {
      const latest = t + (h.z - seaEnd) / FIN.SLOW - 0.55;
      h.drop = Math.min(t + 5.5, Math.max(h.outT, Math.min(latest, t + FIN.DROP0 + i * gap))) + (h.rk === 'late' ? 0.2 : 0);
      const m = h.boards?.length ?? 1;
      planFall(h, R, 0.035 * Math.sin(h.drop * 1.7 + h.k * 1.3) - Math.min(0.3, 0.07 * (m - 1)) + FIN.LOW + 0.15 * Math.sin(h.drop * 11 + h.k), h.z - (h.drop - t) * FIN.SLOW);
    });
    R.over = over;
    let lastFall = L.voided ? E : t;
    for (const h of R.falls) lastFall = Math.max(lastFall, h.splashAt + 0.8);
    for (const c of R.timeouts) {
      const [x, z] = g.wanderAt(c, E);
      const jump = (L.voided ? E + 0.6 : t + 0.3) + rnd() * 0.5;
      Object.assign(c.plan, { cx: x, cz: z, jump, splashAt: jump + 0.37 });
      lastFall = Math.max(lastFall, jump + 0.37);
    }
    R.falls.sort((a, b) => a.drop - b.drop);
    const firstOver = R.falls.find((h) => h.rk !== 'sniped');
    if (firstOver) R.flash.push([firstOver.splashAt, 0.3]);
    // 로아에게 달리기: 해변에 내린 사람(+ 수호천사가 되살린 사람)이 출발선에 줄을 서서 로아에게 달린다.
    // 혼자 탄 배가 하나도 없어도(미리 고른 마지막 단계가 모두 겹쳤을 때) 달리기 전 부활이 있으면 달린다 —
    // 배가 다 가라앉은 뒤 섬 출발선으로 장면을 옮겨(내려앉는 시각 대신) 수호천사가 되살린 사람만 달린다
    if (!R.solos.length && L.saviorRace && !L.voided) R.firstLand = lastFall + 1.3;
    if ((R.solos.length || L.saviorRace) && !L.voided) {
      this.planRace(g, R, I);
      R.tEnd = Math.max(R.fin.tEnd, lastFall + 0.8);
    } else {
      R.tEnd = L.voided ? Math.max(E + FIN.LIFT + 2.6, lastFall + 0.6) : Math.max(E + 2.6, lastFall + 1.2);
    }
    R.vScript = this.villain(g, R);
  },

  // 로아에게 달리기 짜기(2026-10-17 사장님 "구명보트에서 살아남은 사람은 환호를 할 게 아니라 같이 달리기 게임에 참가하는 거야"
  //   + 같은 날 밤 "로아 섬에 도착하자마자 달리는 시스템이야, 각각의 판이 아니라"):
  // 섬 해변에 내려앉은 배에서 폴짝 뛰어내리면 그 자리에서 곧바로 로아에게 달린다 — 해변에서 길 입구로 비스듬히 모여든다.
  // 누가 로아 앞에 닿는지는 서버가 무작위로 정했다(L.race · 큰 화면 명단 다섯째 칸 = 순위).
  planRace(g, R, I) {
    const L = R.L;
    const landed = [];
    for (const h of R.solos) {
      for (const c of h.riders ?? []) {
        const p = c.plan;
        p.hop = h.land + FIN.HOP + 0.3 * unit(c.i * 13 + 1);
        p.bx = h.lx + (unit(c.i * 7 + 5) < 0.5 ? -0.85 : 0.85);
        p.bz = h.lz + 0.55;
        landed.push(c);
      }
    }
    const savedIds = new Set((L.savior ?? []).map(([id]) => id));
    const revived = [...R.runners, ...R.timeouts, ...(R.ghosts ?? [])].filter((c) => savedIds.has(c.id) && !landed.includes(c));
    // 도착 순서: 큰 화면 명단의 순위(없으면 배에서 먼저 뛰어내린 순서) — '반려' 도장에 맞을 사람은 순위가 없어 늘 늦을 사람
    const rankOf = new Map();
    for (const row of g.data?.cast ?? []) if (row[4] != null) rankOf.set(row[0], row[4]);
    const all = [...landed, ...revived];
    const order = [...all].sort((a, b) => (rankOf.get(a.id) ?? 1e9) - (rankOf.get(b.id) ?? 1e9) || (a.plan.hop ?? 1e9) - (b.plan.hop ?? 1e9) || a.i - b.i);
    const nArrive = Math.min(all.length, Math.max(1, L.race?.arrive ?? all.length));
    const idx = new Map(order.map((c, i) => [c, i]));
    const Wr = g.FN.Wr;
    const half = Wr / 2;
    // 길에 들어설 줄: 내린 자리 왼쪽부터 차례로 길 너비에 나눈다(해변에서 모여들 때 길이 엇갈리지 않게)
    const byX = [...landed].sort((a, b) => a.plan.bx - b.plan.bx);
    const laneOf = new Map(byX.map((c, i) => [c, byX.length < 2 ? 0 : -half + 0.6 + ((Wr - 1.2) * i) / (byX.length - 1)]));
    const field = landed.map((c) => ({ c, win: idx.get(c) < nArrive, order: idx.get(c), s0: Math.min(-0.6, I.zS - c.plan.bz), lane: laneOf.get(c), bx: c.plan.bx, start: c.plan.hop + 0.5, vic: !!c.plan.vic }));
    // 되살아난 사람: 출발선 바로 앞 길 위(빛기둥 자리)에서 내려선 뒤 뒤따라 달린다
    const per = FINAL.perRow(g);
    revived.forEach((c, j) => {
      const row = Math.floor(j / per);
      const inRow = Math.min(per, revived.length - row * per);
      const lane = (j - row * per - (inRow - 1) / 2) * ((Wr - 1.2) / Math.max(1, per - 1));
      field.push({ c, win: idx.get(c) < nArrive, order: idx.get(c), s0: 2.5 + row * 1.2, lane, start: Infinity });
    });
    const Q = (R.fin = { calls: R.calls, shake: R.shake, flash: R.flash });
    const spots = FINAL.lineup(g, Q, field);
    const spotOf = new Map(field.map((f, i) => [f.c, spots[i]]));
    const go = landed.length ? Math.min(...landed.map((c) => c.plan.hop + 0.5)) : R.firstLand + 1;
    R.ready = go;
    // 통과한 사람이 적으면 수호천사: 달리기가 시작되자마자 내려와 되살린 사람을 출발선 앞 길 위에 빛기둥과 함께 내려 준다
    // (카메라는 길 옆에서 — 출발 아치에 가리지 않게)
    // 되살아나는 사람들(한꺼번에)을 길 옆에서 — 출발 아치에 가리지 않게. 많이 퍼져 있으면 조금 더 멀리·높이
    R.saviorCam = (v, side, spread = 1) => ({ p0: [side * (half + 5.5 + spread * 0.5), 2.6 + spread * 0.25, v.z + 2.2], p1: [side * (half + 4.2 + spread * 0.5), 2.2 + spread * 0.25, v.z + 1.6] });
    const done = g.planSavior(
      R,
      go + 0.2,
      (c) => {
        const [x, z] = spotOf.get(c) ?? [0, I.zS - 2.5];
        return [x, 0, z];
      },
      [0, 7, I.zS + 1],
    );
    for (const c of revived) c.fin.start = c.fin.from = c.plan.revive ? c.plan.revive.at + 1.2 : go + 0.5;
    FINAL.race(g, Q, { go, seed: (L.round | 0) * 131 + all.length, villain: R.vCalled, intro: false, duel: !!L.race?.duel });
    // 성문이 늦게 닫혀 한 명 더(서버 L.race.duel — 2026-10-18 사장님): 맨 뒤 우승자와 그 사람이 로아 앞에서 마주 본다(다음 판 가위바위보)
    const duel = (L.race?.duel ?? []).map(([id]) => Q.winners.find((c) => c.id === id));
    if (duel.length === 2 && duel.every(Boolean)) FINAL.duelPlan(g, Q, duel[0], duel[1]);
    // 스테이지가 따로 비추는 구간: 수호천사 부활 · '반려' 도장(그 동안은 달리기 돌림 장면을 넣지 않는다)
    Q.busy = [];
    if (R.revived?.length) Q.busy.push([go + 0.2, done]);
    // 심술쟁이(너무 많이 살아남은 판): 달리는 도중 길가 자리(망루·구름 — 판마다 다르다)에 나타나
    // '반려' 도장을 타고 달리는 사람 몇 명(서버가 고른 사람)을 쾅 — 맞은 사람은 그 자리에서 납작해졌다가 날아간다
    if (R.vCalled) {
      FINAL.perch(g, Q);
      const { spot, kind, side } = Q.vPerch;
      const [tx, ty, tz] = spot;
      const sw = ROAD * 0.5 - 12; // 달려오는 쪽 길
      const face = Math.atan2(xc(sw) - tx, I.zS - sw - tz);
      // 등장 카메라: 망루는 심술쟁이가 보는 쪽 조금 위에서(야자수에 가리지 않게) · 구름은 길 쪽에서
      const vs = -side;
      R.stampCam = () =>
        kind === 'tower'
          ? { p0: [tx - 1.6, ty + 2.2, tz + 7.8], mid: [tx - 1.3, ty + 1.9, tz + 6.8] }
          : { p0: [tx + 3.2 * vs, ty - 0.2, tz + 7.5], mid: [tx + 2.4 * vs, ty + 0.3, tz + 6.2] };
      // 쾅마다 카메라: 달려오는 사람들 앞(로아 쪽)에서 — 길가 야자수에 가리지 않게 길 가운데 쪽
      R.stampHitCam = (h, first) => ({
        p0: [h.x * 0.4, first ? 1.4 : 3.0, h.z - 7.5],
        p1: [h.x * 0.4, first ? 1.8 : 3.4, h.z - 6.5],
        q0: [h.x, first ? h.y + 12 : 2.4, h.z],
        q1: [h.x, 1.2, h.z],
      });
      const victims = Q.runners
        .filter((c) => c.fin.vic)
        .map((c) => ({
          c,
          at: (t) => {
            const [x, z] = FINAL.pos(c, t);
            return [x, 0, z];
          },
        }));
      const end = g.planStamp(R, go + 2.2, victims, spot, face, { gap: 1.0, point: 0.7 });
      Q.busy.push([go + 2.15, end + 0.1]);
    }
  },

  // 심술쟁이 대본 — 너무 많이 살아남은 판에만 나온다(2026-10-17 밤 사장님 "수호천사든 심술쟁이든 정해진 퍼센트의 참여자가 탈락하거나 남는다면 나오는거야"):
  //   로아 섬 해변 모퉁이에 등장 → '반려' 도장으로 해변의 생존자 몇 명을 쾅(g3d-stamp.js)
  //   → 로아에게 달리기 길가(망루·아치·구름)에서 바나나·뿅망치 → 성문 옆에서 비웃다 로아 하트에 날아간다(g3d-finale.js)
  villain(g, R) {
    if (!R.stamp || R.stamp.none) return null;
    const S = [...g.stampVillain(R)];
    if (R.fin?.vScript) S.push(...R.fin.vScript);
    return S;
  },

  pose(g, c, tau) {
    const p = c.plan;
    const W = g.world;
    const R = g.rv;
    if (p.kind === 'timeout') {
      c.x = p.cx ?? c.x;
      c.z = p.cz ?? c.z;
      if (p.jump == null || tau < p.jump) {
        // 떠나는 배를 보며 발 동동
        g.standPose(c);
        c.ry = Math.PI + Math.sin(tau * 3.1 + c.seed) * 0.9;
        c.sL = -0.55;
        c.sR = 0.55;
        if (tau > R.end + 0.2) c.y = Math.abs(Math.sin(tau * 9 + c.seed)) * 0.18;
        return;
      }
      // 기다려! — 뛰어들다 풍덩
      const t = tau - p.jump;
      c.ry = Math.PI;
      c.z = p.cz - 3.2 * t;
      c.y = 2.6 * t - 7 * t * t;
      g.flail(c, tau);
      c.rx = Math.min(1.2, t * 2);
      if (c.y < -1.6) c.vis = false;
      return;
    }
    const h = W.holes[c.pick];
    boat(g, h, tau, R);
    const sx = h.bx + p.ox;
    const sz = h.bz + p.oz;
    const sy = h.by + seatY(p.lv);
    if (tau < p.A + T.DIVE) {
      // 폴짝 올라탄다
      const u = (tau - p.A) / T.DIVE;
      const e = ease(u);
      c.x = lerp(p.px[16], sx, e);
      c.z = lerp(p.pz[16], sz, e);
      c.y = lerp(0, sy, e) + Math.sin(Math.PI * u) * (0.6 + 0.3 * p.lv);
      c.ry = turn(p.ryArrive, Math.PI, e);
      c.sL = -1.2 * Math.sin(Math.PI * u);
      c.sR = 1.2 * Math.sin(Math.PI * u);
      c.lL = -0.8 * Math.sin(Math.PI * u);
      c.lR = c.lL;
      return;
    }
    // 섬에 내린 생존자: 배에서 폴짝 뛰어내리면 곧바로 로아에게 달린다(그 뒤는 game3d.js 가 FINAL.pose 로)
    if (p.kind === 'safe' && tau >= h.land && p.hop != null) {
      c.ground = 0;
      if (tau < p.hop) {
        c.x = sx;
        c.z = sz;
        c.y = sy;
        c.ry = Math.PI;
        this.sit(c, tau, true);
        return;
      }
      const u = clamp((tau - p.hop) / 0.5, 0, 1);
      if (u < 1) {
        c.x = lerp(sx, p.bx, ease(u));
        c.z = lerp(sz, p.bz, ease(u));
        c.y = lerp(sy, 0, u) + Math.sin(Math.PI * u) * 0.9;
        c.ry = Math.PI;
        g.standPose(c);
        c.sL = -2;
        c.sR = 2;
        return;
      }
      // (달리기 계획이 없을 때만) 해변에 서서 환호
      c.x = p.bx;
      c.z = p.bz;
      c.ry = Math.sin(tau * 0.8 + c.seed) * 0.3;
      g.cheerPose(c, tau);
      c.y = Math.abs(Math.sin((tau - p.hop) * 6 + c.seed)) * 0.3;
      return;
    }
    // 물에 부딪는 순간: 밖으로 튕겨 나가 빙글빙글 날다가 하나씩 풍덩
    if (tau >= h.splashAt) {
      const f = thrown(c, p, h);
      const t = tau - h.splashAt;
      c.x = h.ix + p.ox + Math.cos(f.a) * f.v * t;
      c.z = h.iz + p.oz + Math.sin(f.a) * f.v * t;
      c.y = f.y0 + f.up * t - 6 * t * t;
      c.ry = f.a;
      c.rx = t * 7;
      c.rz = t * 4;
      g.flail(c, tau);
      if (c.y < -1.4) c.vis = false;
      return;
    }
    // 배에 탄 채(뜨기 전·떠 있는 중·나는 중·떨어지는 중·무효로 도로 내려앉음)
    c.x = sx;
    c.z = sz;
    c.y = sy;
    c.ry = Math.PI;
    c.rx = h.pitch;
    c.rz = h.roll;
    if (tau >= h.drop) {
      g.flail(c, tau); // 으아아 — 떨어진다
      return;
    }
    if (p.lv > 0) {
      // 위에 선 사람: 팔 벌려 균형
      g.standPose(c);
      c.sL = -1.3 + 0.25 * Math.sin(tau * 7 + c.seed);
      c.sR = 1.3 + 0.25 * Math.sin(tau * 7 + c.seed + 1);
      return;
    }
    this.sit(c, tau, h.rk === 'solo' && tau >= R.end);
    if (h.rk === 'void' && tau > h.lift + 1.6) {
      c.sL = -0.9; // 으쓱
      c.sR = 0.9;
    } else if (h.alarm) {
      c.sL = -2.2 + 0.4 * Math.sin(tau * 14 + c.seed); // 으아아 — 너무 무거워!
      c.sR = 2.2 - 0.4 * Math.sin(tau * 14 + c.seed);
    }
  },

  // 앉은 자세: 다리를 앞으로 뻗고 손은 무릎에(신나면 한 손 흔들기)
  sit(c, tau, wave) {
    c.lL = -1.45;
    c.lR = -1.45;
    c.aL = -0.4;
    c.aR = -0.4;
    c.sL = -0.15;
    c.sR = 0.15;
    if (wave) {
      c.aR = 0;
      c.sR = 2.5 + 0.3 * Math.sin(tau * 8 + c.seed);
    }
  },

  draw(g, tau) {
    render(g, tau, false);
    FINAL.draw(g, tau, g.rv?.fin ?? null);
  },

  events(g, R, at) {
    const W = g.world;
    const L = R.L;
    const E = R.end;
    for (const c of R.runners) {
      const p = c.plan;
      const h = W.holes[c.pick];
      at(p.A + T.DIVE * 0.85, () => {
        g.sfx('thud', 50);
        if (p.gi === 1 && g.near(h.x, h.z, 22)) {
          g.sfx('stuck', 150);
          g.fxText('정원 초과!', h.x, 2.8, h.z, '#ffd23f', 0.85, 1.1);
        } else if (p.gi === 0 && (h.rk === 'solo' || h.rk === 'sniped') && g.near(h.x, h.z, 12)) g.fxText('탔다!', h.x, 2.4, h.z, '#7dffa8', 0.65, 0.9);
      });
    }
    // 결과 공개: 호루라기 · 드럼롤 · 프로펠러
    at(E, () => g.sfx('whistle', 0));
    at(E + 0.15, () => g.sfx('suspense', 0));
    at(E + 0.1, () => g.sfx('rotor', 0));
    at(E + FIN.LIFT, () => g.sfx('launch', 0));
    at(E + 1.2, () => g.sfx('alarm', 0));
    if (R.depart < Infinity) {
      at(R.depart, () => {
        g.sfx('whistle', 0);
        g.sfx('rotor', 0);
      });
      at(R.depart + 0.25, () => g.sfx('launch', 0));
    }
    let shown = 0;
    R.falls.forEach((h, j) => {
      const big = j < BIG;
      at(h.drop, () => {
        g.sfx('sputter', 120);
        g.sfx('fall', 160);
        if (!big) return;
        g.fxText('펑!', h.bx, h.by + ROTOR_Y + 0.6, h.bz, '#9aa0a8', 0.7, 0.6);
        // 프로펠러가 멎으며 연기 한 덩이
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.emit(h.bx + Math.cos(a) * 0.3, h.by + ROTOR_Y, h.bz + MAST_Z + Math.sin(a) * 0.3, Math.cos(a) * 1.4, 0.6 + Math.random() * 0.6, Math.sin(a) * 1.4, 0.16 + Math.random() * 0.08, Math.random() < 0.5 ? 0xe9edf1 : 0xc9cfd6, 0.6, -0.1);
        }
      });
      at(h.splashAt, () => {
        g.sfx('plunge', 80);
        bigSplash(g, h.ix, h.iz, big ? 1 : 0.4);
        if (j === 0 || g.near(h.ix, h.iz, 18)) R.shake.push([h.splashAt, j === 0 ? 0.4 : 0.15]);
        if (j === 0 || h.rk === 'sniped' || (shown < 8 && g.near(h.ix, h.iz, 30))) {
          shown++;
          g.fxText('풍덩!', h.ix, 2.2, h.iz, '#ffffff', 1.15, 0.9);
        }
      });
      // 튕겨 나간 사람들이 하나씩 풍덩(먼저 떨어지는 몇 척만, 한 척에 넷까지)
      if (big) {
        for (const c of (h.riders ?? []).slice(0, 4)) {
          const f = thrown(c, c.plan, h);
          at(h.splashAt + f.tl, () => {
            smallSplash(g, f.x, f.z);
            g.sfx('splash', 90);
          });
        }
      }
      if (h.rk === 'late') at(h.drop - 0.9, () => g.fxText('가장 늦게 냈어요!', h.x, 4.2, h.z - 3, '#ffd23f', 1, 1.3));
    });
    for (const c of R.timeouts) {
      const p = c.plan;
      if (R.timeouts.length <= 6) at(p.jump - 0.7, () => g.fxText('시간 초과!', p.cx, 2.8, p.cz, '#ffd23f', 0.85, 1.1));
      at(p.splashAt, () => {
        g.sfx('splash', 90);
        smallSplash(g, p.cx, p.cz - 1.2);
      });
    }
    if (L.voided) at(E + FIN.LIFT + 1.7, () => g.sfx('boing', 0));
    if (R.firstLand < Infinity) {
      at(R.firstLand, () => g.sfx('chime', 0));
      at(R.firstLand + FIN.HOP + 0.2, () => g.sfx('cheer', 0));
      at(R.firstLand + 0.6, () => g.sfx('celebrate', 0));
    }
    // 로아에게 달리기: 섬에 내리면 로아가 부른다 → 곧바로 달리기 · 아이템 · 도착 · 마감 · 하트
    if (R.fin) {
      at(R.firstLand + 0.2, () => g.say(g.npcOf('gonju'), '여기까지 달려와요~♥', 1.8));
      FINAL.events(g, R.fin, at);
    }
  },

  // 카메라: 크게 비출 순간(먼저 탄 배에 다음 사람이 뛰어드는 순간 한두 곳)과 결과 장면.
  // 결과: 넓게 → 떠오를 때 앞에서 낮게 → 떠 있는 배 명단 훑기
  //   → 출발: 날아가는 배 떼를 뒤에서 → 첫 풍덩은 물 바로 위 낮은 곳에서 올려다보다 물기둥
  //   → 줄줄이 풍덩(물 위 낮게 · 위에서 · 튕겨 나간 사람 따라가기 · 바다 옆 훑기를 번갈아) → 배 떼 → 섬 해변에 내려앉을 때 바다 위 뒤에서
  //   → 곧바로 로아에게 달리기(달리는 동안 여러 각도 · (수호천사 부활 · 심술쟁이 '반려' 도장) · 결승 · 마감 · 하트 · 로아 둘레)
  shots(g, R) {
    const W = g.world;
    const E = R.end;
    const cand = [];
    for (const [k, list] of R.groups) {
      if (list.length < 2) continue;
      const t2 = list[1].plan.A;
      cand.push({ h: W.holes[k], k: list.length, from: t2 - 1.2, to: t2 + T.DIVE + 1.3, at: t2 + T.DIVE * 0.85 });
    }
    cand.sort((a, b) => a.from - b.from);
    const picks = [];
    const first = cand.find((c) => c.from >= GO + 2.2 && c.to <= E - 1) ?? cand.find((c) => c.from >= GO + 1.2 && c.to <= E - 0.6);
    if (first) {
      picks.push(first);
      const bigger = cand.filter((c) => c !== first && c.from >= first.to + 1.4 && c.to <= E - 0.6).sort((a, b) => b.k - a.k)[0];
      if (bigger) picks.push(bigger);
    }
    const focus = picks.map((pk) => {
      return { from: pk.from, to: pk.to, shot: { kind: 'focus', x: pk.h.x, z: pk.h.z, dx: 3, dy: 5.2, dz: 6.6, ty: 0.6 } };
    });
    const lastTo = picks.length ? picks[picks.length - 1].to : 0;
    const finaleAt = Math.max(clamp(R.lastIn + 0.3, GO + 6, E - 0.6), lastTo);
    const finale = [{ t: finaleAt, kind: 'end', yaw0: 0.2, sway: [0.15, 0.6] }];
    if (R.L.idle) return { focus, finaleAt, finale };
    finale.push({ t: E, kind: 'look', p0: [0, 1.1, W.hd + 6.5], p1: [0, 1.6, W.hd + 4.5], q0: [0, 2.2, W.hd - 4], q1: [0, 4.6, W.hd - 6], dur: FIN.ROLL, fov: 62 });
    finale.push(g.rollCall(E + FIN.ROLL, FIN.ROLL_DUR, { y: FIN.HOVER - 0.4, h: 2.4, back: 7.4, look: 1.0 }));
    // 날아가는 배 떼(혼자 탄 배들) 가운데를 뒤에서 따라간다. 배 떼가 없으면 떨어지는 배들 위에서.
    const fleet = R.solos.length ? R.solos : R.falls;
    const chase = (t) => ({
      t,
      kind: 'fn',
      k: 4,
      fn: (tau, pos, tgt) => {
        let x = 0;
        let y = 0;
        let z = 0;
        let n = 0;
        for (const h of fleet) {
          boat(g, h, tau, R);
          if (h.gone) continue;
          x += h.bx;
          y += h.by;
          z += h.bz;
          n++;
        }
        if (!n) return 56;
        x /= n;
        y /= n;
        z /= n;
        pos.set(x * 0.6, y + 7.5, z + 15 + W.hd * 0.4);
        tgt.set(x, y - 1.5, z - 10);
        return 56;
      },
    });
    let t = R.depart;
    const fall = R.over?.[0];
    const fallAt = fall ? Math.max(t + 0.3, fall.drop - 0.3) : Infinity;
    // 떠나자마자 첫 풍덩이면 배 떼 따라가기는 건너뛴다(0.4초짜리 번쩍 장면 막기)
    if (t < Infinity && fallAt - t >= 1) finale.push(chase(t));
    const overSea = fall && fall.iz + 7.5 < -W.hd - 1; // 카메라 자리까지 선착장(빈 배들) 밖인가
    const fs = fall && Math.abs(fall.ix) > 2 ? -Math.sign(fall.ix) : g.coin(); // 첫 풍덩은 들판 안쪽에서(가운데 배면 무작위)
    if (fall) {
      // 첫 풍덩: 물 바로 위 낮은 곳에서 떨어지는 배를 올려다보다가, 앞에서 물기둥이 솟는다
      finale.push({
        t: fallAt,
        kind: 'fn',
        k: 7,
        fn: (tau, pos, tgt) => {
          boat(g, fall, tau, R);
          pos.set(fall.ix + 4.2 * fs, overSea ? 1.4 : 5.5, fall.iz + 7.5);
          tgt.set(lerp(fall.ix, fall.bx, 0.6), Math.max(fall.by, 0) * 0.75 + 0.7, lerp(fall.iz, fall.bz, 0.6));
          return 58;
        },
      });
      t = fall.splashAt + 0.9;
      // 줄줄이 풍덩은 섬에 내려앉기 전까지만(로아 섬 해변에 내려앉는 모습을 놓치지 않게)
      // 2026-10-17 밤 사장님 "카메라를 다양하게 여러 참가자를 보여줘": 0.9초 넘게 떨어진 배마다 물 위 낮게 · 위에서 ·
      //   튕겨 나간 사람 따라가기 · 바다 옆으로 훑기를 번갈아(잇달아 같은 자리 안 씀) — 배마다 다른 사람, 이름 있는 사람 먼저
      const until = R.fin ? R.firstLand - 1.3 : Infinity;
      let prev = null;
      let last = t - 0.9;
      let lastEnd = t;
      const shown = new Set();
      for (const q of R.over.slice(1)) {
        const at = Math.max(t, q.drop - 0.25);
        if (at - last < 0.9 || at < lastEnd - 0.05) continue;
        if (at + 0.9 > until) break;
        last = at;
        lastEnd = at + 1.0;
        const pool = (q.riders ?? []).filter((c) => !shown.has(c));
        const named = pool.filter((c) => c.name);
        const vic = named.length ? g.pick(named) : pool[0];
        let kind = g.pick(['water', 'high', 'rider', 'pan'].filter((k) => k !== prev));
        if (kind === 'rider' && !vic) kind = 'water';
        prev = kind;
        if (vic) shown.add(vic);
        const qs = Math.abs(q.ix) > 2 ? -Math.sign(q.ix) : g.coin();
        if (kind === 'high') finale.push({ t: at, kind: 'look', p0: [q.ix + 5 * qs, 14, q.iz + 9], p1: [q.ix + 4 * qs, 12, q.iz + 7.5], q0: [q.ix, 3, q.iz], q1: [q.ix, 0, q.iz], dur: 1.0, fov: 54 });
        else if (kind === 'pan') {
          // 바다 옆에서 남은 풍덩들을 따라 훑기(여러 배·여러 사람이 한 화면에)
          const b = R.over[R.over.length - 1];
          const zc = (q.iz + b.iz) / 2;
          const dur = Math.min(until - at, Math.max(1, b.splashAt - at + 0.4));
          lastEnd = at + dur;
          finale.push({ t: at, kind: 'look', p0: [q.ix - 6, 3.2, zc + 13], p1: [b.ix + 6, 3.2, zc + 13], q0: [q.ix, 1, zc], q1: [b.ix, 1, zc], dur, fov: 58, k: 6 });
        } else if (kind === 'rider') {
          finale.push({
            t: at,
            kind: 'fn',
            k: 6,
            fn: (tau, pos, tgt) => {
              const y = Math.max(0, vic.y);
              pos.set(vic.x + 3.6 * qs, y + 2, vic.z + 6);
              tgt.set(vic.x, y + 0.5, vic.z);
              return 56;
            },
          });
        } else {
          finale.push({
            t: at,
            kind: 'fn',
            k: 7,
            fn: (tau, pos, tgt) => {
              boat(g, q, tau, R);
              pos.set(q.ix + 4.2 * qs, 1.6, q.iz + 7.5);
              tgt.set(lerp(q.ix, q.bx, 0.6), Math.max(q.by, 0) * 0.75 + 0.7, lerp(q.iz, q.bz, 0.6));
              return 58;
            },
          });
        }
      }
      t = Math.max(t, lastEnd);
    }
    if (R.fin) {
      const I = FINAL.spots(g);
      const land = Math.max(R.firstLand - 1.3, t);
      if (land - t >= 0.8) finale.push(chase(t));
      // 섬 해변에 내려앉을 때: 바다 위 뒤에서 해변과 출발선 → 곧바로 달리기(돌림 장면) — 도장·부활 동안은 그쪽 카메라
      finale.push({ t: land, kind: 'look', p0: [0, 16, I.z1 + 18], p1: [0, 11, I.z1 + 10], q0: [0, 2, I.zS + I.beach * 0.5], q1: [0, 1.5, I.zS + 2], dur: 1.6, fov: 54, k: 5 });
      R.fin.fillFrom = land + 1.6;
      finale.push(...g.stampShots(R));
      finale.push(...g.saviorShots(R));
      finale.push(...FINAL.shots(g, R.fin));
    } else {
      finale.push({ t: Math.max(E + FIN.LIFT + 2.4, t), kind: 'end', yaw0: -0.15, sway: [0.15, 0.5] });
      finale.push(...g.stampShots(R));
    }
    finale.sort((a, b) => a.t - b.t);
    return { focus, finaleAt, finale };
  },

  // 참가자 폰(내 캐릭터 따라가기): 이 사람이 실제로 떨어지는 순간 — 이름표는 그보다 먼저 빨간 ✗ 가 되기도 하니(결과가 나오면 바로) 어두운 화면은 이 때에 맞춘다
  //   (정원 초과 배가 바다에 풍덩 하는 때 · 시간 초과는 물에 빠지는 때)
  outAt(g, c) {
    const p = c.plan;
    if (p?.kind === 'timeout') return p.splashAt ?? null;
    const t = g.world.holes[c.pick]?.splashAt;
    return Number.isFinite(t) ? t : null;
  },

  tag(g, c, tau) {
    const p = c.plan;
    const W = g.world;
    const R = g.rv;
    const fade = (t) => (t < OUT_TAG && c.vis ? g.head(c, 'out', 1 - t / OUT_TAG) : null);
    if (p.kind === 'timeout') return p.jump == null || tau < p.splashAt ? g.head(c, 'ask') : fade(tau - p.splashAt);
    if (!c.vis) return null;
    const h = W.holes[c.pick];
    if (tau >= h.splashAt) return fade(tau - h.splashAt);
    if (p.kind === 'safe') return g.head(c, tau >= R.depart ? 'safe' : 'name');
    if (p.kind === 'sniped') return g.head(c, tau >= h.snipeAt ? 'out' : 'name');
    if ((h.rk === 'over' || h.rk === 'late') && tau >= R.end + FIN.LIFT) return g.head(c, 'out');
    return g.head(c, 'name');
  },

  hud(g, R, tau) {
    const W = g.world;
    if (R.fin && tau >= R.fin.go) return FINAL.hud(R.fin, tau);
    if (tau < R.end) {
      let run = 0;
      let solo = 0;
      let over = 0;
      for (const c of R.runners) {
        if (tau < c.plan.A + T.DIVE) run++;
        else if (W.holes[c.pick].boards.length === 1) solo++;
        else over++;
      }
      return `달리는 중 ${fmt(run)} · 혼자 탄 배 ${fmt(solo)} · 정원 초과 ${fmt(over)}`;
    }
    let fly = 0;
    let land = 0;
    let wet = 0;
    let stamped = 0;
    for (const c of R.runners) {
      const h = W.holes[c.pick];
      if (c.plan.stamp && tau >= c.plan.stamp.t && !(c.plan.revive && tau >= c.plan.revive.at)) stamped++;
      else if (tau >= h.splashAt) wet++;
      else if (tau >= h.land) land++;
      else if (tau >= h.lift) fly++;
    }
    for (const c of R.timeouts) if (tau >= c.plan.splashAt) wet++;
    return `떠 있음 ${fmt(fly)} · 섬 도착 ${fmt(land)} · 풍덩 ${fmt(wet)}${stamped ? ` · 반려 ${fmt(stamped)}` : ''}`;
  },

  // 결과 도장: 로아 앞 도착 · 마감(성문에 막힘) · 풍덩 · 저격 · 부활
  stamp(g, R) {
    const L = R.L;
    if (!R.fin) return g.stampText(R, '풍덩');
    const late = L.race?.late ?? R.fin.chals.length;
    let text = `로아 앞 도착 ${fmt(L.race?.arrive ?? R.fin.nW)}명`;
    if (L.race?.duel) text += ' · 마지막 자리 가위바위보';
    if (late) text += ` · 마감 ${fmt(late)}명`;
    const wet = Math.max(0, R.outN - late);
    if (wet) text += ` · 풍덩 ${fmt(wet)}명`;
    if (L.villain?.length) text += ` · 저격 ${fmt(L.villain.length)}`;
    if (L.savior?.length) text += ` · 부활 ${fmt(L.savior.length)}`;
    return text;
  },
};
