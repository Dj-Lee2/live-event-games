// 구슬 레이스 — 집 안 꾸밈과 장애물(g3d-marble.js 가 부른다).
// 거실: 책장(못 판 · 맨 아래 휴지통 칸 · 꼭대기 통) · 소파(세 갈래 — 쿠션길 · 지그재그길 · 지름길) · 러그 · 고양이(굽이 안쪽에서 낮잠 → 앞발) · 로봇청소기
// 부엌: 체크무늬 바닥 · 토스터(들어가서 '띵!') · 식탁(체크 식탁보 · 프라이팬) · 냉장고 · 빨대 미끄럼틀
// 욕실: 하늘색 타일 · 세면대(물 · 소용돌이 · 배수구 · 고무 오리 · 수도꼭지) · 욕조(물) · 샤워기(물줄기)
// 침실: 보라 카펫 · 세로 고리 받침 · 침대(이불 · 베개) · 침대 위 핀볼(범퍼 · 플리퍼) · 용수철 발사대 · 회오리(가운데 기둥 · 팔 · 바람 · 날리는 물건) ·
// 점프대 · 점프 고리 · 결승선 아치 · 당첨 단상(들어온 등수 판 — 장면이 정한다) · 구슬 바구니 · 곰인형
// 아이템 상자('?'): 못 판 맨 아래 '?' 칸 · 거실 바닥 · 식탁 · 침실 입구 · 회오리 꼭대기(2026-10-19 밤 — 탈락 없이 뒤로 날아가기 · 아이템)
// 방 사이는 벽과 문(빨대는 벽 높은 구멍으로). 이 파일의 값은 장면을 지을 때만 쓴다(모듈을 읽을 때는 g3d-marble.js 값을 쓰지 않는다 — 서로 부르는 사이).

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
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
  RepeatWrapping,
  RingGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from './vendor/three.min.js';
import { clamp, hash, lerp, merge, rng, smooth } from './g3d-util.js';
import { BOARD, BR, BUMPERS, HELIX, HW, NAMED, QBOX, QLAT, QSLOTS, S_FIN, SLOTX, SPOTS, frame } from './g3d-marble.js';

const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _y = new Vector3(0, 1, 0);

// 틀(길 s 자리) 안 자리 → 세상 자리: 옆 lx(+오른쪽) · 높이 ly(그대로) · 앞 la
const loc = (F, lx, ly, la) => new Vector3(F.x + F.rx * lx + Math.sin(F.h) * la, ly, F.z + F.rz * lx - Math.cos(F.h) * la);

// 틀에 맞춘 묶음(안에서는 오른쪽 = +x · 앞 = −z)
function frameGroup(K, F) {
  const g = new Group();
  g.position.set(F.x, 0, F.z);
  g.rotation.y = -F.h;
  K.grp.add(g);
  return g;
}

// 글씨 판(캔버스 글자 — 갈래 이름 · 등수)
function sign(K, text, { w = 8, h = 2.4, bg = '#ffffff', fg = '#2a1b3d', two = false } = {}) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = Math.max(64, Math.round((512 * h) / w));
  const t = cv.getContext('2d');
  t.fillStyle = bg;
  t.fillRect(0, 0, cv.width, cv.height);
  t.fillStyle = fg;
  t.font = `bold ${Math.round(cv.height * 0.56)}px AppFont, sans-serif`;
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  t.fillText(text, cv.width / 2, cv.height / 2 + 2);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  const m = new MeshBasicMaterial({ map: tex, side: two ? 0 : 2 });
  K.mats.push(m, tex);
  if (!two) return new Mesh(new PlaneGeometry(w, h), m);
  const g = new Group();
  g.add(new Mesh(new PlaneGeometry(w, h), m));
  const back = new Mesh(new PlaneGeometry(w, h), m);
  back.rotation.y = Math.PI;
  g.add(back);
  return g;
}

// '?' 아이템 무늬: 무지개 바탕 · 흰 물음표
function qTex(K) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const t = cv.getContext('2d');
  const gr = t.createLinearGradient(0, 0, 128, 128);
  ['#ff5a6e', '#ffd23f', '#4cc38a', '#4dabf7', '#a78bfa'].forEach((c, i) => gr.addColorStop(i / 4, c));
  t.fillStyle = gr;
  t.fillRect(0, 0, 128, 128);
  t.strokeStyle = '#ffffff';
  t.lineWidth = 8;
  t.strokeRect(6, 6, 116, 116);
  t.fillStyle = '#ffffff';
  t.font = 'bold 92px AppFont, sans-serif';
  t.textAlign = 'center';
  t.textBaseline = 'middle';
  t.fillText('?', 64, 70);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  K.mats.push(tex);
  return tex;
}

// 두 점 사이 막대(승강기 뼈대 · 회오리 팔)
function rod(a, b, r) {
  _v.set(b.x - a.x, b.y - a.y, b.z - a.z);
  const len = _v.length();
  _q.setFromUnitVectors(_y, _v.normalize());
  _m.compose(new Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), _q, new Vector3(1, 1, 1));
  return new CylinderGeometry(r, r, len, 6).applyMatrix4(_m);
}

// 체크무늬(타일 · 식탁보 · 결승선)
function checker(K, c1, c2, rx, ry) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const t = cv.getContext('2d');
  t.fillStyle = c1;
  t.fillRect(0, 0, 64, 64);
  t.fillStyle = c2;
  t.fillRect(0, 0, 32, 32);
  t.fillRect(32, 32, 32, 32);
  const tex = new CanvasTexture(cv);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = SRGBColorSpace;
  const m = new MeshLambertMaterial({ map: tex });
  K.mats.push(m, tex);
  return m;
}

// 길 s0~s1 둘레를 덮는 네모(바닥 무늬)
function bounds(s0, s1, pad) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  const f = {};
  for (let s = s0; s <= s1; s += 2) {
    frame(s, f);
    x0 = Math.min(x0, f.x);
    x1 = Math.max(x1, f.x);
    z0 = Math.min(z0, f.z);
    z1 = Math.max(z1, f.z);
  }
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 + 2 * pad, d: z1 - z0 + 2 * pad };
}

// 방 사이 벽(길에 직각 · 문 구멍): y0~y1 높이 · 반폭 hl
function wall(K, s, y0, y1, hl, color) {
  const F = frame(s, {});
  const g = frameGroup(K, F);
  const W = 130;
  const Hh = 56;
  const T = 1.6;
  const m = K.mat(color);
  const side = W / 2 - hl;
  K.add(new BoxGeometry(side, Hh, T), m, -(hl + side / 2), Hh / 2, 0, g);
  K.add(new BoxGeometry(side, Hh, T), m, hl + side / 2, Hh / 2, 0, g);
  K.add(new BoxGeometry(2 * hl, Hh - y1, T), m, 0, y1 + (Hh - y1) / 2, 0, g);
  if (y0 > 0.1) K.add(new BoxGeometry(2 * hl, y0, T), m, 0, y0 / 2, 0, g);
  // 문틀
  const fr = K.mat(0xffffff);
  K.add(new BoxGeometry(0.8, y1 - y0, T + 0.4), fr, -hl - 0.4, (y0 + y1) / 2, 0, g);
  K.add(new BoxGeometry(0.8, y1 - y0, T + 0.4), fr, hl + 0.4, (y0 + y1) / 2, 0, g);
  K.add(new BoxGeometry(2 * hl + 1.6, 0.8, T + 0.4), fr, 0, y1 + 0.4, 0, g);
  // 걸레받이
  K.add(new BoxGeometry(W, 1.2, T + 0.3), K.mat(0xd8c4a8), 0, 0.6, 0, g);
}

// 떨어진 공이 내려앉는 곳: 가구 윗면(소파 · 토스터 · 식탁 · 세면대 · 욕조 물 · 침대) — 없으면 바닥(0)
function surf(K, F, x0, x1, z0, z1, top, water = false) {
  K.surfaces.push({ x: F.x, z: F.z, rx: F.rx, rz: F.rz, fx: Math.sin(F.h), fz: -Math.cos(F.h), x0, x1, z0, z1, top, water });
}

export function groundAt(K, x, z) {
  let best = { y: 0, water: false };
  for (const s of K.surfaces ?? []) {
    const dx = x - s.x;
    const dz = z - s.z;
    const lx = dx * s.rx + dz * s.rz;
    const lz = -(dx * s.fx + dz * s.fz);
    if (lx >= s.x0 && lx <= s.x1 && lz <= s.z0 && lz >= s.z1 && s.top > best.y) best = { y: s.top, water: s.water };
  }
  return best;
}

