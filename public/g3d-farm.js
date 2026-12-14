// 들판 게임(눈치게임 1 · 2단계)의 길가 구조물 — (2026-12-09 사장님 "더 역동감 있게 새로운 어떤 길이나 구조물들을 추가해봐")
// 예전에는 모래 길 양옆이 꽃 · 덤불 · 숲뿐이었다. 길을 따라 나무 울타리와 깃발 장대, 출발선 양옆에 출발 기둥과 만국기,
// 숲 뒤로 풍차(날개가 돈다) · 헛간과 사일로 · 온실, 길가에 허수아비와 건초 더미를 세운다(행사 주제 = 농업).
// 게임 진행과는 무관한 장식이다 — 달리는 길(양옆 울타리 안쪽)과 구멍 들판에는 아무것도 놓지 않는다.
// - 자리(farmLayout)는 three 없이 계산한다 → tests/scenery.mjs 가 '길을 막지 않는다'를 본다.
// - 같은 색 도형은 한 도형으로 묶는다(merge). 큰 화면 그리기 호출 +15.
import { BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, Vector3 } from './vendor/three.min.js';
import { merge, rng } from './g3d-util.js';

export const FARM = { POST_GAP: 2.2, FLAG_EVERY: 4, GATE_H: 5.6, GATE_SAG: 0.7 }; // GATE_SAG: 만국기 줄이 가운데에서 늘어지는 깊이
const FLAG_COLORS = [0xf04452, 0xffb331, 0x1f6fe8, 0x2fbf71, 0xffffff];

// F: game3d.js 의 world(hw · hd · cwHalf · zS · zBack · pre). 들판(구멍)은 z −hd ~ hd, 달리는 길은 hd ~ zS, 기다리는 줄은 zS ~ zBack.
export function farmLayout(F) {
  const half = F.cwHalf + 0.8; // 모래 길 반폭(paintGround 와 같다)
  const X = Math.max(F.hw, F.cwHalf, F.pre?.hw ?? 0) + 2.6; // 숲 첫 줄 안쪽(placeDecor 와 같은 식)
  const rnd = rng(Math.round(F.zS * 31 + F.cwHalf * 17) + 5);
  const zA = F.hd + 1.0, zB = F.zS - 0.5;
  const fenceX = half + 0.28;
  const posts = [], flags = [];
  const nPost = Math.max(2, Math.round((zB - zA) / FARM.POST_GAP) + 1);
  const gap = (zB - zA) / (nPost - 1);
  for (let i = 0; i < nPost; i++) {
    const z = zA + i * gap;
    for (const side of [-1, 1]) {
      posts.push({ x: side * fenceX, z });
      if (i % FARM.FLAG_EVERY === 1) flags.push({ x: side * fenceX, z, color: FLAG_COLORS[(flags.length >> 1) % FLAG_COLORS.length], ph: rnd() * 6.28 });
    }
  }
  const len = F.zS - F.hd;
  const farX = X + 13; // 숲 세 줄(X ~ X+6.5) 뒤 빈 풀밭
  return {
    half, X, fenceX,
    fence: { zA, zB, posts },
    flags,
    gate: { z: F.zS, x: half + 0.8, h: FARM.GATE_H, sag: FARM.GATE_SAG },
    windmill: { x: -farX, z: F.hd * 0.2, h: 9.5, r: 4.6 },
    barn: { x: farX + 1, z: F.hd + len * 0.38, w: 7, d: 9, h: 4.4 },
    silo: { x: farX + 7.4, z: F.hd + len * 0.38 - 3, r: 1.7, h: 8.2 },
    greenhouse: { x: -farX, z: F.hd + len * 0.72, r: 2.7, len: 9 },
    scarecrows: [{ x: -(half + 1.5), z: F.hd + 2.6, ry: 0.5 }, { x: half + 1.6, z: F.hd + len * 0.55, ry: -0.6 }],
    bales: [
      { x: -(half + 1.7), z: F.zS + 1.2, ry: 0.2, up: 0 }, { x: -(half + 2.9), z: F.zS + 1.5, ry: 0.5, up: 0 }, { x: -(half + 2.3), z: F.zS + 1.3, ry: 0.3, up: 1 },
      { x: half + 1.8, z: F.zS + 1.3, ry: -0.3, up: 0 }, { x: half + 3.0, z: F.zS + 1.1, ry: 0.1, up: 0 },
      { x: farX - 3.5, z: F.hd + len * 0.38 + 6.5, ry: 0.4, up: 0 }, { x: farX - 2.1, z: F.hd + len * 0.38 + 7.2, ry: 1.2, up: 0 },
    ],
  };
}

