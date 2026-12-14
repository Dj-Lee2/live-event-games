// 2단계 운명의 동아줄 — 3D 레이스 스테이지(game3d.js 가 부른다). (2026-10-17 사장님)
// 칸마다 번호표를 단 동아줄이 위에서 내려와 있다. 15초 안에 고른 번호 줄로 달려가 폴짝 매달린다.
// 결과 장면(약 20초, 사장님 "결과 이펙트를 20초 정도로 길게 — 내 캐릭터가 살았는지 죽었는지 확인할 수 있게"):
//   모퉁이 지렛대가 저절로 당겨지면 줄이 일제히 올라간다(빈 줄 · 혼자 잡은 줄 · 여럿이 잡은 줄 모두 같이 — 2026-10-18 사장님
//     "처음에 빈 줄이 먼저 올라가고 나서 사람들이 매달린 줄이 올라가는데, 줄은 동시에 올라가다가 2명 이상 매달린 줄은 떨어지는 걸로")
//   → 매달린 사람 명단 훑기(줄은 천천히 계속 올라간다 · 이름표 · 여럿이 잡은 줄은 빨갛게 버틴다)
//   → 줄이 한 번 더 덜컥 당겨져 조금 더 빨리 올라가고 → 올라가는 도중에 첫 '투둑!'(떨어지는 사람을 따라간다)
//     → 왼쪽부터 줄줄이 투둑(줄마다 위 · 사람 따라가기 · 아래 · 훑기를 번갈아)
//   → 남은 줄(혼자 잡은 줄 · 빈 줄)이 그대로 슝 올라가 다음 층 → 바닥 구멍으로 쑥 올라와 만세
//   → (너무 많이 살아남은 판) 심술쟁이가 모퉁이에 등장해 다음 층 생존자 몇 명을 '반려' 도장으로 쾅(g3d-stamp.js)
//   → (통과한 사람이 적은 판) 수호천사가 내려와 몇 명을 되살린다
//   → 생존자는 다음 층(구름 위)에서 앞쪽을 보고 달릴 채비 → 곧바로 3단계 레이스가 이 자리에서 이어진다(맵 잇기 — game3d.js:
//     다음 층 발판 앞에 다리와 구름 바다 위 선착장, 하늘에 떠 있는 구명보트로 달려가 올라탄다. 선착장·구명보트·로아 섬은 2단계 맵에
//     미리 세워 두어 다음 층에 올라오면 다리 너머로 보인다 — 생존자들 뒤에서 그쪽을 바라보는 카메라 그대로 3단계가 이어진다).
//   2026-10-18 사장님 "다음 스테이지로 넘어갈 때 폭죽 효과 없애 줘" · "줄다리기판에서 하늘로 올라가는데 하늘에 배를 놓아 줘 — 그렇게 해야 바로 달려가서
//   배를 탈 수 있을 것 같아" · "맵을 이어서" — 불꽃놀이·꽃가루·다음 층 명단 훑기·결과 도장을 뺐다. 다음 층에 올라오면 둘레는 구름 바다다.
// 여럿이 잡은 줄은 무게를 못 이겨 끊어지며 발밑 바닥 문이 열려 아래로 떨어진다. 가장 늦게 낸 사람의 줄은 혼자여도 끊어진다(썩은 줄).
// 시간 초과는 서 있던 바닥이 열린다.
// '결과 공개!'·'한 번 더!'·'남은 줄은…?' 같은 안내 글자와 느린 화면은 없다(2026-10-17 밤 사장님 "자연스럽게 넘어가게 · 슬로우모션도 하지 말고").

import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
} from './vendor/three.min.js';
import { CW, GO, NumberTags, OUT_TAG, T, ZERO, back, clamp, ease, easeIn, fmt, lerp, smooth, turn } from './g3d-util.js';
import { line, mood } from './g3d-villain.js';
import { dropGroup } from './g3d-castle.js';

const _m = new Matrix4();
const _r = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const _a = new Vector3();
const _c = new Color();
const STRAIN = new Color(0xd0452c);
const UPV = new Vector3(0, 1, 0);

const KNOT = 2.8; // 아무도 안 잡은 줄의 매듭 높이
const TAIL = 0.9; // 매듭 아래로 늘어진 줄 끝
const HAND = 0.81; // 발밑에서 줄 잡은 손까지
const REACH = 0.27; // 몸 가운데에서 손까지(앞으로)
const KD = TAIL + HAND; // 매듭에서 매달린 사람 발까지
const RL = 15; // 매듭 위로 그리는 줄 길이(위로 갈수록 하늘에 묻힌다)
export const UP = 30; // 다음 층 높이
const TRAP = 0.8; // 바닥 문 반 폭
const G = 16; // 떨어지는 빠르기
const SNAP_Y = 2; // 매듭 위 이만큼에서 끊어진다
const VHANG = 3.3; // 심술쟁이가 줄을 잡은 손에서 발까지(1.9배 크기)

// 레이스가 끝난 뒤(R.end)의 결과 장면 시각(초)
const FIN = {
  PULL: 0.9, // 레이스 끝 → 모퉁이 지렛대가 당겨져 줄이 올라가기 시작
  ROLL: 1.5, // 매달린 사람 명단 훑기(그 전에는 줄이 당겨 올라가는 모습)
  ROLL_DUR: 3.5,
  NEXT: 5.0, // 한 번 더 당기기
  TENSE: 1.4, // 한 번 더 당기기 → 첫 투둑
  CHAIN: 2.6, // 첫 투둑 → 마지막 투둑(끊어지는 줄 수에 맞춰)
  HOLD: 0.14, // 끊어진 뒤 공중에서 멈칫
  WAIT: 1.3, // 마지막으로 떨어진 뒤 → 슝
  UPPER: 1.0, // 슝 → 다음 층으로 화면 바꾸기
  SPREAD: 0.9, // 다음 층에 차례로 올라오기
  CHEER: 1.55, // 다음 층 바닥 구멍 → 쑥 올라와 만세까지
  TURN: 0.9, // 달릴 채비 → 장면 끝(곧바로 3단계가 이어진다)
};

// 줄이 다 같이 올라가는 높이(지렛대가 당겨진 R.pullAt 부터, 빈 줄 · 혼자 잡은 줄 · 여럿이 잡은 줄 모두 같다):
// 처음에 쑥 1.8m → 명단을 훑는 동안 천천히(초당 0.15m) → 한 번 더 당기면(R.tenseAt) 덜컥 0.6m + 조금 더 빨리(초당 0.7m)
//   → 그동안 여럿이 잡은 줄이 끊어져 떨어지고, 남은 줄은 슝(zipAt)까지 이 빠르기로 계속 올라간다.
const LIFT = { YANK: 1.8, YANK_DUR: 1.3, CREEP: 0.15, JERK: 0.6, CLIMB: 0.55 };
function lift(R, tau) {
  const t = tau - R.pullAt;
  if (!(t > 0)) return 0;
  let y = LIFT.YANK * ease(t / LIFT.YANK_DUR) + LIFT.CREEP * t;
  const s = tau - R.tenseAt;
  if (s > 0) y += LIFT.JERK * back(s / 0.35) + LIFT.CLIMB * (s < 0.5 ? s * s : s - 0.25);
  return y;
}

const COLR = { rope: 0xd2a868, strain: 0xd0452c, knot: 0x9c7442, wood: 0xa0703d, pit: 0x120b08 };
const RK = { empty: 'empty', safe: 'solo', clash: 'shared', late: 'late', void: 'void', sniped: 'sniped' };

// 모퉁이 자리: 들판 앞 모래길 오른쪽 또는 왼쪽(숲에 가리지 않게) — 지렛대가 서고, 너무 많이 살아남은 판에는 심술쟁이가 여기 등장한다
const home = (W, side = 1) => [side * (W.hw * 0.6 + 1.5), 0, W.hd + 3.2]; // side: 판마다 무작위(+1 오른쪽 · −1 왼쪽)
const FACE = -0.6;

// 두 점을 잇는 줄(밑동 = 원점, 위 = +y 인 원기둥을 늘려 세운다)
function seg(mesh, i, x0, y0, z0, x1, y1, z1, r) {
  _a.set(x1 - x0, y1 - y0, z1 - z0);
  const len = _a.length();
  if (len < 1e-4) {
    mesh.setMatrixAt(i, ZERO);
    return;
  }
  _a.divideScalar(len);
  _q.setFromUnitVectors(UPV, _a);
  _p.set(x0, y0, z0);
  _s.set(r, len, r);
  _m.compose(_p, _q, _s);
  mesh.setMatrixAt(i, _m);
}