export function buildSet(g, K) {
  const { mat, basic, add } = K;
  const rnd = rng(hash(7331));
  const N = NAMED;
  K.surfaces = [];

  // ── 바닥: 나무 마루 · 방마다 무늬(부엌 체크 타일 · 욕실 하늘색 타일 · 침실 보라 카펫) ──
  add(new PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), mat(0xc8935a), -100, -0.03, 250);
  {
    const k = bounds(N.kitchenIn[0] + 32, N.straw[0] + 6, 26);
    add(new PlaneGeometry(k.w, k.d).rotateX(-Math.PI / 2), checker(K, '#f4f4f0', '#3d4a5c', k.w / 8, k.d / 8), k.x, 0.004, k.z);
    const b = bounds(lerp(N.straw[0], N.straw[1], 0.6), N.bedroomIn[0], 24);
    add(new PlaneGeometry(b.w, b.d).rotateX(-Math.PI / 2), checker(K, '#e6f6fd', '#bfe3f4', b.w / 5, b.d / 5), b.x, 0.008, b.z);
    const r = bounds(N.bedroomIn[0], N.podium[1], 34);
    add(new PlaneGeometry(r.w, r.d).rotateX(-Math.PI / 2), mat(0xc9b6e4), r.x, 0.012, r.z);
    // 거실 러그
    const rug = bounds(N.floorA[0], N.floorTurn[1], 14);
    add(new PlaneGeometry(rug.w + 3, rug.d + 3).rotateX(-Math.PI / 2), mat(0x7a2f2a), rug.x, 0.006, rug.z);
    add(new PlaneGeometry(rug.w, rug.d).rotateX(-Math.PI / 2), mat(0xb5524a), rug.x, 0.01, rug.z);
  }
  // 방 사이 벽
  wall(K, N.kitchenIn[0] + 6, 0, 12, HW + 3, 0xf3e6cf);
  {
    // 빨대가 z 를 넘는 자리
    let s = N.straw[0];
    const f = {};
    const zW = frame(N.straw[0], {}).z + 6;
    while (s < N.straw[1] && frame(s, f).z < zW) s += 0.5;
    frame(s, f);
    const hx = f.x;
    const hy = f.y;
    const x0 = hx - 50;
    const x1 = hx + 95;
    const m = K.mat(0xe8f4f6);
    const T = 1.6;
    const Hh = 56;
    const hl = HW + 4;
    add(new BoxGeometry(hx - hl - x0, Hh, T), m, (x0 + hx - hl) / 2, Hh / 2, zW);
    add(new BoxGeometry(x1 - (hx + hl), Hh, T), m, (hx + hl + x1) / 2, Hh / 2, zW);
    add(new BoxGeometry(2 * hl, hy - 3, T), m, hx, (hy - 3) / 2, zW);
    add(new BoxGeometry(2 * hl, Hh - (hy + 9), T), m, hx, (hy + 9 + Hh) / 2, zW);
    add(new BoxGeometry(x1 - x0, 1.2, T + 0.3), K.mat(0xd8c4a8), (x0 + x1) / 2, 0.6, zW);
  }
  wall(K, N.bedroomIn[0] + 3, 0, 13, HW + 3, 0xf0dce8);

  // ── 거실 ──────────────────────────────────────────────
  // 책장(못 판 뒤 · 양옆 칸에 책) · 못 판 · 못 · 옆 벽 · 맨 아래 칸 칸막이 · 휴지통 칸(빨강 ✕)
  const wood = mat(0x8a5a34, { flat: true });
  add(new BoxGeometry(50, 40, 16), wood, 0, 20, BOARD.z - 8.02);
  add(new PlaneGeometry(27.6, 28.6), mat(0xf2d7a6), 0, 26, BOARD.z + 0.02);
  {
    const shelves = [];
    const books = [];
    for (const sx of [-1, 1]) {
      for (let y = 4; y < 40; y += 7) {
        shelves.push(new BoxGeometry(10.5, 0.6, 3).translate(sx * 19.2, y, BOARD.z + 1.4));
        let x = sx * 14.6;
        while (Math.abs(x) < 24) {
          const w = 0.9 + rnd() * 0.7;
          const hh = 3.8 + rnd() * 2.2;
          books.push([new BoxGeometry(w, hh, 2.4).translate(x + (sx * w) / 2, y + 0.3 + hh / 2, BOARD.z + 1.4), rnd()]);
          x += sx * (w + 0.12);
        }
      }
    }
    add(merge(shelves), wood);
    const bookCols = [0xe24b4a, 0x378add, 0x1d9e75, 0xef9f27, 0x7f77dd, 0xd4537e, 0x5f5e5a];
    bookCols.forEach((col, i) => {
      const list = books.filter(([, u]) => Math.floor(u * bookCols.length) === i).map(([geo]) => geo);
      if (list.length) add(merge(list), mat(col, { flat: true }));
    });
    const pegs = [];
    const heads = [];
    for (let r = 0; r < 12; r++) {
      const y = 37 - r * 2.15;
      const off = r % 2 ? 1.45 : 0;
      for (let x = -11.6 + off; x <= 11.7; x += 2.9) {
        if (BUMPERS.some((b) => Math.hypot(b.x - x, b.y - y) < 2.2)) continue;
        pegs.push(new CylinderGeometry(0.2, 0.2, 1.6, 6).rotateX(Math.PI / 2).translate(x, y, BOARD.z + 0.8));
        heads.push(new SphereGeometry(0.34, 8, 6).translate(x, y, BOARD.z + 1.6));
      }
    }
    add(merge(pegs), mat(0xb8862e));
    add(merge(heads), mat(0xffd36b));
    // 핀볼 범퍼(2026-10-19 밤 사장님 "처음 시작해서 내려올 때 핀볼처럼 툭툭 치는 장애물")
    const pbBase = mat(0xffffff);
    const pbRing = mat(0xffd23f, { flat: true });
    K.anim.pbumps = BUMPERS.map((b) => {
      add(new CylinderGeometry(1.15, 1.25, 1.6, 16).rotateX(Math.PI / 2), pbBase, b.x, b.y, BOARD.z + 0.8);
      add(new TorusGeometry(1.25, 0.18, 6, 20), pbRing, b.x, b.y, BOARD.z + 1.62);
      const cap = add(new CylinderGeometry(0.95, 0.95, 0.4, 16).rotateX(Math.PI / 2), mat(0xe24b4a, { glow: 0x3a0a0a }), b.x, b.y, BOARD.z + 1.75);
      return { cap, x: b.x, y: b.y };
    });
    const rails = [];
    for (const sx of [-1, 1]) rails.push(new BoxGeometry(0.7, 29, 2.8).translate(sx * 13.95, 26, BOARD.z + 1.4));
    for (let i = 0; i <= SLOTX.length; i++) {
      const x = i === 0 ? SLOTX[0] - 1.45 : i === SLOTX.length ? SLOTX[SLOTX.length - 1] + 1.45 : (SLOTX[i - 1] + SLOTX[i]) / 2;
      rails.push(new BoxGeometry(0.34, 2.4, 2.8).translate(x, 13.2, BOARD.z + 1.4));
    }
    add(merge(rails), mat(0xff8a2a, { flat: true }));
    const qm = new MeshLambertMaterial({ map: qTex(K), emissive: 0x333333 });
    K.mats.push(qm);
    K.qMat = qm;
    K.anim.qslots = QSLOTS.map((b) => add(new BoxGeometry(2.5, 2.2, 0.3), qm, SLOTX[b], 13.2, BOARD.z + 0.25));
    // 꼭대기 통(앞 칸막이 문이 출발 때 열린다)
    const tray = mat(0xffc23a, { flat: true });
    add(new BoxGeometry(28.8, 0.6, 15.6), tray, 0, 40.3, BOARD.z - 7.8);
    for (const sx of [-1, 1]) add(new BoxGeometry(0.6, 4.2, 15.6), tray, sx * 14.4, 42.3, BOARD.z - 7.8);
    add(new BoxGeometry(28.8, 4.2, 0.6), tray, 0, 42.3, BOARD.z - 15.6);
    const gate = add(new BoxGeometry(28.8, 3.6, 0.5), mat(0xe24b4a, { flat: true }), 0, 42.4, BOARD.z - 0.3);
    gate.userData.y0 = 42.4;
    K.anim.gate = gate;
  }
  // 소파(세 갈래 아래) · 등받이 · 쿠션
  {
    const F = frame(N.fork[0], {});
    const fg = frameGroup(K, F);
    const len = N.fork[1] - N.fork[0];
    const sofa = mat(0x4f6fbf, { flat: true });
    const cush = mat(0x6f8fe0, { flat: true });
    add(new BoxGeometry(46, 4.4, len + 8), sofa, 0, 2.2, -len / 2, fg);
    surf(K, F, -23, 23, 4, -len - 4, 5.6);
    add(new BoxGeometry(8, 18, len + 8), sofa, -27, 9, -len / 2, fg);
    for (let i = 0; i < 3; i++) add(new BoxGeometry(44, 1.2, len / 3 - 1), cush, 0, 5.0, -len / 6 - (i * len) / 3, fg);
    for (let i = 0; i < 4; i++) add(new BoxGeometry(6, 9, 10).rotateZ(-0.25), cush, -21, 10, -8 - i * (len / 4), fg);
  }
  // 세 갈래 레일(쿠션길 분홍 · 지그재그길 주황 · 지름길 노랑 — 구멍) · 갈래 사이 칸막이 · 쿠션 · 범퍼 기둥 · 갈래 이름판
  {
    const [a, b] = N.fork;
    const len = b - a;
    const cols = [0xff8fb8, 0xff8a2a, 0xffd23f];
    const f = {};
    for (let br = 0; br < 3; br++) {
      const pos = [];
      const nor = [];
      const idx = [];
      const rail = [];
      let n = 0;
      for (let v = 0; v <= len + 0.01; v += 0.5) {
        frame(a + v, f);
        const w = smooth(v / 12) * (1 - smooth((v - (len - 12)) / 12));
        const c = (br - 1) * 11 * w;
        const hw = lerp(HW, 4, w);
        pos.push(f.x + f.rx * (c - hw), f.y, f.z + f.rz * (c - hw), f.x + f.rx * (c + hw), f.y, f.z + f.rz * (c + hw));
        nor.push(0, 1, 0, 0, 1, 0);
        if (n) idx.push(2 * n - 2, 2 * n - 1, 2 * n, 2 * n - 1, 2 * n + 1, 2 * n);
        n++;
        if (w > 0.6 && Math.round(v * 2) % 2 === 0) for (const sd of [-1, 1]) rail.push(new BoxGeometry(0.3, 0.9, 0.55).rotateY(-f.h).translate(f.x + f.rx * (c + sd * hw), f.y + 0.45, f.z + f.rz * (c + sd * hw)));
      }
      add(stripGeo(pos, nor, idx), mat(cols[br], { double: true }));
      if (rail.length) add(merge(rail), mat(0xffffff, { flat: true }));
    }
    // 쿠션(쿠션길 — 통통 튀는 자리마다)
    const cushions = [];
    for (let v = 10; v < len - 10; v += 9) {
      frame(a + v, f);
      cushions.push(new SphereGeometry(2.3, 14, 8).scale(1, 0.32, 1).translate(f.x + f.rx * -11, f.y + 0.2, f.z + f.rz * -11));
    }
    add(merge(cushions), mat(0xffd0e4, { flat: true }));
    // 범퍼 기둥(지그재그길)
    const posts = [];
    const caps = [];
    let sd = 1;
    for (let v = 12; v < len - 10; v += 7.5) {
      frame(a + v, f);
      const x = f.x + f.rx * sd * 2.9;
      const z = f.z + f.rz * sd * 2.9;
      posts.push(new CylinderGeometry(0.55, 0.65, 1.8, 10).translate(x, f.y + 0.9, z));
      caps.push(new CylinderGeometry(0.75, 0.75, 0.35, 10).translate(x, f.y + 1.9, z));
      sd = -sd;
    }
    add(merge(posts), mat(0xffffff));
    add(merge(caps), mat(0xe24b4a));
    // 구멍(지름길)
    const holes = [];
    const rims = [];
    for (const e of SPOTS[2].filter((x) => x.style === 'warp')) {
      frame(e.s, f);
      holes.push(new CircleGeometry(1.7, 18).rotateX(-Math.PI / 2).translate(f.x + f.rx * 11, f.y + 0.03, f.z + f.rz * 11));
      rims.push(new RingGeometry(1.7, 2.1, 18).rotateX(-Math.PI / 2).translate(f.x + f.rx * 11, f.y + 0.035, f.z + f.rz * 11));
    }
    add(merge(holes), basic(0x1a1210));
    add(merge(rims), mat(0x34c759, { glow: 0x0a3a14 }));
    // 구멍에 빠진 공이 퐁 튀어나오는 곳(갈림길 입구 — 레일을 가로지르는 초록 띠)
    frame(a + 3, f);
    const wg = frameGroup(K, f);
    add(new BoxGeometry(2 * HW - 0.4, 0.06, 2.2), basic(0x1a1210), 0, f.y + 0.03, 0, wg);
    for (const sz of [-1, 1]) add(new BoxGeometry(2 * HW, 0.25, 0.4), mat(0x34c759, { glow: 0x0a3a14 }), 0, f.y + 0.12, sz * 1.2, wg);
    // 갈래 이름판
    frame(a + 14, f);
    [
      ['쿠션길', '#ff8fb8'],
      ['지그재그길', '#ff8a2a'],
      ['지름길', '#ffd23f'],
    ].forEach(([text, bg], br) => {
      const sg = sign(K, text, { w: 7, h: 2, bg, fg: '#2a1b3d' });
      const p = loc(f, (br - 1) * 11, f.y + 5.5, 0);
      sg.position.copy(p);
      sg.rotation.y = -f.h;
      K.grp.add(sg);
      add(new CylinderGeometry(0.15, 0.15, 4.5, 6), mat(0xffffff), p.x, f.y + 2.25, p.z);
    });
  }
  // 고양이(굽이 안쪽 — 낮잠 자다 앞발로 툭)
  {
    const F0 = frame(N.floorTurn[0], {});
    const C = loc(F0, 32, 0, 0); // 굽이 가운데(오른쪽으로 도는 굽이 — 가운데는 오른쪽)
    const Fm = frame(lerp(N.floorTurn[0], N.floorTurn[1], 0.5), {});
    const dir = new Vector3(Fm.x - C.x, 0, Fm.z - C.z).normalize();
    const P = C.clone().addScaledVector(dir, 17.5);
    const cat = new Group();
    cat.position.set(P.x, 0, P.z);
    cat.rotation.y = Math.atan2(dir.x, dir.z);
    K.grp.add(cat);
    const fur = mat(0xf0a050, { flat: true });
    const white = mat(0xfff4e6, { flat: true });
    const dark = mat(0x8a4a20, { flat: true });
    add(new BoxGeometry(11, 7.5, 15), fur, 0, 3.75, -3, cat);
    for (let i = 0; i < 3; i++) add(new BoxGeometry(11.1, 1.2, 1.5), dark, 0, 5 + (i % 2) * 0.5, -6 + i * 3, cat);
    const head = new Group();
    head.position.set(0, 7.5, 5.5);
    cat.add(head);
    add(new BoxGeometry(8, 6.5, 6.5), fur, 0, 0, 0, head);
    add(new BoxGeometry(5, 2.6, 1), white, 0, -1.4, 3.3, head);
    for (const sx of [-1, 1]) add(new ConeGeometry(1.4, 2.6, 4).rotateY(Math.PI / 4), fur, sx * 2.6, 4.3, -0.5, head);
    const eyes = [];
    for (const sx of [-1, 1]) eyes.push(add(new BoxGeometry(1.4, 0.3, 0.2), basic(0x2a1b1b), sx * 1.8, 0.8, 3.3, head));
    const tail = add(new CylinderGeometry(0.8, 0.8, 10, 8).rotateX(Math.PI / 2 - 0.3), fur, 4, 2, -12, cat);
    for (const sx of [-1, 1]) add(new BoxGeometry(2.4, 2, 4), white, sx * 3, 1, 5.5, cat);
    const paw = new Group();
    paw.position.set(-3.2, 1.6, 6);
    cat.add(paw);
    add(new BoxGeometry(2.6, 2.2, 5), white, 0, 0, 2.5, paw);
    K.anim.cat = { grp: cat, head, eyes, tail, paw, dir };
    K.catHead = new Vector3(P.x + dir.x * 6, 12, P.z + dir.z * 6);
    K.cams.cat = (() => {
      const p = loc(Fm, -22, 0, 4);
      return new Vector3(p.x, 7, p.z);
    })();
  }
  // 로봇청소기(바닥 — 공을 쫓아다니며 빨아들인다)
  {
    const vac = new Group();
    K.grp.add(vac);
    add(new CylinderGeometry(4.5, 4.5, 1.3, 28), mat(0x2b2f36), 0, 0.65, 0, vac);
    add(new CylinderGeometry(4.1, 4.1, 0.25, 28), mat(0x5a626e), 0, 1.4, 0, vac);
    add(new TorusGeometry(4.5, 0.25, 6, 28).rotateX(Math.PI / 2), mat(0x9aa3ad), 0, 0.7, 0, vac);
    add(new SphereGeometry(0.35, 8, 6), basic(0x7dff9a), 0, 1.6, 2.8, vac);
    const brush = new Group();
    brush.position.set(2.8, 0.25, 2.8);
    vac.add(brush);
    add(new BoxGeometry(3, 0.15, 0.4), mat(0xffd23f), 0, 0, 0, brush);
    add(new BoxGeometry(0.4, 0.15, 3), mat(0xffd23f), 0, 0, 0, brush);
    K.anim.vac = vac;
    K.anim.brush = brush;
  }
  // 거실 꾸밈: 스탠드 · 장난감 블록
  {
    const F = frame(N.floorA[0], {});
    const p = loc(F, -(HW + 16), 0, 8);
    add(new CylinderGeometry(0.5, 0.6, 24, 8).translate(0, 12, 0), mat(0x5f5e5a), p.x, 0, p.z);
    add(new CylinderGeometry(3, 5.5, 6, 14, 1, true).translate(0, 25, 0), mat(0xfff3c4, { double: true, glow: 0x6a5a2a }), p.x, 0, p.z);
    add(new CylinderGeometry(4, 4, 0.8, 14), mat(0x5f5e5a), p.x, 0.4, p.z);
    const blocks = [];
    const bc = [0xe24b4a, 0x378add, 0xffd23f, 0x1d9e75];
    const F2 = frame(N.floorB[0], {});
    for (let i = 0; i < 9; i++) {
      const q = loc(F2, HW + 6 + rnd() * 14, 0, rnd() * 40);
      const s = 2 + rnd() * 1.5;
      blocks.push([new BoxGeometry(s, s, s).rotateY(rnd()).translate(q.x, s / 2 + (i % 3 === 2 ? s : 0), q.z), i % 4]);
    }
    bc.forEach((col, i) => {
      const list = blocks.filter(([, k]) => k === i).map(([geo]) => geo);
      if (list.length) add(merge(list), mat(col, { flat: true }));
    });
  }

  // ── 부엌 ──────────────────────────────────────────────
  // 토스터(레일이 옆구멍으로 들어가 위 홈으로 '띵!')
  {
    const F = frame(N.toaster[0], {});
    const tg = frameGroup(K, F);
    const chrome = mat(0xc9d1d9, { flat: true });
    const L = 16.5;
    add(new BoxGeometry(17, 9, L), chrome, 0, 4.5, 2 - L / 2, tg);
    surf(K, F, -8.5, 8.5, 2, 2 - L, 9);
    add(new BoxGeometry(17.4, 0.6, L + 0.4), mat(0x8a939d), 0, 0.3, 2 - L / 2, tg);
    add(new PlaneGeometry(13, 3.2), basic(0x1a1210), 0, 1.7, 2.02, tg);
    add(new BoxGeometry(13, 0.2, 6), basic(0x2a1416), 0, 9.02, -11.5, tg);
    add(new BoxGeometry(13, 0.2, 2.2), basic(0xff7a2a), 0, 9.03, -11.5, tg);
    const lever = add(new BoxGeometry(1.2, 1.6, 3), mat(0x2b2f36), 8.9, 6.5, -6, tg);
    K.anim.lever = lever;
    const Fl = frame(lerp(N.launch[0], N.launch[1], 0.3), {});
    const c = loc(Fl, 28, 0, -10);
    K.cams.toaster = new Vector3(c.x, 11, c.z);
  }
  // 식탁(체크 식탁보) · 다리 · 프라이팬(손잡이가 레일 위로) · 냄비 · 접시 · 컵
  {
    const F = frame(N.table[0], {});
    const tg = frameGroup(K, F);
    const top = 10.98;
    const len = N.table[1] - N.table[0];
    const x0 = -17;
    const x1 = 12;
    const z0 = 8;
    const z1 = -(len + 30);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    add(new BoxGeometry(x1 - x0, 0.8, z0 - z1), mat(0xb07a45, { flat: true }), cx, top - 0.42, cz, tg);
    surf(K, F, x0, x1, z0, z1, top);
    add(new PlaneGeometry(x1 - x0 + 0.2, z0 - z1 + 0.2).rotateX(-Math.PI / 2), checker(K, '#ffffff', '#e24b4a', (x1 - x0) / 5, (z0 - z1) / 5), cx, top, cz, tg);
    const legs = [];
    for (const lx of [x0 + 2, x1 - 2]) for (const lz of [z0 - 2, z1 + 2]) legs.push(new CylinderGeometry(1.3, 1.1, top - 0.8, 10).translate(lx, (top - 0.8) / 2, lz));
    add(merge(legs), mat(0x8a5a34, { flat: true }), 0, 0, 0, tg);
    const pans = [];
    const handles = [];
    SPOTS[4].filter((e) => e.style === 'pan').forEach((e, i) => {
      const f = frame(e.s, {});
      const sd = i % 2 ? -1 : 1;
      const p = loc(f, sd * (HW + 3.4), 0, 0);
      pans.push(new CylinderGeometry(3, 2.6, 0.7, 20).translate(p.x, top + 0.35, p.z));
      const h = loc(f, sd * (HW + 0.2), 0, 0);
      handles.push(new BoxGeometry(5, 0.4, 0.7).rotateY(-f.h).translate(h.x, top + 0.75, h.z));
    });
    add(merge(pans), mat(0x2d2d2d));
    add(merge(handles), mat(0x5a3a22));
    const decor = [];
    for (let i = 0; i < 5; i++) {
      const p = new Vector3(lerp(x0 + 4, x1 - 4, rnd()), 0, lerp(z0 - 4, z1 + 4, rnd()));
      if (Math.abs(p.x) < HW + 3 && p.z > -len - 4) continue;
      decor.push(new CylinderGeometry(2.4, 2, 0.4, 16).translate(p.x, top + 0.2, p.z));
      decor.push(new CylinderGeometry(1, 0.9, 2.6, 12).translate(p.x + 3, top + 1.3, p.z + 1));
    }
    if (decor.length) add(merge(decor), mat(0xffffff), 0, 0, 0, tg);
  }
  // 냉장고 · 찬장
  {
    const F = frame(N.kitchenIn[0] + 10, {});
    const p = loc(F, HW + 20, 0, 6);
    add(new BoxGeometry(16, 38, 13), mat(0xf4f6f8, { flat: true }), p.x, 19, p.z);
    add(new BoxGeometry(0.6, 8, 0.8), mat(0x9aa3ad), p.x + 6, 22, p.z + 6.8);
    const F2 = frame(N.table[0] + 20, {});
    for (let i = 0; i < 4; i++) {
      const q = loc(F2, HW + 46, 0, -10 + i * 14);
      add(new BoxGeometry(12, 14, 12), mat(0x9fc3b8, { flat: true }), q.x, 7, q.z);
      add(new BoxGeometry(13, 0.8, 13), mat(0xe8e2d6), q.x, 14.4, q.z);
    }
  }
  // 빨대 미끄럼틀(식탁 끝 → 욕실 세면대): 투명한 굵은 관에 빨간 줄
  {
    const [a, b] = N.straw;
    const segs = [[], []];
    const f = {};
    let i = 0;
    for (let s = a - 4; s < b + 2; s += 2.2) {
      frame(s, f);
      _v.set(f.fx, f.fy, f.fz).normalize();
      _q.setFromUnitVectors(_y, _v);
      _m.compose(new Vector3(f.x + f.ux * 6.4, f.y + f.uy * 6.4, f.z + f.uz * 6.4), _q, new Vector3(1, 1, 1));
      segs[i++ % 2].push(new CylinderGeometry(6.9, 6.9, 2.25, 22, 1, true).applyMatrix4(_m));
    }
    add(merge(segs[0]), mat(0xff6b6b, { opacity: 0.32, double: true }));
    add(merge(segs[1]), mat(0xffffff, { opacity: 0.22, double: true }));
  }

  // ── 욕실 ──────────────────────────────────────────────
  // 세면대: 받침 · 상판 · 둥근 벽(들어오고 나가는 곳은 터 둠) · 물 · 소용돌이 · 배수구 · 수도꼭지 · 고무 오리
  {
    const F0 = frame(N.sink[0], {});
    const C = loc(F0, 12, 0, 0);
    const wy = F0.y;
    K.sinkC = { x: C.x, y: wy, z: C.z };
    add(new BoxGeometry(36, wy - 1.4, 36), mat(0xf2f2f4, { flat: true }), C.x, (wy - 1.4) / 2, C.z);
    add(new BoxGeometry(38, 0.8, 38), mat(0xdcdce6, { flat: true }), C.x, wy - 1.0, C.z);
    surf(K, { x: C.x, z: C.z, rx: 1, rz: 0, h: Math.PI }, -19, 19, 19, -19, wy - 0.6);
    const angOf = (s) => {
      const f = frame(s, {});
      return Math.atan2(f.x - C.x, f.z - C.z);
    };
    const gaps = [angOf(N.sink[0] - 2), angOf(N.sink[1] + 2)];
    const ring = [];
    const n = 72;
    for (let i = 0; i < n; i++) {
      const th = (2 * Math.PI * (i + 0.5)) / n;
      if (gaps.some((gp) => Math.abs(Math.atan2(Math.sin(th - gp), Math.cos(th - gp))) < 0.5)) continue;
      ring.push(new CylinderGeometry(16, 16, 2.8, 1, 1, true, (2 * Math.PI * i) / n, (2 * Math.PI) / n).translate(C.x, wy + 0.4, C.z));
    }
    add(merge(ring), mat(0xffffff, { double: true }));
    add(new CircleGeometry(15.9, 48).rotateX(-Math.PI / 2), mat(0x6cc3ee, { opacity: 0.82 }), C.x, wy - 0.02, C.z);
    const swirl = new Group();
    swirl.position.set(C.x, wy + 0.01, C.z);
    K.grp.add(swirl);
    for (let k = 0; k < 3; k++) add(new RingGeometry(2.6 + k * 3.6, 3.4 + k * 3.6, 32, 1, k * 2.1, 2.2).rotateX(-Math.PI / 2), basic(0xe6f8ff, { opacity: 0.45 }), 0, 0, 0, swirl);
    K.anim.swirl = swirl;
    add(new CircleGeometry(1.6, 18).rotateX(-Math.PI / 2), basic(0x2a3440), C.x, wy + 0.03, C.z);
    add(new TorusGeometry(1.6, 0.2, 6, 18).rotateX(Math.PI / 2), mat(0xc9d1d9), C.x, wy + 0.05, C.z);
    // 수도꼭지(들어오는 곳 맞은편)
    const fa = gaps[0] + Math.PI;
    const fx = C.x + Math.sin(fa) * 18.5;
    const fz = C.z + Math.cos(fa) * 18.5;
    add(new CylinderGeometry(0.8, 1, 6, 10), mat(0xc9d1d9), fx, wy + 2.5, fz);
    add(new BoxGeometry(1.2, 1.2, 5).rotateY(fa), mat(0xc9d1d9), fx - Math.sin(fa) * 2.4, wy + 5.2, fz - Math.cos(fa) * 2.4);
    K.faucet = { x: fx - Math.sin(fa) * 4.9, y: wy + 5.0, z: fz - Math.cos(fa) * 4.9 };
    const ducks = [];
    for (let k = 0; k < 3; k++) {
      const d = new Group();
      K.grp.add(d);
      add(new SphereGeometry(1.5, 12, 8).scale(1.2, 0.85, 1), mat(0xffd23f, { flat: true }), 0, 0.6, 0, d);
      add(new SphereGeometry(0.95, 10, 8), mat(0xffd23f, { flat: true }), 0, 2, 0.9, d);
      add(new ConeGeometry(0.45, 1, 6).rotateX(Math.PI / 2), mat(0xff7a2a), 0, 1.9, 2.1, d);
      ducks.push(d);
    }
    K.anim.ducks = ducks;
    K.cams.sink = new Vector3(C.x + (C.x - F0.x) * 0.5, wy + 25, C.z + (C.z - F0.z) * 0.5);
  }
  // 욕조(미끄럼틀 왼쪽 — 물줄기에 밀린 공이 빠진다) · 샤워기 · 물줄기 구멍
  {
    const sm = lerp(N.showerB[0], N.showerD[1], 0.5) + 8;
    const F = frame(sm, {});
    const tg = frameGroup(K, F);
    const len = 64;
    const wd = 20;
    const cx = HW + 2 + wd / 2;
    const wallM = mat(0xffffff, { flat: true });
    add(new BoxGeometry(wd, 0.6, len), wallM, cx, 0.3, 0, tg);
    for (const sx of [-1, 1]) add(new BoxGeometry(0.9, 3.2, len), wallM, cx + sx * (wd / 2), 1.6, 0, tg);
    for (const sz of [-1, 1]) add(new BoxGeometry(wd, 3.2, 0.9), wallM, cx, 1.6, sz * (len / 2), tg);
    add(new PlaneGeometry(wd - 1, len - 1).rotateX(-Math.PI / 2), mat(0x7fd0f2, { opacity: 0.85 }), cx, 2.0, 0, tg);
    surf(K, F, cx - wd / 2, cx + wd / 2, len / 2, -len / 2, 2.0, true);
    const bub = [];
    for (let i = 0; i < 26; i++) bub.push(new SphereGeometry(0.4 + rnd() * 0.9, 8, 6).translate(cx + (rnd() - 0.5) * (wd - 3), 2.1, (rnd() - 0.5) * (len - 4)));
    add(merge(bub), mat(0xffffff), 0, 0, 0, tg);
    K.tubWater = 2.0;
    // 샤워기: 미끄럼틀 오른쪽 기둥 · 팔 · 머리
    const Fs = frame(lerp(N.showerC[0], N.showerC[1], 0.5), {});
    const base = loc(Fs, -(HW + 4), 0, 0);
    add(new CylinderGeometry(0.5, 0.5, 18, 8).translate(0, 9, 0), mat(0xc9d1d9), base.x, 0, base.z);
    const arm = loc(Fs, -(HW + 0.5), 0, 0);
    add(new BoxGeometry(0.6, 0.6, 7.5).rotateY(-Fs.h + Math.PI / 2), mat(0xc9d1d9), (base.x + arm.x) / 2, 17.6, (base.z + arm.z) / 2);
    add(new CylinderGeometry(2.4, 1.4, 0.8, 14), mat(0xc9d1d9), arm.x, 17.2, arm.z);
    K.anim.showerHead = new Vector3(arm.x, 16.6, arm.z);
    K.anim.showerDir = [Fs.rx, Fs.rz];
    K.anim.jets = SPOTS[6].map((e) => {
      const f = frame(e.s, {});
      const p = loc(f, -(HW + 0.8), f.y + 1.3, 0);
      add(new BoxGeometry(1.2, 1.2, 1.6).rotateY(-f.h), mat(0xc9d1d9), p.x, p.y, p.z);
      return { x: p.x, y: p.y, z: p.z, dx: f.rx, dz: f.rz };
    });
  }

  // ── 침실 ──────────────────────────────────────────────
  // 고리 받침 · 침대(매트리스 · 이불 · 머리판 · 베개) · 침대 위 핀볼(테두리 · 범퍼 · 플리퍼) · 결승선 아치 · 시상대 · 곰인형 · 무드등
  {
    const F = frame(N.loop[0], {});
    const lw = 2 * HW + 1.5;
    add(new BoxGeometry(lw + 2 * HW + 4, 0.3, 14).rotateY(-F.h).translate(...loc(F, lw / 2, 0.08, 0).toArray()), mat(0x9b6bff, { flat: true }));
    const c = loc(F, -22, 0, 0);
    K.cams.loop = new Vector3(c.x, 6, c.z);
    const Fj = frame(lerp(N.bedJump[0], N.bedJump[1], 0.5), {});
    const cj = loc(Fj, -24, 0, 0);
    K.cams.jump = new Vector3(cj.x, 7.5, cj.z);
  }
  {
    const F = frame(N.pinball[0], {});
    const tg = frameGroup(K, F);
    const L = N.liftIn[1] - N.pinball[0] + 6;
    const z0 = 6;
    const zc = z0 - L / 2;
    add(new BoxGeometry(66, 5.2, L), mat(0xf4efe6, { flat: true }), 0, 2.6, zc, tg);
    surf(K, F, -34, 34, z0, z0 - L, 5.7);
    add(new BoxGeometry(68, 0.6, L + 2), mat(0x7f9cff, { flat: true }), 0, 5.4, zc, tg);
    add(new BoxGeometry(70, 3, L + 4), mat(0x6a4a34, { flat: true }), 0, 1.5, zc, tg);
    for (const sx of [-1, 1]) add(new BoxGeometry(24, 5, 12).rotateX(-0.15), mat(0xffffff, { flat: true }), sx * 16, 8, z0 - L + 9, tg);
    // 핀볼: 양옆 테두리 · 범퍼(레일 바깥) · 플리퍼(오른쪽 — 떨어지는 자리마다)
    const pl = N.pinball[1] - N.pinball[0];
    const y0 = frame(N.pinball[0], {}).y;
    const y1 = frame(N.pinball[1], {}).y;
    const tilt = -Math.atan((y0 - y1) / pl);
    const board = add(new BoxGeometry(2 * HW + 9, 0.6, pl + 2), mat(0x1f2a5c, { flat: true }), 0, (y0 + y1) / 2 - 0.33, -pl / 2, tg);
    board.rotation.x = tilt;
    for (const sx of [-1, 1]) {
      const r = add(new BoxGeometry(1.2, 1.6, pl), mat(0xffd23f, { flat: true }), sx * (HW + 1.6), (y0 + y1) / 2 + 0.5, -pl / 2, tg);
      r.rotation.x = tilt;
    }
    for (const sx of [-1, 1]) add(new CylinderGeometry(0.5, 0.5, y0 - 5.6, 8), mat(0x6a4a34), sx * (HW + 3), (y0 + 5.6) / 2, -1, tg);
    const bump = [];
    const caps = [];
    for (let i = 0; i < 6; i++) {
      const sx = i % 2 ? 1 : -1;
      const d = 6 + i * (pl / 6);
      const yy = lerp(y0, y1, d / pl);
      bump.push(new CylinderGeometry(1.5, 1.7, 2.2, 14).translate(sx * (HW + 4.6), yy + 1.1, -d));
      caps.push(new CylinderGeometry(1.9, 1.9, 0.5, 14).translate(sx * (HW + 4.6), yy + 2.4, -d));
    }
    add(merge(bump), mat(0xffffff), 0, 0, 0, tg);
    add(merge(caps), mat(0xff3b8a, { glow: 0x551030 }), 0, 0, 0, tg);
    K.anim.flippers = SPOTS[8].map((e) => {
      const f = frame(e.s, {});
      const p = loc(f, HW + 0.4, f.y + 0.6, 1.2);
      const pv = new Group();
      pv.position.copy(p);
      pv.rotation.y = -f.h;
      K.grp.add(pv);
      add(new BoxGeometry(5.2, 0.9, 1.3).translate(-2.4, 0, 0), mat(0xffd23f, { flat: true }), 0, 0, 0, pv);
      add(new CylinderGeometry(0.7, 0.7, 1.2, 10), mat(0xe24b4a), 0, 0, 0, pv);
      return { pv, base: -f.h, s: e.s };
    });
    // 심술쟁이 자리: 핀볼 가운데 오른쪽 베개 위
    const Fm = frame(lerp(N.pinball[0], N.pinball[1], 0.55), {});
    const vp = loc(Fm, HW + 9, 0, 0);
    add(new BoxGeometry(7, 2.4, 7), mat(0xffffff, { flat: true }), vp.x, Fm.y - 0.4 + 1.2, vp.z);
    K.vSpot = new Vector3(vp.x, Fm.y + 2, vp.z);
    K.vRy = Math.atan2(-Fm.rx, -Fm.rz);
    K.vOut = [Fm.rx, Fm.rz];
    const cv = loc(Fm, -1, 0, -11);
    K.cams.villain = new Vector3(cv.x, Fm.y + 5, cv.z);
  }
  // 결승선: 아치(체크 깃발) · 바닥 체크 줄
  {
    const F = frame(S_FIN, {});
    const ag = frameGroup(K, F);
    for (const sx of [-1, 1]) add(new CylinderGeometry(0.32, 0.38, 10, 10), mat(0xffffff), sx * (HW + 1.2), F.y + 5, 0, ag);
    const ban = add(new PlaneGeometry(2 * HW + 4, 2.4), checker(K, '#ffffff', '#1b1b1b', 8, 1), 0, F.y + 9.6, 0, ag);
    ban.material.side = 2;
    K.anim.banner = ban;
    add(new PlaneGeometry(2 * HW, 1.4).rotateX(-Math.PI / 2), checker(K, '#ffffff', '#1b1b1b', 10, 1), 0, F.y + 0.03, 0, ag);
    const sg = sign(K, '결승', { w: 6, h: 2, bg: '#ffd23f', two: true });
    sg.position.set(0, F.y + 11.6, 0);
    ag.add(sg);
  }
  // 당첨 단상 자리(단상은 장면이 들어온 등수로 짓는다 — buildPodium) · 곰인형(뒤에서 축하) · 무드등 · 구슬 바구니(나머지 공이 쌓인다)
  {
    const F = frame(N.podium[0] + 26, {});
    K.podF = F;
    const pg = frameGroup(K, F);
    // 곰인형: 단상 뒤(앞 쪽 −z 가 뒤) — 결승선 쪽을 보고 앉음
    const bear = new Group();
    bear.position.set(0, F.y, -12);
    bear.scale.setScalar(0.75);
    pg.add(bear);
    const fur = mat(0xa86b3c, { flat: true });
    const light = mat(0xe8c9a0, { flat: true });
    add(new SphereGeometry(4.6, 16, 12), fur, 0, 4.6, 0, bear);
    add(new SphereGeometry(3.2, 16, 12), light, 0, 4.2, 2.6, bear);
    add(new SphereGeometry(3.6, 16, 12), fur, 0, 10.4, 0.4, bear);
    add(new SphereGeometry(1.5, 12, 10), light, 0, 9.8, 3.6, bear);
    add(new SphereGeometry(0.5, 8, 6), basic(0x2a1b1b), 0, 10.3, 5.0, bear);
    for (const sx of [-1, 1]) {
      add(new SphereGeometry(1.3, 10, 8), fur, sx * 2.8, 13.4, 0, bear);
      add(new SphereGeometry(0.42, 8, 6), basic(0x2a1b1b), sx * 1.25, 11.2, 3.2, bear);
      add(new SphereGeometry(1.6, 10, 8), fur, sx * 4.6, 7.4, 1.2, bear);
      add(new SphereGeometry(1.8, 10, 8), fur, sx * 2.6, 1.5, 3.4, bear);
    }
    add(new BoxGeometry(5, 1.2, 0.6).rotateZ(0.3), mat(0xe24b4a), 0, 7.6, 3.6, bear);
    K.anim.bear = bear;
    // 무드등(침대 옆 탁자)
    const q = loc(F, -(HW + 30), 0, 10);
    add(new BoxGeometry(8, 7, 8), mat(0x8a5a34, { flat: true }), q.x, 3.5, q.z);
    add(new SphereGeometry(2.6, 14, 10), mat(0xffe6a8, { glow: 0x8a6a2a }), q.x, 9.6, q.z);
    // 구슬 바구니(단상 오른쪽 — 당첨이 아닌 공이 들어온 차례로 굴러 들어가 쌓인다)
    const bk = loc(F, HW + 27, 0, -2);
    const R0 = 18;
    const wov = mat(0xc08a4a, { flat: true, double: true });
    add(new CylinderGeometry(R0 + 0.6, R0 - 0.6, 5, 40, 1, true), wov, bk.x, 2.5, bk.z);
    add(new CircleGeometry(R0 - 0.6, 40).rotateX(-Math.PI / 2), mat(0x9a6a36), bk.x, 0.08, bk.z);
    add(new TorusGeometry(R0 + 0.6, 0.45, 6, 40).rotateX(Math.PI / 2), mat(0x8a5a2a), bk.x, 5, bk.z);
    const bands = [];
    for (let i = 0; i < 3; i++) bands.push(new TorusGeometry(R0 + 0.1 - i * 0.4 + 0.7, 0.18, 4, 40).rotateX(Math.PI / 2).translate(0, 1.2 + i * 1.3, 0));
    add(merge(bands), mat(0xe8c48a), bk.x, 0, bk.z);
    const bs = sign(K, '구슬 바구니', { w: 9, h: 2.2, bg: '#ffe9c4', two: true });
    const bp = loc(F, HW + 27, 0, -2 - R0 - 0.9);
    bs.position.set(bp.x, 6.6, bp.z);
    bs.rotation.y = -F.h;
    K.grp.add(bs);
    K.basket = { x: bk.x, y: 0.3, z: bk.z, r: R0 };
  }

  // ── 회오리 점프대 ─────────────────────────────────────
  // 용수철 발사대(10/20 사장님 "마지막 회오리 부분이 너무 길고 속도도 일정해서" → 느린 승강기 대신): 침대 끝 큰 용수철 위 빨간 발판(앞이 들린) —
  // 공이 올 때마다 꾹 눌렸다 튕기며 꼭대기 마루로 슝 · '발사대!' 간판 · 카메라는 옆(회오리 반대쪽)에서 날아오르는 무리를
  {
    const [a, b] = N.spring;
    const f = {};
    const F = frame(a, {});
    const g0 = frameGroup(K, F);
    const coil = new Group();
    coil.position.set(0, F.y - 0.2, 0.6);
    g0.add(coil);
    const coilM = mat(0xc9d1d9, { flat: true });
    for (let i = 0; i < 6; i++) add(new TorusGeometry(2.2, 0.28, 6, 24).rotateX(Math.PI / 2), coilM, 0, -i * 0.6, 0, coil);
    const plate = new Group();
    plate.position.set(0, F.y + 0.25, 0);
    g0.add(plate);
    add(new BoxGeometry(2 * HW + 1.5, 0.45, 4.2).rotateX(0.55), mat(0xe24b4a, { flat: true }), 0, 0.6, -0.8, plate);
    add(new BoxGeometry(2 * HW + 1.6, 0.47, 0.5).rotateX(0.55), mat(0xffd23f, { flat: true }), 0, 1.75, -2.45, plate);
    K.anim.spring = { plate, coil, y0: F.y + 0.25 };
    const sg = sign(K, '발사대!', { w: 6, h: 1.8, bg: '#7df9ff', two: true });
    sg.position.set(0, F.y + 7.5, 0.5);
    g0.add(sg);
    // 카메라: 날아오르는 길 가운데 옆(오른쪽 — 회오리는 왼쪽) · 조금 아래에서 올려다본다
    frame(lerp(a, b, 0.5), f);
    const c = loc(f, 32, 0, 2);
    K.cams.spring = new Vector3(c.x, f.y - 3, c.z);
  }
  // 꼭대기: 넓은 마루(공이 모였다 회오리로) · 아이템 상자는 아래에서
  {
    const [a, b] = N.crest;
    const F = frame((a + b) / 2, {});
    const cg = frameGroup(K, F);
    add(new BoxGeometry(2 * HW + 6, 0.7, b - a + 2), mat(0x8a8fb8, { flat: true }), 0, F.y - 0.4, 0, cg);
    const c = loc(F, 30, 0, 28);
    K.cams.crest = new Vector3(c.x, F.y + 10, c.z);
  }
  // 회오리: 가운데 기둥 · 기둥에서 레일 안쪽 가장자리로 뻗은 팔 · 바람 깔때기(돌아간다) · 날리는 물건 · 먹구름
  if (HELIX) {
    const H = HELIX;
    const f = {};
    add(new CylinderGeometry(0.9, 1.3, H.top + 10, 12).translate(0, (H.top + 10) / 2, 0), mat(0xb8bce0, { flat: true }), H.x, 0, H.z);
    const arms = [];
    const [a, b] = N.tornado;
    for (let s = a + 3; s < b - 2; s += 7) {
      frame(s, f);
      const cb = Math.cos(f.bank);
      const sb = Math.sin(f.bank);
      const bx = f.rx * cb + f.ux * sb;
      const by = f.uy * sb;
      const bz = f.rz * cb + f.uz * sb;
      const inner = new Vector3(f.x - bx * (f.hw + 0.3), f.y - by * (f.hw + 0.3) - 0.3, f.z - bz * (f.hw + 0.3));
      const dx = inner.x - H.x;
      const dz = inner.z - H.z;
      const l = Math.hypot(dx, dz) || 1;
      arms.push(rod(new Vector3(H.x + (dx / l) * 1.6, inner.y - 1.5, H.z + (dz / l) * 1.6), inner, 0.28));
    }
    add(merge(arms), mat(0x8a8fb8, { flat: true }));
    // 바람 깔때기: 비스듬한 줄무늬가 돌아간다(위가 넓고 아래가 좁다)
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const t = cv.getContext('2d');
    t.clearRect(0, 0, 256, 128);
    for (let i = -4; i < 12; i++) {
      t.strokeStyle = i % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(200,220,255,0.55)';
      t.lineWidth = 9;
      t.beginPath();
      t.moveTo(i * 32, 128);
      t.lineTo(i * 32 + 70, 0);
      t.stroke();
    }
    const tex = new CanvasTexture(cv);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(3, 1);
    K.mats.push(tex);
    const swirls = [];
    const hgt = H.top - H.bot + 12;
    for (const [k, op] of [
      [1.0, 0.09],
      [0.8, 0.06],
    ]) {
      const m = new MeshBasicMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, side: 2 });
      K.mats.push(m);
      const sw = add(new CylinderGeometry((H.r0 + 7) * k, (H.r1 + 3) * k, hgt, 40, 1, true), m, H.x, (H.top + H.bot) / 2 + 3, H.z);
      sw.renderOrder = 4;
      swirls.push(sw);
    }
    // 날리는 물건(양말 · 종이 · 깃털 · 레고 블록)
    const junk = [];
    const cols = [0xff6fa8, 0xffffff, 0x4dabf7, 0xffd23f, 0x7dffa8];
    for (let i = 0; i < 16; i++) {
      const geo = i % 4 === 0 ? new BoxGeometry(0.9, 2.2, 0.5) : i % 4 === 1 ? new BoxGeometry(2, 0.05, 1.5) : i % 4 === 2 ? new SphereGeometry(0.5, 6, 4).scale(1.8, 0.3, 0.6) : new BoxGeometry(1.2, 0.9, 1.2);
      const o = add(geo, mat(cols[i % cols.length], { flat: true, double: true }), H.x, 0, H.z);
      junk.push({ o, r: lerp(H.r1 + 6, H.r0 + 9, rnd()), y: lerp(H.bot + 2, H.top + 8, rnd()), a: rnd() * 6.28, w: 0.9 + rnd() * 1.4 });
    }
    K.anim.tornado = { swirls, junk, H };
    // 카메라: 회오리 아래쪽 바깥에서 내려오는 공들을 올려다본다
    frame(lerp(a, b, 0.8), f);
    const dx = f.x - H.x;
    const dz = f.z - H.z;
    const l = Math.hypot(dx, dz) || 1;
    K.cams.tornadoLow = new Vector3(H.x + (dx / l) * (H.r1 + 22), H.bot + 4, H.z + (dz / l) * (H.r1 + 22));
  }
  // 회오리 장애물(⑨ — 2026-10-19 밤 사장님 "마지막 회전하면서 내려올 때 다양한 장애물로 순위가 잘 바뀌게"):
  // 회전 망치(바깥 기둥 — 맞을 공이 오면 레일을 가로질러 휙) · 바람 날개(안쪽 — 늘 돌고 바람에 날릴 때 더 세게) ·
  // 함정문(레일 가운데 노란 문 — 지름길로 떨어질 공이 오면 아래로 열린다) · 범퍼(바깥 가장자리 — 통)
  if (HELIX) {
    const f = {};
    const basis = (s) => {
      frame(s, f);
      const cb = Math.cos(f.bank);
      const sb = Math.sin(f.bank);
      const Rv = new Vector3(f.rx * cb + f.ux * sb, f.uy * sb, f.rz * cb + f.uz * sb);
      const Uv = new Vector3(f.ux * cb - f.rx * sb, f.uy * cb, f.uz * cb - f.rz * sb);
      const Fv = new Vector3(f.fx, f.fy, f.fz);
      const o = { x: f.x, y: f.y, z: f.z };
      const at = (lat, up, fw = 0) => new Vector3(o.x + Rv.x * lat + Uv.x * up + Fv.x * fw, o.y + Rv.y * lat + Uv.y * up + Fv.y * fw, o.z + Rv.z * lat + Uv.z * up + Fv.z * fw);
      const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(Rv, Uv, Fv.clone().negate()));
      return { hw: f.hw, at, q };
    };
    const place = (B, p) => {
      const g0 = new Group();
      g0.position.copy(p);
      g0.quaternion.copy(B.q);
      K.grp.add(g0);
      return g0;
    };
    K.anim.hammers = [];
    K.anim.fans = [];
    K.anim.traps = [];
    K.anim.tbumps = [];
    const steel = mat(0x8a8fb8, { flat: true });
    const white = mat(0xffffff);
    for (const sp of SPOTS[9]) {
      const B = basis(sp.s);
      if (sp.style === 'hammer') {
        const g0 = place(B, B.at(B.hw + 1.0, 0));
        add(new CylinderGeometry(0.35, 0.45, 2.8, 8).translate(0, 1.4, 0), steel, 0, 0, 0, g0);
        const pv = new Group();
        pv.position.set(0, 2.5, 0);
        g0.add(pv);
        const L = 2 * B.hw + 0.6;
        add(new BoxGeometry(L, 0.35, 0.35).translate(-L / 2, 0, 0), mat(0xd8dde3, { flat: true }), 0, 0, 0, pv);
        add(new BoxGeometry(1.4, 1.6, 1.6), mat(0xe24b4a, { flat: true }), -L + 0.7, -0.9, 0, pv);
        pv.rotation.y = Math.PI / 2;
        K.anim.hammers.push({ pv, s: sp.s });
      } else if (sp.style === 'gust') {
        const g0 = place(B, B.at(-(B.hw + 0.8), 2.2, 5));
        add(new TorusGeometry(1.5, 0.15, 6, 20), white, 0, 0, 0, g0);
        add(new CylinderGeometry(0.18, 0.18, 2.2, 6), steel, 0, -1.6, 0, g0);
        const blades = new Group();
        g0.add(blades);
        for (let i = 0; i < 3; i++) add(new BoxGeometry(0.35, 1.3, 0.08).translate(0, 0.65, 0).rotateZ((i * 2 * Math.PI) / 3), mat(0x7df9ff, { flat: true }), 0, 0, 0, blades);
        K.anim.fans.push({ blades, s: sp.s });
      } else if (sp.style === 'trap') {
        const g0 = place(B, B.at(0, 0.05));
        const w = 2 * B.hw - 1.4;
        add(new PlaneGeometry(w, 3).rotateX(-Math.PI / 2), basic(0x120c18), 0, 0.01, 0, g0);
        const hinge = new Group();
        hinge.position.set(0, 0.03, -1.5);
        g0.add(hinge);
        add(new BoxGeometry(w, 0.12, 3).translate(0, 0, 1.5), mat(0xffd23f, { flat: true }), 0, 0, 0, hinge);
        for (const z of [0.5, 1.5, 2.5]) add(new BoxGeometry(w * 0.9, 0.13, 0.25).translate(0, 0, z), mat(0x2a1b3d), 0, 0.005, 0, hinge);
        K.anim.traps.push({ hinge, s: sp.s });
      } else if (sp.style === 'tbump') {
        const caps = [];
        for (const fw of [-1.6, 1.6]) {
          const g0 = place(B, B.at(B.hw + 1.0, 0, fw));
          add(new CylinderGeometry(0.8, 0.9, 1.0, 12).translate(0, 0.5, 0), white, 0, 0, 0, g0);
          caps.push(add(new CylinderGeometry(1.0, 1.0, 0.35, 12), mat(0xff3b8a, { glow: 0x551030 }), 0, 1.15, 0, g0));
        }
        K.anim.tbumps.push({ caps, s: sp.s });
      }
    }
  }
  // 점프대 간판 · 점프 고리(가장 높은 곳 — 공들이 고리를 지나 날아간다)
  {
    const f = {};
    frame(N.kicker[1], f);
    const kg = frameGroup(K, f);
    for (const sx of [-1, 1]) add(new CylinderGeometry(0.3, 0.35, 9, 8), mat(0xffffff), sx * (HW + 1.4), f.y + 4.5, 0, kg);
    const ks = sign(K, '회오리 점프대', { w: 2 * HW + 3, h: 2.2, bg: '#ff6fa8', fg: '#ffffff', two: true });
    ks.position.set(0, f.y + 9.6, 0);
    kg.add(ks);
    const [a, b] = N.bigJump;
    let top = a;
    for (let s = a; s <= b; s += 0.5) if (frame(s, f).y > frame(top, {}).y) top = s;
    frame(top, f);
    const hg = frameGroup(K, f);
    add(new TorusGeometry(7, 0.55, 8, 40), mat(0xff3b47, { glow: 0x3a0a0a }), 0, f.y + BR, 0, hg);
    add(new TorusGeometry(6.35, 0.2, 6, 40), mat(0xffffff), 0, f.y + BR, 0, hg);
    for (const sx of [-1, 1]) add(new CylinderGeometry(0.3, 0.4, f.y + BR - 5.3, 8), mat(0xffffff), sx * 4.6, (f.y + BR - 5.3) / 2, 0, hg);
    K.hoop = { x: f.x, y: f.y + BR, z: f.z };
    // 카메라: 고리 너머(내려앉는 곳 앞) 왼쪽에서 — 공들이 고리를 지나 이쪽으로 날아온다
    const fm = frame(b + 2, {});
    const c = loc(fm, -13, 0, 0);
    K.cams.bigJump = new Vector3(c.x, f.y + BR + 2.5, c.z);
  }
  // 아이템 상자('?'): 거실 바닥 · 식탁 · 침실 입구 · 꼭대기 — 레일 위 다섯 칸(공이 지나가면 깨졌다가 다시 생긴다)
  {
    const qm = K.qMat;
    const geo = new BoxGeometry(1.8, 1.8, 1.8);
    const f = {};
    K.anim.qboxes = QBOX.map((s, q) => {
      if (q === 0) return [];
      frame(s, f);
      return QLAT.map((l) => {
        const lat = l * Math.max(0.4, f.hw - BR - 0.35);
        const p = new Vector3(f.x + f.rx * lat, f.y + BR + 0.4, f.z + f.rz * lat);
        const mesh = add(geo, qm, p.x, p.y, p.z);
        return { mesh, x: p.x, y: p.y, z: p.z, last: -1 };
      });
    });
  }
}