// 출발 기둥에 거는 세로 깃발 그림('출발' + 아래 체크무늬)
function gateTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#1f6fe8'; g.fillRect(0, 0, 128, 384);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#191f28' : '#ffffff'; g.fillRect(i * 32, 320 + j * 32, 32, 32); }
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 104px AppFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  g.fillText('출', 64, 92);
  g.fillText('발', 64, 222);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(1, 1, 1), _up = new Vector3(0, 1, 0), _c = new Color();

// 돌려주는 값: meshes(장면에 넣고 치우는 것은 부르는 쪽 — game3d.js placeProps), step(dt)
export function buildFarm(F, { lite = false } = {}) {
  const L = farmLayout(F);
  const meshes = [];
  const lam = (color, extra = {}) => new MeshLambertMaterial({ color, flatShading: true, ...extra });
  const put = (geos, mat) => { if (geos.length) meshes.push(new Mesh(merge(geos), mat)); };
  const box = (w, h, d, x, y, z, ry = 0) => new BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);

  // 울타리(기둥 + 가로대 두 줄) · 깃발 장대 · 출발문 기둥 — 나무색 한 덩어리
  const wood = [];
  for (const p of L.fence.posts) wood.push(box(0.16, 0.95, 0.16, p.x, 0.475, p.z));
  for (const side of [-1, 1]) for (const y of [0.42, 0.78]) wood.push(box(0.07, 0.1, L.fence.zB - L.fence.zA, side * L.fenceX, y, (L.fence.zA + L.fence.zB) / 2));
  for (const f of L.flags) wood.push(new CylinderGeometry(0.045, 0.06, 3.1, 5).translate(f.x, 1.55, f.z));
  for (const s of L.scarecrows) {
    wood.push(box(0.1, 2.1, 0.1, s.x, 1.05, s.z), box(1.5, 0.09, 0.09, s.x, 1.55, s.z, s.ry));
  }
  put(wood, lam(0x9a6a3c));

  // 출발 기둥: 출발선 양옆 흰 기둥 + 세로 깃발('출발', 앞뒤 두 장 — 뒤에서 봐도 글자가 뒤집히지 않게) + 꼭대기를 잇는 만국기 줄.
  // 가로 현수막은 달지 않는다 — 출발선 뒤 카메라에서 구멍 들판(달려갈 곳)을 가린다.
  const G = L.gate;
  put([-1, 1].flatMap((s) => [new CylinderGeometry(0.16, 0.2, G.h, 8).translate(s * G.x, G.h / 2, G.z), new SphereGeometry(0.3, 8, 6).translate(s * G.x, G.h + 0.2, G.z)]), lam(0xf4f6f8, { flatShading: false }));
  const tex = gateTexture();
  for (const s of [-1, 1]) for (const ry of [0, Math.PI]) {
    const b = new Mesh(new PlaneGeometry(1.05, 3.15), new MeshBasicMaterial({ map: tex }));
    b.position.set(s * (G.x + 0.72), G.h - 1.75, G.z + (ry ? -0.02 : 0.02));
    b.rotation.y = ry;
    meshes.push(b);
  }
  // 만국기: 기둥 꼭대기 사이에 늘어진 줄을 따라 작은 삼각 깃발(가늘어서 뒤가 가려지지 않는다)
  const nBunt = Math.max(8, Math.round((G.x * 2) / 0.75));
  const bunting = new InstancedMesh(new ConeGeometry(0.2, 0.42, 3, 1).rotateX(Math.PI).scale(1, 1, 0.12).translate(0, -0.21, 0), new MeshLambertMaterial({ color: 0xffffff, side: 2 }), nBunt);
  for (let i = 0; i < nBunt; i++) {
    const u = (i + 0.5) / nBunt;
    _m.makeTranslation((u * 2 - 1) * G.x, G.h + 0.1 - G.sag * (1 - (u * 2 - 1) ** 2), G.z);
    bunting.setMatrixAt(i, _m);
    bunting.setColorAt(i, _c.setHex(FLAG_COLORS[i % FLAG_COLORS.length]));
  }
  bunting.instanceMatrix.needsUpdate = true;
  if (bunting.instanceColor) bunting.instanceColor.needsUpdate = true;
  meshes.push(bunting);

  // 숲 뒤 농장: 풍차 탑 · 사일로 · 헛간 흰 테두리(크림색) / 헛간 몸 · 풍차 지붕(빨강) / 지붕(회색) / 건초(노랑) / 온실(반투명)
  const W = L.windmill, B = L.barn, S = L.silo, H = L.greenhouse;
  const roof = (w, d, h, x, y, z) => new CylinderGeometry(0.001, w / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4).scale(1, 1, d / w).translate(x, y + h / 2, z);
  put([
    new CylinderGeometry(1.15, 1.95, W.h, 6).translate(W.x, W.h / 2, W.z),
    new CylinderGeometry(S.r, S.r, S.h, 10).translate(S.x, S.h / 2, S.z),
    box(B.w + 0.14, 0.3, B.d + 0.14, B.x, B.h, B.z), box(1.7, 2.5, 0.12, B.x, 1.25, B.z + B.d / 2 + 0.02),
  ], lam(0xf3ead6));
  put([
    box(B.w, B.h, B.d, B.x, B.h / 2, B.z),
    new ConeGeometry(1.55, 1.7, 6).translate(W.x, W.h + 0.85, W.z),
    ...L.scarecrows.map((s) => new ConeGeometry(0.42, 0.42, 7).translate(s.x, 2.32, s.z)),
  ], lam(0xc8443a));
  put([
    roof(B.w + 0.9, B.d + 0.7, 2.5, B.x, B.h + 0.15, B.z),
    new SphereGeometry(S.r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(S.x, S.h, S.z),
  ], lam(0x6b7684));
  put([
    ...L.bales.map((b) => new CylinderGeometry(0.62, 0.62, 1.05, 10).rotateZ(Math.PI / 2).rotateY(b.ry).translate(b.x, 0.62 + b.up * 1.1, b.z)),
    ...L.scarecrows.map((s) => new SphereGeometry(0.27, 7, 6).translate(s.x, 1.98, s.z)),
  ], lam(0xe9c46a));
  // 허수아비 옷(파랑)
  put(L.scarecrows.map((s) => box(0.62, 0.8, 0.3, s.x, 1.22, s.z, s.ry)), lam(0x3f7fd6));
  // 온실: 반원 터널(반투명) + 뼈대
  put([new CylinderGeometry(H.r, H.r, H.len, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(H.x, 0, H.z)], new MeshLambertMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.72, side: 2, depthWrite: false }));
  put([0, 1, 2, 3].flatMap((k) => { const z = H.z - H.len / 2 + (k * H.len) / 3; return [new CylinderGeometry(H.r + 0.04, H.r + 0.04, 0.12, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(H.x, 0, z)]; }), new MeshLambertMaterial({ color: 0xffffff, side: 2 }));

  // 풍차 날개(돈다): 숲 너머 출발선 쪽에서 정면으로 보이게 +z 를 본다
  const blade = (k) => merge([new BoxGeometry(0.16, W.r, 0.06).translate(0, W.r / 2, 0), new BoxGeometry(0.95, W.r * 0.72, 0.03).translate(0.5, W.r * 0.58, 0)]).rotateZ((k * Math.PI) / 2);
  const blades = new Mesh(merge([blade(0), blade(1), blade(2), blade(3), new CylinderGeometry(0.3, 0.3, 0.5, 8).rotateX(Math.PI / 2)]), lam(0xfdfdfb));
  blades.position.set(W.x, W.h - 0.3, W.z + 1.75);
  meshes.push(blades);

  // 깃발(펄럭인다): 큰 화면만
  let flags = null;
  if (!lite && L.flags.length) {
    flags = new InstancedMesh(new ConeGeometry(0.3, 1.0, 3, 1).rotateZ(-Math.PI / 2).scale(1, 1, 0.1).translate(0.5, 0, 0), new MeshLambertMaterial({ color: 0xffffff, side: 2 }), L.flags.length);
    L.flags.forEach((f, i) => flags.setColorAt(i, _c.setHex(f.color)));
    if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
    meshes.push(flags);
  }

  let time = 0;
  function step(dt) {
    time += dt;
    blades.rotation.z = -time * 0.9;
    if (flags) {
      L.flags.forEach((f, i) => {
        _q.setFromAxisAngle(_up, 0.35 * Math.sin(time * 3.1 + f.ph) + 0.18 * Math.sin(time * 7.3 + f.ph * 2));
        _m.compose(_p.set(f.x, 2.82, f.z), _q, _s);
        flags.setMatrixAt(i, _m);
      });
      flags.instanceMatrix.needsUpdate = true;
    }
  }
  step(0);
  return { meshes, step, layout: L };
}
