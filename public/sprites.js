// 도트 캐릭터와 효과 그림. 모두 코드로 한 칸씩 찍은 뒤(캐릭터 16×22칸) 테두리를 자동으로 두르고 캐시해 둔다.
// 참가자마다 머리 모양·색·옷·선글라스가 id 로 정해져, 어느 화면에서 봐도 같은 캐릭터로 보인다.

export const OUTLINE = '#3d2b24';
export const CHAR_W = 18; // 테두리 칸 포함
export const CHAR_H = 26; // 위 2칸은 올린 머리·삐친 머리 자리

const HAIR = [
  ['#6b3f26', '#4e2b19', '#9a6440'], // 갈색 [바탕, 그늘, 빛]
  ['#2e2522', '#1c1615', '#54463f'], // 검정
  ['#e9b44c', '#c98f2a', '#f8d98c'], // 금발
  ['#f08cae', '#cf6b8e', '#ffc2d6'], // 분홍
  ['#6cc3f2', '#3f9fd6', '#b8e4ff'], // 하늘
  ['#9b6ad6', '#7448b3', '#c7a3f2'], // 보라
  ['#e2683c', '#b94d26', '#f7a27f'], // 주황
];
const SKIN = [
  ['#ffdcc2', '#f2b896'],
  ['#f7c9a3', '#e2a77f'],
  ['#dfa47a', '#c58560'],
];
const OUTFITS = [
  { type: 'suit', main: '#2b2b35', shade: '#1a1a22', shirt: '#ffffff', tie: '#1a1a22', legs: '#2b2b35', shoes: '#3d2b24' },
  { type: 'dress', main: '#fffaf0', shade: '#eadfc4', belt: '#e8b84a', legs: 'skin', shoes: '#ffffff' },
  { type: 'hoodie', main: '#ff6b6b', shade: '#d64d4d', legs: '#3b4a6e', shoes: '#ffffff' },
  { type: 'hoodie', main: '#4dabf7', shade: '#2f8ad6', legs: '#2f2f3a', shoes: '#ffffff' },
  { type: 'hoodie', main: '#51cf66', shade: '#37a84c', legs: '#3b4a6e', shoes: '#3d2b24' },
  { type: 'hoodie', main: '#ffd43b', shade: '#e0b31c', legs: '#3b4a6e', shoes: '#ffffff' },
  { type: 'dress', main: '#ffb3c7', shade: '#f08cae', belt: '#ffffff', legs: 'skin', shoes: '#ff6b8f' },
  { type: 'suit', main: '#3b5bdb', shade: '#2a44b0', shirt: '#ffffff', tie: '#ff6b6b', legs: '#2f2f3a', shoes: '#3d2b24' },
  { type: 'overalls', main: '#376b99', shade: '#244e73', sleeve: '#f2d49b', legs: '#376b99', shoes: '#654b32' },
  { type: 'plaid', main: '#b94c43', shade: '#f6d5a5', legs: '#37445b', shoes: '#49362d' },
  { type: 'lab', main: '#f5f4e9', shade: '#c7d2d4', sleeve: '#f5f4e9', legs: '#37445b', shoes: '#394050' },
  { type: 'vest', main: '#d9ec50', shade: '#658642', sleeve: '#2e5374', legs: '#37445b', shoes: '#45372c' },
];
const STYLES = ['short', 'long', 'bun', 'spiky'];

// id → 늘 같은 난수
function rng(seed) {
  let x = (seed * 2654435761) >>> 0 || 1;
  return (n) => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x % n;
  };
}

