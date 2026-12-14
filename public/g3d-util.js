// 3D 레이스 무대가 같이 쓰는 값과 도구 — 무대(game3d.js)와 스테이지(두더지굴·동아줄)가 함께 쓴다.

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
} from './vendor/three.min.js';

export const CW = 2.4; // 구멍(칸) 사이 가로 간격(m)
export const CD = 2.6; // 구멍(칸) 사이 세로 간격
export const HR = 0.5; // 구멍 반지름
export const MID = 0.68; // 발밑에서 몸 가운데까지 — 뒤집히고 구를 때 이 점을 축으로 돈다
export const SW = 1.15; // 출발선 뒤 줄: 옆 간격
export const SD = 1.3; // 출발선 뒤 줄: 앞뒤 간격
export const HIT = 1.95; // 작은 뿅망치가 내려친 각도

// 레이스 시각(초, 결과가 온 때부터). 2026-10-17 밤 사장님 "속도감 있는 진행을 위해서 숫자 고르는 시간이 끝나자마자 게임이 시작되게"
//   → '시간 종료!'·3·2·1 없이 결과가 오면 곧바로 탕(0.4초 뒤)
export const GO = 0.4;
export const T = {
  // 2026-10-17 사장님 "사람들이 이동하는 장면을 좀 더 많이 볼 수 있게 게임의 길이를 좀 더 길게 — 참여자들이 내 캐릭터를 찾아보며 몰입"
  //   → 달리는 시간 10초 → 15초(출발선도 그만큼 멀리, game3d.js buildWorld zS)
  REACT: 0.5, // 출발 반응(사람마다 0 ~ 이만큼)
  RUN_MIN: 5.6, // 가까운 칸까지 달리는 시간
  RUN_MAX: 13.4, // 먼 칸까지
  LAST: 14.1, // 가장 늦은 도착(출발 뒤)
  GAP: 0.5, // 같은 칸에 차례로 도착하는 최소 간격
  DIVE: 0.42, // 쏙(두더지굴) · 폴짝 매달리기(동아줄)
  POP: 0.38, // 튀어 오르기
  SWING: 0.2,
  FLY: 1.7,
  END: 15, // 출발 15초 뒤 레이스 끝 — 그 뒤 스테이지마다 마무리 연출
};

export const COL = {
  pit: 0x2a1810,
  mound: 0xa8733f,
  lid: 0xdc9d55,
  post: 0x707a86,
  off: 0x59606b,
  green: 0x3dff72,
  red: 0xff3448,
  yellow: 0xffd23f,
};

export const ZERO = new Matrix4().makeScale(0, 0, 0);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
export const easeIn = (t) => clamp(t, 0, 1) ** 2;
export const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
export const back = (t) => {
  const u = clamp(t, 0, 1) - 1;
  return 1 + 2.7 * u ** 3 + 1.7 * u ** 2;
};
export const bounce = (t) => {
  let x = clamp(t, 0, 1);
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
export const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * clamp(k, 0, 1);
export const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
export const short = (name, max = 7) => {
  const a = [...String(name ?? '')];
  return a.length > max ? `${a.slice(0, max - 1).join('')}…` : a.join('');
};
export const lum = (hex) => {
  const v = parseInt(String(hex).replace('#', ''), 16);
  return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
};

export function hash(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

// 같은 판이면 다시 열어도 같은 연출이 나오는 난수
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 여러 도형을 한 도형으로 — 같은 색 부품을 한 번에 그린다
export function merge(list) {
  let nv = 0;
  let ni = 0;
  for (const g of list) {
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  let vo = 0;
  let io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (g.index) {
      const a = g.index.array;
      for (let k = 0; k < a.length; k++) idx[io + k] = a[k] + vo;
      io += a.length;
    } else {
      for (let k = 0; k < n; k++) idx[io + k] = vo + k;
      io += n;
    }
    vo += n;
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}

export const box = (w, h, d, x = 0, y = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z);

// 구멍(칸)마다 같은 판에서 날아가는 방향·회전 같은 값을 정할 때 쓰는 작은 난수(0~1)
export const unit = (n) => hash(n) / 4294967296;

// 점 여럿을 잇는 길(카메라가 같은 빠르기로 지나간다): [[x, y, z], ...] → 누적 거리표. 점은 둘 이상.
export function poly(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, len: cum[cum.length - 1] };
}

// 길 P 의 u(0~1) 지점을 out 에. 같은 수의 점 목록 qs 가 있으면 같은 마디·같은 비율의 점을 out2 에(보는 곳).
export function polyAt(P, u, out, qs = null, out2 = null) {
  const n = P.pts.length;
  const d = clamp(u, 0, 1) * P.len;
  let i = 1;
  while (i < n - 1 && P.cum[i] < d) i++;
  const seg = P.cum[i] - P.cum[i - 1] || 1;
  const f = clamp((d - P.cum[i - 1]) / seg, 0, 1);
  const a = P.pts[i - 1];
  const b = P.pts[i];
  out.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
  if (qs && out2) {
    const p = qs[i - 1];
    const q = qs[i];
    out2.set(lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], f));
  }
}