// 당첨 단상: 우승자마다 하나(높이 h · 앞 판에 들어온 등수) — 장면을 시작할 때마다 새로 짓는다
export function buildPodium(K, list) {
  if (K.podGrp) {
    K.podGrp.parent?.remove(K.podGrp);
    K.podGrp.traverse((o) => o.geometry?.dispose?.());
  }
  const F = K.podF;
  const pg = frameGroup(K, F);
  K.podGrp = pg;
  const gold = K.mat(0xffd23f, { flat: true });
  const side = K.mat(0xffffff, { flat: true });
  for (const { lx, h, label } of list) {
    K.add(new BoxGeometry(3.4, h, 3.4), gold, lx, F.y + h / 2, 0, pg);
    K.add(new BoxGeometry(3.6, 0.3, 3.6), side, lx, F.y + h + 0.15, 0, pg);
    const sg = sign(K, label, { w: 2.8, h: 1.3, bg: '#ffffff', fg: '#b8860b' });
    sg.position.set(lx, F.y + h * 0.5, 1.72);
    pg.add(sg);
  }
}

const _cm = new Matrix4();
const _cf = {};

// 늘어선 때(작은 것부터) 가운데 t 이하인 가장 늦은 때(없으면 아주 옛날)
function lastBefore(L, t) {
  let lo = 0;
  let hi = L.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (L[m] <= t) lo = m + 1;
    else hi = m;
  }
  return lo ? L[lo - 1] : -1e9;
}

