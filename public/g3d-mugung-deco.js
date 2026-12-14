// 무궁화 꽃이 피었습니다 — 들판 둘레 구조물(2026-12-09 사장님 "게임의 디자인과 배경 등을 업그레이드 … 더 역동감 있게 … 구조물들을 추가해봐")
// 예전 들판은 잔디 줄무늬 · 나무 두 줄뿐이라 가장 휑했다. 운동회장처럼 꾸민다:
//   양옆 관중석(응원하는 관중이 폴짝거리고, 로아가 돌아보면 같이 얼어붙는다) · 들판 가장자리 깃발 장대(펄럭임) ·
//   출발선 양옆 탑과 만국기 · 결승선 깃대 사이 만국기 · 로아 무대 양옆 풍선 다발(흔들림) · 가장자리 꽃밭.
// 게임 진행과는 무관한 장식이다 — 사람이 달리는 들판(가장자리 선 안쪽)과 우승자가 서는 자리에는 아무것도 놓지 않는다.
// 자리(mugungDecoLayout)는 three 없이 계산한다 → tests/scenery.mjs.
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3 } from './vendor/three.min.js';
import { merge, rng } from './g3d-util.js';

export const MGD = { STAND_LEN: 11, STAND_ROWS: 4, ROW_D: 0.95, ROW_H: 0.62, FLAG_GAP: 9, GATE_H: 5.2, SAG: 0.7 };
const COLORS = [0xf04452, 0xffb331, 0x1f6fe8, 0x2fbf71, 0xffffff, 0xff8fb8];
const SHIRTS = [0xf04452, 0xffb331, 0x1f6fe8, 0x2fbf71, 0x8e5bd6, 0xff8fb8, 0x36c5d6, 0xf4f6f8];

// Y: g3d-mugung.js layout(n) — { hw 출발선 반폭, len 결승선 → 맨 앞줄, depth 줄 깊이 }. 결승선 z = 0, 로아 z = gjZ(−5), 들판은 +z.
// 들판 폭은 결승선에 가까울수록 좁아진다: 거리 u(0 출발 ~ 1 결승)에서 반폭 = hw·(1 − 0.3u²).
export function mugungDecoLayout(Y, gjZ = -5) {
  const rnd = rng(Math.round(Y.hw * 97 + Y.len * 13) + 3);
  const zBack = Y.len + Y.depth;
  const side = Math.max(Y.hw, 9); // 나무 줄이 서는 기준(g3d-mugung.js field)
  const edge = (z) => (Y.hw + 1.6) * (1 - 0.3 * (1 - Math.min(1, Math.max(0, z / Y.len))) ** 2); // 그 z 에서 들판 가장자리 선
  // 땅에 쓴 글자(50m · 100m · 150m · 얼음 — g3d-mugung.js field)가 놓이는 z: 가장자리 선 바로 밖이라 연석 · 깃발 · 꽃을 그 자리에서는 비운다
  const labels = [0.25, 0.384, 0.5, 0.75].map((k) => k * Y.len);
  const onLabel = (z, pad = 1.5) => labels.some((lz) => Math.abs(z - lz) < pad);
  // 관중석: 나무 줄 자리(side+4 ~ side+7)에 세우고 그 구간 나무는 뺀다(g3d-mugung.js 가 skipTree 로 묻는다)
  const standX = side + 6.2;
  const nStand = Y.len > 56 ? 2 : 1;
  const stands = [];
  for (let k = 0; k < nStand; k++) {
    const z = nStand === 1 ? Y.len * 0.5 : Y.len * (0.3 + k * 0.42);
    for (const s of [-1, 1]) stands.push({ x: s * standX, z, s });
  }
  // 관중: 관중석 줄마다 띄엄띄엄
  const crowd = [];
  for (const st of stands) {
    for (let r = 0; r < MGD.STAND_ROWS; r++) {
      for (let x = -MGD.STAND_LEN / 2 + 0.5; x <= MGD.STAND_LEN / 2 - 0.5; x += 0.78) {
        if (rnd() < 0.14) continue;
        crowd.push({ x: st.x + st.s * (r * MGD.ROW_D + 0.1), y: 0.5 + r * MGD.ROW_H, z: st.z + x + (rnd() - 0.5) * 0.2, ph: rnd() * 6.28, sp: 0.8 + rnd() * 0.5, color: SHIRTS[Math.floor(rnd() * SHIRTS.length)] });
      }
    }
  }
  // 깃발 장대: 들판 가장자리 선 바로 밖, 출발선 ~ 결승선 앞(결승선 깃대와 겹치지 않게)
  const flags = [];
  for (let z0 = 7, i = 0; z0 < Y.len - 3; z0 += MGD.FLAG_GAP, i++) {
    let z = z0;
    while (onLabel(z, 1.9)) z += 1; // 글자 자리면 그 뒤로 민다
    for (const s of [-1, 1]) flags.push({ x: s * (edge(z) + 1.0), z, color: COLORS[i % COLORS.length], ph: rnd() * 6.28 });
  }
  // 출발선 양옆 탑 + 만국기(사람 머리 · 이름표 위로)
  const gate = { z: Y.len + 0.6, x: Y.hw + 2.6, h: MGD.GATE_H };
  // 결승선 깃대(±(hw·0.7 + 3.3), 높이 4) 사이 만국기
  const finish = { z: 0, x: Y.hw * 0.7 + 3.3, h: 4 };
  // 풍선 다발: 로아 무대 양옆(우승자가 서는 x ±4.4 ~ ±10.2 바깥)
  const balloons = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) balloons.push({ ax: s * 12.4, az: gjZ + 0.4, dx: (rnd() - 0.5) * 1.5, dz: (rnd() - 0.5) * 1.5, y: 3.0 + rnd() * 1.4, color: COLORS[(k + (s > 0 ? 2 : 0)) % COLORS.length], ph: rnd() * 6.28 });
  }
  // 꽃밭: 가장자리 선과 나무 줄 사이
  const flowers = [];
  for (let z = 2; z < zBack + 2; z += 1.5 + rnd() * 1.6) {
    if (onLabel(z, 2)) continue;
    for (const s of [-1, 1]) {
      const x0 = edge(z) + 2.1 + rnd() * 0.9;
      for (let k = 0; k < 3; k++) flowers.push({ x: s * (x0 + (rnd() - 0.5) * 0.7), z: z + (rnd() - 0.5) * 0.8, s: 0.7 + rnd() * 0.6, color: [0xff6fa8, 0xffffff, 0xffd23f, 0xff8fb8][Math.floor(rnd() * 4)] });
    }
  }
  return { zBack, side, standX, stands, crowd, flags, gate, finish, balloons, flowers, labels, edge };
}