// 결과 장면이 끝날 때까지(레이스 끝 R.end 뒤) — 2026-10-17 사장님 "결과 이펙트를 20초 정도로 길게"
export const FINALE = 19.5;
// 탈락 이름표(빨간 ✗)가 사라지기까지 — 시청자가 내 이름을 알아볼 수 있게 넉넉히
export const OUT_TAG = 1.7;
// 불꽃 색
export const SPARK = [0xff5a6e, 0xffd23f, 0x4cc38a, 0x4dabf7, 0xa78bfa, 0xff9f43, 0xff6fa8, 0x7df9ff];

// 번호표(동아줄 줄 · 구명보트 꼬리): 숫자 그림 한 장(번호마다 한 칸)에 번호마다 네모 하나.
// 꼭짓점을 매 장면 옮겨 줄·배를 따라가게 한다. 앞(+z, 출발선 쪽)을 본다.
export class NumberTags {
  constructor() {
    this.mesh = null;
    this.n = 0;
    this.w = 0.9;
    this.arr = null;
  }

  // n 개짜리로 만든다(개수가 같으면 그대로)
  ensure(g, n) {
    if (this.mesh && this.n === n) return;
    this.dispose(g);
    const cw = n > 200 ? 64 : 96;
    const ch = Math.round(cw * 0.6);
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const cv = document.createElement('canvas');
    cv.width = cols * cw;
    cv.height = rows * ch;
    const x = cv.getContext('2d');
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (let k = 1; k <= n; k++) {
      const i = k - 1;
      const cx = (i % cols) * cw;
      const cy = Math.floor(i / cols) * ch;
      x.fillStyle = '#6b4523';
      x.beginPath();
      x.roundRect(cx + 2, cy + 2, cw - 4, ch - 4, ch * 0.18);
      x.fill();
      x.fillStyle = '#fff4d8';
      x.beginPath();
      x.roundRect(cx + 5, cy + 5, cw - 10, ch - 10, ch * 0.13);
      x.fill();
      const digits = String(k).length;
      x.fillStyle = '#3d2412';
      x.font = `900 ${Math.round(Math.min(ch * 0.66, (cw - 14) / (digits * 0.72)))}px "Arial Black", "Segoe UI", sans-serif`;
      x.fillText(String(k), cx + cw / 2, cy + ch / 2 + 1);
    }
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = g.aniso;
    const pos = new Float32Array(n * 12);
    const uv = new Float32Array(n * 8);
    const idx = new Uint32Array(n * 6);
    for (let k = 0; k < n; k++) {
      const u0 = ((k % cols) * cw) / cv.width;
      const u1 = ((k % cols) * cw + cw) / cv.width;
      const vt = 1 - (Math.floor(k / cols) * ch) / cv.height;
      const vb = 1 - (Math.floor(k / cols) * ch + ch) / cv.height;
      uv.set([u0, vb, u1, vb, u1, vt, u0, vt], k * 8);
      const o = k * 4;
      idx.set([o, o + 1, o + 2, o, o + 2, o + 3], k * 6);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
    geo.setAttribute('uv', new BufferAttribute(uv, 2));
    geo.setIndex(new BufferAttribute(idx, 1));
    this.mesh = new Mesh(geo, new MeshBasicMaterial({ map: tex }));
    this.mesh.frustumCulled = false;
    g.scene.add(this.mesh);
    this.n = n;
    this.w = n > 300 ? 1.25 : 0.9;
    this.arr = pos;
  }

  dispose(g) {
    if (!this.mesh) return;
    g.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.map.dispose();
    this.mesh.material.dispose();
    this.mesh = null;
  }

  // k 번 표를 (x, y, z) 가운데에 놓는다(show 가 거짓이면 접어 둔다)
  set(k, x, y, z, show, w = this.w) {
    const a = this.arr;
    const o = (k - 1) * 12;
    if (!show) {
      a.fill(0, o, o + 12);
      return;
    }
    const hw = w / 2;
    const hh = w * 0.3;
    a[o] = x - hw;
    a[o + 1] = y - hh;
    a[o + 2] = z;
    a[o + 3] = x + hw;
    a[o + 4] = y - hh;
    a[o + 5] = z;
    a[o + 6] = x + hw;
    a[o + 7] = y + hh;
    a[o + 8] = z;
    a[o + 9] = x - hw;
    a[o + 10] = y + hh;
    a[o + 11] = z;
  }

  clear() {
    if (!this.arr) return;
    this.arr.fill(0);
    this.commit();
  }

  commit() {
    if (this.mesh) this.mesh.geometry.attributes.position.needsUpdate = true;
  }

  set visible(v) {
    if (this.mesh) this.mesh.visible = v;
  }
}