function kit(g) {
  if (g._rope) return g._rope;
  // 위로 갈수록 투명해지는 줄(하늘에서 내려온 것처럼)
  const fade = new CylinderGeometry(1, 1, 1, 6, 4, true).translate(0, 0.5, 0);
  const pos = fade.attributes.position;
  const col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) col.set([1, 1, 1, clamp(1 - (pos.getY(i) - 0.3) / 0.7, 0, 1)], i * 4);
  fade.setAttribute('color', new Float32BufferAttribute(col, 4));
  g._rope = {
    fade,
    tube: new CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0),
    knot: new SphereGeometry(1, 8, 6),
    pit: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    leaf: new BoxGeometry(1, 0.08, 1).translate(0.5, 0, 0),
    matFade: new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false }),
    matRope: new MeshLambertMaterial({ color: COLR.rope }),
    matKnot: new MeshLambertMaterial({ color: COLR.knot }),
    matPit: new MeshBasicMaterial({ color: COLR.pit }),
    matWood: new MeshLambertMaterial({ color: COLR.wood }),
  };
  return g._rope;
}

// 필요한 만큼 늘리는 묶음
function grow(g, key, geo, mat, need, colored = false) {
  const P = g.RP;
  if (P[key] && P[`${key}Cap`] >= need) return P[key];
  if (P[key]) g.drop(P[key]);
  const cap = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, need))));
  P[key] = g.inst(geo, mat, cap, colored);
  P[`${key}Cap`] = cap;
  return P[key];
}

// 다음 층: 하늘 위 발판(칸마다 올라오는 구멍). 다음 층 장면에서만 보인다.
function buildUpper(g) {
  const W = g.world;
  const P = g.RP;
  if (P.upper) {
    g.scene.remove(P.upper);
    for (const m of P.upper.children) {
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
      m.dispose?.(); // 구름(InstancedMesh)은 자리 버퍼도 따로 버려야 한다
    }
  }
  const X = W.hw + 2.6;
  const Z = W.hd + 3.6;
  const ppm = clamp(Math.floor(2048 / (2 * Math.max(X, Z))), 8, 64);
  const cv = document.createElement('canvas');
  cv.width = Math.round(2 * X * ppm);
  cv.height = Math.round(2 * Z * ppm);
  const x = cv.getContext('2d');
  const Xp = (v) => (v + X) * ppm;
  const Zp = (v) => (v + Z) * ppm;
  x.fillStyle = '#efe6ff';
  x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#e3d6ff';
  for (let k = 1; k <= W.n; k++) {
    const h = W.holes[k];
    if ((h.r + h.c) % 2) x.fillRect(Xp(h.x - CW / 2), Zp(h.z - 1.3), CW * ppm, 2.6 * ppm);
  }
  x.lineWidth = Math.max(2, 0.14 * ppm);
  x.strokeStyle = '#b79cf2';
  x.strokeRect(Xp(-X + 0.4), Zp(-Z + 0.4), (2 * X - 0.8) * ppm, (2 * Z - 0.8) * ppm);
  for (let k = 1; k <= W.n; k++) {
    const h = W.holes[k];
    x.fillStyle = '#ffd23f';
    x.beginPath();
    x.arc(Xp(h.x), Zp(h.z), 0.62 * ppm, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#2a1b3d';
    x.beginPath();
    x.arc(Xp(h.x), Zp(h.z), 0.48 * ppm, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = '#8b6fd6';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `900 ${Math.round(Math.min(1.5 * ppm, (2 * X * ppm) / 6))}px AppFont, "Malgun Gothic", sans-serif`;
  // 앞 끝(−z, 3단계 선착장 쪽)에 '▼ 구명보트' — 다음 층에서 생존자들을 앞쪽에서 비추는 카메라에 바로 읽히게 거꾸로 쓴다(맵 잇기).
  // 3단계 하늘 맵을 미리 세운 판은 쓰지 않는다 — 다리 너머 구름 위에 구명보트가 바로 보인다
  if (!W.preSky) {
    x.save();
    x.translate(Xp(0), Zp(-W.hd - 2));
    x.rotate(Math.PI);
    x.fillText('▼ 구명보트', 0, 0);
    x.restore();
  }
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = g.aniso;
  const grp = new Group();
  const slab = new Mesh(new BoxGeometry(2 * X, 1, 2 * Z), new MeshLambertMaterial({ color: 0x9d87d9 }));
  slab.position.set(0, UP - 0.5, 0);
  const top = new Mesh(new PlaneGeometry(2 * X, 2 * Z).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: tex }));
  top.position.set(0, UP + 0.004, 0);
  grp.add(slab, top);
  // 난간(가장자리 금색 턱)
  const rail = new MeshLambertMaterial({ color: 0xffd23f });
  for (const [w, d, x0, z0] of [
    [2 * X, 0.3, 0, -Z + 0.15],
    [2 * X, 0.3, 0, Z - 0.15],
    [0.3, 2 * Z, -X + 0.15, 0],
    [0.3, 2 * Z, X - 0.15, 0],
  ]) {
    const m = new Mesh(new BoxGeometry(w, 0.45, d), rail);
    m.position.set(x0, UP + 0.22, z0);
    grp.add(m);
  }
  // 둘레 구름
  const puffs = [];
  const rnd = (i) => ((Math.sin(i * 12.9898 + W.n * 78.233) * 43758.5453) % 1 + 1) % 1;
  const per = Math.max(14, Math.round((X + Z) * 0.9));
  for (let i = 0; i < per; i++) {
    const a = (i / per) * Math.PI * 2;
    const r = 1.08 + rnd(i) * 0.25;
    const cx = Math.cos(a) * X * r * 1.05;
    const cz = Math.sin(a) * Z * r * 1.05;
    for (let j = 0; j < 3; j++) puffs.push([cx + (rnd(i * 3 + j) - 0.5) * 3, UP - 3.2 + rnd(i * 7 + j) * 1.8, cz + (rnd(i * 5 + j) - 0.5) * 2, 1.1 + rnd(i * 11 + j) * 1.3]);
  }
  const cloud = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshLambertMaterial({ color: 0xffffff, emissive: 0x9a9aa8 }), puffs.length);
  puffs.forEach(([cx, cy, cz, cs], i) => {
    _m.makeScale(cs * 1.3, cs * 0.7, cs).setPosition(cx, cy, cz);
    cloud.setMatrixAt(i, _m);
  });
  cloud.frustumCulled = false;
  grp.add(cloud);
  grp.visible = false;
  g.scene.add(grp);
  P.upper = grp;
  P.frontRail = grp.children[2]; // 앞 끝(−z) 난간 — 3단계 하늘 맵에서는 그쪽 다리로 달려가니 치운다
  // 구름 바다: 다음 층에 올라오면 둘레가 구름(땅은 그 아래로 가린다) — 3단계 하늘 맵의 구름 바다와 같은 색·높이
  // (하늘 맵에서 다음 층 발판은 0.02 들려 있고 구름 바다는 −0.04 — 여기서는 발판 기준으로 같은 자리인 UP − 0.06)
  if (!P.cloudSea) {
    P.cloudSea = new Mesh(new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0xf3efff }));
    g.scene.add(P.cloudSea);
  }
  P.cloudSea.position.set(0, UP - 0.06, 0);
  P.cloudSea.visible = false;
}

// 지렛대(들판 앞 모퉁이): 받침 + 손잡이(빨간 공). 결과 공개 때 저절로 손잡이가 뒤로 젖혀지며 줄이 당겨 올라간다.
function buildLever(g) {
  const P = g.RP;
  if (P.lever) {
    g.scene.remove(P.lever);
    P.lever.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
  }
  const grp = new Group();
  const base = new Mesh(new BoxGeometry(0.8, 0.5, 0.8).translate(0, 0.25, 0), new MeshLambertMaterial({ color: 0x4a4f5a }));
  const stick = new Group();
  stick.position.set(0, 0.45, 0);
  stick.add(new Mesh(new CylinderGeometry(0.06, 0.07, 1.5, 8).translate(0, 0.75, 0), new MeshLambertMaterial({ color: 0xc9ced6 })));
  const knob = new Mesh(new SphereGeometry(0.17, 10, 8), new MeshLambertMaterial({ color: 0xe5364b }));
  knob.position.y = 1.55;
  stick.add(knob);
  grp.add(base, stick);
  grp.userData.stick = stick;
  const [x, , z] = home(g.world);
  grp.position.set(x - 1.3, 0, z + 0.2);
  g.scene.add(grp);
  P.lever = grp;
}

// 같이 잡은 사람들: 줄을 가운데 두고 빙 둘러 매달린다(먼저 온 사람이 줄 뒤에서 화면을 본다)
function layoutRing(h, list) {
  const m = list.length;
  let i = 0;
  let ring = 0;
  while (i < m) {
    const cap = 6 + 6 * ring;
    const cnt = Math.min(cap, m - i);
    let rs;
    let th0;
    let step;
    if (m === 1) {
      rs = REACH;
      th0 = Math.PI;
      step = 0;
    } else if (ring === 0 && cnt <= 3) {
      rs = 0.64;
      step = 1.15;
      th0 = Math.PI - (step * (cnt - 1)) / 2;
    } else {
      rs = ring === 0 ? Math.max(0.64, 0.68 / (2 * Math.sin(Math.PI / cnt))) : 0.68 + 0.64 * ring;
      step = (Math.PI * 2) / cnt;
      th0 = Math.PI + (ring % 2 ? step / 2 : 0);
    }
    for (let j = 0; j < cnt; j++, i++) Object.assign(list[i].plan, { th: th0 + step * j, rs, gi: i });
    ring++;
  }
  h.ring = ring - 1;
  h.pitS = clamp(TRAP + 0.55 * h.ring + (m > 1 ? 0.15 : 0), TRAP, 1.3);
}

