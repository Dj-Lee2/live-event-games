// 3D 레이스 방송의 두 등장인물(2026-10-17 사장님)
//   빌런 심술쟁이 — "심술쟁이라는 빌런을 하나 집어넣고 싶어"
//     생김새: 검은 정장 · 빨간 넥타이 · 선글라스 · 올백 머리, 머리에 작은 뿔, 등에 망토. 보통 사람보다 1.9배 크다.
//     너무 많이 살아남은 판(이번 판에 든 사람의 40% 이상 — 서버 game.js applyVillain 이 정한다)에만 저절로 나온다(방장 버튼은 없앴다).
//     스테이지 연출이 다 끝나면 모퉁이에 등장해 '반려' 도장으로 살아남은 사람 몇 명을 쾅(g3d-stamp.js) — 날아가는 사람을 보며 크하하.
//     구명보트 판은 로아에게 달리는 도중 길가 자리(망루·아치·구름)에서 도장을 찍고, 마감 때 성문 옆에 뛰어내려 비웃다가 로아 하트에 맞아 날아간다.
//   부활 수호천사 — "통과한 사람이 적다면 수호천사 캐릭터가 부활시켜 주는 것도, 결과 이펙트가 진행되고 나서"
//     생김새: 흰 정장 · 금색 넥타이 · 갈색 머리, 머리 위 금빛 후광, 등에 하얀 날개. 1.8배.
//     통과한 사람이 적은 판(서버 game.js applySavior)에서 결과 장면이 다 끝난 뒤 빛기둥과 함께 내려와 몇 명을 되살린다.
// 동작은 '대본'(시각 순서대로 늘어놓은 동작 목록)으로 정한다. 장면 시각만으로 자세가 정해져 다시 그려도 어긋나지 않는다.
// 2026-10-17 사장님 "심술쟁이도 너무 똑같다" → 장면마다 무작위: 등장 방식(entrance) · 서는 쪽(왼쪽/오른쪽) · 몸짓(mood) · 대사(line).

import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from './vendor/three.min.js';
import { MID, clamp, ease, easeIn, lerp, smooth } from './g3d-util.js';

export const VILLAIN_NAME = '심술쟁이';
export const VILLAIN_S = 1.9; // 크기(보통 사람 = 1)
export const VILLAIN_LOOK = {
  key: 'villain',
  hair: ['#15131b', '#0b0a0f', '#2b2833'],
  skin: ['#f3c9a2', '#d9a47c'],
  outfit: { type: 'suit', main: '#25222e', shade: '#15131b', shirt: '#ffffff', tie: '#e5364b', legs: '#25222e', shoes: '#0b0a0f' },
  style: 'short',
  glasses: true,
};

export const SAVIOR_NAME = '수호천사';
export const SAVIOR_S = 1.8;
export const SAVIOR_LOOK = {
  key: 'savior',
  hair: ['#b07a46', '#8a5a2e', '#d39a5e'],
  skin: ['#ffe0c8', '#f2b896'],
  outfit: { type: 'suit', main: '#f6f4fb', shade: '#e4e0ee', shirt: '#cfe8ff', tie: '#ffd23f', legs: '#f6f4fb', shoes: '#c99a52' },
  style: 'short',
  glasses: false,
};

