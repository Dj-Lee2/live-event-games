// 로아(로아) · 성 · 섬 · 선물상자 — 3단계 구명보트(바다 건너 섬)와 우승 장면(성 앞마당)이 같이 쓴다. (2026-10-17 사장님)
// 사장님: "멀리 보이는 공주에게 간다 … 마지막에 공주가 우승자들에게 선물상자를 준다"
//   + "로아는 이런 느낌(갈색 올림머리·선글라스·크림색 재킷·흰 원피스)이고 성에는 간판 글씨를 3D 로 표현"
//   + "로아의 얼굴은 밝게 웃는 얼굴로 해 줘, 선글라스 없애고"(같은 날 저녁).

import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial } from './vendor/three.min.js';
import { box, merge } from './g3d-util.js';
import { BRAND } from './brand.js';

// 로아 생김새(2D 캐릭터와 같은 규칙의 값): 갈색 올림머리 · 활짝 웃는 얼굴(반달 눈 · 벌린 입 · 분홍 볼, 선글라스 없음)
//   · 크림색 재킷(소매까지) · 흰 원피스 · 금색 허리띠 · 흰 구두
export const GONJU_LOOK = {
  key: 'gonju',
  hair: ['#5b3421', '#3f2214', '#8a5634'],
  skin: ['#ffe0c8', '#f2b896'],
  outfit: { type: 'dress', main: '#fff1d8', shade: '#ffffff', sleeve: '#fff1d8', belt: '#e8b84a', legs: 'skin', shoes: '#ffffff' },
  style: 'bun',
  glasses: false,
  face: 'smile',
};
export const GONJU_NAME = '로아';
export const CASTLE_SIGN = BRAND.ORG || BRAND.TITLE.replace(/!$/, '');

const _m = new Matrix4();

// 입체 글씨: 도트 글꼴(갈무리11)로 찍은 글자를 한 칸씩 정육면체로 쌓는다(노란 글자 + 진한 테두리).
// 발밑 가운데 = 원점, 앞 = +z, 너비 width(m)
export function buildSign(text = CASTLE_SIGN, width = 9.5) {
  const fs = 12;
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  const font = `bold ${fs}px Galmuri11, "Malgun Gothic", sans-serif`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 4;
  const h = fs + 6;
  cv.width = w;
  cv.height = h;
  ctx.font = font;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#000';
  ctx.fillText(text, 2, 2);
  const px = ctx.getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 110;
  const fill = [];
  const line = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (on(x, y)) fill.push([x, y]);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y + 1) || on(x - 1, y + 1) || on(x + 1, y - 1)) line.push([x, y]);
    }
  }
  const v = width / w;
  const grp = new Group();
  const lay = (cells, color, depth, z) => {
    if (!cells.length) return;
    const m = new InstancedMesh(new BoxGeometry(v * 1.02, v * 1.02, depth), new MeshLambertMaterial({ color }), cells.length);
    cells.forEach(([x, y], i) => {
      _m.makeTranslation((x - w / 2 + 0.5) * v, (h - y - 0.5) * v, z);
      m.setMatrixAt(i, _m);
    });
    grp.add(m);
  };
  lay(fill, 0xffd23f, v * 2.2, v * 0.7);
  lay(line, 0x3d2b24, v * 1.6, 0);
  return grp;
}

// 성: 몸채 + 가운데 큰 탑 + 귀퉁이 탑 넷(뾰족 지붕) + 문·창 + 깃발 + 앞에 입체 글씨(BRAND.ORG).
// 발밑 = 원점, 앞 = +z, 높이 약 11m × S
export function buildCastle(S = 1) {
  const grp = new Group();
  const wall = new MeshLambertMaterial({ color: 0xfff0f6 });
  const shade = new MeshLambertMaterial({ color: 0xf6d3e4 });
  const roof = new MeshLambertMaterial({ color: 0xff6fa8, flatShading: true });
  const gold = new MeshLambertMaterial({ color: 0xffd23f });
  const dark = new MeshLambertMaterial({ color: 0x7a3d63 });
  const add = (geo, mat, x, y, z) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    grp.add(m);
    return m;
  };
  add(new BoxGeometry(7.2, 4.2, 3.6), wall, 0, 2.1, 0);
  add(new BoxGeometry(7.4, 0.3, 3.8), shade, 0, 4.3, 0);
  for (let i = -3; i <= 3; i++) add(new BoxGeometry(0.55, 0.55, 0.5), wall, i * 1.05, 4.7, 1.6);
  add(new CylinderGeometry(1.35, 1.45, 7, 14), wall, 0, 3.5, -0.5);
  add(new ConeGeometry(1.8, 3, 14), roof, 0, 8.5, -0.5);
  add(new CylinderGeometry(0.05, 0.05, 1.6, 6), dark, 0, 10.6, -0.5);
  add(new BoxGeometry(0.9, 0.55, 0.05).translate(0.45, 0, 0), roof, 0, 11.1, -0.5);
  for (const [x, z] of [
    [-3.7, 1.6],
    [3.7, 1.6],
    [-3.7, -1.6],
    [3.7, -1.6],
  ]) {
    add(new CylinderGeometry(0.9, 1, 5.6, 12), wall, x, 2.8, z);
    add(new ConeGeometry(1.2, 2.3, 12), roof, x, 6.75, z);
    add(new IcosahedronGeometry(0.16, 0), gold, x, 8, z);
    add(new BoxGeometry(0.34, 0.6, 0.05), dark, x, 3.8, z + 0.97);
  }
  add(new BoxGeometry(1.5, 2.2, 0.12), dark, 0, 1.1, 1.82);
  add(new BoxGeometry(1.9, 0.25, 0.16), gold, 0, 2.35, 1.84);
  for (const x of [-2.1, 2.1]) add(new BoxGeometry(0.6, 0.8, 0.08), dark, x, 2.6, 1.82);
  // 입체 글씨: 성가퀴 위, 탑들보다 앞에
  const sign = buildSign(CASTLE_SIGN, 9.6);
  sign.position.set(0, 5.05, 2.75);
  grp.add(sign);
  grp.scale.setScalar(S);
  return grp;
}