// 줄 하나의 지금 모습: 매듭 높이·흔들림·당김·끊어짐(한 장면 시각에 한 번만 계산)
function rig(g, h, tau, R) {
  if (h._t === tau) return h;
  h._t = tau;
  const k = h.k;
  let sag = 0;
  const grabs = R ? h.grabs : null;
  if (grabs) for (let i = 1; i < grabs.length; i++) sag += 0.09 * smooth((tau - grabs[i]) / 0.25);
  // 심술쟁이가 매달리면 쑥 처진다
  if (R && h.rk === 'sniped' && tau >= h.snipeAt) sag += 0.35 * smooth((tau - h.snipeAt) / 0.2);
  sag = Math.min(0.6, sag);
  const busy = !!grabs && tau >= grabs[0];
  h.ox = busy ? 0.06 * Math.sin(tau * 1.8 + k) : 0.025 * Math.sin(tau * 1.2 + k);
  h.oz = busy ? 0.045 * Math.sin(tau * 1.4 + k * 0.7) : 0.02 * Math.sin(tau * 0.9 + k * 0.7);
  h.snapped = false;
  h.strain = 0;
  let y = KNOT - sag;
  const P0 = R ? R.pullAt : Infinity;
  if (R && tau >= P0) {
    // 줄은 모두 같이 올라간다(lift) — 빈 줄이 먼저 휙 올라가 사라지지 않는다
    if (tau >= h.lowerAt) {
      // 무효 판: 끊어지지 않고 도로 내려온다(발이 땅에 닿을 때까지) → 놓고 → 줄은 위로(빈 줄도 같이 내려왔다가 같이 올라간다)
      const t = tau - h.lowerAt;
      y = t < 0.9 ? lerp(KNOT - sag + lift(R, h.lowerAt), KD, ease(t / 0.6)) : KD + 16 * easeIn((t - 0.9) / 1.6);
      if (h.rk === 'void') h.strain = Math.max(0, 1 - t / 0.3);
    } else if (h.rk === 'solo' || h.rk === 'empty') {
      // 혼자 잡은 줄 · 빈 줄: 끝까지 같이 올라가다가 슝(다음 층으로)
      y += lift(R, tau);
      if (tau >= h.zipAt) y += 18 * (tau - h.zipAt) ** 2;
    } else if (h.rk === 'sniped') {
      // 혼자 잡은 줄처럼 올라가다가 심술쟁이가 매달리면 빨갛게 버티다 투둑
      y += lift(R, tau);
      h.strain = tau >= h.snipeAt ? clamp((tau - h.snipeAt) / 0.4, 0, 1) : 0;
      if (tau >= h.snapAt) {
        h.snapped = true;
        h.strain = 0;
        const t = tau - h.snapAt - FIN.HOLD;
        y = h.ySnap - (t > 0 ? 0.5 * G * t * t : 0);
      }
    } else {
      // 여럿이 잡은 줄 · 가장 늦게 낸 사람 줄(무효 판에는 사람이 잡은 줄 모두): 같이 올라가며 빨갛게 버티다 올라가는 도중에 투둑
      y += lift(R, tau);
      h.strain = clamp(((tau - P0) / 1.3) * 1.2, 0, 1) * (tau >= R.tenseAt ? 1 : 0.7);
      if (tau >= h.snapAt) {
        h.snapped = true;
        h.strain = 0;
        const t = tau - h.snapAt - FIN.HOLD;
        y = h.ySnap - (t > 0 ? 0.5 * G * t * t : 0);
      }
    }
    h.ox += 0.05 * h.strain * Math.sin(tau * 37 + k);
    h.oz += 0.04 * h.strain * Math.sin(tau * 29 + k * 1.7);
  }
  h.ky = y;
  return h;
}

// 줄·매듭·번호표·손잡이·끊어진 토막·바닥 문 그리기(대기 화면 idle 은 줄이 내려오기만 한다)
function render(g, tau, idle, intro = false) {
  const W = g.world;
  const P = g.RP;
  if (!P || !W.n) return;
  const R = idle ? null : g.rv;
  const n = W.n;
  const rr = P.rr;
  // 지렛대: 당겨지면 뒤로 젖혀진다
  if (P.lever) {
    const pull = R?.pullAt ?? Infinity;
    P.lever.userData.stick.rotation.x = tau >= pull - 0.3 ? lerp(0.65, -0.75, ease((tau - pull + 0.3) / 0.35)) : 0.65;
  }
  if (P.cloudSea) P.cloudSea.visible = !!R && tau >= R.upperAt;
  g.skyPreShow?.(!!R && tau >= R.upperAt); // 미리 세운 3단계 하늘 맵(다리 · 선착장과 구명보트 · 로아 섬)도 다음 층 장면부터
  if (R && tau >= R.upperAt) {
    if (!P.upper.visible) {
      for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) {
        for (let i = 0; i < P[`${key}Cap`]; i++) P[key].setMatrixAt(i, ZERO);
        P[key].instanceMatrix.needsUpdate = true;
      }
      P.tags.visible = false;
      P.upper.visible = true;
    }
    return;
  }
  P.tags.visible = true;
  for (let k = 1; k <= n; k++) {
    const h = W.holes[k];
    const i = k - 1;
    if (idle) {
      h._t = -1;
      rig(g, h, tau, null);
      if (intro) h.ky += 15 * (1 - ease((tau - h.ripple * 0.6) / 1.3));
    } else rig(g, h, tau, R);
    const ax = h.x + h.ox;
    const az = h.z + h.oz;
    const ky = h.ky;
    const gone = ky > 28 || ky < -3.5;
    // 위로 이어진 줄: 끊어지면 위쪽 토막은 휙 감겨 올라간다
    if (h.snapped) {
      const top = h.ySnap + SNAP_Y + 40 * (tau - h.snapAt) ** 2;
      if (top < 40) seg(P.line, i, h.x, top, h.z, h.x, top + RL - SNAP_Y, h.z, rr);
      else P.line.setMatrixAt(i, ZERO);
      if (ky > -3.5) seg(P.piece, i, ax, ky, az, ax + 0.15 * Math.sin(tau * 9 + k), ky + SNAP_Y, az, rr);
      else P.piece.setMatrixAt(i, ZERO);
    } else {
      if (ky < 40) seg(P.line, i, ax, ky, az, h.x, ky + RL, h.z, rr);
      else P.line.setMatrixAt(i, ZERO);
      P.piece.setMatrixAt(i, ZERO);
    }
    // 버티는 줄은 빨갛게 깜빡
    const st = h.strain * (0.65 + 0.35 * Math.sin(tau * 26 + k));
    _c.set(h.twist === 'gold' && R ? 0xffd23f : COLR.rope).lerp(STRAIN, clamp(st, 0, 1)); // 황금 줄은 금색
    P.line.setColorAt(i, _c);
    if (gone) P.knot.setMatrixAt(i, ZERO);
    else {
      _m.makeScale(0.13, 0.11, 0.13).setPosition(ax, ky, az);
      P.knot.setMatrixAt(i, _m);
    }
    P.tags.set(k, ax, ky + 0.78, az + 0.09, !gone && !(R && tau >= R.upperAt));
    // 아무도 안 잡은 줄 끝(손잡이)
    const free = !R || !h.grabs || tau < h.grabs[0] || (h.rk === 'void' && tau >= h.lowerAt + 0.6);
    if (free && !gone && !h.snapped) {
      const sw = 0.06 * Math.sin(tau * 2.1 + k * 1.3);
      seg(P.strand, i, ax + sw, ky - TAIL, az + sw * 0.5, ax, ky, az, rr * 0.75);
    } else P.strand.setMatrixAt(i, ZERO);
    // 바닥 문(끊어진 줄 밑): 문짝 둘이 아래로 열리고 검은 구멍
    if (h.snapped) {
      const s = h.pitS;
      const a = 1.75 * ease((tau - h.snapAt) / 0.28);
      _m.makeScale(2 * s, 1, 2 * s).setPosition(h.x, 0.015, h.z);
      P.pit.setMatrixAt(i, _m);
      for (const side of [0, 1]) {
        _m.makeTranslation(h.x + (side ? s : -s), 0.045, h.z);
        _r.makeRotationY(side ? Math.PI : 0);
        _m.multiply(_r);
        _r.makeRotationZ(-a);
        _m.multiply(_r);
        _r.makeScale(s, 1, 2 * s);
        _m.multiply(_r);
        P.leaf.setMatrixAt(i * 2 + side, _m);
      }
    } else {
      P.pit.setMatrixAt(i, ZERO);
      P.leaf.setMatrixAt(i * 2, ZERO);
      P.leaf.setMatrixAt(i * 2 + 1, ZERO);
    }
  }
  if (R) {
    // 매달린 사람의 손 → 매듭
    for (const c of R.runners) {
      const p = c.plan;
      const h = W.holes[c.pick];
      const hold = c.vis && tau >= p.A + T.DIVE && !h.snapped && !(p.kind === 'safe' && tau >= R.upperAt) && !(h.rk === 'void' && tau >= h.lowerAt + 0.6) && !(p.revive && tau >= p.revive.at - 0.35);
      if (!hold) {
        P.strand.setMatrixAt(p.si, ZERO);
        continue;
      }
      const ax = h.x + h.ox;
      const az = h.z + h.oz;
      const d = p.rs - REACH;
      seg(P.strand, p.si, ax + Math.sin(p.th) * d, h.ky - KD + HAND, az + Math.cos(p.th) * d, ax, h.ky, az, rr * 0.75);
    }
    // 시간 초과: 서 있던 바닥이 꺼진다
    R.timeouts.forEach((c, j) => {
      const p = c.plan;
      if (p.dropAt == null || tau < p.dropAt) {
        P.pit.setMatrixAt(n + j, ZERO);
        return;
      }
      const s = 1.1 * back((tau - p.dropAt) / 0.15);
      _m.makeScale(s, 1, s).setPosition(p.cx, 0.016, p.cz);
      P.pit.setMatrixAt(n + j, _m);
    });
    P.upper.visible = tau >= R.upperAt;
  } else P.upper.visible = false;
  for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) P[key].instanceMatrix.needsUpdate = true;
  P.line.instanceColor.needsUpdate = true;
  P.tags.commit();
}