// 대사(부를 때마다 무작위 — 바로 앞과 같은 말은 피한다)
export const LINES = {
  warn: ['이번 판은 내가 접수한다!', '혼자 살아남으면 내가 간다~', '크하하! 기대해라!', '오늘 결재는 전부 반려다!', '눈치 보지 마라~ 다 보인다!', '혼자 고르면 내가 찾아간다~', '내 레이더에 걸리면 끝!'],
  taunt: ['다 떨어져라~', '살아남을 수 있을까?', '크크크…', '오늘 누가 집에 갈까~?', '내 눈을 피할 수 있을까?', '긴장되지? 크크', '숫자 잘 골랐어~?', '어디 한번 살아 봐라~'],
  laugh: ['크하하하!', '크하하!', '꼴좋다!', '쌤통이다~', '푸하하!', '하하! 속이 다 시원하네!', '이게 바로 실력!', '깔깔깔!'],
  snipe: ['반려!', '정원 초과~!', '여기 내 자리!', '결재 반려!', '실례 좀 할게~', '이 자리 내 거!', '자리 좀 빌릴게~', '여기도 반려!'],
  angry: ['분하다!', '이럴 수가!', '으으…!', '다음 판엔 꼭!', '이건 무효야!', '왜 안 떨어져!', '두고 보자!', '내 결재는 아직 안 끝났어!'],
  none: ['어라? 저격할 자리가 없네?', '혼자 산 사람이 없잖아?!', '뭐야, 다 겹쳤어?'],
  over: ['살아남은 사람이 너무 많잖아!', '이렇게 많이 살면 곤란하지~', '잠깐! 너무 많이 살아남았어!', '생존자가 넘쳐 나네? 크크'],
  final: ['로아한테는 못 간다!', '바나나 받아라!', '뿅망치 맛 좀 봐라!', '여기서부터 통행금지!', '로아는 내가 지킨다~', '아무도 못 지나간다!'],
  lose: ['으악! 두고 보자~!', '이번엔 봐준다~!', '내가 졌다고?!', '다음 게임에 또 온다~!'],
  // 수호천사
  arrive: ['잠깐! 통과한 사람이 너무 적어요!', '이대로 끝낼 순 없죠!'],
  arriveRace: ['잠깐! 로아에게 달릴 사람이 모자라요!', '다 같이 달려요~ 부활!'],
  revive: ['부활 승인!', '다시 일어나요!', '한 번 더 기회를!', '특별 승인!', '힘내요!'],
  cheer: ['다들 힘내요~!', '다음 판도 화이팅!'],
  scold: ['심술쟁이, 그만해요!'],
};