// 섬: 모래 둘레 + 풀밭(뒤쪽) + 야자수 몇 그루. 윗면 높이 = top, 반지름 R
export function buildIsland(R, top = 0.35) {
  const grp = new Group();
  const sand = new MeshLambertMaterial({ color: 0xf3dfaa });
  const grass = new MeshLambertMaterial({ color: 0x8fd36a });
  const trunk = new MeshLambertMaterial({ color: 0x9a6a3c });
  const leaf = new MeshLambertMaterial({ color: 0x4fb648, flatShading: true });
  const base = new Mesh(new CylinderGeometry(R, R + 2, 3, 48), sand);
  base.position.y = top - 1.5;
  grp.add(base);
  const lawn = new Mesh(new CylinderGeometry(R * 0.5, R * 0.52, 0.12, 40), grass);
  lawn.position.set(0, top + 0.05, -R * 0.42);
  grp.add(lawn);
  const palms = Math.max(6, Math.round(R / 2.2));
  for (let i = 0; i < palms; i++) {
    const a = (i / palms) * Math.PI * 2 + 0.3;
    const x = Math.sin(a) * (R - 1.2);
    const z = Math.cos(a) * (R - 1.2);
    if (z > R * 0.35) continue; // 앞쪽(배가 내리는 쪽)은 비운다
    const t = new Mesh(new CylinderGeometry(0.16, 0.24, 3.2, 6).translate(0, 1.6, 0), trunk);
    t.position.set(x, top, z);
    t.rotation.z = 0.12 * Math.sin(i * 2.1);
    grp.add(t);
    const l = new Mesh(new ConeGeometry(1.5, 0.9, 7).translate(0, 3.4, 0), leaf);
    l.position.set(x, top, z);
    grp.add(l);
  }
  return grp;
}

// 그룹 하나를 장면에서 떼고 부품을 버린다(같은 재료를 여럿이 써도 괜찮다).
// 재료에 붙은 그림(텍스처)도 버린다 — 전에는 남아서 구명보트 판·우승 장면마다 섬 바닥 그림(약 25MB)이 그래픽 메모리에 쌓였다.
// 다른 곳에서도 쓰는 그림을 버려도 three.js 가 다음에 그릴 때 다시 올리니 화면은 그대로다.
export function dropGroup(scene, grp) {
  if (!grp) return;
  scene.remove(grp);
  grp.traverse((m) => {
    m.geometry?.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'aoMap', 'lightMap']) mat[k]?.dispose?.();
      mat.dispose();
    }
    m.dispose?.();
  });
}

// 선물상자: 상자(발밑 = 원점) + 리본(십자 띠 · 위 나비매듭). 상자는 색을 칠하고 리본은 흰색
export function giftGeos() {
  return {
    box: new BoxGeometry(0.46, 0.4, 0.46).translate(0, 0.2, 0),
    ribbon: merge([
      box(0.48, 0.42, 0.1, 0, 0.2, 0),
      box(0.1, 0.42, 0.48, 0, 0.2, 0),
      new BoxGeometry(0.2, 0.12, 0.08).rotateZ(0.55).translate(-0.09, 0.47, 0),
      new BoxGeometry(0.2, 0.12, 0.08).rotateZ(-0.55).translate(0.09, 0.47, 0),
    ]),
  };
}
export const GIFT_COLORS = [0xff5a6e, 0x4dabf7, 0xffd23f, 0x4cc38a, 0xa78bfa, 0xff9f43, 0xff6fa8];

// 로아가 들고 있는 선물상자 하나(분홍 상자 + 흰 리본)
export function giftMesh() {
  const g = giftGeos();
  const grp = new Group();
  grp.add(new Mesh(g.box, new MeshLambertMaterial({ color: 0xff6fa8 })), new Mesh(g.ribbon, new MeshLambertMaterial({ color: 0xffffff })));
  return grp;
}