// 2026-12-05 사장님 "내 캐릭터 꾸미기": 편집기와 서버가 같은 순서의 작은 번호를 쓴다.
export const LOOK_OPTIONS = {
  hair: ['갈색', '검정', '금발', '분홍', '하늘', '보라', '주황'],
  style: ['짧은 머리', '긴 머리', '올림 머리', '삐친 머리'],
  skin: ['밝은 피부', '보통 피부', '짙은 피부'],
  outfit: ['검정 정장', '크림 원피스', '빨강 후드', '파랑 후드', '초록 후드', '노랑 후드', '분홍 원피스', '파랑 정장', '농사 멜빵 작업복', '체크 남방', '하얀 연구 가운', '홍보 조끼'],
  glasses: ['없음', '선글라스'],
  hat: ['없음', '밀짚모자', '야구 모자', '새싹 머리띠', '농부 두건', '넓은 밀짚모자', '당근 모자'],
  held: ['없음', '호미', '모종삽', '물뿌리개', '채소 바구니', '해바라기'],
  boots: ['기본 신발', '고무 장화'],
};
export const LOOK_COLORS = { hair: HAIR.map((v) => v[0]), skin: SKIN.map((v) => v[0]), outfit: OUTFITS.map((v) => v.main) };
const customLooks = new Map();
export function setLook(id, spec) {
  if (!spec || !Object.entries(LOOK_OPTIONS).every(([k, a]) => Number.isInteger(spec[k] ?? 0) && (spec[k] ?? 0) >= 0 && (spec[k] ?? 0) < a.length)) return false;
  customLooks.set(id, Object.fromEntries(Object.keys(LOOK_OPTIONS).map((k) => [k, spec[k] ?? 0])));
  return true;
}
export function clearLook(id) { customLooks.delete(id); }
export function lookSpecFor(id) {
  const custom = customLooks.get(id);
  if (custom) return { ...custom };
  const r = rng(id + 7);
  const outfit = r(OUTFITS.length);
  let style = r(STYLES.length);
  if (OUTFITS[outfit].type === 'dress' && STYLES[style] === 'spiky') style = 2;
  return { outfit, style, hair: r(HAIR.length), skin: r(SKIN.length), glasses: Number(r(10) < 6), hat: 0, held: 0, boots: 0 };
}
export function lookFor(id) {
  const spec = lookSpecFor(id);
  return lookFromSpec(spec);
}
export function lookFromSpec(spec) {
  return { key: '', hair: HAIR[spec.hair], skin: SKIN[spec.skin], outfit: OUTFITS[spec.outfit], style: STYLES[spec.style], glasses: !!spec.glasses, hat: spec.hat ?? 0, held: spec.held ?? 0, boots: spec.boots ?? 0 };
}

function keyOf(look) {
  return `${look.hair[0]}|${look.skin[0]}|${look.outfit.main}${look.outfit.type}|${look.style}|${look.glasses ? 1 : 0}|${look.hat || 0}|${look.held || 0}|${look.boots || 0}`;
}

// ── 캐릭터 그리기 ────────────────────────────────────────────
// pose: idle · walk1 · walk2 · jump · cheer · fall · worry
const POSES = {
  idle: { arms: 'down', legs: 'stand', mouth: 'smile' },
  walk1: { arms: 'down', legs: 'walkA', mouth: 'smile' },
  walk2: { arms: 'down', legs: 'walkB', mouth: 'smile' },
  jump: { arms: 'up', legs: 'tuck', mouth: 'grin' },
  cheer: { arms: 'up', legs: 'stand', mouth: 'grin' },
  fall: { arms: 'flail', legs: 'kick', mouth: 'o', sweat: true },
  worry: { arms: 'down', legs: 'stand', mouth: 'flat', sweat: true },
  // 뒷모습(무궁화 — 로아가 돌아서서 노래하는 동안): 얼굴 대신 뒷머리
  back: { arms: 'down', legs: 'stand', mouth: 'smile', back: true },
};

const cache = new Map();

