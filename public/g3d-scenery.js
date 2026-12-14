// 바깥 게임 장면의 먼 풍경 — (2026-12-09 사장님 "게임의 디자인과 배경 등을 업그레이드 하고 더 역동감 있게 … 구조물들을 추가해봐")
// 예전에는 숲 뒤가 단색 하늘뿐이었다. 들판을 빙 둘러 가까운 언덕 · 먼 산(눈 덮인 봉우리) · 해를 세우고,
// 구름이 흘러가고 · 열기구가 떠다니고 · 새가 맴돈다. 게임 진행과는 무관한 장식이다(서버 · 판정과 상관없다).
// - 먼 것들은 안개(fog)를 받지 않는다: 안개 거리는 카메라 구도마다 바뀌어서(game3d.js updateCamera) 산이 보였다 안 보였다 한다.
//   대신 멀수록 옅은 색을 처음부터 칠해 둔다.
// - 같은 색 도형은 한 도형으로 묶는다(merge) — 그리기 호출은 큰 화면 9번 · 폰 5번.
// - 자리(sceneryLayout)는 three 없이 계산한다 → tests/scenery.mjs 가 '들판을 침범하지 않는다'를 본다.
import {
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from './vendor/three.min.js';
import { merge, rng } from './g3d-util.js';

export const SCENERY = {
  HILL_GAP: 34, // 들판 끝에서 가까운 언덕 안쪽 자락까지
  CLOUDS: 12,
  CLOUDS_LITE: 6,
  BALLOONS: 3,
  BIRDS: 7,
  WRAP: 300, // 구름이 이만큼 흘러가면 반대편에서 다시 나온다
};
const BALLOON_COLORS = [0xf04452, 0xffb331, 0x1f6fe8];
const SUN_A = Math.atan2(-1, -0.42); // 해가 걸리는 방향(가운데에서 본 각도)

// extent: 가운데에서 들판(숲 포함) 끝까지의 거리. 돌려주는 자리는 모두 가운데 기준.
export function sceneryLayout(extent, seed = 1, lite = false) {
  const rnd = rng(seed * 7919 + 17);
  const E = Math.max(30, extent);
  const hills = [], peaks = [];
  // 가까운 언덕: 낮고 둥글게, 두 겹으로 어긋나게
  const R1 = E + SCENERY.HILL_GAP;
  const nHill = 30;
  for (let i = 0; i < nHill; i++) {
    const a = ((i + rnd() * 0.6) / nHill) * Math.PI * 2;
    const r = 20 + rnd() * 14;
    const d = R1 + r + rnd() * 26;
    hills.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r, h: d * (0.06 + rnd() * 0.06), rot: rnd() * 6.28, sq: 0.7 + rnd() * 0.5 });
  }
  // 먼 산: 높고 뾰족하게, 큰 것은 눈을 인다. 높이는 거리에 비례 — 들판이 커져 산이 멀어져도 화면에서는 같은 높이로 보인다
  // (게임 카메라는 내려다보는 구도가 많아 지평선 위 15° 쯤까지만 화면에 든다 — 그보다 높으면 봉우리가 잘린다).
  // 해가 걸리는 쪽(SUN_A)은 산을 비워 골짜기로 둔다.
  const R2 = R1 + 95;
  const nPeak = 22;
  for (let i = 0; i < nPeak; i++) {
    const a = ((i + rnd() * 0.7) / nPeak) * Math.PI * 2;
    const r = 38 + rnd() * 26;
    const d = R2 + r * 0.4 + rnd() * 60;
    const k = 0.13 + rnd() * 0.12;
    const o = { x: Math.cos(a) * d, z: Math.sin(a) * d, r, h: d * k, snow: k > 0.19, rot: rnd() * 6.28, sq: 0.75 + rnd() * 0.4 };
    if (Math.abs(Math.atan2(Math.sin(a - SUN_A), Math.cos(a - SUN_A))) > 0.17) peaks.push(o);
  }
  const clouds = [];
  const nCloud = lite ? SCENERY.CLOUDS_LITE : SCENERY.CLOUDS;
  for (let i = 0; i < nCloud; i++) {
    clouds.push({
      x: (rnd() * 2 - 1) * SCENERY.WRAP,
      y: 30 + rnd() * 34,
      z: (rnd() < 0.5 ? -1 : 1) * (E + 40 + rnd() * 150), // 들판 바로 위가 아니라 앞뒤 하늘에(내려다보는 카메라에도 걸리게)
      s: 7 + rnd() * 9,
      v: 1.1 + rnd() * 1.6, // 흘러가는 빠르기(m/초)
    });
  }
  const balloons = [];
  if (!lite) {
    for (let i = 0; i < SCENERY.BALLOONS; i++) {
      const a = (i / SCENERY.BALLOONS) * Math.PI * 2 + 0.9 + rnd() * 0.8;
      const d = E + 30 + rnd() * 30;
      balloons.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: 13 + rnd() * 9, s: 1 + rnd() * 0.5, ph: rnd() * 6.28, drift: (rnd() < 0.5 ? -1 : 1) * (0.01 + rnd() * 0.012), color: BALLOON_COLORS[i % BALLOON_COLORS.length] });
    }
  }
  const birds = [];
  if (!lite) {
    for (let i = 0; i < SCENERY.BIRDS; i++) {
      const flock = i < 4 ? 0 : 1;
      birds.push({ flock, r: (flock ? E * 0.75 : E * 0.5) + 8 + (i % 4) * 2.4, y: (flock ? 26 : 19) + (i % 3) * 1.3, ph: flock * 2.4 + (i % 4) * 0.11, w: (flock ? -0.11 : 0.15) });
    }
  }
  // 해: 카메라가 주로 보는 쪽(−z · 출발선에서 들판 쪽), 산을 비워 둔 골짜기 위 낮게
  const sd = E + 330;
  const sun = { x: Math.cos(SUN_A) * sd, y: sd * 0.2, z: Math.sin(SUN_A) * sd, s: sd * 0.26 };
  return { extent: E, hills, peaks, clouds, balloons, birds, sun };
}