// 매 순간: 통 문 · 로봇청소기 · 고양이 · 토스터 손잡이 · 소용돌이 · 고무 오리 · 샤워기 물 · 플리퍼 · 결승 깃발 · 곰인형 ·
// '?' 칸·상자(공이 지나가면 깨졌다 다시) · 용수철 발판 · 회오리 바람과 날리는 물건
export function stepSet(g, K, R, tau) {
  const A = K.anim;
  if (A.gate) A.gate.position.y = A.gate.userData.y0 + (R.still ? 5 : 5 * smooth((tau - 1.55) / 0.5));
  // 로봇청소기: 빨아들일 공 옆으로 미리 가 있다(그 사이는 레일 옆을 따라 미끄러지듯)
  if (A.vac) {
    if (A.vacFor !== R) {
      A.vacFor = R;
      const evs = (R.hits ?? []).filter((h) => h.style === 'vacuum').map((h) => [h.ta, h.sa]);
      const ptOf = (s) => {
        const f = frame(s, {});
        return { x: f.x - f.rx * (HW + 4.6), z: f.z - f.rz * (HW + 4.6) };
      };
      const [a, b] = NAMED.floorB;
      const keys = evs.length ? evs.map(([t, s]) => [t, ptOf(s)]) : [[0, ptOf(a + 20)]];
      keys.unshift([keys[0][0] - 6, ptOf(a + 2)]);
      keys.push([keys[keys.length - 1][0] + 6, ptOf(b - 2)]);
      A.vacPlan = keys;
      A.vacPos = (t) => {
        const k = A.vacPlan;
        if (t <= k[0][0]) return k[0][1];
        for (let i = 0; i < k.length - 1; i++) {
          if (t <= k[i + 1][0]) {
            const u = smooth((t - k[i][0]) / Math.max(0.01, k[i + 1][0] - k[i][0]));
            return { x: lerp(k[i][1].x, k[i + 1][1].x, u), z: lerp(k[i][1].z, k[i + 1][1].z, u) };
          }
        }
        return k[k.length - 1][1];
      };
    }
    const p = A.vacPos(tau);
    const q = A.vacPos(tau + 0.2);
    A.vac.position.set(p.x, 0, p.z);
    if (Math.hypot(q.x - p.x, q.z - p.z) > 0.01) A.vac.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    A.brush.rotation.y = tau * 14;
  }
  // 고양이: 숨 쉬며 자다가 공이 오면 눈을 뜨고, 떨어질 공이 지날 때 앞발로 툭
  if (A.cat) {
    if (A.swatFor !== R) {
      A.swatFor = R;
      A.swats = [...(R.hits ?? []).filter((h) => h.style === 'swat').map((h) => h.ta), ...(R.blocks ?? []).filter((b) => b.style === 'swat').map((b) => b.t1)];
    }
    const C = A.cat;
    const awake = !R.still && R.leadS > NAMED.floorA[0];
    C.grp.scale.y = 1 + 0.02 * Math.sin(tau * 2.2);
    for (const e of C.eyes) e.scale.y = awake ? 3 : 1;
    let k = 0;
    for (const ts of A.swats) k = Math.max(k, Math.sin(Math.PI * clamp((tau - ts + 0.3) / 0.6, 0, 1)));
    C.paw.position.z = 6 + k * 7;
    C.paw.position.y = 1.6 + k * 1.5;
    C.head.rotation.y = Math.sin(tau * 0.8) * 0.15 + k * 0.2;
    C.tail.rotation.z = Math.sin(tau * 3) * 0.3;
  }
  if (A.lever) A.lever.position.y = 6.5 - 2.4 * Math.abs(Math.sin(tau * 2));
  if (A.swirl) A.swirl.rotation.y = -tau * 1.4;
  if (A.ducks && K.sinkC) {
    A.ducks.forEach((d, i) => {
      const a = -tau * 0.5 + (i * 2 * Math.PI) / 3;
      d.position.set(K.sinkC.x + Math.cos(a) * 6, K.sinkC.y + 0.05 * Math.sin(tau * 3 + i), K.sinkC.z + Math.sin(a) * 6);
      d.rotation.y = -a;
    });
  }
  // 샤워기 물(머리에서 아래로 · 물줄기 구멍에서 옆으로) — 큰 화면에서만 많이
  if (A.showerHead && !R.still && Math.abs((R.leadS ?? 0) - NAMED.showerC[0]) < 160) {
    const r = Math.random;
    const h = A.showerHead;
    for (let i = 0; i < 2; i++) g.emit(h.x + (r() - 0.5) * 3, h.y, h.z + (r() - 0.5) * 3, A.showerDir[0] * 2 + (r() - 0.5), -6 - r() * 3, A.showerDir[1] * 2 + (r() - 0.5), 0.12, 0xbfe6ff, 0.7, 1);
    for (const j of A.jets) if (r() < 0.6) g.emit(j.x, j.y, j.z, j.dx * (8 + r() * 4), 1 + r(), j.dz * (8 + r() * 4), 0.13, 0xe6f8ff, 0.5, 1);
  }
  // 플리퍼: 그 자리에서 떨어질 공이 지날 때 '딱' 휘두른다
  if (A.flippers) {
    if (A.flipFor !== R) {
      A.flipFor = R;
      A.flips = A.flippers.map(() => []);
      const list = [...(R.hits ?? []).filter((h) => h.style === 'smack').map((h) => [h.sa, h.ta]), ...(R.blocks ?? []).filter((b) => b.style === 'smack').map((b) => [b.s, b.t1])];
      for (const [s, t] of list) {
        const i = A.flippers.findIndex((f) => Math.abs(f.s - s) < 0.5);
        if (i >= 0) A.flips[i].push(t);
      }
    }
    A.flippers.forEach((f, i) => {
      let k = 0;
      for (const t of A.flips[i]) k = Math.max(k, Math.sin(Math.PI * clamp((tau - t + 0.12) / 0.4, 0, 1)));
      f.pv.rotation.y = f.base + 0.35 - k * 1.1;
    });
  }
  if (A.banner) A.banner.rotation.x = 0.06 * Math.sin(tau * 3);
  if (A.bear) A.bear.rotation.z = (R.still || tau > R.tPop ? 0.08 : 0.03) * Math.sin(tau * (R.still || tau > R.tPop ? 6 : 1.5));
  // 아이템 상자: 가장 최근에 지나간 공 — 0.6초 깨져 있다가 0.3초에 다시(깨질 때 반짝 · 딸랑)
  const QC = R.qcross;
  if (A.qboxes) {
    A.qboxes.forEach((row, q) => {
      row.forEach((b, i) => {
        const tl = QC && !R.still ? lastBefore(QC[q]?.[i] ?? [], tau) : -1e9;
        const since = tau - tl;
        const k = since < 0.1 ? 1 - since / 0.1 : since < 0.6 ? 0 : since < 0.9 ? smooth((since - 0.6) / 0.3) : 1;
        b.mesh.scale.setScalar(Math.max(0.001, k));
        b.mesh.position.y = b.y + 0.25 * Math.sin(tau * 3 + i);
        b.mesh.rotation.set(0.4, tau * 2 + i, 0.2);
        if (tl > -1e8 && tl !== b.last) {
          b.last = tl;
          if (since < 0.2) {
            for (let j = 0; j < 5; j++) g.emit(b.x, b.y, b.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6, 0.14, [0xff5a6e, 0xffd23f, 0x4cc38a, 0x4dabf7, 0xa78bfa][j], 0.6, 0.6);
            g.sfx('item', 160);
          }
        }
      });
    });
  }
  if (A.qslots && QC) {
    A.qslots.forEach((m, i) => {
      const since = tau - lastBefore(QC[0]?.[i] ?? [], tau);
      m.scale.setScalar(1 + 0.35 * Math.max(0, 1 - since / 0.3));
    });
  }
  // 용수철 발사대: 공이 지나갈 때마다 발판이 꾹 눌렸다 튕기고 용수철이 출렁
  if (A.spring) {
    const T = R.springT ?? [];
    const last = lastBefore(T, tau);
    const k = Math.max(0, 1 - (tau - last) / 0.25);
    A.spring.plate.position.y = A.spring.y0 - 0.5 * Math.sin(Math.PI * k);
    A.spring.coil.scale.y = 1 - 0.25 * Math.sin(Math.PI * k);
  }
  // 못 판 핀볼 범퍼 · 회오리 장애물: 맞을 때마다 반짝 · 휙 · 열림(장면마다 맞는 때를 다시 모은다)
  if (A.obsFor !== R) {
    A.obsFor = R;
    const by = (style) => (R.hits ?? []).filter((h) => h.style === style);
    const near = (list, style) => list.map((o) => by(style).filter((h) => Math.abs(h.sa - o.s) < 0.6).map((h) => h.ta));
    A.pbHits = (A.pbumps ?? []).map((_, i) => by('pbump').filter((h) => h.bump === i).map((h) => h.ta));
    A.hmHits = near(A.hammers ?? [], 'hammer');
    A.trHits = near(A.traps ?? [], 'trap');
    A.fanHits = near(A.fans ?? [], 'gust');
    A.tbHits = near(A.tbumps ?? [], 'tbump');
  }
  const pulse = (list, a, b) => {
    let k = 0;
    for (const x of list ?? []) k = Math.max(k, Math.sin(Math.PI * clamp((tau - x + a) / b, 0, 1)));
    return k;
  };
  A.pbumps?.forEach((b, i) => {
    const k = pulse(A.pbHits[i], 0.05, 0.3);
    b.cap.scale.setScalar(1 + 0.35 * k);
    b.cap.material.emissive.setHex(k > 0.05 ? 0xff5050 : 0x3a0a0a);
  });
  A.hammers?.forEach((h, i) => (h.pv.rotation.y = (Math.PI / 2) * (1 - pulse(A.hmHits[i], 0.3, 0.6))));
  A.traps?.forEach((d, i) => (d.hinge.rotation.x = 1.3 * pulse(A.trHits[i], 0.15, 0.7)));
  A.fans?.forEach((fn, i) => (fn.blades.rotation.z = tau * 6 + 6 * pulse(A.fanHits[i], 0.2, 0.9)));
  A.tbumps?.forEach((b, i) => {
    const k = pulse(A.tbHits[i], 0.05, 0.3);
    for (const c of b.caps) c.scale.setScalar(1 + 0.4 * k);
  });
  // 회오리: 바람 깔때기가 돌고 물건들이 빙글빙글
  if (A.tornado) {
    const T = A.tornado;
    T.swirls[0].rotation.y = -tau * 1.6;
    T.swirls[1].rotation.y = tau * 1.1;
    for (const j of T.junk) {
      const a = j.a - tau * j.w;
      j.o.position.set(T.H.x + Math.cos(a) * j.r, j.y + 1.2 * Math.sin(tau * 1.3 + j.a), T.H.z + Math.sin(a) * j.r);
      j.o.rotation.set(tau * 2 + j.a, tau * 3 * j.w, tau);
    }
  }
}

// 길 띠(갈래 레일): 점·법선·순서로
function stripGeo(pos, nor, idx) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