const lastLine = {};
export function line(kind) {
  const list = LINES[kind] ?? [''];
  if (list.length < 2) return list[0];
  let i = Math.floor(Math.random() * list.length);
  if (i === lastLine[kind]) i = (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  lastLine[kind] = i;
  return list[i];
}

// 등장할 때 한마디(등장 방식마다)
export const ENTER_LINES = {
  drop: ['쿵! 내가 왔다!', '짜잔~ 나 왔지롱!'],
  umbrella: ['우아하게 등장~', '사뿐사뿐~'],
  rocket: ['부스터 출동!', '슈우웅~ 도착!'],
  burrow: ['땅속에서 짠!', '흙 맛 좀 봤다…'],
  dash: ['비켜라 비켜~!', '늦지 않았지?!'],
  poof: ['펑! 나 여기 있지롱~', '놀랐지? 크크'],
};

// 몸짓(장면마다 무작위): 신날 때 · 약 올릴 때 · 분할 때
const MOODS = {
  gloat: ['laugh', 'dance', 'clap', 'flex', 'laugh', 'sign'],
  tease: ['taunt', 'point', 'dance', 'shrug', 'taunt', 'clap'],
  angry: ['stomp', 'tantrum', 'stomp', 'shrug'],
};
export function mood(kind, rnd = Math.random) {
  const list = MOODS[kind] ?? ['laugh'];
  return list[Math.floor(rnd() * list.length)];
}

// 등장 방식(장면마다 무작위 — 2026-10-17 사장님 "심술쟁이도 너무 똑같다"):
//   drop 하늘에서 쿵 · umbrella 우산 타고 사뿐 · rocket 등에 로켓 달고 날아와 착지 · burrow 땅속에서 뿅 · dash 옆에서 달려와 미끄러지며 멈춤 · poof 연기와 함께 펑
export const ENTRANCES = ['drop', 'umbrella', 'rocket', 'burrow', 'dash', 'poof'];

// 등장 대본 앞부분: tLand 에 spot([x, y, z])에 ry 를 보며 선다. side: 들판 어느 쪽(+1 오른쪽 · −1 왼쪽 — 바깥에서 들어온다)
// 돌려주는 값: { steps: 대본, fx: [[시각, 효과 이름]], hold: 내려선 뒤 소품을 든 채 머무는 시간 } — 효과는 game3d.js villainFx 가 소리·알갱이로 만든다
export function entrance(kind, tLand, spot, ry, side = 1) {
  const [x, y, z] = spot;
  if (kind === 'umbrella') {
    return {
      steps: [
        { t0: tLand - 1.3, t1: tLand, kind: 'float', from: [x + 1.5 * side, y + 12, z + 1], to: spot, pose: 'umbrella', prop: 'umbrella', ry },
        { t0: tLand, t1: tLand + 0.35, kind: 'stand', x, y, z, ry, pose: 'umbrella', prop: 'umbrella' },
      ],
      fx: [
        [tLand - 1.3, 'whoosh'],
        [tLand, 'soft'],
      ],
      hold: 0.35,
    };
  }
  if (kind === 'rocket') {
    return {
      steps: [{ t0: tLand - 0.9, t1: tLand, kind: 'jump', from: [x + 12 * side, y + 6, z + 5], to: spot, h: 1.2, pose: 'rocket', prop: 'jet', lin: true }],
      fx: [
        [tLand - 0.9, 'rocket'],
        [tLand, 'boom'],
      ],
    };
  }
  if (kind === 'burrow') {
    return {
      steps: [
        { t0: tLand - 1.05, t1: tLand - 0.7, kind: 'hide' },
        { t0: tLand - 0.7, t1: tLand, kind: 'pop', x, z, tx: x, tz: z, ry },
      ],
      fx: [
        [tLand - 1.0, 'dig'],
        [tLand - 0.7, 'burst'],
        [tLand, 'soft'],
      ],
    };
  }
  if (kind === 'dash') {
    return {
      steps: [
        { t0: tLand - 1.0, t1: tLand - 0.2, kind: 'run', from: [x + 10 * side, y, z + 1.6], to: [x + 0.6 * side, y, z + 0.2] },
        { t0: tLand - 0.2, t1: tLand + 0.15, kind: 'run', from: [x + 0.6 * side, y, z + 0.2], to: spot, skid: true, ry },
      ],
      fx: [
        [tLand - 1.0, 'dash'],
        [tLand - 0.2, 'skid'],
      ],
      hold: 0.15,
    };
  }
  if (kind === 'poof') {
    return {
      steps: [{ t0: tLand, t1: tLand + 0.35, kind: 'jump', from: spot, to: spot, h: 0.45, pose: 'cheer', ry }],
      fx: [[tLand - 0.05, 'poof']],
    };
  }
  return {
    steps: [{ t0: tLand - 0.7, t1: tLand, kind: 'jump', from: [x + 4 * side, y + 18, z + 3], to: spot, h: 0, pose: 'flail', lin: true, ry }],
    fx: [[tLand, 'thud']],
  };
}

const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, 'YXZ');
const _p = new Vector3();
const _s = new Vector3();
const MIDM = new Matrix4().makeTranslation(0, -MID, 0);