export function charSprite(look, pose) {
  const key = `${look.key || (look.key = keyOf(look))}|${pose}`;
  let c = cache.get(key);
  if (!c) {
    c = paintChar(look, POSES[pose] ?? POSES.idle);
    cache.set(key, c);
  }
  return c;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function paintChar(look, pose) {
  const c = canvas(CHAR_W, CHAR_H);
  const g = c.getContext('2d');
  // 1칸 여백(테두리 자리)과 위 2칸(올린 머리 자리)을 두고 16×22 안에 그린다
  const px = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x + 1, y + 3, w, h);
  };
  const [hair, hairDark, hairLight] = look.hair;
  const [skin, skinDark] = look.skin;
  const o = look.outfit;
  const legColor = o.legs === 'skin' ? skin : o.legs;
  const shoe = look.boots ? '#486b43' : o.shoes;

  // 뒷머리(긴 머리)
  if (look.style === 'long') {
    px(0, 4, 2, 11, hair);
    px(14, 4, 2, 11, hairDark);
  }

  // 다리
  const legs = {
    stand: () => {
      px(5, 17, 2, 3, legColor);
      px(9, 17, 2, 3, legColor);
      px(4, 20, 3, 1, shoe);
      px(9, 20, 3, 1, shoe);
    },
    walkA: () => {
      px(4, 17, 2, 3, legColor);
      px(10, 17, 2, 2, legColor);
      px(3, 20, 3, 1, shoe);
      px(10, 19, 3, 1, shoe);
    },
    walkB: () => {
      px(10, 17, 2, 3, legColor);
      px(4, 17, 2, 2, legColor);
      px(10, 20, 3, 1, shoe);
      px(3, 19, 3, 1, shoe);
    },
    tuck: () => {
      px(5, 17, 2, 2, legColor);
      px(9, 17, 2, 2, legColor);
      px(4, 19, 3, 1, shoe);
      px(9, 19, 3, 1, shoe);
    },
    kick: () => {
      px(3, 17, 2, 3, legColor);
      px(11, 17, 2, 3, legColor);
      px(2, 20, 3, 1, shoe);
      px(11, 20, 3, 1, shoe);
    },
  };
  legs[pose.legs]();
  if (look.boots) { px(4, 18, 3, 2, shoe); px(9, 18, 3, 2, shoe); }

  // 몸통(옷)
  if (o.type === 'suit') {
    px(3, 12, 10, 6, o.main);
    px(12, 12, 1, 6, o.shade);
    px(6, 12, 4, 1, o.shirt);
    px(7, 13, 2, 1, o.shirt);
    px(7, 12, 2, 4, o.tie);
    px(7, 12, 2, 1, o.shirt === o.tie ? o.shirt : o.tie);
  } else if (o.type === 'dress') {
    px(4, 12, 8, 3, o.main);
    px(4, 14, 8, 1, o.belt);
    px(3, 15, 10, 1, o.main);
    px(2, 16, 12, 2, o.main);
    px(11, 15, 2, 3, o.shade);
    px(2, 17, 12, 1, o.shade);
  } else {
    px(3, 12, 10, 6, o.main);
    px(12, 12, 1, 6, o.shade);
    px(5, 15, 6, 2, o.shade);
    px(6, 12, 1, 2, '#ffffff');
    px(9, 12, 1, 2, '#ffffff');
  }

  // 2026-12-05 사장님 "다양한 거 추가": 작업복·체크·연구 가운·홍보 조끼는 몸통 무늬도 다르게.
  if (o.type === 'overalls') { px(4, 12, 2, 4, o.sleeve); px(10, 12, 2, 4, o.sleeve); px(6, 12, 4, 2, o.sleeve); px(5, 13, 1, 4, o.shade); px(10, 13, 1, 4, o.shade); px(7, 15, 2, 2, o.shade); }
  if (o.type === 'plaid') { for (const x of [4, 7, 10]) px(x, 12, 1, 6, o.shade); for (const y of [13, 16]) px(3, y, 10, 1, o.shade); }
  if (o.type === 'lab') { px(7, 12, 2, 6, '#88a5a6'); px(5, 15, 2, 1, o.shade); px(10, 15, 2, 1, o.shade); }
  if (o.type === 'vest') { px(5, 12, 1, 6, '#f5f6b7'); px(10, 12, 1, 6, '#f5f6b7'); px(5, 16, 6, 1, o.shade); }

  // 팔
  const sleeve = o.type === 'dress' ? o.main : o.main;
  const arms = {
    down: () => {
      px(1, 12, 2, 4, sleeve);
      px(13, 12, 2, 4, o.shade);
      px(1, 16, 2, 1, skin);
      px(13, 16, 2, 1, skin);
    },
    up: () => {
      px(0, 8, 2, 5, sleeve);
      px(14, 8, 2, 5, o.shade);
      px(0, 6, 2, 2, skin);
      px(14, 6, 2, 2, skin);
      px(2, 12, 1, 1, sleeve);
      px(13, 12, 1, 1, o.shade);
    },
    flail: () => {
      px(0, 9, 2, 4, sleeve);
      px(14, 7, 2, 4, o.shade);
      px(0, 7, 2, 2, skin);
      px(14, 5, 2, 2, skin);
      px(2, 12, 1, 1, sleeve);
      px(13, 11, 1, 2, o.shade);
    },
  };
  arms[pose.arms]();
  // 오른손의 도구는 팔 자세를 따라간다. 16칸 몸통 밖 1칸은 테두리로 남긴다.
  const hy = pose.arms === 'down' ? 15 : pose.arms === 'up' ? 6 : 5;
  if (look.held === 1) { px(14, hy, 1, 5, '#80552f'); px(12, hy + 3, 3, 1, '#879a9b'); }
  if (look.held === 2) { px(14, hy, 1, 5, '#80552f'); px(13, hy + 3, 3, 2, '#9daeb2'); }
  if (look.held === 3) { px(12, hy + 2, 4, 3, '#5c9cc4'); px(14, hy, 2, 3, '#3e779f'); px(11, hy + 1, 2, 1, '#5c9cc4'); }
  if (look.held === 4) { px(12, hy + 2, 4, 3, '#a8723c'); px(12, hy + 1, 4, 1, '#4eaf58'); px(13, hy, 2, 1, '#ee7549'); }
  if (look.held === 5) { px(14, hy, 1, 6, '#438848'); px(12, hy - 1, 4, 3, '#eab93a'); px(13, hy, 2, 1, '#75502b'); }

  // 얼굴(머리통): 가로 12칸 둥근 얼굴
  px(3, 2, 10, 10, skin);
  px(2, 3, 12, 8, skin);
  px(13, 4, 1, 6, skinDark);

  // 뒷모습: 머리통을 머리카락으로 덮고(목덜미만 살짝) 올린 머리 · 얼굴은 그리지 않는다
  if (pose.back) {
    px(2, 2, 12, 9, hair);
    px(3, 1, 10, 1, hair);
    px(3, 11, 10, 1, hairDark);
    px(12, 3, 2, 8, hairDark);
    px(4, 3, 2, 2, hairLight);
    px(6, 11, 4, 1, skin);
    px(6, -2, 4, 2, hair);
    px(5, -1, 6, 1, hair);
    px(7, -2, 1, 1, hairLight);
    paintHat();
    outline(c);
    return c;
  }

  // 눈: 큼직한 선글라스 또는 반짝이는 눈, 그리고 볼터치
  const ink = '#1d1b22';
  if (look.glasses) {
    px(2, 6, 5, 2, ink);
    px(9, 6, 5, 2, ink);
    px(7, 6, 2, 1, ink);
    px(3, 8, 3, 1, ink);
    px(10, 8, 3, 1, ink);
    px(3, 6, 1, 1, '#ffffff');
    px(10, 6, 1, 1, '#ffffff');
    px(4, 7, 1, 1, '#4a4652');
    px(11, 7, 1, 1, '#4a4652');
  } else {
    px(4, 6, 2, 3, '#2a1d1a');
    px(10, 6, 2, 3, '#2a1d1a');
    px(4, 6, 1, 1, '#ffffff');
    px(10, 6, 1, 1, '#ffffff');
  }
  px(2, 9, 2, 1, '#ff9fb0');
  px(12, 9, 2, 1, '#ff9fb0');

  // 입
  const red = '#b3384a';
  const tongue = '#ff7b8f';
  const mouth = {
    smile: () => {
      px(6, 9, 4, 1, red);
      px(6, 10, 4, 1, red);
      px(7, 10, 2, 1, tongue);
    },
    grin: () => {
      px(5, 9, 6, 1, red);
      px(6, 10, 4, 1, red);
      px(7, 10, 2, 1, tongue);
    },
    o: () => {
      px(7, 9, 2, 2, red);
    },
    flat: () => {
      px(6, 10, 4, 1, red);
    },
  };
  mouth[pose.mouth]();

  // 머리숱: 얼굴보다 양옆으로 한 칸씩 부풀고, 앞머리는 가르마를 타서 내린다
  px(4, 0, 8, 1, hair);
  px(2, 1, 12, 1, hair);
  px(1, 2, 14, 3, hair);
  px(1, 5, 3, 1, hair);
  px(6, 5, 3, 1, hair);
  px(12, 5, 3, 1, hair);
  px(1, 5, 1, 4, hair);
  px(14, 5, 1, 4, hairDark);
  px(14, 2, 1, 3, hairDark);
  px(4, 1, 2, 1, hairLight);
  px(3, 2, 1, 1, hairLight);
  px(9, 1, 1, 1, hairLight);
  if (look.style === 'spiky') {
    px(3, -1, 2, 1, hair); // 위로 뻗친 머리
    px(7, -2, 2, 2, hair);
    px(11, -1, 2, 1, hair);
  }
  if (look.style === 'bun') {
    px(6, -2, 4, 2, hair); // 올린 머리
    px(5, -1, 6, 1, hair);
    px(7, -2, 1, 1, hairLight);
  }

  // 땀방울
  if (pose.sweat) {
    px(14, 3, 1, 1, '#9ad8ff');
    px(14, 4, 2, 2, '#9ad8ff');
  }

  // 밀짚모자 · 야구 모자 · 새싹 머리띠(앞/뒤 모두, 얼굴과 머리 위).
  function paintHat() {
    if (look.hat === 1) {
      px(4, -2, 8, 2, '#e9bd62');
      px(3, -1, 10, 1, '#bd843e');
      px(1, 0, 14, 1, '#f5d883');
      px(6, -1, 4, 1, '#a34e39');
    } else if (look.hat === 2) {
      px(3, -2, 10, 2, '#4dabf7');
      px(2, -1, 12, 1, '#2f8ad6');
      px(1, 0, 10, 1, '#4dabf7');
    } else if (look.hat === 4) {
      px(2, -1, 12, 3, '#d27b55'); px(1, 1, 14, 1, '#9e503d');
    } else if (look.hat === 5) {
      px(3, -2, 10, 2, '#d6a650'); px(0, 0, 16, 1, '#e6c576');
    } else if (look.hat === 6) {
      px(3, -2, 10, 3, '#f28b37'); px(5, -2, 2, 1, '#74b84c'); px(9, -2, 2, 1, '#74b84c');
    } else if (look.hat === 3) {
      px(2, 0, 12, 1, '#51cf66');
      px(7, -2, 2, 2, '#378c42');
      px(5, -2, 2, 1, '#88df71');
      px(9, -2, 2, 1, '#88df71');
    }
  }
  paintHat();
  outline(c);
  return c;
}