export const ROPE3D = {
  id: 'rope',
  fieldColor: ['#d9be8f', '#d0b483'],

  // 바닥 그림: 칸마다 나무 바닥 문(가운데가 갈라진 두 짝) + 번호
  paintCell(g, ctx, h, ppm, cx, cz) {
    const s = TRAP * ppm;
    const f = 0.07 * ppm;
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(cx - s - f, cz - s - f, 2 * (s + f), 2 * (s + f));
    ctx.fillStyle = '#b9854f';
    ctx.fillRect(cx - s, cz - s, 2 * s, 2 * s);
    ctx.strokeStyle = 'rgba(90, 55, 25, 0.45)';
    ctx.lineWidth = Math.max(1, 0.035 * ppm);
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      const zz = cz - s + (2 * s * i) / 4;
      ctx.moveTo(cx - s, zz);
      ctx.lineTo(cx + s, zz);
    }
    ctx.stroke();
    ctx.strokeStyle = '#5c3a1c';
    ctx.lineWidth = Math.max(1.5, 0.06 * ppm);
    ctx.beginPath();
    ctx.moveTo(cx, cz - s);
    ctx.lineTo(cx, cz + s);
    ctx.stroke();
    const digits = String(h.k).length;
    ctx.fillStyle = 'rgba(255, 244, 216, 0.85)';
    ctx.font = `900 ${Math.round(Math.min(0.5, 1.2 / (digits * 0.62)) * ppm)}px "Arial Black", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(h.k), cx, cz + s * 0.55);
  },

  build(g) {
    const W = g.world;
    const K = kit(g);
    g.RP = g.RP ?? {};
    const P = g.RP;
    const n = W.n;
    grow(g, 'line', K.fade, K.matFade, n, true);
    grow(g, 'piece', K.tube, K.matRope, n);
    grow(g, 'knot', K.knot, K.matKnot, n);
    grow(g, 'strand', K.tube, K.matRope, n + 8);
    grow(g, 'pit', K.pit, K.matPit, n + 8);
    grow(g, 'leaf', K.leaf, K.matWood, n * 2);
    for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) {
      for (let i = 0; i < P[`${key}Cap`]; i++) P[key].setMatrixAt(i, ZERO);
      P[key].instanceMatrix.needsUpdate = true;
    }
    P.rr = 0.06 + 0.02 * Math.log2(Math.max(1, n / 50));
    P.tags = P.tags ?? new NumberTags();
    P.tags.ensure(g, n);
    P.tags.clear();
    P.tags.visible = true;
    buildUpper(g);
    buildLever(g);
    this.scenery(g, null); // 앞 장면에서 경치로 옮겨 둔 것들을 제자리로
    this.show(g, true); // 1단계 맵에 미리 세우며 숨겨 둔 줄·번호표·지렛대를 다시 보이게
    for (let k = 1; k <= n; k++) Object.assign(W.holes[k], { grabs: null, rk: 'empty', snapAt: Infinity, zipAt: Infinity, lowerAt: Infinity, exitAt: Infinity, snipeAt: Infinity, _t: -1 });
    render(g, 0, true);
  },

  hide(g) {
    const P = g.RP;
    if (!P) return;
    for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) {
      if (!P[key]) continue;
      for (let i = 0; i < P[`${key}Cap`]; i++) P[key].setMatrixAt(i, ZERO);
      P[key].instanceMatrix.needsUpdate = true;
    }
    if (P.tags) P.tags.visible = false;
    if (P.upper) P.upper.visible = false;
    if (P.cloudSea) P.cloudSea.visible = false;
    if (P.lever) {
      // 떼기만 하면 부품이 그래픽 메모리에 남는다(동아줄 판마다 쌓였다) — 버리고 비운다
      dropGroup(g.scene, P.lever);
      P.lever = null;
    }
  },

  // 맵 잇기: 동아줄 무대를 다른 맵의 경치로 옮긴다(link 가 없으면 제자리).
  //   preview — 1단계 두더지굴 맵 앞쪽에 미리 세운 들판(줄·번호표·바닥 문·지렛대를 움직이지 않는 처음 모습으로)
  //   sky — 3단계 하늘 맵: 다음 층 발판만 땅 높이로 내려 뒤쪽에(줄·번호표·지렛대·구름 바다는 숨기고, 선착장 쪽 앞 난간은 치운다)
  // 3단계 하늘 맵을 미리 세운 2단계 맵(world.preSky)에서도 앞 난간은 처음부터 없다 — 다음 층 앞 끝이 다리로 이어진다.
  scenery(g, link) {
    const P = g.RP;
    if (!P) return;
    const dy = link?.dy ?? 0;
    const dz = link?.dz ?? 0;
    for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) P[key]?.position.set(0, dy, dz);
    P.tags?.mesh?.position.set(0, dy, dz);
    if (P.lever) {
      P.lever.userData.base ??= P.lever.position.clone();
      P.lever.position.copy(P.lever.userData.base).add(new Vector3(0, dy, dz));
    }
    if (P.upper) P.upper.position.set(0, dy + (link?.sky ? 0.02 : 0), dz);
    if (P.frontRail) P.frontRail.visible = !(link?.sky || g.world?.preSky);
    if (!link?.sky) return;
    for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) {
      if (!P[key]) continue;
      for (let i = 0; i < P[`${key}Cap`]; i++) P[key].setMatrixAt(i, ZERO);
      P[key].instanceMatrix.needsUpdate = true;
    }
    if (P.tags) P.tags.visible = false;
    if (P.cloudSea) P.cloudSea.visible = false;
    if (P.lever) {
      // 떼기만 하면 부품이 그래픽 메모리에 남는다(동아줄 판마다 쌓였다) — 버리고 비운다
      dropGroup(g.scene, P.lever);
      P.lever = null;
    }
    if (P.upper) P.upper.visible = true;
  },

  // 미리 세운 들판 보이기/숨기기(game3d.js preShow — 1단계 맵에서는 1단계가 끝날 때부터 보인다)
  show(g, on) {
    const P = g.RP;
    if (!P) return;
    for (const key of ['line', 'piece', 'knot', 'strand', 'pit', 'leaf']) if (P[key]) P[key].visible = on;
    if (P.tags) P.tags.visible = on;
    if (P.lever) P.lever.visible = on;
  },

  // 숫자 고르는 동안: 줄이 위에서 내려와(판 소개) 살랑살랑
  idle(g, tau, intro) {
    render(g, tau, true, intro);
  },

  // 줄 옆(달려온 쪽)에 도착해서 폴짝 매달린다
  approach(g, c, h) {
    const side = c.x < h.x ? -1 : 1;
    return { end: [h.x + side * 0.62, h.z + 0.15], laneX: h.x + (side * CW) / 2, laneZ: h.z };
  },

  wanderTarget(g, rnd) {
    const W = g.world;
    const ci = Math.floor(rnd() * (W.cols + 1));
    return [(ci - W.cols / 2) * CW, W.hd - 2.6 * (0.5 + Math.floor(rnd() * Math.max(1, W.rows)))];
  },

  plan(g, R, rnd) {
    const W = g.world;
    const L = R.L;
    const E = R.end;
    // 심술쟁이 저격(너무 많이 살아남은 판)은 다음 층에 올라간 뒤 '반려' 도장으로(g3d-stamp.js) — 그 전까지 저격당할 사람은 생존자와 똑같이
    R.vCalled = !!L.villain?.length;
    for (let k = 1; k <= W.n; k++) {
      if (W.holes[k].kind !== 'sniped') continue;
      W.holes[k].kind = 'safe';
      R.safeHoles++;
    }
    for (const c of R.runners) if (c.plan.kind === 'sniped') Object.assign(c.plan, { kind: 'safe', vic: true });
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      Object.assign(h, { rk: RK[h.kind] ?? 'empty', grabs: null, snapAt: Infinity, zipAt: Infinity, lowerAt: Infinity, exitAt: Infinity, snipeAt: Infinity, ySnap: 0, pitS: TRAP, ring: 0, _t: -1 });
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
      h.grabs = list.map((c) => c.plan.A + T.DIVE);
      layoutRing(h, list);
      // 깜짝 규칙 줄(짝꿍 판 · 황금 번호): 여럿이 같이 올라가 다음 층에 나란히 선다
      if (h.twist && list.length > 1) list.forEach((c, i) => (c.plan.ox = (i - (list.length - 1) / 2) * Math.min(0.8, 1.9 / list.length)));
    }
    R.runners.forEach((c, j) => {
      const p = c.plan;
      p.ryArrive = Math.atan2(p.px[16] - p.px[15], p.pz[16] - p.pz[15]);
      p.si = W.n + j;
    });
    grow(g, 'strand', kit(g).tube, kit(g).matRope, W.n + R.runners.length + 8);
    grow(g, 'pit', kit(g).pit, kit(g).matPit, W.n + R.timeouts.length + 8);
    R.upperAt = Infinity;
    R.pullAt = Infinity;
    R.tenseAt = Infinity;
    R.calls = [];
    R.solos = [];
    R.snaps = [];
    if (L.idle) {
      R.tEnd = GO + 1.4;
      return;
    }
    R.pullAt = E + FIN.PULL;
    this.villainSide(g, R.vSide ?? 1); // 지렛대는 이번 판 모퉁이 쪽(심술쟁이가 나오면 같은 쪽)
    let t = E + FIN.NEXT;

    // 한 번 더 당기기 → (다 같이 올라가는 도중에) 여럿이 잡은 줄·썩은 줄이 왼쪽부터 줄줄이 투둑
    R.tenseAt = t;
    const chain = [];
    const empties = [];
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      if (h.rk === 'shared' || h.rk === 'late') chain.push(h);
      else if (h.rk === 'void' || (h.rk === 'empty' && L.voided)) h.lowerAt = t; // 무효 판: 빈 줄도 같이 내려왔다가 같이 올라간다
      else if (h.rk === 'solo') R.solos.push(h);
      else if (h.rk === 'empty') empties.push(h);
    }
    chain.sort((a, b) => a.x - b.x || b.z - a.z);
    const first = t + FIN.TENSE;
    const gap = chain.length > 1 ? Math.min(0.45, FIN.CHAIN / (chain.length - 1)) : 0;
    chain.forEach((h, i) => {
      h.snapAt = first + i * gap + (h.rk === 'late' ? 0.1 : 0);
      h.ySnap = KNOT - Math.min(0.6, 0.09 * ((h.grabs?.length ?? 1) - 1)) + lift(R, h.snapAt); // 끊어지는 순간 매듭 높이(rig 와 같다)
      R.snaps.push(h);
    });
    R.chain = chain;
    let lastFall = chain.length ? chain[chain.length - 1].snapAt : t + 0.4;
    for (const c of R.timeouts) {
      const [x, z] = g.wanderAt(c, E);
      Object.assign(c.plan, { cx: x, cz: z, dropAt: first + 0.05 + rnd() * Math.max(0.35, gap * chain.length) });
      lastFall = Math.max(lastFall, c.plan.dropAt);
    }
    R.snaps.sort((a, b) => a.snapAt - b.snapAt);
    if (chain.length) {
      R.shake.push([chain[0].snapAt, 0.2]);
      R.flash.push([chain[0].snapAt, 0.3]);
    }
    if (R.solos.length && !L.voided) {
      // 남은 줄은…? → 슝 → 다음 층
      R.waitAt = lastFall + 0.5;
      const zip = lastFall + FIN.WAIT + 0.4;
      for (const h of [...R.solos, ...empties]) h.zipAt = zip + h.ripple * 0.25; // 빈 줄도 같이 슝
      R.zip = zip;
      R.upperAt = zip + 0.25 + FIN.UPPER;
      for (const h of R.solos) h.exitAt = R.upperAt + 0.3 + h.ripple * FIN.SPREAD;
      // 다음 층에 다 올라와 만세까지
      const popDone = R.upperAt + 0.3 + FIN.SPREAD + FIN.CHEER;
      // 심술쟁이(너무 많이 살아남은 판): 다음 층에 다 올라와 만세 한 뒤 등장해 '반려' 도장으로 무작위 생존자(서버가 고른 사람)를 쾅
      let tr = popDone;
      if (R.vCalled) {
        const side = R.vSide ?? 1;
        const victims = R.runners
          .filter((c) => c.plan.vic)
          .map((c) => {
            const h = W.holes[c.pick];
            return { c, x: h.x, y: UP, z: h.z - 0.85 };
          });
        tr = Math.max(tr, g.planStamp(R, popDone + 0.3, victims, home(W, side), FACE * side) + 0.5);
      }
      // 통과한 사람이 적으면 수호천사: 되살아난 사람은 다음 층 자기 칸 앞에 내려선다
      const done = g.planSavior(
        R,
        tr,
        (c, i) => {
          const h = W.holes[c.pick] ?? { x: 0, z: 0 };
          return [h.x + (i % 2 ? 0.5 : -0.5), UP, h.z - 0.85];
        },
        [0, UP + 6.2, W.hd * 0.3],
      );
      // 다음 단계로(맵 잇기 — 폭죽·결과 도장 없이): 다음 층에 다 올라와 만세 하면(심술쟁이 도장·수호천사 부활이 있으면 그게 끝난 뒤)
      // 모두 앞쪽(−z — 3단계 선착장 쪽)을 보고 달릴 채비 → 장면 끝 → 곧바로 3단계 레이스가 이 자리(구름 위 다음 층)에서 이어진다
      R.turnAt = Math.max(popDone, done > tr ? done + 0.2 : tr);
      R.tEnd = R.turnAt + FIN.TURN;
    } else {
      R.tEnd = L.voided ? t + 2.6 : Math.max(E + 2.6, lastFall + 1.3);
    }
    R.vScript = this.villain(g, R);
  },

  // 지렛대를 이번 판 모퉁이 쪽(왼쪽/오른쪽)으로 옮긴다(심술쟁이가 나오면 같은 쪽)
  villainSide(g, side) {
    const P = g.RP;
    if (!P?.lever || !g.world?.n) return;
    const [x, , z] = home(g.world, side);
    P.lever.position.set(x - 1.3 * side, 0, z + 0.2);
  },

  // 심술쟁이 대본 — 너무 많이 살아남은 판에만 나온다(2026-10-17 밤 사장님 "수호천사든 심술쟁이든 정해진 퍼센트의 참여자가 탈락하거나 남는다면 나오는거야"):
  //   다음 층에 다 올라온 뒤 모퉁이에 등장 → 하늘로 뛰어올라 '반려' 도장을 타고 다음 층 생존자 몇 명을 쾅(g3d-stamp.js)
  //   → 모퉁이에 다시 나타나 생존자들이 뛰어내리는 걸 보며 약 올린다
  //   (미리 고른 게임은 도장과 함께 하늘로 사라지고 다시 나타나지 않는다 — 곧바로 다음 단계로 이어지니 이어 붙인 순간 갑자기 없어지지 않게)
  villain(g, R) {
    R.vIn = null;
    if (!R.stamp || R.stamp.none) return null;
    const W = g.world;
    const side = R.vSide ?? 1;
    const face = FACE * side;
    const h0 = home(W, side);
    const S = [...g.stampVillain(R)];
    if (R.L?.pre) return S;
    const ent = g.villainEntrance(R.stamp.end + 0.8, h0, face, side);
    R.vIn = { ...ent, x: h0[0], z: h0[2] };
    S.push(...ent.steps);
    S.push({ t0: R.stamp.end + 0.8 + (ent.hold ?? 0), kind: 'stand', x: h0[0], z: h0[2], ry: face, pose: mood('gloat', () => g.roll()) });
    return S;
  },

  pose(g, c, tau) {
    const p = c.plan;
    const W = g.world;
    const R = g.rv;
    if (p.kind === 'timeout') {
      c.x = p.cx ?? c.x;
      c.z = p.cz ?? c.z;
      if (p.dropAt == null || tau < p.dropAt + 0.1) {
        g.standPose(c);
        c.ry = Math.PI + Math.sin(tau * 3.1 + c.seed) * 1.1;
        c.sL = -0.55;
        c.sR = 0.55;
        if (p.dropAt != null && tau >= p.dropAt) {
          c.sL = -2.4; // 어? 발밑이…
          c.sR = 2.4;
        }
        return;
      }
      const t = tau - p.dropAt - 0.1;
      c.y = -0.5 * G * t * t;
      g.flail(c, tau);
      if (c.y < -3) c.vis = false;
      return;
    }
    const h = W.holes[c.pick];
    rig(g, h, tau, R);
    const ax = h.x + h.ox;
    const az = h.z + h.oz;
    const bx = ax + Math.sin(p.th) * p.rs;
    const bz = az + Math.cos(p.th) * p.rs;
    const feet = h.ky - KD;
    if (tau < p.A + T.DIVE) {
      // 폴짝: 빙글 돌아 줄을 잡는다
      const u = (tau - p.A) / T.DIVE;
      const e = ease(u);
      c.x = lerp(p.px[16], bx, e);
      c.z = lerp(p.pz[16], bz, e);
      c.y = lerp(0, feet, e) + Math.sin(Math.PI * u) * 0.5;
      c.ry = turn(p.ryArrive, p.th + Math.PI, e);
      c.aL = lerp(-2.8, -1.9, e);
      c.aR = lerp(-2.8, -2.2, e);
      c.sL = 0.6 * e;
      c.sR = -0.6 * e;
      c.lL = -0.7 * Math.sin(Math.PI * u);
      c.lR = c.lL * 0.7;
      return;
    }
    // 다음 층: 바닥 구멍으로 쑥 → 앞쪽(−z, 3단계 선착장 쪽)으로 폴짝 내려서 만세 → 환호 → (장면 끝) 달릴 채비
    if (p.kind === 'safe' && tau >= R.upperAt) {
      c.ground = UP;
      const t = tau - h.exitAt;
      if (t < 0) {
        c.vis = false;
        return;
      }
      c.ry = Math.PI;
      c.x = h.x + (p.ox ?? 0);
      if (t < 0.6) {
        const u = t / 0.6;
        c.z = lerp(h.z, h.z - 0.85, smooth((u - 0.3) / 0.7));
        c.y = UP + (u < 0.55 ? lerp(-1.8, 1.1, ease(u / 0.55)) : 1.1 * (1 - easeIn((u - 0.55) / 0.45)));
        g.standPose(c);
        c.sL = -2.9;
        c.sR = 2.9;
        return;
      }
      c.z = h.z - 0.85;
      if (R.turnAt != null && tau >= R.turnAt) {
        g.standPose(c);
        g.readyPose(c, tau);
        c.y = UP - 0.05;
        return;
      }
      g.cheerPose(c, tau);
      if (t < 1.5) {
        const u = (t - 0.6) / 0.9;
        c.y = UP + Math.sin(Math.PI * u) * 1.1;
        c.ry = Math.PI + u * Math.PI * 2;
        return;
      }
      c.y = UP + Math.abs(Math.sin((t - 1.5) * 7 + c.seed)) * 0.35;
      return;
    }
    // 무효 판: 땅에 도로 내려와 손을 놓고 으쓱
    if (h.rk === 'void' && tau >= h.lowerAt + 0.6) {
      c.x = bx;
      c.z = bz;
      g.standPose(c);
      c.ry = p.th + Math.PI + Math.sin(tau * 2.2 + c.seed) * 0.5;
      c.sL = -0.9;
      c.sR = 0.9;
      c.rz = Math.sin(tau * 6 + c.seed) * 0.08;
      return;
    }
    // 매달려 있다(줄을 마주 보고 두 손으로)
    c.x = bx;
    c.z = bz;
    c.y = feet;
    c.ry = p.th + Math.PI;
    const w = Math.sin(tau * 3 + c.seed);
    c.aL = -1.9 + 0.1 * w;
    c.aR = -2.2 - 0.1 * w;
    c.sL = 0.6;
    c.sR = -0.6;
    c.lL = -0.45 + 0.12 * Math.sin(tau * 2.6 + c.seed);
    c.lR = -0.3 - 0.12 * Math.sin(tau * 2.6 + c.seed);
    if (h.snapped) {
      const t = tau - h.snapAt;
      if (t > FIN.HOLD) {
        // 으아아 — 바닥 문 아래로
        const d = (t - FIN.HOLD) * 0.7;
        c.x += Math.sin(p.th) * d;
        c.z += Math.cos(p.th) * d;
        g.flail(c, tau);
        c.rx = -0.3;
      } else {
        c.aL = 0; // 어?!
        c.aR = 0;
        c.sL = -2.2;
        c.sR = 2.2;
      }
      if (c.y < -3) c.vis = false;
      return;
    }
    if (tau >= h.zipAt) {
      c.lL = 0.05; // 다리 모으고 슝
      c.lR = -0.05;
      if (c.y > 34) c.vis = false;
      return;
    }
    if (h.strain > 0) {
      c.lL = Math.sin(tau * 18 + c.i) * 0.75; // 버둥버둥
      c.lR = -c.lL;
    }
  },

  draw(g, tau) {
    render(g, tau, false);
  },

  events(g, R, at) {
    const W = g.world;
    const L = R.L;
    const E = R.end;
    for (const c of R.runners) {
      const p = c.plan;
      const h = W.holes[c.pick];
      at(p.A + T.DIVE * 0.8, () => {
        g.sfx('grab', 45);
        if (p.gi === 1 && h.twist) {
          // 깜짝 규칙 줄: 같이 잡아도 끊어지지 않는다
          if (h.twist === 'gold') {
            g.sfx('chime', 0);
            g.stars(h.x, 4.2, h.z, 14);
            g.fxText(`황금 줄 ${h.k}번!`, h.x, 4.3, h.z, '#ffd23f', 1.15, 1.6);
          } else if (g.near(h.x, h.z, 26)) g.fxText('짝꿍!', h.x, 3.9, h.z, '#ff9ec7', 0.9, 1.1);
        } else if (p.gi === 1 && g.near(h.x, h.z, 22)) {
          g.sfx('creak', 150);
          g.fxText('같이 잡았다!', h.x, 3.9, h.z, '#ffd23f', 0.85, 1.1);
        } else if (p.gi === 0 && (h.rk === 'solo' || h.rk === 'sniped') && g.near(h.x, h.z, 12)) g.fxText('잡았다!', h.x, 3.7, h.z, '#7dffa8', 0.65, 0.9);
      });
    }
    // 결과 공개: 호루라기 · 드럼롤 → 지렛대가 덜컹
    at(E, () => g.sfx('whistle', 0));
    at(E + 0.15, () => g.sfx('suspense', 0));
    at(R.pullAt, () => {
      g.sfx('trapdoor', 0);
      g.sfx('creak', 0);
      g.sfx('whoosh', 0);
    });
    at(R.tenseAt, () => {
      g.sfx('creak', 0);
      g.sfx('trapdoor', 0);
      R.shake.push([g.tau, 0.12]);
    });
    // 투둑 — 줄 섬유가 튄다
    let shown = 0;
    R.snaps.forEach((h, j) => {
      at(h.snapAt, () => {
        g.sfx('snap', 60);
        const y = h.ySnap + SNAP_Y;
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2;
          g.emit(h.x, y, h.z, Math.cos(a) * 3, 2 + Math.random() * 3, Math.sin(a) * 3, 0.06 + Math.random() * 0.05, Math.random() < 0.5 ? 0xd2a868 : 0x9c7442, 0.8, 0.8);
        }
        if (j === 0 || h.rk === 'sniped' || (shown < 8 && g.near(h.x, h.z, 30))) {
          shown++;
          g.fxText('투둑!', h.x, y + 0.5, h.z, '#ffffff', 1.05, 0.9);
        }
      });
      at(h.snapAt + 0.04, () => g.sfx('trapdoor', 90));
      at(h.snapAt + FIN.HOLD, () => g.sfx('fall', 160));
      if (h.rk === 'late') at(h.snapAt - 1.0, () => g.fxText('가장 늦게 냈어요!', h.x, 4.8 + lift(R, h.snapAt - 0.5) - 1.36, h.z, '#ffd23f', 1, 1.3));
    });
    for (const c of R.timeouts) {
      const p = c.plan;
      if (R.timeouts.length <= 6) at(p.dropAt - 0.8, () => g.fxText('시간 초과!', p.cx, 3, p.cz, '#ffd23f', 0.85, 1.1));
      at(p.dropAt, () => {
        g.sfx('trapdoor', 90);
        g.dust(p.cx, p.cz);
      });
      at(p.dropAt + 0.1, () => g.sfx('fall', 160));
    }
    if (L.voided) at(R.tenseAt + 0.2, () => g.sfx('boing', 0));
    if (R.upperAt < Infinity) {
      at(R.waitAt, () => g.sfx('drumroll', 0));
      at(R.zip, () => g.sfx('zip', 0));
      let z = 0;
      for (const h of R.solos) {
        const lead = z < 60;
        const lead6 = z < 6;
        z++;
        at(h.zipAt + 0.04, () => {
          if (lead) for (let i = 0; i < 4; i++) g.emit(h.x + (Math.random() - 0.5) * 0.5, h.ky - 0.6 - i * 0.5, h.z + (Math.random() - 0.5) * 0.5, 0, -6, 0, 0.07, 0xffffff, 0.45, 0);
          if (lead6) g.fxText('슝!', h.x, h.ky + 1.6, h.z, '#7dffa8', 0.85, 0.8);
        });
        at(h.exitAt, () => g.sfx('lidpop', 40));
      }
      at(R.upperAt, () => g.sfx('whoosh', 0));
      at(R.upperAt + 0.7, () => g.sfx('celebrate', 0));
      at(R.upperAt + 1.6, () => g.sfx('cheer', 0));
      // (심술쟁이가 나온 판) 모퉁이에 다시 나타나(방식마다 소리·알갱이) 생존자들이 뛰어내릴 때 한마디
      for (const [t, name] of R.vIn?.fx ?? []) at(t, () => g.villainFx(name, R.vIn.x, R.vIn.z));
      if (R.vIn && R.turnAt != null) at(Math.max(R.turnAt, R.stamp.end + 1.6) + 0.3, () => g.say(g.npcOf('villain'), line('laugh', L.round), 1.6));
    }
    // 다음 층에서 앞쪽(3단계 선착장)을 보며 몇 명이 한마디(폭죽 없음)
    if (R.turnAt != null) {
      const lead = [...R.runners.filter((c) => c.plan.kind === 'safe' && !c.plan.vic), ...R.revived];
      g.crowdLines(lead, at, R.turnAt + 0.15, ['배 타러 가자!', '저기 배다!', '다음은 구명보트!', '가자 가자!']);
    }
  },

  // 카메라: 크게 비출 순간(먼저 매달린 줄에 다음 사람이 뛰어드는 순간 한두 곳)과 결과 장면.
  // 결과: 넓게 → 줄들이 다 같이 당겨 올라가는 걸 올려다보기 → 명단 훑기(매달린 사람 높이)
  //   → 한 번 더(앞에서 낮게 올려다보기) → 첫 투둑(떨어지는 걸 따라 내려간다) → 줄줄이 투둑(위 · 사람 따라가기 · 아래 · 훑기를 번갈아)
  //   → 남은 줄(낮게) → 슝(카메라도 같이 솟구친다). 줄이 계속 올라가니 카메라 높이도 올라간 만큼(lift) 따라 올린다 → 다음 층 바닥 높이(앞쪽에서 올라오는 얼굴 — 둘레는 구름 바다) → (심술쟁이 '반려' 도장 · 수호천사)
  //   → 3단계 하늘 맵을 미리 세운 판: 돌아선 생존자들 뒤에서 다리 너머 선착장·구명보트까지(아니면 생존자들 앞에서) — 이 카메라 그대로 3단계가 이어진다
  shots(g, R) {
    const W = g.world;
    const E = R.end;
    const cand = [];
    for (const [k, list] of R.groups) {
      if (list.length < 2) continue;
      const t2 = list[1].plan.A;
      cand.push({ h: W.holes[k], k: list.length, from: t2 - 1.2, to: t2 + T.DIVE + 1.3, at: t2 + T.DIVE * 0.8 });
    }
    cand.sort((a, b) => a.from - b.from);
    const picks = [];
    const first = cand.find((c) => c.from >= GO + 2.2 && c.to <= E - 1) ?? cand.find((c) => c.from >= GO + 1.2 && c.to <= E - 0.6);
    if (first) {
      picks.push(first);
      const bigger = cand.filter((c) => c !== first && c.from >= first.to + 1.4 && c.to <= E - 0.6).sort((a, b) => b.k - a.k)[0];
      if (bigger) picks.push(bigger);
    } else {
      const solo = R.runners.find((c) => c.plan.kind === 'safe' && c.plan.A > GO + 3 && c.plan.A < GO + 6.5);
      if (solo) picks.push({ h: W.holes[solo.pick], from: solo.plan.A - 1.2, to: solo.plan.A + 1.5 });
    }
    const focus = picks.map((pk) => {
      return { from: pk.from, to: pk.to, shot: { kind: 'focus', x: pk.h.x, z: pk.h.z, dx: 3, dy: 7, dz: 8.5, ty: 1.5 } };
    });
    const lastTo = picks.length ? picks[picks.length - 1].to : 0;
    const finaleAt = Math.max(clamp(R.lastIn + 0.3, GO + 6, E - 0.6), lastTo);
    const finale = [{ t: finaleAt, kind: 'end', yaw0: 0.2, sway: [0.15, 0.6] }];
    if (R.L.idle) return { focus, finaleAt, finale };
    // 결과 공개: 들판 앞 낮은 데서 줄들이 일제히 당겨 올라가는 걸 올려다본다(옆은 무작위)
    // 카메라 높이: 예전(혼자 잡은 줄이 1.8m · 한 번 더 당긴 뒤 2.4m · 여럿이 잡은 줄은 1.36m 올라가 멈춰 있던 때)에 맞춘 자리에서
    // 지금 그 시각까지 다 같이 올라간 만큼 더 올린다
    const up = (t, was) => lift(R, t) - was;
    const ls = g.coin();
    finale.push({ t: E, kind: 'look', p0: [ls * W.hw * 0.4, 1.4, W.hd + 7.5], p1: [ls * W.hw * 0.25, 1.8, W.hd + 6], q0: [0, 2.2, W.hd - 3], q1: [0, 5.2, W.hd - 6], dur: FIN.ROLL, fov: 60 });
    finale.push(g.rollCall(E + FIN.ROLL, FIN.ROLL_DUR, { y: 2.2 + up(E + FIN.ROLL + FIN.ROLL_DUR / 2, 1.8), h: 2.4, back: 7.2, look: 1.4 }));
    const d0 = up(R.tenseAt, 1.8);
    const d1 = up(R.tenseAt + FIN.TENSE, 2.4);
    finale.push({ t: R.tenseAt, kind: 'look', p0: [0, 1 + d0 * 0.4, W.hd + 6.5], p1: [0, 1.5 + d1 * 0.4, W.hd + 4], q0: [0, 3.3 + d0, W.hd - 3.5], q1: [0, 5 + d1, W.hd - 5], dur: FIN.TENSE, fov: 64 });
    if (R.chain?.length) {
      const h = R.chain[0];
      finale.push({
        t: h.snapAt - 0.45,
        kind: 'fn',
        fn: (tau, pos, tgt) => {
          pos.set(h.x + 3.5, h.ySnap + 4.5, h.z + 8.5);
          tgt.set(h.x, clamp(h.ky - 1.2, -1.5, h.ySnap), h.z);
          return 52;
        },
      });
      // 줄줄이 투둑(2026-10-17 밤 사장님 "카메라를 다양하게 여러 참가자를 보여줘"): 0.9초 넘게 떨어진 줄마다
      //   위에서 · 떨어지는 사람 따라가기 · 아래에서 올려다보기를 번갈아(잇달아 같은 자리 안 씀) — 줄마다 다른 사람, 이름 있는 사람 먼저
      const holders = (q) => R.groups.get(q.k) ?? R.runners.filter((c) => c.pick === q.k);
      let prev = 'first';
      let last = h.snapAt - 0.45;
      let lastEnd = last + 0.9;
      const shown = new Set();
      const tail = R.chain[R.chain.length - 1];
      for (const q of R.chain.slice(1)) {
        const at = q.snapAt - 0.35;
        if (at - last < 0.9 || at < lastEnd - 0.05) continue;
        last = at;
        lastEnd = at + 1.0;
        const pool = holders(q).filter((c) => !shown.has(c));
        const named = pool.filter((c) => c.name);
        const vic = named.length ? g.pick(named) : pool[0];
        let kind = g.pick(['top', 'fall', 'low', 'pan'].filter((k) => k !== prev));
        if (kind === 'fall' && !vic) kind = prev === 'top' ? 'low' : 'top';
        if (kind === 'pan' && tail.snapAt - q.snapAt < 0.8) kind = prev === 'top' ? 'low' : 'top';
        prev = kind;
        if (vic) shown.add(vic);
        const sd = q.x > 0 ? -1 : 1; // 들판 안쪽에서
        const dy = up(q.snapAt, 1.36);
        if (kind === 'pan') {
          // 남은 줄들을 위에서 따라가며 내려다보기(여러 줄·여러 사람이 한 화면에)
          const zc = (q.z + tail.z) / 2;
          const dur = Math.max(1, tail.snapAt - at + 0.6);
          const de = up(tail.snapAt, 1.36);
          lastEnd = at + dur;
          finale.push({ t: at, kind: 'look', p0: [q.x - 2, 16 + dy, zc + 12], p1: [tail.x + 2, 16 + de, zc + 12], q0: [q.x, dy, zc - 1], q1: [tail.x, de, zc - 1], dur, fov: 56, k: 6 });
        } else if (kind === 'top') finale.push({ t: at, kind: 'look', p0: [q.x + 4 * sd, 13 + dy, q.z + 9], p1: [q.x + 3 * sd, 11.5 + dy, q.z + 7.5], q0: [q.x, 1.8 + dy, q.z], q1: [q.x, dy, q.z], dur: 1.0, fov: 54 });
        else if (kind === 'low') finale.push({ t: at, kind: 'look', p0: [q.x + 3.6 * sd, 0.7 + dy * 0.4, q.z + 6.2], p1: [q.x + 3 * sd, 0.9 + dy * 0.4, q.z + 5.4], q0: [q.x, 4.2 + dy, q.z], q1: [q.x, 1.6 + dy, q.z], dur: 1.0, fov: 62 });
        else {
          finale.push({
            t: at,
            kind: 'fn',
            k: 6,
            fn: (tau, pos, tgt) => {
              const y = vic.y;
              pos.set(vic.x + 3.4 * sd, Math.max(1.4, y + 1.8), vic.z + 5.4);
              tgt.set(vic.x, Math.max(-0.8, y + 0.4), vic.z);
              return 56;
            },
          });
        }
      }
      // 투둑이 끝나면 넓게 — 곧바로 '남은 줄은…?' 장면이 이어지면 건너뛴다(0.2초짜리 번쩍 장면 막기)
      const wide = R.chain[R.chain.length - 1].snapAt + 0.9;
      if (!(R.upperAt < Infinity) || wide < R.waitAt - 1) finale.push({ t: wide, kind: 'end', yaw0: -0.18, sway: [0.15, 0.5], lift: R.solos.length ? 0.7 * Math.max(0, up(wide, 2.4)) : 0 });
    } else if (R.L.voided) finale.push({ t: R.tenseAt + 0.6, kind: 'end', yaw0: -0.15, sway: [0.15, 0.5] });
    if (R.upperAt === Infinity) finale.push(...g.stampShots(R));
    if (R.upperAt < Infinity) {
      const ws = g.coin();
      const dw = up(R.waitAt, 2.4);
      const dz = up(R.zip, 2.4);
      finale.push({ t: R.waitAt, kind: 'look', p0: [W.hw * 0.5 * ws, 1.4 + dw * 0.4, W.hd + 7], p1: [-W.hw * 0.3 * ws, 1.6 + dz * 0.4, W.hd + 6], q0: [0, 4 + dw, 0], q1: [0, 4 + dz, 0], dur: R.zip - R.waitAt, fov: 58 });
      finale.push({ t: R.zip - 0.1, kind: 'look', p0: [0, 4.5 + dz, W.hd + 15], p1: [0, 25 + dz, W.hd + 21], q0: [0, 3 + dz, 0], q1: [0, 27 + dz, -2], dur: R.upperAt - R.zip + 0.1, fov: 56, k: 5 });
      // 다음 층: 앞쪽(−z) 허공에서 올라오는 얼굴을(뒤로는 다음 층 발판과 구름 바다 — 선착장 쪽은 카메라 뒤)
      finale.push({ t: R.upperAt, kind: 'look', p0: [W.hw * 0.4, UP + 1.5, -W.hd - 6.5], q0: [0, UP + 0.8, 0], fov: 60 });
      finale.push(...g.stampShots(R));
      finale.push(...g.saviorShots(R));
      if (R.turnAt != null && W.preSky) {
        // 다음 단계로: 돌아선 생존자들 뒤 높은 데서 다리 너머 구름 위 선착장(미리 세운 3단계 구명보트)까지 내려다본다 — 생존자들 머리 위로
        // 구명보트가 보이게 높이, 돌아서기가 끝날 때(장면 끝) 다 옮겨 간다. 이 카메라 그대로 3단계가 이어진다
        const side = g.coin();
        const zb = W.preSky.dz; // 선착장 가운데(앞쪽 −z)
        const zr = W.hd + 3.6; // 다음 층 발판 뒤 끝
        finale.push({ t: R.turnAt - 0.35, kind: 'look', p0: [side * (W.hw * 0.3 + 1.5), UP + 6.5, zr + 3], p1: [side * (W.hw * 0.2 + 1), UP + 8.5, zr + 1], q0: [0, UP + 0.8, -W.hd * 0.3], q1: [0, UP + 0.2, zb * 0.62], dur: FIN.TURN + 0.6, fov: 56, k: 5 });
      } else if (R.turnAt != null) {
        // 다음 단계로: 달릴 채비를 하는 생존자들 앞에서 조금 물러나며 — 이 카메라 그대로 3단계가 이어진다
        const side = g.coin();
        finale.push({ t: R.turnAt - 0.35, kind: 'look', p0: [side * (W.hw * 0.3 + 1.5), UP + 2.4, -W.hd - 6.5], p1: [side * (W.hw * 0.25 + 1), UP + 2.9, -W.hd - 8.5], q0: [0, UP + 0.9, W.hd * 0.15], dur: FIN.TURN + 2.5, fov: 58, k: 5 });
      } else finale.push({ t: R.tEnd - 0.1, kind: 'upper', lift: UP, zoom: 1.12, yaw0: -0.2, sway: [0.25, 0.35] });
    }
    return { focus, finaleAt, finale };
  },

  // 줄이 다 보이게 조금 낮은 각도로
  endView(g) {
    const F = g.world;
    return g.fitView(
      [
        [-F.hw - 0.5, 0, -F.hd - 0.3],
        [F.hw + 0.5, 0, -F.hd - 0.3],
        [-F.hw - 0.5, 0, F.hd + 1.2],
        [F.hw + 0.5, 0, F.hd + 1.2],
        [-F.hw, 4.6, -F.hd],
        [F.hw, 4.6, -F.hd],
      ],
      0.62,
      40,
      0.8,
    );
  },

  // 참가자 폰(내 캐릭터 따라가기): 이 사람이 실제로 떨어지는 순간 — 이름표는 그보다 먼저 빨간 ✗ 가 되기도 하니(결과가 나오면 바로) 어두운 화면은 이 때에 맞춘다
  //   (줄이 투둑 끊어지는 때 · 시간 초과는 서 있던 바닥이 꺼지는 때)
  outAt(g, c) {
    const p = c.plan;
    if (p?.kind === 'timeout') return p.dropAt ?? null;
    const t = g.world.holes[c.pick]?.snapAt;
    return Number.isFinite(t) ? t : null;
  },

  tag(g, c, tau) {
    const p = c.plan;
    const W = g.world;
    const R = g.rv;
    const fade = (t) => (t < OUT_TAG && c.vis ? g.head(c, 'out', 1 - t / OUT_TAG) : null);
    if (p.kind === 'timeout') return p.dropAt == null || tau < p.dropAt ? g.head(c, 'ask') : fade(tau - p.dropAt);
    if (!c.vis) return null;
    const h = W.holes[c.pick];
    if (tau >= h.snapAt) return fade(tau - h.snapAt);
    if (p.kind === 'safe') {
      if (tau >= R.upperAt) return tau >= h.exitAt ? g.head(c, 'safe') : null;
      return g.head(c, tau >= h.zipAt ? 'safe' : 'name');
    }
    if (p.kind === 'sniped') return g.head(c, tau >= h.snipeAt ? 'out' : 'name');
    if ((h.rk === 'shared' || h.rk === 'late') && tau >= R.tenseAt) return g.head(c, 'out');
    return g.head(c, 'name');
  },

  hud(g, R, tau) {
    const W = g.world;
    if (tau < R.end) {
      let run = 0;
      let solo = 0;
      let shared = 0;
      for (const c of R.runners) {
        if (tau < c.plan.A + T.DIVE) run++;
        else if (W.holes[c.pick].grabs.length === 1) solo++;
        else shared++;
      }
      return `달리는 중 ${fmt(run)} · 혼자 ${fmt(solo)} · 같이 ${fmt(shared)}`;
    }
    let hang = 0;
    let up = 0;
    let fell = 0;
    let stamped = 0;
    for (const c of R.runners) {
      const h = W.holes[c.pick];
      if (c.plan.stamp && tau >= c.plan.stamp.t && !(c.plan.revive && tau >= c.plan.revive.at)) stamped++;
      else if (tau >= h.snapAt) fell++;
      else if (tau >= h.zipAt) up++;
      else hang++;
    }
    for (const c of R.timeouts) if (tau >= c.plan.dropAt) fell++;
    return `매달림 ${fmt(hang)} · 올라감 ${fmt(up)} · 추락 ${fmt(fell)}${stamped ? ` · 반려 ${fmt(stamped)}` : ''}`;
  },

  stamp(g, R) {
    return g.stampText(R, '추락');
  },
};