// 몸에 붙이는 장비(발밑 = 원점, 얼굴 = +z). 빌런: 뿔 둘 · 망토 · 금배지 / 수호천사: 금빛 후광 · 하얀 날개 둘
export function buildGear(kind) {
  const grp = new Group();
  grp.matrixAutoUpdate = false;
  if (kind === 'savior') {
    const halo = new Mesh(new TorusGeometry(0.24, 0.045, 6, 22).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: 0xffe066 }));
    halo.position.set(0, 1.66, 0);
    grp.add(halo);
    const white = new MeshLambertMaterial({ color: 0xffffff });
    const wings = [];
    for (const side of [-1, 1]) {
      const w = new Group();
      w.position.set(side * 0.12, 0.76, -0.17);
      // 깃 세 장(위가 길다)
      for (let i = 0; i < 3; i++) {
        const f = new Mesh(new BoxGeometry(0.62 - i * 0.14, 0.12, 0.04).translate(side * (0.31 - i * 0.07), 0, 0), white);
        f.position.y = -i * 0.11;
        f.rotation.z = side * (0.25 + i * 0.12);
        w.add(f);
      }
      w.rotation.y = side * 0.5;
      grp.add(w);
      wings.push([w, side]);
    }
    grp.userData.update = (flap, t) => {
      halo.rotation.y = t * 1.5;
      halo.position.y = 1.66 + 0.03 * Math.sin(t * 3);
      for (const [w, side] of wings) w.rotation.y = side * (0.5 + 0.45 * Math.sin(t * 7 + flap * 3));
    };
  } else {
    const red = new MeshLambertMaterial({ color: 0xe5364b });
    const dark = new MeshLambertMaterial({ color: 0x15131b });
    const gold = new MeshLambertMaterial({ color: 0xffd23f });
    for (const x of [-0.19, 0.19]) {
      const h = new Mesh(new ConeGeometry(0.07, 0.24, 6), red);
      h.position.set(x, 1.47, 0.04);
      h.rotation.z = -x * 1.6;
      grp.add(h);
    }
    // 망토: 어깨(위 가장자리)를 축으로 펄럭 — 겉은 검정, 안은 빨강
    const cape = new Group();
    cape.position.set(0, 0.79, -0.17);
    cape.add(new Mesh(new BoxGeometry(0.62, 0.74, 0.03).translate(0, -0.37, -0.02), dark), new Mesh(new BoxGeometry(0.58, 0.7, 0.02).translate(0, -0.37, 0.005), red));
    grp.add(cape);
    const badge = new Mesh(new SphereGeometry(0.045, 8, 6), gold);
    badge.position.set(-0.13, 0.66, 0.16);
    grp.add(badge);
    // 소품(대본의 prop 으로 켠다): 우산 · 등 로켓 · '반려' 팻말
    const umbrella = new Group();
    umbrella.add(new Mesh(new ConeGeometry(0.78, 0.36, 8).translate(0, 2.2, 0), red), new Mesh(new CylinderGeometry(0.025, 0.025, 1.05, 6).translate(0, 1.7, 0), dark));
    umbrella.position.set(0.32, 0, 0.04);
    const jet = new Group();
    const steel = new MeshLambertMaterial({ color: 0xa3abb5 });
    jet.add(new Mesh(new BoxGeometry(0.34, 0.42, 0.16).translate(0, 0.62, -0.25), steel));
    const flames = [];
    for (const x of [-0.09, 0.09]) {
      jet.add(new Mesh(new CylinderGeometry(0.05, 0.07, 0.12, 8).translate(x, 0.36, -0.25), dark));
      const f = new Mesh(new ConeGeometry(0.075, 0.36, 8).rotateX(Math.PI).translate(0, -0.18, 0), new MeshBasicMaterial({ color: 0xffa62b }));
      f.position.set(x, 0.3, -0.25);
      jet.add(f);
      flames.push(f);
    }
    const sign = new Mesh(new PlaneGeometry(0.95, 0.5).translate(0, 2.08, 0.08), new MeshBasicMaterial({ map: signTexture('반려'), side: 2 /* 양면(three.js DoubleSide — 묶음에 없어 값으로) */ }));
    for (const m of [umbrella, jet, sign]) {
      m.visible = false;
      grp.add(m);
    }
    grp.userData.update = (flap, t, c) => {
      cape.rotation.x = -(0.15 + flap);
      const prop = c?.prop ?? null;
      umbrella.visible = prop === 'umbrella';
      jet.visible = prop === 'jet';
      sign.visible = prop === 'sign';
      if (jet.visible) for (const f of flames) f.scale.set(1, 0.7 + 0.5 * Math.abs(Math.sin(t * 37 + f.position.x * 50)), 1);
    };
  }
  grp.visible = false;
  return grp;
}