// 투명한 칸 가운데 그림과 맞닿은 칸을 테두리 색으로 칠한다(상하좌우 기준).
function outline(c, color = OUTLINE) {
  const g = c.getContext('2d');
  const { width: w, height: h } = c;
  const img = g.getImageData(0, 0, w, h);
  const a = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  const mark = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) mark.push([x, y]);
    }
  }
  g.fillStyle = color;
  for (const [x, y] of mark) g.fillRect(x, y, 1, 1);
}

// ── 작은 그림들 ───────────────────────────────────────────────
// 글자 지도로 그린다: 칸마다 색 기호 하나, '.' 은 빈칸.
function fromMap(rows, colors, withOutline = true) {
  const h = rows.length;
  const w = rows[0].length;
  const pad = withOutline ? 1 : 0;
  const c = canvas(w + pad * 2, h + pad * 2);
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`그림 줄 길이가 다름: ${row}`);
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      g.fillStyle = colors[ch];
      g.fillRect(x + pad, y + pad, 1, 1);
    });
  });
  if (withOutline) outline(c);
  return c;
}

const once = (fn) => {
  let v;
  return () => (v ??= fn());
};

export const sparkle = [
  once(() =>
    fromMap(
      ['...y...', '...y...', '..yWy..', 'yyWWWyy', '..yWy..', '...y...', '...y...'],
      { y: '#ffd23f', W: '#fffbe6' },
      false,
    ),
  ),
  once(() => fromMap(['.....', '..y..', '.yWy.', '..y..', '.....'], { y: '#ffd23f', W: '#fffbe6' }, false)),
];