const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _up = new Vector3(0, 1, 0);

function sunTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,244,1)');
  grd.addColorStop(0.16, 'rgba(255,250,214,1)');
  grd.addColorStop(0.2, 'rgba(255,240,170,.55)');
  grd.addColorStop(0.5, 'rgba(255,236,170,.16)');
  grd.addColorStop(1, 'rgba(255,236,170,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// 구름 한 덩이: 크기가 다른 둥근 덩어리 다섯(아래는 납작하게)
function cloudGeo() {
  const parts = [[0, 0, 0, 1], [0.95, -0.08, 0.1, 0.72], [-0.9, -0.1, -0.05, 0.66], [0.4, 0.34, -0.1, 0.62], [-0.38, 0.28, 0.12, 0.56]];
  return merge(parts.map(([x, y, z, r]) => new IcosahedronGeometry(r, 1).scale(1, 0.62, 0.8).translate(x, y, z)));
}

export function createScenery(scene, { extent = 60, center = [0, 0], seed = 1, lite = false } = {}) {
  let L = null, statics = [], built = 0;
  const cx = center[0], cz = center[1];
  const meshes = [];
  const add = (m) => { m.frustumCulled = false; m.renderOrder = -5; scene.add(m); meshes.push(m); return m; };
  // 안개를 받지 않는 재질(멀수록 옅은 색을 직접 준다)
  const lam = (color, extra = {}) => new MeshLambertMaterial({ color, flatShading: true, fog: false, ...extra });
  const matHill = lam(0x7fc474), matPeak = lam(0x8fb5cf), matSnow = lam(0xf4f9ff);
  const matCloud = new MeshLambertMaterial({ color: 0xffffff, emissive: 0xbfd6e6, emissiveIntensity: 0.55, fog: false, flatShading: true });
  const sunTex = sunTexture();
  const sun = add(new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false })));
  sun.renderOrder = -9;

  function buildStatic(E) {
    for (const m of statics) { scene.remove(m); m.geometry.dispose(); }
    statics = [];
    L = sceneryLayout(E, seed, lite);
    built = L.extent;
    // 모양이 다 같은 원뿔로 보이지 않게: 한쪽으로 눌러 돌려 세운다(sq ≤ 1.2 라 자락은 r·1.2 를 넘지 않는다)
    const hill = (o, seg) => new ConeGeometry(o.r, o.h, seg, 1).scale(1, 1, o.sq).rotateY(o.rot).translate(cx + o.x, o.h / 2 - 0.4, cz + o.z);
    statics.push(add(new Mesh(merge(L.hills.map((o) => hill(o, 7))), matHill)));
    statics.push(add(new Mesh(merge(L.peaks.map((o) => hill(o, 6))), matPeak)));
    const snowy = L.peaks.filter((o) => o.snow);
    if (snowy.length) statics.push(add(new Mesh(merge(snowy.map((o) => new ConeGeometry(o.r * 0.345, o.h * 0.34, 6, 1).scale(1, 1, o.sq).rotateY(o.rot).translate(cx + o.x, o.h * 0.835 - 0.3, cz + o.z))), matSnow)));
    sun.position.set(cx + L.sun.x, L.sun.y, cz + L.sun.z);
    sun.scale.setScalar(L.sun.s);
  }
  buildStatic(extent);

  // 구름(흘러간다)
  const clouds = add(new InstancedMesh(cloudGeo(), matCloud, lite ? SCENERY.CLOUDS_LITE : SCENERY.CLOUDS));
  const cloudX = L.clouds.map((c) => c.x);
  // 열기구(천천히 맴돌며 오르내린다): 색 조각 · 흰 조각 · 바구니
  let bal = null;
  if (!lite) {
    const gore = (odd) => merge([0, 1, 2, 3].map((k) => new SphereGeometry(3, 3, 7, ((k * 2 + odd) * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.86).scale(1, 1.18, 1)));
    const A = add(new InstancedMesh(gore(0), new MeshLambertMaterial({ color: 0xffffff, fog: false, flatShading: true }), SCENERY.BALLOONS));
    const B = add(new InstancedMesh(gore(1), new MeshLambertMaterial({ color: 0xfffaf0, fog: false, flatShading: true }), SCENERY.BALLOONS));
    const K = add(new InstancedMesh(merge([new CylinderGeometry(0.62, 0.5, 0.75, 6).translate(0, -4.6, 0), new CylinderGeometry(1.25, 0.62, 1.5, 8, 1, true).translate(0, -3.3, 0)]), new MeshLambertMaterial({ color: 0x8a5a34, fog: false, flatShading: true, side: 2 }), SCENERY.BALLOONS));
    const col = new Color();
    L.balloons.forEach((b, i) => A.setColorAt(i, col.setHex(b.color)));
    if (A.instanceColor) A.instanceColor.needsUpdate = true;
    bal = [A, B, K];
  }
  // 새(날갯짓하며 맴돈다): 두 날개 삼각형 — 날갯짓은 위아래로 접었다 편다
  let birds = null;
  if (!lite) {
    // 날개 끝이 위로 들린 V 모양 — 위아래로 뒤집으면(y 배율 −1 ~ 1) 날갯짓으로 보인다
    const wing = (side) => new ConeGeometry(0.3, 1.5, 3, 1).scale(1, 1, 0.14).rotateZ((side * Math.PI) / 2).translate(-side * 0.75, 0, 0).rotateZ(-side * 0.5);
    birds = add(new InstancedMesh(merge([wing(1), wing(-1)]), new MeshBasicMaterial({ color: 0x3a4452, fog: false, side: 2 }), SCENERY.BIRDS));
  }

  let time = 0;
  function step(dt, camera) {
    time += dt;
    for (let i = 0; i < L.clouds.length; i++) {
      const c = L.clouds[i];
      cloudX[i] += c.v * dt;
      if (cloudX[i] > SCENERY.WRAP) cloudX[i] -= SCENERY.WRAP * 2;
      _m.makeScale(c.s * 1.5, c.s, c.s * 1.15).setPosition(cx + cloudX[i], c.y, cz + c.z);
      clouds.setMatrixAt(i, _m);
    }
    clouds.instanceMatrix.needsUpdate = true;
    if (bal) {
      L.balloons.forEach((b, i) => {
        const a = b.drift * time;
        const x = b.x * Math.cos(a) - b.z * Math.sin(a), z = b.x * Math.sin(a) + b.z * Math.cos(a);
        _q.setFromAxisAngle(_up, time * 0.12 + b.ph);
        _m.compose(_p.set(cx + x, b.y + Math.sin(time * 0.5 + b.ph) * 1.6, cz + z), _q, _s.setScalar(b.s));
        for (const m of bal) m.setMatrixAt(i, _m);
      });
      for (const m of bal) m.instanceMatrix.needsUpdate = true;
    }
    if (birds) {
      L.birds.forEach((b, i) => {
        const a = b.ph + time * b.w;
        const flap = Math.sin(time * 7 + i * 1.7); // −1(날개 내림) ~ 1(올림)
        _q.setFromAxisAngle(_up, -a + (b.w > 0 ? Math.PI : 0));
        _m.compose(_p.set(cx + Math.cos(a) * b.r, b.y + Math.sin(time * 0.9 + i) * 0.5 - flap * 0.1, cz + Math.sin(a) * b.r), _q, _s.set(1.5, flap * 1.5 || 0.01, 1.5));
        birds.setMatrixAt(i, _m);
      });
      birds.instanceMatrix.needsUpdate = true;
    }
    if (camera) sun.quaternion.copy(camera.quaternion); // 해는 늘 화면을 본다
  }
  step(0, null);

  return {
    step,
    get extent() { return built; },
    get layout() { return L; },
    // 들판이 커졌으면(다음 단계 맵을 이어 붙였을 때) 언덕 · 산만 다시 세운다 — 구름 · 열기구는 그대로 흘러간다
    fit(E) { if (E > built * 1.12) buildStatic(E); },
    setVisible(on) { for (const m of meshes) m.visible = on; },
    dispose() {
      for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.dispose?.(); }
      for (const mat of new Set(meshes.map((m) => m.material))) mat.dispose();
      sunTex.dispose();
      meshes.length = 0; statics = [];
    },
  };
}