// '반려' 팻말 그림(흰 바탕 · 빨간 테두리 · 빨간 글씨 — 결재 도장 느낌)
function signTexture(text) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 136;
  const x = cv.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 256, 136);
  x.strokeStyle = '#e5364b';
  x.lineWidth = 12;
  x.strokeRect(10, 10, 236, 116);
  x.fillStyle = '#e5364b';
  x.font = 'bold 80px AppFont, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 128, 74);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// 장비를 캐릭터 몸에 맞춰 놓는다(game3d.js drawChars 와 같은 계산)
export function placeGear(grp, c, flap, t) {
  grp.visible = !!c.vis;
  if (!c.vis) return;
  _e.set(c.rx, c.ry, c.rz, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(c.x, c.y + MID * c.s, c.z);
  _s.set(c.s, c.s, c.s);
  _m.compose(_p, _q, _s).multiply(MIDM);
  grp.matrix.copy(_m);
  grp.matrixWorldNeedsUpdate = true;
  grp.userData.update?.(flap, t, c);
}

// ── 자세 ────────────────────────────────────────────────

function stand(c) {
  c.lL = 0;
  c.lR = 0;
  c.aL = 0;
  c.aR = 0;
  c.sL = -0.1;
  c.sR = 0.1;
}

// 허리에 손 올리고 몸을 젖히며 크하하
function laugh(c, t) {
  stand(c);
  c.aL = 0.25;
  c.aR = 0.25;
  c.sL = -0.95;
  c.sR = 0.95;
  c.rx = -0.16 + 0.06 * Math.sin(t * 22);
  c.y += Math.abs(Math.sin(t * 11)) * 0.06;
}

// 손가락질(오른팔을 앞으로 쭉)
function point(c, t) {
  stand(c);
  c.aR = -1.55 + 0.05 * Math.sin(t * 6);
  c.sR = 0.12;
  c.aL = 0.2;
  c.sL = -0.6;
}

// 발 구르기(분해서)
function stomp(c, t) {
  stand(c);
  const w = Math.sin(t * 13);
  c.lL = Math.max(0, w) * -0.9;
  c.lR = Math.max(0, -w) * -0.9;
  c.aL = 0.4;
  c.aR = 0.4;
  c.sL = -0.35;
  c.sR = 0.35;
  c.y += Math.abs(w) * 0.12;
  c.rz = 0.06 * Math.sin(t * 13);
}

// 두 팔 번쩍
function cheer(c, t) {
  stand(c);
  c.sL = -2.6 + Math.sin(t * 12) * 0.25;
  c.sR = 2.6 - Math.sin(t * 12) * 0.25;
}

// 손 흔들며 약 올리기
function taunt(c, t) {
  stand(c);
  c.sR = 2.3 + 0.4 * Math.sin(t * 9);
  c.aL = 0.25;
  c.sL = -0.9;
}

// 두 팔을 넓게 펴고 손바닥을 위로(축복)
function bless(c, t) {
  stand(c);
  c.sL = -1.25 + 0.12 * Math.sin(t * 3);
  c.sR = 1.25 - 0.12 * Math.sin(t * 3);
  c.aL = -0.35;
  c.aR = -0.35;
}

// 한 팔을 앞으로 뻗어 빛을 쏜다
function cast(c, t) {
  stand(c);
  c.aR = -1.75 + 0.08 * Math.sin(t * 14);
  c.sR = 0.25;
  c.sL = -1.1;
  c.aL = -0.3;
}

// 지렛대 당기기(두 팔 앞으로 → 뒤로)
function lever(c, u) {
  stand(c);
  const k = smooth(u);
  c.aL = lerp(-1.4, 0.3, k);
  c.aR = c.aL;
  c.sL = -0.2;
  c.sR = 0.2;
  c.rx = lerp(0.25, -0.2, k);
}

// 던지기(뒤로 젖혔다가 앞으로)
function throwPose(c, u) {
  stand(c);
  c.aR = u < 0.45 ? lerp(0, 2.4, u / 0.45) : lerp(2.4, -1.6, ease((u - 0.45) / 0.3));
  c.sR = 0.25;
  c.aL = -0.4;
  c.rx = u < 0.45 ? -0.15 : 0.2;
}

// 춤: 엉덩이 흔들며 팔을 번갈아 들썩
function dance(c, t) {
  stand(c);
  const w = Math.sin(t * 9);
  c.sL = -1.5 - 0.8 * Math.max(0, w);
  c.sR = 1.5 + 0.8 * Math.max(0, -w);
  c.aL = -0.3 * w;
  c.aR = 0.3 * w;
  c.lL = -0.45 * Math.max(0, w);
  c.lR = -0.45 * Math.max(0, -w);
  c.rz = 0.12 * w;
  c.ry += 0.3 * Math.sin(t * 4.5);
  c.y += Math.abs(Math.sin(t * 9)) * 0.1;
}

// 알통 자랑: 두 팔을 옆으로 들어 힘주기(가슴을 내밀고 들썩)
function flex(c, t) {
  stand(c);
  const k = 0.5 + 0.5 * Math.sin(t * 7);
  c.sL = -1.55 - 0.25 * k;
  c.sR = 1.55 + 0.25 * k;
  c.aL = -0.55;
  c.aR = -0.55;
  c.rx = -0.12;
  c.y += 0.04 * k;
}

// 비꼬는 박수(두 손을 앞으로 모았다 폈다)
function clap(c, t) {
  stand(c);
  const k = 0.5 + 0.5 * Math.sin(t * 11);
  c.aL = -1.35;
  c.aR = -1.35;
  c.sL = -(0.04 + 0.32 * k);
  c.sR = 0.04 + 0.32 * k;
  c.rx = -0.06;
}

// 어깨 으쓱
function shrug(c, t) {
  stand(c);
  const k = Math.max(0, Math.sin(t * 5));
  c.sL = -0.95;
  c.sR = 0.95;
  c.aL = -0.55;
  c.aR = -0.55;
  c.y += 0.05 * k;
  c.rz = 0.05 * Math.sin(t * 2.5);
}

// 분해서 날뛰기(발 구르며 두 팔을 휘두른다)
function tantrum(c, t) {
  stomp(c, t);
  const w = Math.sin(t * 15);
  c.sL = -1.4 - 0.9 * w;
  c.sR = 1.4 - 0.9 * w;
  c.aL = -0.6 * w;
  c.aR = 0.6 * w;
}

// 우산 들고(오른팔을 위로 쭉)
function umbrellaPose(c, t) {
  stand(c);
  c.sR = 2.95;
  c.sL = -0.7 + 0.1 * Math.sin(t * 3);
  c.lL = -0.2;
  c.lR = 0.15;
}

// 로켓 비행: 몸을 앞으로 눕히고 두 팔을 앞으로
function rocketPose(c, t) {
  stand(c);
  c.rx = 0.85;
  c.aL = -2.7;
  c.aR = -2.7;
  c.sL = -0.2;
  c.sR = 0.2;
  c.lL = 0.45 + 0.1 * Math.sin(t * 20);
  c.lR = 0.45 - 0.1 * Math.sin(t * 20);
}

// 팻말 번쩍(두 팔로 머리 위에 들고 흔든다)
function signPose(c, t) {
  stand(c);
  c.sL = -2.75;
  c.sR = 2.75;
  c.rz = 0.08 * Math.sin(t * 6);
  c.y += Math.abs(Math.sin(t * 6)) * 0.06;
}

function flail(c, t) {
  const w = Math.sin(t * 31);
  c.aL = -2.5 + w * 0.5;
  c.aR = -2.5 - w * 0.5;
  c.sL = -0.6;
  c.sR = 0.6;
  c.lL = Math.sin(t * 27) * 0.8;
  c.lR = -c.lL;
}

const POSES = { laugh, point, stomp, cheer, taunt, bless, cast, flail, dance, flex, clap, shrug, tantrum, umbrella: umbrellaPose, rocket: rocketPose, sign: signPose, stand: (c) => stand(c) };
// 팻말 몸짓은 팻말 소품과 같이 나온다
const POSE_PROP = { sign: 'sign', umbrella: 'umbrella' };

// ── 대본 ────────────────────────────────────────────────
// 동작: { t0, t1, kind, ... } — 마지막으로 시작한 동작의 자세. 첫 동작 전·hide 이면 안 보인다.
//   stand(x, y, z, ry, pose) · jump(from [x,y,z] → to, h 높이, pose, lin 같은 빠르기, spin 바퀴)
//   float(from → to, pose) 둥실 날아 옮기기 · dive(x, z, ry) 머리부터 쏙 → 다리만 버둥 · pop(x, z → tx, tz) 튀어나오기
//   ride(at: (tau) => [x, y, z], ry, pose) 움직이는 것 위에 서기 · hang(at, ry) 매달리기
//   lever(x, y, z, ry) · throw(x, y, z, ry) · fly(from, v, spin) 날아가 사라지기 · run(from → to, skid 미끄러지며 멈춤) · fn(fn(c, tau, u)) 직접
//   prop: 그동안 드는 소품(umbrella 우산 · jet 등 로켓 · sign '반려' 팻말)
export function actorPose(c, tau, script) {
  c.rx = 0;
  c.rz = 0;
  c.s = c.s0 ?? 1;
  c.vis = true;
  c.prop = null;
  if (!script?.length || tau < script[0].t0) {
    c.vis = false;
    return null;
  }
  let a = script[0];
  for (const x of script) if (x.t0 <= tau) a = x;
  if (a.kind === 'hide') {
    c.vis = false;
    return a;
  }
  c.prop = a.prop ?? POSE_PROP[a.pose] ?? null;
  const u = clamp((tau - a.t0) / Math.max(0.01, (a.t1 ?? a.t0 + 1) - a.t0), 0, 1);
  const t = tau;
  switch (a.kind) {
    case 'stand': {
      c.x = a.x;
      c.y = a.y ?? 0;
      c.z = a.z;
      c.ry = a.ry ?? 0;
      c.ground = a.y ?? 0;
      (POSES[a.pose] ?? POSES.stand)(c, t);
      break;
    }
    case 'jump': {
      const [x0, y0, z0] = a.from;
      const [x1, y1, z1] = a.to;
      const e = a.lin ? u : smooth(u);
      c.x = lerp(x0, x1, e);
      c.z = lerp(z0, z1, e);
      c.y = lerp(y0, y1, u) + (a.h ?? 2.5) * Math.sin(Math.PI * u);
      c.ground = Math.min(y0, y1);
      c.ry = a.ry ?? Math.atan2(x1 - x0, z1 - z0);
      (POSES[a.pose] ?? cheer)(c, t);
      c.lL = -0.6;
      c.lR = 0.3;
      if (a.spin) c.ry += a.spin * u * Math.PI * 2;
      break;
    }
    case 'float': {
      const [x0, y0, z0] = a.from;
      const [x1, y1, z1] = a.to;
      const e = smooth(u);
      c.x = lerp(x0, x1, e);
      c.y = lerp(y0, y1, e) + 0.15 * Math.sin(t * 2.4);
      c.z = lerp(z0, z1, e);
      c.ground = -50; // 그림자 없음(공중)
      c.ry = a.ry ?? 0;
      (POSES[a.pose] ?? bless)(c, t);
      c.lL = -0.25;
      c.lR = -0.1;
      break;
    }
    case 'dive': {
      // 구멍 옆에서 폴짝 뛰어 머리부터 쏙 → 엉덩이가 끼어 다리만 버둥
      c.ry = a.ry ?? 0;
      const d = (tau - a.t0) / 0.45;
      if (d < 1) {
        c.x = lerp(a.x - Math.sin(c.ry) * 1.2, a.x, ease(d));
        c.z = lerp(a.z - Math.cos(c.ry) * 1.2, a.z, ease(d));
        c.y = 3.6 * d * (1 - d) - 2.4 * d ** 3;
        stand(c);
        c.rx = Math.PI * easeIn(d * 1.1);
        c.aL = -2.9;
        c.aR = -2.9;
      } else {
        c.x = a.x;
        c.z = a.z;
        c.rx = Math.PI + 0.3;
        c.y = -1.15 + Math.sin(t * 12) * 0.05;
        stand(c);
        c.lL = Math.sin(t * 20) * 0.8;
        c.lR = -c.lL;
      }
      c.ground = 0;
      break;
    }
    case 'run': {
      // 달려 들어오기(skid: 마지막에 몸을 뒤로 젖히고 미끄러지며 멈춘다)
      const [x0, y0, z0] = a.from;
      const [x1, y1, z1] = a.to;
      const e = a.skid ? ease(u) : u;
      c.x = lerp(x0, x1, e);
      c.y = lerp(y0, y1, e);
      c.z = lerp(z0, z1, e);
      c.ground = c.y;
      c.ry = a.ry ?? Math.atan2(x1 - x0, z1 - z0);
      stand(c);
      if (a.skid) {
        c.rx = -0.35 * (1 - u);
        c.lL = -0.7;
        c.lR = 0.3;
        c.sL = -1.2;
        c.sR = 1.2;
      } else {
        const w = Math.sin(t * 17);
        c.lL = w * 0.9;
        c.lR = -w * 0.9;
        c.aL = -w * 0.8;
        c.aR = w * 0.8;
        c.rx = 0.22;
        c.y += Math.abs(w) * 0.08;
      }
      break;
    }
    case 'pop': {
      // 구멍에서 뿅 튀어나와 옆에 내려선다
      c.ry = a.ry ?? 0;
      c.x = lerp(a.x, a.tx, ease(u));
      c.z = lerp(a.z, a.tz, ease(u));
      c.y = lerp(-1.2, 0, u) + 3.2 * Math.sin(Math.PI * u);
      c.rx = lerp(Math.PI, Math.PI * 2, ease(u));
      c.ground = 0;
      flail(c, t);
      break;
    }
    case 'ride':
    case 'hang': {
      const [x, y, z] = a.at(tau);
      c.x = x;
      c.y = y;
      c.z = z;
      c.ground = a.kind === 'hang' ? -50 : y;
      c.ry = a.ry ?? 0;
      if (a.kind === 'hang') {
        stand(c);
        c.aL = -2.8;
        c.aR = -2.8;
        c.lL = Math.sin(t * 16) * 0.7;
        c.lR = -c.lL;
      } else (POSES[a.pose] ?? laugh)(c, t);
      break;
    }
    case 'lever':
    case 'throw': {
      c.x = a.x;
      c.y = a.y ?? 0;
      c.z = a.z;
      c.ry = a.ry ?? 0;
      c.ground = c.y;
      if (a.kind === 'lever') lever(c, u);
      else throwPose(c, u);
      break;
    }
    case 'fly': {
      // 날아가 하늘의 별이 된다
      const tt = tau - a.t0;
      c.x = a.from[0] + a.v[0] * tt;
      c.y = a.from[1] + a.v[1] * tt - 4 * tt * tt;
      c.z = a.from[2] + a.v[2] * tt;
      c.ry = (a.ry ?? 0) + tt * (a.spin ?? 6);
      c.rx = tt * 5;
      c.ground = -50;
      flail(c, t);
      if (tau >= (a.t1 ?? a.t0 + 2) - 0.01) c.vis = false;
      break;
    }
    case 'fn':
      a.fn(c, tau, u);
      break;
  }
  return a;
}

// 등장인물 둘의 생김새·이름·크기
export const ACTORS = {
  villain: { look: VILLAIN_LOOK, name: VILLAIN_NAME, s: VILLAIN_S },
  savior: { look: SAVIOR_LOOK, name: SAVIOR_NAME, s: SAVIOR_S },
};