// 그 자리에 나무를 심지 않는다(관중석 앞뒤)
export const skipTree = (L, x, z) => L.stands.some((st) => Math.sign(x) === st.s && Math.abs(z - st.z) < MGD.STAND_LEN / 2 + 1.6);

const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(1, 1, 1), _up = new Vector3(0, 1, 0), _c = new Color();

// grp 에 넣는다(치우는 것은 g3d-mugung.js hide 의 dropGroup). 돌려주는 값: { layout, step(dt, frozen) }
export function buildMugungDeco(grp, Y, gjZ = -5) {
  const L = mugungDecoLayout(Y, gjZ);
  const lam = (color, extra = {}) => new MeshLambertMaterial({ color, flatShading: true, ...extra });
  const put = (geos, mat) => { if (geos.length) grp.add(new Mesh(merge(geos), mat)); };
  const inst = (geo, mat, n) => { const m = new InstancedMesh(geo, mat, n); m.frustumCulled = false; grp.add(m); return m; };
  const box = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z);

  // 관중석: 계단 단(크림) · 뒤 벽과 지붕(파랑) · 기둥(흰색)
  const steps = [], roof = [], posts = [];
  for (const st of L.stands) {
    for (let r = 0; r < MGD.STAND_ROWS; r++) steps.push(box(MGD.ROW_D, 0.5 + r * MGD.ROW_H, MGD.STAND_LEN, st.x + st.s * r * MGD.ROW_D, (0.5 + r * MGD.ROW_H) / 2, st.z));
    const back = st.x + st.s * (MGD.STAND_ROWS * MGD.ROW_D - 0.3);
    const topY = 0.5 + MGD.STAND_ROWS * MGD.ROW_H + 2.3;
    roof.push(box(0.16, topY, MGD.STAND_LEN, back, topY / 2, st.z), new BoxGeometry(MGD.STAND_ROWS * MGD.ROW_D + 1.1, 0.14, MGD.STAND_LEN + 0.6).rotateZ(st.s * 0.16).translate(st.x + st.s * (MGD.STAND_ROWS * MGD.ROW_D * 0.5 - 0.5), topY + 0.1, st.z));
    for (const dz of [-1, 1]) posts.push(new CylinderGeometry(0.07, 0.07, topY - 0.3, 6).translate(st.x - st.s * 0.35, (topY - 0.3) / 2 + 0.3, st.z + dz * (MGD.STAND_LEN / 2 - 0.2)));
  }
  put(steps, lam(0xf3ead6));
  put(roof, lam(0x1f6fe8));
  // 흰 것: 관중석 기둥 · 깃발 장대 · 출발 탑
  const G = L.gate;
  put([
    ...posts,
    ...L.flags.map((f) => new CylinderGeometry(0.045, 0.06, 3.2, 5).translate(f.x, 1.6, f.z)),
    ...[-1, 1].flatMap((s) => [new CylinderGeometry(0.2, 0.26, G.h, 8).translate(s * G.x, G.h / 2, G.z), new SphereGeometry(0.34, 8, 6).translate(s * G.x, G.h + 0.24, G.z)]),
    ...[-1, 1].map((s) => new CylinderGeometry(0.03, 0.03, 3.2, 4).translate(s * 12.4, 1.6, gjZ + 0.4)), // 풍선 줄을 묶은 말뚝
  ], lam(0xf4f6f8));

  // 만국기(출발선 · 결승선): 늘어진 줄을 따라 작은 삼각 깃발
  const buntAt = [[G.z, G.x, G.h + 0.1], [L.finish.z, L.finish.x, L.finish.h]];
  const nB = buntAt.map(([, x]) => Math.max(8, Math.round((x * 2) / 0.8)));
  const bunting = inst(new ConeGeometry(0.2, 0.44, 3, 1).rotateX(Math.PI).scale(1, 1, 0.12).translate(0, -0.22, 0), new MeshLambertMaterial({ color: 0xffffff, side: 2 }), nB[0] + nB[1]);
  let bi = 0;
  buntAt.forEach(([z, x, h], k) => {
    for (let i = 0; i < nB[k]; i++, bi++) {
      const u = ((i + 0.5) / nB[k]) * 2 - 1;
      bunting.setMatrixAt(bi, _m.makeTranslation(u * x, h - MGD.SAG * (1 - u * u), z));
      bunting.setColorAt(bi, _c.setHex(COLORS[i % 4]));
    }
  });
  // 꽃밭
  const flowers = inst(new DodecahedronGeometry(0.2, 0).translate(0, 0.22, 0), lam(0xffffff), L.flowers.length);
  L.flowers.forEach((f, i) => {
    flowers.setMatrixAt(i, _m.makeScale(f.s, f.s, f.s).setPosition(f.x, 0, f.z));
    flowers.setColorAt(i, _c.setHex(f.color));
  });
  // 움직이는 것: 관중(몸통 + 머리) · 깃발 · 풍선
  const body = inst(new BoxGeometry(0.46, 0.62, 0.34).translate(0, 0.31, 0), lam(0xffffff), L.crowd.length);
  const head = inst(new BoxGeometry(0.36, 0.34, 0.34).translate(0, 0.82, 0), lam(0xf2c9a0), L.crowd.length);
  L.crowd.forEach((c, i) => body.setColorAt(i, _c.setHex(c.color)));
  const flags = inst(new ConeGeometry(0.32, 1.05, 3, 1).rotateZ(-Math.PI / 2).scale(1, 1, 0.1).translate(0.52, 0, 0), new MeshLambertMaterial({ color: 0xffffff, side: 2 }), L.flags.length);
  L.flags.forEach((f, i) => flags.setColorAt(i, _c.setHex(f.color)));
  const balloons = inst(new SphereGeometry(0.46, 10, 8).scale(1, 1.18, 1), new MeshLambertMaterial({ color: 0xffffff }), L.balloons.length);
  L.balloons.forEach((b, i) => balloons.setColorAt(i, _c.setHex(b.color)));
  for (const m of [bunting, flowers, body, flags, balloons]) if (m.instanceColor) m.instanceColor.needsUpdate = true;

  let time = 0, still = 0; // still: 0 응원 중 ~ 1 얼어붙음
  // frozen: 로아가 돌아보는 동안 true — 관중도 숨을 죽인다(폴짝임이 잦아든다)
  function step(dt, frozen = false) {
    time += dt;
    still += ((frozen ? 1 : 0) - still) * Math.min(1, dt * 9);
    const amp = 0.2 * (1 - still);
    L.crowd.forEach((c, i) => {
      const y = c.y + Math.abs(Math.sin(time * 5.2 * c.sp + c.ph)) * amp;
      _m.makeTranslation(c.x, y, c.z);
      body.setMatrixAt(i, _m);
      head.setMatrixAt(i, _m);
    });
    body.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
    L.flags.forEach((f, i) => {
      _q.setFromAxisAngle(_up, Math.PI / 2 + 0.35 * Math.sin(time * 3.1 + f.ph) + 0.18 * Math.sin(time * 7.3 + f.ph * 2)); // 깃발은 결승선 쪽(−z)으로 날린다
      flags.setMatrixAt(i, _m.compose(_p.set(f.x, 2.9, f.z), _q, _s));
    });
    flags.instanceMatrix.needsUpdate = true;
    L.balloons.forEach((b, i) => {
      balloons.setMatrixAt(i, _m.makeTranslation(b.ax + b.dx + Math.sin(time * 0.9 + b.ph) * 0.22, b.y + Math.sin(time * 1.3 + b.ph * 1.7) * 0.16, b.az + b.dz + Math.cos(time * 0.8 + b.ph) * 0.18));
    });
    balloons.instanceMatrix.needsUpdate = true;
  }
  step(0);
  return { layout: L, step };
}