export const heart = once(() =>
  fromMap(['.pp.pp.', 'pWpppPp', 'ppppppP', '.pppPP.', '..pPP..', '...P...'], { p: '#ff6f91', P: '#e14d75', W: '#ffd1dc' }),
);

export const crown = once(() =>
  fromMap(['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yrybyry', 'yyyyyyy'], { y: '#ffcf33', r: '#ff5a6e', b: '#4dabf7' }),
);

export const drop = once(() => fromMap(['.b.', 'bWb', 'bbb', '.b.'], { b: '#8fd3ff', W: '#ffffff' }, false));

// 물보라: 0~3 단계
export const splash = [0, 1, 2, 3].map((f) =>
  once(() => {
    const maps = [
      ['....w..w....', '.w..ww.ww.w.', '..wwwwwwww..', 'wwwbbbbbbwww'],
      ['.w...ww...w.', 'w.w..ww..w.w', '.w.wwwwww.w.', '..wwbbbbww..'],
      ['w..........w', '.w...ww...w.', '...w....w...', '....wbbw....'],
      ['............', 'w..........w', '.w........w.', '............'],
    ];
    return fromMap(maps[f], { w: '#ffffff', b: '#bfe8ff' }, false);
  }),
);

// 가위바위보 그림: 1 가위, 2 바위, 3 보
export const rpsIcon = {
  1: once(() =>
    fromMap(
      [
        '.g.....g.',
        '.gg...gg.',
        '..gg.gg..',
        '...ggg...',
        '....g....',
        '...ggg...',
        '.rr...rr.',
        'r..r.r..r',
        'r..r.r..r',
        '.rr...rr.',
      ],
      { g: '#cfd8e0', r: '#ff5a6e' },
    ),
  ),
  2: once(() =>
    fromMap(
      ['...ggg....', '.ggWggg...', 'gWggggggg.', 'gggggggggg', 'ggggggggGg', '.gggggGGG.', '..GGGGGG..'],
      { g: '#a3abb3', G: '#7c858e', W: '#d6dde3' },
    ),
  ),
  3: once(() =>
    fromMap(
      ['wwwwww..', 'wwwwwwf.', 'wllllwff', 'wwwwwwww', 'wlllllww', 'wwwwwwww', 'wllllwww', 'wwwwwwww', 'wwwwwwww'],
      { w: '#ffffff', l: '#b9c6d2', f: '#dfe7ee' },
    ),
  ),
};

// 말풍선 속 표시: ? · !
export const mark = {
  '?': once(() => fromMap(['.qqq.', 'q...q', '...q.', '..q..', '.....', '..q..'], { q: '#3d2b24' }, false)),
  '!': once(() => fromMap(['.q.', '.q.', '.q.', '.q.', '...', '.q.'], { q: '#3d2b24' }, false)),
};
