// 무궁화 꽃이 피었습니다 — 3D 장면(2026-11-03 사장님 "무궁화꽃이 피었습니다가 좋겠다").
// 실시간 게임: 로아가 뒤돌아 노래하는 동안 참가자가 폰 단추를 꾹 누르면 달리고, 노래가 끝나 로아가 돌아볼 때 움직이면 뿅망치. 먼저 로아에게 닿은 사람이 우승.
// 누가 언제 어디서 달리고 멈추고 걸리고 닿았는지는 서버가 정한다 — 방송 화면은 서버가 0.2초마다 모아 보낸 움직임(app.js MGL)을
// 서버 시각보다 조금 늦은 때(app.js MG.VIEW_MS)로 읽어 그린다: d.mgAt(id, 때) · d.mgNow() · d.mgPhase(때).
// 로아는 노래하는 동안 카메라 쪽을 보고(참가자에게 등 — 두 손으로 눈을 가리고) 노래가 끝나면 참가자 쪽으로 홱 돌아본다(분홍 눈빛이 들판을 훑는다).
// 카메라는 로아 뒤 높은 곳에서 달려오는 사람들을 내려다본다(로아가 보는 동안 가끔 로아 눈높이로).
// 장면: 판 소개(ready — 출발선에 모두 서고 로아가 손을 흔든다) · 노래(mugung) · 결과(reveal — 닿은 사람 · 가까워서 우승한 사람을 비추고 'end') ·
// 우승자 발표(done — 로아 둘레에 우승자가 모여 만세).
// 사람을 줄이는 규칙(2026-11-03 사장님 "너무 많은 사람이 남는데... 색다른 룰이 더 추가 되어야" — 걸린 까닭 why: 0 움직임 · 1 꼴찌 · 2 선두 견제 · 3 돌 · 4 밀기):
//   얼음 구간(80~140m — 손을 떼도 미끄러진다) · 꼴찌 탈락(발밑 구멍으로 쏙) · 선두 견제(뿅망치) ·
//   심술쟁이 습격("반려도장말고 다른아이디어로 습격해줘 돌을던진다던지 뒤에서 밀어버린다던지" — 무리 뒤쪽에 내려와 돌을 던지거나 두 손으로 밀어 로아에게 걸리게 한다)

import { BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from './vendor/three.min.js';
import { OUT_TAG, T as TM, back, clamp, ease, fmt, hash, lerp, rng, short, turn, unit } from './g3d-util.js';
import { GONJU_LOOK, GONJU_NAME, dropGroup } from './g3d-castle.js';
import { entrance } from './g3d-villain.js';
import { buildMugungDeco, mugungDecoLayout, skipTree } from './g3d-mugung-deco.js';

const DIST = 200; // 출발선 → 로아(m — 서버 game.js MUGUNG.DIST)
const GJ_Z = -5; // 로아가 서는 곳(결승선은 z = 0 · 들판은 +z 쪽)
const GJ_S = 3.2; // 로아 크기
const STAGE_Y = 0.5; // 로아 무대 높이
const HAM_MAX = 256; // 한꺼번에 내려치는 뿅망치 수(더 많이 걸리면 나머지는 망치 없이 쓰러진다)
const HIT = 0.32; // 걸린 때 → 뿅망치가 머리에 닿는 때(초)
const GONE = 4.2; // 걸린 뒤 이만큼 누워 있다가 사라진다(초)
const FIN_WALK = 1.5; // 닿은 사람이 로아 옆 자리까지 걸어가는 시간(초)
const REVEAL_END = 7.5; // 결과 장면 길이(초) — 끝나면 방장 화면이 '다음'(우승자 발표)
const HAM_FROM = -TM.POP - 0.05; // 뿅망치가 보이는 때(내려치는 때 기준 초 — game3d.js hammerPose 와 같다)
const HAM_TO = 0.8;
const ICE = [80, 140]; // 얼음 구간(출발선에서 m — 서버 game.js MUGUNG.ICE · app.js MG.ICE)
const ROCK_MAX = 24; // 한꺼번에 나는 돌(습격 한 번에 2~12명)
const HOLE_MAX = 256; // 꼴찌 탈락 구멍(더 많이 빠지면 나머지는 구멍 없이 쏙)
const SINK = 0.45; // 구멍이 열린 뒤 땅속으로 쏙 빠지는 시간(초)
const WAVE_V = 40; // 심술쟁이 밀기 바람이 퍼지는 빠르기(m/초)
const PUSH_MS = 380; // 밀린 사람이 앞으로 휘청 나아가는 시간 — 그다음 로아 뿅망치
const PUSH_LEN = 1.4; // 밀려 나아가는 거리(m)
const _m = new Matrix4();

// 출발선 뒤 자리(사람 수에 맞춰 들판 크기를 정한다): 한 줄 perRow 명 · 줄 사이 sd · 결승선 → 맨 앞줄 len(m)
function layout(n) {
  const perRow = clamp(Math.ceil(Math.sqrt(n * 2.6)), 6, 90);
  const rows = Math.max(1, Math.ceil(n / perRow));
  const sw = n > 600 ? 0.95 : 1.1;
  const sd = n > 600 ? 0.95 : 1.15;
  const len = clamp(30 + Math.sqrt(n) * 1.4, 38, 84); // 2026-11-03 밤 사장님 "맵을 좀 더 길게" — 전(18 + √n·0.95, 24~62)보다 1.4~1.6배
  return { perRow, rows, sw, sd, len, hw: (perRow * sw) / 2, depth: rows * sd };
}

// 거리 d(m)에 있을 때의 자리: 줄마다 결승선까지 곧게(뒷줄은 조금 빨리 — 결승선에서 다 같이 닿는다) · 결승선에 가까울수록 가운데로 살짝 모인다
function spotAt(c, dm) {
  const u = clamp(dm / DIST, 0, 1);
  return [c.mg.x0 * (1 - 0.3 * u * u), c.mg.z0 * (1 - u)];
}

// 닿은 순서 r(1부터)대로 로아 양옆에 선다(홀수 오른쪽 · 짝수 왼쪽, 한 줄 6명씩 들판 쪽으로)
function winSpot(r) {
  const side = r % 2 ? 1 : -1;
  const k = Math.ceil(r / 2) - 1;
  const row = Math.floor(k / 6);
  return [side * (4.4 + (k % 6) * 1.15), GJ_Z + 0.6 + row * 1.3];
}

// 심술쟁이 두 손 밀기(u 0~1): 두 팔을 뒤로 젖혔다가(~0.5) 앞으로 쭉 내밀며 몸을 던진다
function shovePose(c, x, z, u) {
  Object.assign(c, { x, y: 0, z, ry: Math.PI, ground: 0, lL: 0, lR: 0 });
  if (u < 0.5) {
    const k = ease(u / 0.5);
    c.aL = 0.9 * k;
    c.aR = 0.9 * k;
    c.sL = -0.3;
    c.sR = 0.3;
    c.rx = -0.18 * k;
    return;
  }
  const k = ease((u - 0.5) / 0.25);
  c.aL = lerp(0.9, -1.55, k);
  c.aR = c.aL;
  c.sL = 0.12;
  c.sR = -0.12;
  c.rx = lerp(-0.18, 0.32, k);
  c.lL = -0.5 * k;
  c.lR = 0.35 * k;
}

export const MUGUNG3D = {
  // 들판은 사람 수를 알아야 지으니 start 가 짓는다(buildWorld 에서는 앞 장면 것만 치운다)
  build(g) {
    this.hide(g);
  },

  hide(g) {
    const K = g.MG;
    if (!K) return;
    dropGroup(g.scene, K.grp);
    for (const m of K.mats) m.dispose();
    K.tex?.dispose();
    g.MG = null;
  },

  // 들판(줄무늬 잔디 · 출발선 · 25m 줄 · 체크무늬 결승선 · 로아 무대) · 양옆 무궁화 나무 · 로아 눈빛
  field(g, n, mini = false) {
    this.hide(g);
    const Y = layout(n);
    const grp = new Group();
    g.scene.add(grp);
    const K = (g.MG = { grp, mats: [], n, ...Y, zBack: Y.len + Y.depth });
    const mat = (color, opts = {}) => {
      const m = opts.basic
        ? new MeshBasicMaterial({ color, transparent: opts.opacity != null, opacity: opts.opacity ?? 1, depthWrite: opts.opacity == null })
        : new MeshLambertMaterial({ color, flatShading: !!opts.flat });
      K.mats.push(m);
      return m;
    };
    // 땅 그림
    const X = Math.max(14, Y.hw + 9);
    const z0 = GJ_Z - 12;
    const z1 = K.zBack + 10;
    const W = X * 2;
    const D = z1 - z0;
    const ppm = clamp(Math.floor((mini ? 1024 : 2048) / Math.max(W, D)), 6, 40); // 폰 작은 화면은 땅 그림을 작게(그래픽 메모리)
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * ppm);
    cv.height = Math.round(D * ppm);
    const c = cv.getContext('2d');
    const Xp = (x) => (x + X) * ppm;
    const Zp = (z) => (z - z0) * ppm;
    c.fillStyle = '#86cf64';
    c.fillRect(0, 0, cv.width, cv.height);
    for (let z = z0, i = 0; z < z1; z += 5, i++) {
      c.fillStyle = i % 2 ? '#8fd66c' : '#7fc85e';
      c.fillRect(Xp(-Y.hw - 3), Zp(z), (Y.hw + 3) * 2 * ppm, 5 * ppm);
    }
    // 얼음 구간(출발선에서 80~140m — 손을 떼도 0.3초 미끄러진다): 하늘색 얼음판 · 흰 빗금 · 앞뒤 파란 테
    const iz = (m) => Y.len * (1 - m / DIST);
    const iw = (m) => (Y.hw + 1.6) * (1 - 0.3 * (m / DIST) ** 2);
    c.beginPath();
    c.moveTo(Xp(-iw(ICE[0])), Zp(iz(ICE[0])));
    c.lineTo(Xp(iw(ICE[0])), Zp(iz(ICE[0])));
    c.lineTo(Xp(iw(ICE[1])), Zp(iz(ICE[1])));
    c.lineTo(Xp(-iw(ICE[1])), Zp(iz(ICE[1])));
    c.closePath();
    c.fillStyle = '#cdeefc';
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    c.lineWidth = Math.max(1, 0.16 * ppm);
    const ih = iz(ICE[0]) - iz(ICE[1]);
    for (let x = -Y.hw - ih; x < Y.hw + 4; x += 2.4) {
      c.beginPath();
      c.moveTo(Xp(x), Zp(iz(ICE[1])));
      c.lineTo(Xp(x + ih * 0.45), Zp(iz(ICE[0])));
      c.stroke();
    }
    c.restore();
    c.fillStyle = '#86c9ea';
    for (const m of ICE) c.fillRect(Xp(-iw(m)), Zp(iz(m)) - 0.14 * ppm, iw(m) * 2 * ppm, 0.28 * ppm);
    // (2026-12-09 "새로운 길") 들판 가장자리 선: 양옆 흰 줄 + 바깥 빨강·흰 연석 — 달리는 곳이 '경주로'로 보이게
    for (const s of [-1, 1]) {
      const ex = (z) => s * (Y.hw + 1.6) * (1 - 0.3 * (1 - clamp(z / Y.len, 0, 1)) ** 2);
      c.lineWidth = Math.max(2, 0.5 * ppm);
      for (let z = 0, i = 0; z < Y.len; z += 2, i++) {
        if ([0.25, 0.384, 0.5, 0.75].some((k) => Math.abs(z + 1 - k * Y.len) < 1.7)) continue; // 땅 글자(50m · 얼음 …) 자리는 비운다
        c.strokeStyle = i % 2 ? '#ffffff' : '#ff5a6e';
        c.beginPath();
        c.moveTo(Xp(ex(z) + s * 0.45), Zp(z));
        c.lineTo(Xp(ex(Math.min(Y.len, z + 2)) + s * 0.45), Zp(Math.min(Y.len, z + 2)));
        c.stroke();
      }
      c.strokeStyle = '#ffffff';
      c.lineWidth = Math.max(1, 0.22 * ppm);
      c.beginPath();
      for (let z = 0; z <= Y.len; z += 2) c[z ? 'lineTo' : 'moveTo'](Xp(ex(z)), Zp(z));
      c.stroke();
    }
    // 출발선(흰 띠) · 25m 마다 점선 · 거리 글자
    c.fillStyle = '#ffffff';
    c.fillRect(Xp(-Y.hw - 2), Zp(Y.len - 0.9), (Y.hw + 2) * 2 * ppm, 0.45 * ppm);
    c.font = `bold ${Math.round(1.6 * ppm)}px AppFont, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const m of [DIST / 4, DIST / 2, (DIST * 3) / 4]) {
      const z = Y.len * (1 - m / DIST);
      const hw = (Y.hw + 1) * (1 - 0.3 * (m / DIST) ** 2);
      c.globalAlpha = 0.55;
      for (let x = -hw; x < hw; x += 2) c.fillRect(Xp(x), Zp(z) - 0.12 * ppm, 1.1 * ppm, 0.24 * ppm);
      c.globalAlpha = 0.8;
      // 글자는 거꾸로 — 카메라(로아 뒤)에서 바로 읽히게
      for (const s of [-1, 1]) {
        c.save();
        c.translate(Xp(s * (hw + 2.2)), Zp(z));
        c.rotate(Math.PI);
        c.fillText(`${DIST - m}m`, 0, 0);
        c.restore();
      }
    }
    // 얼음 글자(양옆 — 가운데 50m 글자와 겹치지 않게 로아 쪽으로)
    c.globalAlpha = 0.9;
    c.fillStyle = '#2f8fc0';
    const im = ICE[0] + (ICE[1] - ICE[0]) * 0.72;
    for (const s of [-1, 1]) {
      c.save();
      c.translate(Xp(s * (iw(im) + 2.4)), Zp(iz(im)));
      c.rotate(Math.PI);
      c.fillText('얼음', 0, 0);
      c.restore();
    }
    c.globalAlpha = 1;
    // 결승선: 빨강·흰 체크무늬
    const gw = Y.hw * 0.7 + 3;
    const sq = 0.6;
    for (let x = -gw, i = 0; x < gw; x += sq, i++) {
      for (let r = 0; r < 2; r++) {
        c.fillStyle = (i + r) % 2 ? '#ffffff' : '#ff5a6e';
        c.fillRect(Xp(x), Zp(-sq * (r + 1) + sq), sq * ppm + 1, sq * ppm + 1);
      }
    }
    // 로아 앞마당(분홍 깔개)
    c.fillStyle = '#ffd6e5';
    c.beginPath();
    c.ellipse(Xp(0), Zp(GJ_Z), 9 * ppm, 5 * ppm, 0, 0, Math.PI * 2);
    c.fill();
    K.tex = new CanvasTexture(cv);
    K.tex.colorSpace = SRGBColorSpace;
    K.tex.anisotropy = g.aniso ?? 4;
    const ground = new Mesh(new PlaneGeometry(W, D).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: K.tex }));
    K.mats.push(ground.material);
    ground.position.set(0, 0.005, (z0 + z1) / 2);
    grp.add(ground);
    // 로아 무대: 둥근 단 + 금빛 테
    const stage = new Mesh(new CylinderGeometry(3.2, 3.5, STAGE_Y, 28).translate(0, STAGE_Y / 2, 0), mat(0xff8fb8));
    stage.position.set(0, 0, GJ_Z);
    grp.add(stage);
    const rim = new Mesh(new CylinderGeometry(3.25, 3.25, 0.08, 28).translate(0, STAGE_Y + 0.02, 0), mat(0xffd23f));
    rim.position.set(0, 0, GJ_Z);
    grp.add(rim);
    // 결승선 양 끝 깃대
    for (const s of [-1, 1]) {
      const pole = new Mesh(new CylinderGeometry(0.12, 0.12, 4, 8).translate(0, 2, 0), mat(0xffffff));
      pole.position.set(s * (gw + 0.3), 0, 0);
      grp.add(pole);
      const flag = new Mesh(new BoxGeometry(1.4, 0.8, 0.06).translate(s * -0.7, 3.5, 0), mat(0xff5a6e));
      flag.position.set(s * (gw + 0.3), 0, 0);
      grp.add(flag);
    }
    // 무궁화 나무: 들판 양옆 줄 + 로아 양옆 큰 나무 둘(줄기 · 둥근 잎 · 분홍 꽃)
    const rnd = rng(hash(n * 131 + 7));
    const trees = [];
    // (로아 뒤 카메라 쪽에는 심지 않는다 — 우승 장면 카메라가 가깝다)
    const decoL = mini ? null : mugungDecoLayout(Y, GJ_Z); // 큰 화면: 관중석이 서는 구간에는 나무를 심지 않는다
    for (let z = GJ_Z + 2; z < K.zBack + 6; z += 5.5 + rnd() * 3) {
      for (const s of [-1, 1]) {
        const t = [s * (Math.max(Y.hw, 9) + 4 + rnd() * 3), z + rnd() * 2, 0.9 + rnd() * 0.5];
        if (!decoL || !skipTree(decoL, t[0], t[1])) trees.push(t);
      }
    }
    trees.push([-10, GJ_Z + 1, 1.3], [10, GJ_Z + 1, 1.3]);
    const trunk = new InstancedMesh(new CylinderGeometry(0.18, 0.26, 2.2, 6).translate(0, 1.1, 0), mat(0x9a6a3c), trees.length);
    const leaf = new InstancedMesh(new IcosahedronGeometry(1.5, 0), mat(0x4fb648, { flat: true }), trees.length);
    const flowers = [];
    trees.forEach(([x, z, s], i) => {
      trunk.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(x, 0, z));
      leaf.setMatrixAt(i, _m.makeScale(s, s * 0.9, s).setPosition(x, 3 * s, z));
      for (let k = 0; k < 7; k++) {
        const a = rnd() * Math.PI * 2;
        const h = rnd() * 1.4 - 0.5;
        flowers.push([x + Math.cos(a) * 1.35 * s, 3 * s + h * s, z + Math.sin(a) * 1.35 * s, s]);
      }
    });
    const bloom = new InstancedMesh(new DodecahedronGeometry(0.32, 0), mat(0xff6fa8, { flat: true }), flowers.length);
    const core = new InstancedMesh(new DodecahedronGeometry(0.13, 0), mat(0xffe08a), flowers.length);
    flowers.forEach(([x, y, z, s], i) => {
      bloom.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(x, y, z));
      core.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(x, y + 0.1 * s, z));
    });
    grp.add(trunk, leaf, bloom, core);
    // 로아 눈빛(돌아보는 동안 들판을 훑는 분홍 빛 — 로아 머리에서 들판 쪽으로)
    const beamLen = K.zBack + 8;
    const beam = new Mesh(new ConeGeometry(Math.max(10, Y.hw * 0.9), beamLen, 28, 1, true).rotateX(-Math.PI / 2).translate(0, 0, beamLen / 2), mat(0xff4f86, { basic: true, opacity: 0.2 }));
    beam.position.set(0, STAGE_Y + 1.32 * GJ_S, GJ_Z);
    beam.visible = false;
    grp.add(beam);
    K.beam = beam;
    // 심술쟁이가 던지는 돌 · 꼴찌가 빠지는 구멍
    K.rocks = new InstancedMesh(new DodecahedronGeometry(0.42, 0), mat(0x8b8580, { flat: true }), ROCK_MAX);
    K.holes = new InstancedMesh(new CylinderGeometry(0.62, 0.62, 0.03, 16), mat(0x3a2419, { basic: true }), HOLE_MAX);
    for (const m of [K.rocks, K.holes]) {
      m.count = 0;
      m.frustumCulled = false;
      grp.add(m);
    }
    // 들판 둘레 구조물(관중석 · 깃발 · 만국기 · 풍선 · 꽃밭 — g3d-mugung-deco.js): 큰 화면만(폰 작은 화면은 가볍게)
    K.deco = mini ? null : buildMugungDeco(grp, Y, GJ_Z);
    return K;
  },

  // 장면 시작. 판 소개·노래: d.cast [id, 이름] 전원 · 결과: d.cast [id, 이름, 0 서 있음 / 2 걸림 / 3 닿음, 거리 cm, 우승 1/0, 닿은 순위]
  // finale: 우승자 발표(done) — d.winners [id, 이름, 닿은 순위, 판](봇 양보까지 반영된 최종 우승자)가 로아 둘레에서 만세
  start(g, d, finale = false) {
    const R = (g.rv = { mugung: true, finale, ev: [], evI: 0, calls: [], shake: [], tEnd: Infinity, k: -1, turnK: -1, revealAt: null, endSent: false, castN: -1, lead: 0, rear: 0, bonkN: 0, finN: 0, hamN: 0 });
    // 심술쟁이 습격: 본 습격(서버 습격 때 ms) · 서버 시각(초)에 할 일 [초, 함수] · 밀린 사람 id → { t 밀기 바람이 닿는 때 ms, dx, dz } · 나는 돌 · 습격 카메라
    Object.assign(R, { raids: new Set(), tev: [], pushAt: new Map(), rocks: [], raidShot: null, rockN: 0, holeN: 0, sinkTxt: 0 });
    if (finale) {
      const rows = (d.winners ?? []).map(([id, name, pick], i) => [id, name, pick || i + 1]);
      const K = this.field(g, Math.max(2, rows.length * 3));
      this.gonju(g);
      rows.forEach(([id, name, r], i) => {
        const c = g.addChar(id, name, 0, 0);
        const [x, z] = winSpot(i + 1);
        Object.assign(c, { x, z, ry: Math.PI, ground: 0, y: 0 });
        c.mg = { x0: x, z0: z, kind: Math.floor(unit(Math.abs(id) * 97 + 1) * 4), win: true, rank: r };
      });
      K.zBack = 20;
      R.tEnd = 0.6;
      R.ev.push({ t: 0.6, f: () => g.onMoment?.({ kind: 'end' }) });
      for (let t = 0.2; t < 8; t += 0.45) R.ev.push({ t, f: () => g.confetti(0, 9, GJ_Z + 2, 8, 10) });
      R.ev.push({ t: 0.5, f: () => g.say(g.npcOf('gonju'), '모두 축하해요~♥', 2) });
      return;
    }
    this.cast(g, d);
  },

  // 참가자 전원을 출발선 뒤 자리에 세운다(명단이 늦게 오면 그때 다시 — 자리는 id 로 섞어 정해 늘 같다)
  cast(g, d) {
    if (d.mini) return this.syncMini(g, d, true);
    const R = g.rv;
    const list = d.cast ?? [];
    R.castN = list.length;
    g.resetChars();
    const n = Math.max(2, list.length);
    const K = this.field(g, n);
    g.ensureChars(n + 4);
    g.ensureHammers(HAM_MAX);
    this.gonju(g);
    const order = list.map(([id, name]) => [id, name, hash(Math.abs(id) * 2654435761 + 17)]).sort((a, b) => a[2] - b[2]);
    order.forEach(([id, name], j) => {
      const row = Math.floor(j / K.perRow);
      const inRow = row === K.rows - 1 ? order.length - row * K.perRow : K.perRow;
      const col = j - row * K.perRow;
      const jit = unit(Math.abs(id) * 7919 + 3) - 0.5;
      const x0 = (col - (inRow - 1) / 2) * K.sw + jit * 0.16;
      const z0 = K.len + row * K.sd + jit * 0.2;
      const c = g.addChar(id, name, x0, z0);
      Object.assign(c, { ry: Math.PI, ground: 0, y: 0 });
      c.mg = { x0, z0, kind: Math.floor(unit(Math.abs(id) * 97 + 1) * 4), st: 'stand', seen: '', outAt: 0, finAt: 0, rank: 0, ham: -1 };
    });
  },

  // 폰 3D(d.mini — 'me' 나와 둘레 · 'watch' 앞선 사람들 구경 — app.js MGP): 서버가 노래마다 보낸 사람만 그린다. 들판은 방송 화면과 같은 크기(d.field 명)이고
  // 줄(x)은 폰이 정한다 — 나는 가운데, 다른 사람은 들어온 차례로 가까운 빈 줄에(명단이 바뀌어도 있던 사람은 제 줄 그대로 · 빠진 사람은 뺀다)
  syncMini(g, d, fresh = false) {
    const R = g.rv;
    const list = d.cast ?? [];
    const key = `${d.mini}|${list.map(([id]) => id).join(',')}`;
    if (!fresh && key === R.miniKey) return;
    R.miniKey = key;
    R.castN = list.length;
    if (fresh || !g.MG || R.miniField !== d.field) {
      g.resetChars();
      this.field(g, d.field ?? 60, true);
      g.ensureHammers(HAM_MAX);
      this.gonju(g);
      R.miniField = d.field;
      R.lanes = new Map();
    }
    const K = g.MG;
    g.ensureChars(list.length + 4);
    const keep = new Set(list.map(([id]) => id));
    for (const c of [...g.chars]) {
      if (c.npc || !c.mg || keep.has(c.id)) continue;
      g.removeChar(c);
      R.lanes.delete(c.id);
    }
    const used = new Set(R.lanes.values());
    const me = d.mini === 'me' ? d.meId : 0;
    for (const [id, name] of list) {
      const had = g.byId.get(id);
      if (had) {
        if (!had.name && name) Object.assign(had, { name, tagW: 0 });
        continue;
      }
      let lane = id === me ? 0 : null;
      for (let k = me ? 1 : 0; lane == null; k++) for (const s of k ? [1, -1] : [1]) if (lane == null && !used.has(s * k)) lane = s * k;
      used.add(lane);
      R.lanes.set(id, lane);
      const x0 = clamp(lane * 1.3, -K.hw + 0.6, K.hw - 0.6);
      const z0 = K.len + (Math.abs(lane) % 2) * 0.7;
      const c = g.addChar(id, name, x0, z0);
      Object.assign(c, { ry: Math.PI, ground: 0, y: 0 });
      c.mg = { x0, z0, kind: Math.floor(unit(Math.abs(id) * 97 + 1) * 4), st: 'stand', seen: '', outAt: 0, finAt: 0, rank: 0, ham: -1 };
    }
  },

  // 폰 카메라: 'me' — 내 캐릭터 뒤 조금 위에서 로아 쪽을(달리면 같이 간다) · 'watch' — null(방송 화면 카메라 그대로)
  follow(g, pos, tgt) {
    const d = g.data;
    if (d?.mini !== 'me') return null;
    const c = g.byId.get(d.meId);
    if (!c) return null;
    pos.set(c.x * 0.85, 3.4, c.z + 6.4);
    tgt.set(c.x * 0.6, 1.1, c.z - 9);
    return { id: 'mgMe', fov: 58, k: 6 };
  },

  // 로아(크게 · 무대 위) — 처음에는 참가자 쪽을 보고 손을 흔든다
  gonju(g) {
    const gj = g.addNpc(GONJU_LOOK, GONJU_NAME, GJ_S);
    Object.assign(gj, { x: 0, z: GJ_Z, y: STAGE_Y, ground: STAGE_Y, ry: 0, vis: true });
    return gj;
  },

  // 같은 장면 안에서 바뀐 것(판 소개 → 노래 → 결과 · 명단이 늦게 옴)
  update(g, d) {
    const R = g.rv;
    if (!R?.mugung || R.finale) return;
    if (d.mini) this.syncMini(g, d);
    else if ((d.cast?.length ?? 0) !== R.castN && d.phase !== 'reveal') this.cast(g, d);
    if (d.phase === 'reveal' && R.revealAt == null) {
      R.revealAt = g.clock;
      const L = d.last ?? {};
      // 결과 명단: 가까워서 우승한 사람(닿지 않았는데 우승)을 비춘다
      const fills = new Set();
      for (const row of d.cast ?? []) if (row[4] && row[2] !== 3) fills.add(row[0]);
      R.fills = fills;
      const gj = g.npcOf('gonju');
      const text = L.why === 'full' ? `${fmt(L.arrived)}명 도착! 모두 축하해요~♥` : L.why === 'time' ? '노래 끝! 가장 가까이 온 사람이 우승~♥' : '남은 사람은 모두 우승~♥';
      R.ev.push({ t: g.tau + 0.4, f: () => g.say(gj, text, 2.6) });
      R.revealText = L.why === 'full' ? `로아에게 ${fmt(L.arrived)}명 도착!` : L.why === 'time' ? `노래 ${fmt(L.songs ?? 12)}번 끝!` : '남은 사람 모두 우승!';
      R.revealSub = fills.size ? `가장 가까이 온 ${fmt(fills.size)}명 우승` : '';
      // 걸린 까닭(서버 last.whys — 움직임 · 꼴찌 · 선두 견제 · 돌 · 밀기)
      const w = L.whys ?? [];
      R.revealWhy = [
        [w[0], '움직여서 뿅'],
        [w[1], '꼴찌 쏙'],
        [w[2], '선두 견제'],
        [(w[3] ?? 0) + (w[4] ?? 0), '심술쟁이 습격'],
      ]
        .filter(([n]) => n > 0)
        .map(([n, t]) => `${t} ${fmt(n)}명`)
        .join(' · ');
      R.ev.sort((a, b) => a.t - b.t);
    }
  },

  // 매 순간: 로아(노래 · 돌아보기 · 눈빛) · 사람(달리기 · 얼음 · 허둥지둥 · 뿅망치 · 닿으면 로아 옆으로) · 소리 · 결과 끝
  step(g, dt) {
    const R = g.rv;
    const K = g.MG;
    if (!R?.mugung || !K) return;
    const d = g.data;
    const tau = g.tau;
    if (R.finale) {
      K.deco?.step(dt, false);
      return this.stepFinale(g, R, K, tau);
    }
    const T = d.mgNow?.() ?? 0;
    const P = d.phase === 'ready' ? { ph: 'intro', i: -1, turnAgo: -1, mg: null } : (d.mgPhase?.(T) ?? { ph: 'wait', i: -1, turnAgo: -1 });
    R.ph = P.ph;
    K.deco?.step(dt, P.ph === 'red'); // 로아가 돌아보는 동안은 관중도 얼어붙는다
    R.T = T;
    const mg = P.mg;
    // 노래가 바뀌는 순간 · 글자마다 음표 · 돌아보는 순간
    const gj = g.npcOf('gonju');
    if (mg && mg.k !== R.k && P.ph === 'green') {
      R.k = mg.k;
      g.sfx('whoosh', 0);
    }
    if (P.ph === 'green' && P.i !== R.sylI) {
      R.sylI = P.i;
      if (gj) g.fxText(P.i === 9 ? '♬' : '♪', gj.x + (P.i % 2 ? 1.6 : -1.6), gj.y + 5.6, gj.z - 0.6, P.i === 9 ? '#ff5a6e' : '#ffffff', P.i === 9 ? 1.2 : 0.8, 0.9);
    }
    if (P.ph !== 'green') R.sylI = -1;
    // 돌아본 노래(방장을 기다리는 동안 · 다음 노래 전이면 앞 노래)
    const turnK = P.ph === 'red' && mg ? (mg.wait || mg.g0 == null || T < mg.g0 ? mg.k - 1 : mg.k) : -1;
    R.turnAgo = P.turnAgo;
    if (turnK >= 0 && turnK !== R.turnK && P.turnAgo < 700) {
      R.turnK = turnK;
      R.sinkTxt = 0;
      g.sfx('spot', 0);
      R.shake.push([tau, 0.18]);
    }
    if (gj) this.poseGonju(g, gj, P, tau);
    // 눈빛: 돌아본 뒤부터 다음 노래까지 들판을 천천히 좌우로 훑는다
    const look = P.ph === 'red' && P.turnAgo >= 120;
    K.beam.visible = look;
    if (look) {
      K.beam.rotation.y = Math.sin(P.turnAgo / 520) * 0.32;
      K.beam.material.opacity = 0.17 + 0.06 * Math.sin(P.turnAgo / 90);
    }
    this.raidStep(g, R, K, d, T);
    // 사람
    const hams = [];
    const holes = [];
    let lead = 0;
    let rear = 0;
    let fins = 0;
    R.slideFx = 0;
    for (const c of g.chars) {
      if (c.npc || !c.mg) continue;
      const a = d.mgAt ? d.mgAt(c.id, T) : { st: 'stand', d: 0, at: 0 };
      this.poseRunner(g, c, a, P, T, dt, tau, hams, holes);
      if (a.st === 'fin') fins++;
      else if (a.st !== 'out') {
        lead = Math.max(lead, a.d);
        rear = Math.max(rear, c.z);
      }
    }
    R.lead = lead;
    R.rear = rear;
    R.fins = fins;
    // 무리 뒤쪽(카메라가 담을 끝): 0.3초마다 — 안 걸리고 남은 사람 가운데 앞에서 70%째 자리(끝까지 안 누르는 사람 때문에 카메라가 안 다가오는 일이 없게)
    if (!(g.clock < (R.rearAt ?? -1))) {
      R.rearAt = g.clock + 0.3;
      const zs = [];
      for (const c of g.chars) if (c.mg && !c.npc && c.vis && c.mg.seen !== 'out' && c.mg.seen !== 'fin') zs.push(c.z);
      zs.sort((a, b) => a - b);
      R.rearZ = zs.length ? zs[Math.min(zs.length - 1, Math.floor(zs.length * 0.7))] + 1.5 : 10;
    }
    // 뿅망치(걸린 사람 머리 위에 나타나 내려친다 — 서버 시각 초로)
    hams.sort((a, b) => a.hit - b.hit);
    const list = hams.slice(0, HAM_MAX);
    for (let i = list.length; i < (R.hamN ?? 0); i++) g.clearHammer(i);
    R.hamN = list.length;
    g.drawHammers(T / 1000, list);
    this.drawHoles(R, K, holes);
    this.drawRocks(R, K, T / 1000);
    // 심술쟁이(대본은 서버 시각 초) · 그 시각에 할 일(소리 · 말 · 알갱이)
    g.poseActors(T / 1000);
    while (R.tev.length && R.tev[0][0] <= T / 1000) R.tev.shift()[1]();
    // 결과 장면 끝: 방장 화면이 '다음'(우승자 발표)
    if (R.revealAt != null && !R.endSent && g.clock - R.revealAt >= REVEAL_END) {
      R.endSent = true;
      g.onMoment?.({ kind: 'end' });
    }
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
  },

  // 서버 시각(초) t 에 할 일(늦게 알았으면 곧바로)
  at(R, t, f) {
    R.tev.push([t, f]);
    R.tev.sort((a, b) => a[0] - b[0]);
  },

  // 심술쟁이 습격(서버가 판정 때 미리 알린다 — app.js MGL.raids { t 습격 때 ms, kind 3 돌 / 4 밀기, ids }): 처음 보는 습격마다 대본을 짠다
  raidStep(g, R, K, d, T) {
    for (const r of d.mgRaids?.() ?? []) {
      if (R.raids.has(r.t)) continue;
      R.raids.add(r.t);
      if (T > r.t + 800) continue; // 지난 습격(늦게 붙은 화면) — 걸린 사람만 쓰러진다
      this.raidPlan(g, R, K, d, r, T);
    }
  },

  // 습격 대본(서버 시각 초 — th 습격 때): 당할 사람들 뒤쪽(앞에서 4분의 3째 사람 뒤)에 내려와(th − 0.6) ·
  //   돌: 한 줌 던져(th − 0.34) 습격 때 머리에 맞는다 · 밀기: 두 손으로 밀면(th − 0.3) 바람이 퍼져 닿는 사람마다 앞으로 휘청 → 로아 뿅망치 ·
  //   크하하 웃다가 펄쩍 뛰어 나간다(th + 0.95). 그동안 카메라는 앞 위에서 심술쟁이를 비춘다
  raidPlan(g, R, K, d, r, T) {
    const th = r.t / 1000;
    const vs = [];
    for (const id of r.ids) {
      const c = g.byId.get(id);
      if (!c?.mg) continue;
      const [x, z] = spotAt(c, d.mgAt(id, Math.min(T, r.t - 1)).d);
      vs.push({ id, x, z });
    }
    if (!vs.length) return;
    const zs = vs.map((v) => v.z).sort((a, b) => a - b);
    const vx = clamp(vs.reduce((n, v) => n + v.x, 0) / vs.length, -K.hw * 0.7, K.hw * 0.7);
    const vz = clamp(zs[Math.floor((zs.length - 1) * 0.75)] + 2.5, 12, K.zBack + 2);
    const side = vx >= 0 ? 1 : -1;
    const rock = r.kind === 3;
    const tl = th - 0.6;
    const tAct = tl + 0.05;
    const kinds = ['drop', 'rocket', 'poof', 'burrow'];
    const ent = entrance(kinds[Math.floor(unit(r.t) * kinds.length)], tl, [vx, 0, vz], Math.PI, side);
    const steps = [...ent.steps];
    if (rock) steps.push({ t0: tAct, t1: th - 0.2, kind: 'throw', x: vx, y: 0, z: vz, ry: Math.PI });
    else steps.push({ t0: tAct, t1: th - 0.1, kind: 'fn', fn: (c, tau, u) => shovePose(c, vx, vz, u) });
    steps.push(
      { t0: th + 0.05, t1: th + 0.95, kind: 'stand', x: vx, y: 0, z: vz, ry: Math.PI, pose: 'laugh' },
      { t0: th + 0.95, t1: th + 1.55, kind: 'jump', from: [vx, 0, vz], to: [vx + side * 16, 0, vz + 9], h: 7, pose: 'cheer', lin: true },
      { t0: th + 1.55, kind: 'hide' },
    );
    const v = g.actorIn('villain', steps);
    v.s0 = 2.6; // 사람이 빽빽해도 눈에 띄게(다른 게임은 1.9)
    R.raidShot = { t0: tl - 0.2, t1: th + 0.95, vx, vz };
    const purple = '#b98cff';
    this.at(R, tl - 0.15, () => {
      g.sfx('evil', 0);
      R.calls.push({ t: g.tau, text: '심술쟁이 습격!', color: purple });
    });
    for (const [t, name] of ent.fx ?? []) this.at(R, t, () => g.villainFx(name, vx, vz));
    this.at(R, tl + 0.1, () => g.say(v, rock ? '돌 받아라~!' : '밀어 버려~!', 1.4));
    if (rock) {
      const tr = th - 0.34;
      for (const q of vs) {
        const dist = Math.hypot(q.x - vx, q.z - vz);
        const ux = (q.x - vx) / Math.max(0.5, dist);
        const uz = (q.z - vz) / Math.max(0.5, dist);
        R.rocks.push({ t0: tr, t1: th, from: [vx + 0.6, 2.9, vz - 0.6], to: [q.x, 1.45, q.z], h: 1.2 + dist * 0.05, bx: ux * 1.6, bz: uz * 1.6 - 0.6, seed: unit(q.id) * 6 });
      }
      this.at(R, tr, () => g.sfx('whoosh', 0));
      this.at(R, th + 0.15, () => R.calls.push({ t: g.tau, text: `돌 맞은 ${fmt(vs.length)}명!`, color: purple }));
    } else {
      const tw = tAct + 0.55 * (th - 0.1 - tAct);
      for (const q of vs) {
        const dist = Math.hypot(q.x - vx, q.z - vz);
        const [ux, uz] = dist > 0.5 ? [(q.x - vx) / dist, (q.z - vz) / dist] : [0, -1];
        R.pushAt.set(q.id, { t: (tw + dist / WAVE_V) * 1000, dx: ux * PUSH_LEN, dz: uz * PUSH_LEN });
      }
      this.at(R, tw, () => {
        g.sfx('rush', 0);
        g.sfx('punch', 0);
        this.pushWave(g, vx, vz);
      });
      this.at(R, th + 0.6, () => R.calls.push({ t: g.tau, text: `밀려서 ${fmt(vs.length)}명 뿅!`, color: purple }));
    }
  },

  // 밀기 바람: 보라 알갱이가 둥글게 퍼진다
  pushWave(g, x, z) {
    const r = Math.random;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + r() * 0.15;
      const v = 18 + r() * 8;
      g.emit(x + Math.cos(a) * 0.8, 0.5 + r() * 0.6, z + Math.sin(a) * 0.8, Math.cos(a) * v, 0.6 + r(), Math.sin(a) * v, 0.24 + r() * 0.14, r() < 0.5 ? 0xb98cff : 0xe4d4ff, 0.75, 0.1);
    }
    g.dust(x, z);
  },

  // 꼴찌 탈락 구멍: 열리고(0.15초) · 그대로 · 닫힌다(1.3초부터 0.3초)
  drawHoles(R, K, holes) {
    let n = 0;
    for (const [x, z, k] of holes) {
      if (n >= HOLE_MAX) break;
      const s = k < 0.15 ? k / 0.15 : k > 1.3 ? 1 - (k - 1.3) / 0.3 : 1;
      if (s <= 0) continue;
      K.holes.setMatrixAt(n++, _m.makeScale(s, 1, s).setPosition(x, 0.02, z));
    }
    K.holes.count = n;
    if (n || R.holeN) K.holes.instanceMatrix.needsUpdate = true;
    R.holeN = n;
  },

  // 던진 돌: 손에서 머리까지 포물선 → 맞고 튀어 떨어져 0.6초 뒤 사라진다(서버 시각 초 ts)
  drawRocks(R, K, ts) {
    R.rocks = R.rocks.filter((q) => ts < q.t1 + 0.6);
    let n = 0;
    for (const q of R.rocks) {
      if (ts < q.t0 || n >= ROCK_MAX) continue;
      let x;
      let y;
      let z;
      if (ts < q.t1) {
        const u = (ts - q.t0) / (q.t1 - q.t0);
        x = lerp(q.from[0], q.to[0], u);
        z = lerp(q.from[2], q.to[2], u);
        y = lerp(q.from[1], q.to[1], u) + q.h * Math.sin(Math.PI * u);
      } else {
        const k = ts - q.t1;
        x = q.to[0] + q.bx * k;
        z = q.to[2] + q.bz * k;
        y = Math.max(0.2, q.to[1] + 2.4 * k - 10 * k * k);
      }
      K.rocks.setMatrixAt(n++, _m.makeRotationY(ts * 11 + q.seed).setPosition(x, y, z));
    }
    K.rocks.count = n;
    if (n || R.rockN) K.rocks.instanceMatrix.needsUpdate = true;
    R.rockN = n;
  },

  // 로아: 판 소개 — 참가자 쪽을 보고 손 흔들기 · 첫 노래 전 — 돌아선다 · 노래 — 카메라 쪽(참가자에게 등)으로 두 손으로 눈을 가리고 몸을 흔든다 ·
  // 돌아봄 — 홱 돌아 참가자 쪽을 보고 좌우로 천천히 훑는다
  poseGonju(g, c, P, tau) {
    c.vis = true;
    c.s = GJ_S;
    c.x = 0;
    c.z = GJ_Z;
    c.y = STAGE_Y;
    c.ground = STAGE_Y;
    c.rx = 0;
    c.rz = 0;
    if (g.rv.revealAt != null) {
      // 결과: 카메라 쪽(닿은 사람들이 선 쪽)을 보고 두 팔을 흔들며 축하
      c.ry = turn(c.ry, Math.PI, 0.15);
      g.cheerPose(c, tau);
      c.y = STAGE_Y + Math.abs(Math.sin(tau * 5)) * 0.15;
      g.gonjuSparkle(c, tau);
      return;
    }
    if (P.ph === 'intro' || P.ph === 'wait') {
      g.standPose(c);
      c.ry = turn(c.ry, 0, 0.2);
      c.aR = -2.6;
      c.sR = 0.9 + Math.sin(tau * 9) * 0.35;
      g.gonjuSparkle(c, tau);
      return;
    }
    if (P.ph === 'red') {
      // 돌아보는 0.25초 동안 홱 — 그다음은 좌우로 훑기
      const u = clamp(P.turnAgo / 250, 0, 1);
      const scan = P.turnAgo > 250 ? Math.sin((P.turnAgo - 250) / 520) * 0.3 : 0;
      c.ry = lerp(Math.PI, 0, back(u)) + scan;
      g.standPose(c);
      c.aL = -0.25;
      c.aR = -0.25;
      c.sL = -0.55;
      c.sR = 0.55;
      c.rx = -0.06;
      return;
    }
    // 노래(첫 노래 전 돌아서는 동안 포함): 카메라 쪽, 두 손으로 눈 가리기 · 글자마다 들썩
    c.ry = turn(c.ry, Math.PI, P.ph === 'lead' ? 0.12 : 0.35);
    g.standPose(c);
    c.aL = -2.05;
    c.aR = -2.05;
    c.sL = 0.5;
    c.sR = -0.5;
    const bob = P.ph === 'green' ? Math.abs(Math.sin(tau * 7)) : 0;
    c.y = STAGE_Y + bob * 0.06 * GJ_S;
    c.rz = Math.sin(tau * 3.5) * 0.05;
  },

  // 사람 하나: 서버가 정한 상태(a — app.js mgAt)대로
  poseRunner(g, c, a, P, T, dt, tau, hams, holes) {
    const M = c.mg;
    const R = g.rv;
    c.vis = true;
    c.s = 1;
    c.rz = 0;
    c.ground = 0;
    if (a.st === 'fin') {
      // 닿았다: 결승선 자리에서 로아 옆 자리로 걸어가 만세
      if (M.seen !== 'fin') {
        M.seen = 'fin';
        M.finAt = a.at;
        // 등수는 사람마다 처음 닿았을 때 한 번만 정한다 — 누가 나가서 무대를 다시 세우면(cast) 이미 닿은 사람이 다시 닿은 것으로 보여
        // 전에는 세는 수(finN)가 계속 올라 뒷줄 자리로 밀렸다
        const ranks = (g.rv.finRank ??= new Map());
        if (!ranks.has(c.id)) ranks.set(c.id, ++g.rv.finN);
        M.rank = ranks.get(c.id);
        const [fx, fz] = spotAt(c, DIST);
        M.fx = fx;
        M.fz = fz;
        if (T - a.at < 1500) {
          g.sfx('ding', 120);
          g.stars(fx, 2.2, fz, 8);
          g.rv.calls.push({ t: tau, text: `${short(c.name, 8)} 도착!` });
        }
      }
      const [wx, wz] = winSpot(M.rank);
      const u = clamp((T - M.finAt) / 1000 / FIN_WALK, 0, 1);
      c.x = lerp(M.fx, wx, ease(u));
      c.z = lerp(M.fz, wz, ease(u));
      c.y = 0;
      if (u < 1) {
        c.walk += dt * 11;
        c.ry = Math.atan2(wx - M.fx, wz - M.fz);
        g.walkPose(c, 1);
      } else {
        c.ry = turn(c.ry, Math.PI, 0.15);
        c.rx = 0;
        g.cheerPose(c, tau);
        c.y = Math.abs(Math.sin(tau * 6 + c.seed)) * 0.25;
      }
      return;
    }
    let [x, z] = spotAt(c, a.d);
    // 심술쟁이에게 밀림(서버는 습격 때 걸림): 밀기 바람이 닿을 때까지는 그대로 · 닿으면 앞으로 휘청 · 그다음은 로아에게 걸린 것처럼 뿅망치
    const push = R.pushAt.get(c.id);
    if (push && (a.st === 'stand' || (a.st === 'out' && a.why === 4))) {
      if (T < push.t) {
        if (a.st === 'out') {
          Object.assign(c, { x, z, y: 0, ry: Math.PI });
          this.freezePose(g, c, tau, true);
          return;
        }
      } else {
        const u = clamp((T - push.t) / PUSH_MS, 0, 1);
        x += push.dx * ease(u);
        z += push.dz * ease(u);
        if (u < 1) {
          if (!M.pushed) {
            M.pushed = true;
            g.dust(x, z);
            g.sfx('slip', 60);
          }
          Object.assign(c, { x, z, y: 0, ry: Math.PI });
          c.walk += dt * 26;
          g.walkPose(c, 1.4);
          c.rx = 0.45;
          c.sL = -2.2;
          c.sR = 2.2;
          return;
        }
        a = { st: 'out', d: a.d, at: push.t + PUSH_MS, why: 0 };
      }
    }
    c.x = x;
    c.z = z;
    c.y = 0;
    if (a.st === 'out') {
      if (M.seen !== 'out') {
        M.seen = 'out';
        M.outAt = a.at;
        M.why = a.why ?? 0;
      }
      const k = (T - M.outAt) / 1000; // 걸린 뒤 초
      if (M.why === 1) return this.sinkPose(g, c, M, x, z, k, holes);
      if (M.why === 3) return this.rockPose(g, c, M, x, z, k, tau);
      if (k - HIT >= HAM_FROM && k - HIT < HAM_TO) hams.push({ x, y: 0, z, side: c.seed > 3.14 ? 1 : -1, S: 0.75, hit: M.outAt / 1000 + HIT });
      if (k < HIT) {
        // 뿅망치가 오는 동안: 얼어붙은 채 부들부들
        this.freezePose(g, c, tau, true);
        c.ry = Math.PI;
        return;
      }
      if (!M.bonked) {
        M.bonked = true;
        if (k < HIT + 1.5) {
          g.sfx('squeak', 70);
          if (g.rv.bonkN++ % 3 === 0) g.stars(x, 1.8, z, 5);
          if (M.why === 2) g.fxText('선두!', x, 2.5, z, '#ff6f91', 0.7, 1);
        }
      }
      // 뒤로 벌러덩 → 누워 있다가 사라진다
      const f = clamp((k - HIT) / 0.35, 0, 1);
      c.ry = Math.PI;
      c.rx = -1.45 * ease(f);
      c.y = 0.05 * f;
      g.standPose(c);
      c.sL = -1.2 * f;
      c.sR = 1.2 * f;
      if (k > GONE) {
        const v = clamp((k - GONE) / 0.6, 0, 1);
        c.s = 1 - v;
        if (v >= 1) c.vis = false;
      }
      return;
    }
    M.bonked = false;
    if (a.st === 'slide') {
      // 얼음에서 손을 뗐다: 두 팔을 벌리고 비틀비틀 미끄러진다(0.3초 — 그동안도 움직이는 것)
      c.ry = Math.PI;
      g.standPose(c);
      c.rx = -0.2;
      c.lL = 0.45;
      c.lR = -0.3;
      c.sL = -1.4;
      c.sR = 1.4;
      c.rz = Math.sin(tau * 11 + c.seed) * 0.14;
      if (R.slideFx++ < 6) g.emit(x + (Math.random() - 0.5) * 0.4, 0.08, z + 0.35, (Math.random() - 0.5) * 0.8, 0.7, 1.2, 0.1, 0xeaf8ff, 0.4, 0.8);
      M.st = 'slide';
      return;
    }
    if (a.st === 'run') {
      c.ry = Math.PI;
      if (a.late) {
        // 로아가 돌아봤는데 아직 누르고 있다: 제자리에서 허둥지둥
        c.walk += dt * 30;
        g.walkPose(c, 1.3);
        c.rz = Math.sin(tau * 30 + c.seed) * 0.08;
      } else {
        c.walk += dt * 20; // 1초에 10m — 다리도 빠르게
        g.walkPose(c, 1);
      }
      M.st = 'run';
      return;
    }
    // 서 있음: 출발 전은 가만히 · 노래 동안 멈춘 사람은 얼음 자세 · 로아가 보는 동안은 얼음(가끔 부들부들)
    c.ry = Math.PI;
    if (P.ph === 'intro' || P.ph === 'wait' || (a.d < 0.01 && P.ph === 'lead')) {
      g.standPose(c);
      c.rx = 0;
      c.y = Math.abs(Math.sin(tau * 2 + c.seed)) * 0.02;
      return;
    }
    this.freezePose(g, c, tau, P.ph === 'red');
  },

  // 꼴찌 탈락: 발밑에 구멍이 열리고 두 팔을 번쩍 든 채 쏙(구멍은 1.6초 동안)
  sinkPose(g, c, M, x, z, k, holes) {
    const R = g.rv;
    if (k < 1.6) holes.push([x, z, k]);
    if (!M.sunk) {
      M.sunk = true;
      if (k < 1) {
        g.sfx('trapdoor', 120);
        if (R.sinkTxt++ < 6) g.fxText('쏙!', x, 2.2, z, '#ffd23f', 0.8, 0.9);
      }
    }
    c.ry = Math.PI;
    c.rx = 0;
    g.standPose(c);
    c.sL = -2.7;
    c.sR = 2.7;
    const f = clamp((k - 0.12) / SINK, 0, 1);
    c.y = -2.3 * f * f;
    c.ground = f > 0 ? -50 : 0;
    if (f >= 1) c.vis = false;
  },

  // 심술쟁이 돌에 맞음(습격 때): 별이 튀고 앞으로 털썩 → 누워 있다가 사라진다
  rockPose(g, c, M, x, z, k, tau) {
    c.ry = Math.PI;
    if (k < 0) {
      this.freezePose(g, c, tau, true);
      return;
    }
    if (!M.bonked) {
      M.bonked = true;
      if (k < 1) {
        g.sfx('thud', 90);
        g.stars(x, 1.9, z, 6);
      }
    }
    const f = clamp(k / 0.3, 0, 1);
    g.standPose(c);
    c.rx = 1.4 * ease(f);
    c.y = 0.05 * f;
    c.aL = -2.6 * f;
    c.aR = -2.6 * f;
    if (k > GONE) {
      const v = clamp((k - GONE) / 0.6, 0, 1);
      c.s = 1 - v;
      if (v >= 1) c.vis = false;
    }
  },

  // 얼음 자세(사람마다 넷 중 하나): 곧게 · 한 발 들고 팔 벌리기(비틀) · 만세 · 웅크리기
  freezePose(g, c, tau, shaky) {
    g.standPose(c);
    c.rx = 0;
    const w = shaky ? Math.sin(tau * 23 + c.seed) * 0.03 : 0;
    const k = c.mg.kind;
    if (k === 1) {
      c.lL = -0.9;
      c.sL = -1.45 + w * 3;
      c.sR = 1.45 - w * 3;
      c.rz = w * 2;
    } else if (k === 2) {
      c.sL = -2.7;
      c.sR = 2.7;
      c.rz = w;
    } else if (k === 3) {
      c.rx = 0.35;
      c.lL = -0.5;
      c.lR = 0.4;
      c.aL = -0.6;
      c.aR = -0.6;
      c.y = -0.08;
      c.rz = w;
    } else c.rz = w;
  },

  stepFinale(g, R, K, tau) {
    const gj = g.npcOf('gonju');
    if (gj) {
      Object.assign(gj, { x: 0, z: GJ_Z, y: STAGE_Y, ground: STAGE_Y, ry: Math.PI, rx: 0, rz: 0, s: GJ_S, vis: true });
      g.standPose(gj);
      gj.aL = -2.6;
      gj.aR = -2.6;
      gj.sL = -0.4 + Math.sin(tau * 8) * 0.2;
      gj.sR = 0.4 - Math.sin(tau * 8) * 0.2;
      g.gonjuSparkle(gj, tau);
    }
    K.beam.visible = false;
    for (const c of g.chars) {
      if (c.npc || !c.mg) continue;
      c.vis = true;
      c.ry = Math.PI;
      c.rx = 0;
      g.cheerPose(c, tau);
      c.y = Math.abs(Math.sin(tau * 6 + c.seed)) * 0.3;
    }
    g.poseActors(tau);
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
  },

  // 이름표: 닿은 사람 · 우승 ★ · 걸린 사람 ✗(잠깐) · 나머지 이름
  tag(g, c, tau) {
    if (!c.vis) return null;
    const M = c.mg;
    if (!M) return null;
    const R = g.rv;
    if (R?.finale || M.seen === 'fin' || R?.fills?.has(c.id)) return g.head(c, 'win');
    if (M.seen === 'out') {
      const k = ((R?.T ?? 0) - M.outAt) / 1000 - HIT;
      return k < OUT_TAG ? g.head(c, 'out', 1 - clamp(k / OUT_TAG, 0, 1)) : null;
    }
    return g.head(c, 'name');
  },

  // 방장 화면 오른쪽 목록: 로아까지 가까운 순 — 닿은 사람(닿은 차례) → 안 걸린 사람(가까운 순) → 걸린 사람(가까운 순)
  ranking(g) {
    const d = g.data;
    const T = g.rv?.T ?? 0;
    const rows = [];
    for (const c of g.chars) {
      if (c.npc || !c.mg || !(c.id > 0)) continue;
      const a = d.mgAt ? d.mgAt(c.id, T) : { st: 'stand', d: 0, at: 0 };
      const w = a.st === 'fin' ? 3e6 - a.at / 1e6 : a.st === 'out' ? a.d : 1e4 + a.d;
      rows.push([w, c.id, c.name, a.st === 'fin' ? 'done' : a.st === 'out' ? 'drop' : g.rv?.fills?.has(c.id) ? 'win' : 'run']);
    }
    rows.sort((a, b) => b[0] - a[0]);
    return rows.map(([, id, name, st]) => [id, name, st]);
  },

  // 카메라: 로아 뒤 높은 곳에서 들판을 — 달려오는 무리가 다가올수록 낮게 · 가깝게. 로아가 보는 동안 세 번에 한 번은 로아 눈높이로(들판을 훑는다).
  // 판 소개는 출발선 앞에서 줄 선 얼굴을 보다가 로아 뒤로 · 결과·우승은 로아 둘레
  shot(g, pos, tgt) {
    const R = g.rv;
    const K = g.MG;
    if (!R?.mugung || !K) return null;
    const fk = g.fitK();
    if (R.finale) {
      const a = Math.sin(g.clock * 0.25) * 0.35;
      pos.set(Math.sin(a) * 15 * fk, 6.5, GJ_Z - Math.cos(a) * 15 * fk);
      tgt.set(0, 2.6, GJ_Z + 1.5);
      return { id: 'mgFinale', fov: 46, k: 2 };
    }
    if (R.ph === 'intro') {
      const u = clamp((g.data.left != null ? 1 - g.data.left / 6000 : 0) * 1.15, 0, 1);
      if (u < 0.55) {
        const x = Math.sin(g.clock * 0.2) * Math.min(8, K.hw * 0.4);
        pos.set(x, 4.2, K.len - 9 * fk);
        tgt.set(x * 0.6, 1.3, K.len + 4);
        return { id: 'mgIntro', fov: 50, k: 2, cut: true };
      }
    }
    if (R.revealAt != null) {
      const far = [...(R.fills ?? [])].some((id) => (g.byId.get(id)?.z ?? 0) > 18);
      if (!far) {
        pos.set(0, 9, GJ_Z - 17 * fk);
        tgt.set(0, 2.4, GJ_Z + 4);
        return { id: 'mgReveal', fov: 48, k: 2 };
      }
    }
    // 심술쟁이 습격: 무리 뒤쪽에 내려온 심술쟁이를 앞 위에서(던진 돌 · 밀기 바람이 이쪽으로 온다)
    const rs = R.raidShot;
    const ts = (R.T ?? 0) / 1000;
    if (rs && ts >= rs.t0 && ts < rs.t1) {
      pos.set(rs.vx * 0.6, 10.5, rs.vz - 13.5 * fk); // 위에서 내려다본다(사람이 많아도 심술쟁이가 가려지지 않게)
      tgt.set(rs.vx * 0.9, 1.2, rs.vz - 2);
      return { id: `mgRaid${rs.t0}`, fov: 50, k: 4, cut: true };
    }
    // 로아 눈높이(로아가 보는 동안 · 세 번에 한 번)
    if (R.ph === 'red' && R.turnK % 3 === 1) {
      const sweep = Math.sin(g.clock * 0.6) * 0.25;
      pos.set(0, STAGE_Y + 1.35 * GJ_S, GJ_Z + 0.8);
      tgt.set(Math.sin(sweep) * 30, 0.8, GJ_Z + 0.8 + Math.cos(sweep) * 30);
      return { id: `mgEye${R.turnK}`, fov: 54, k: 6, cut: true };
    }
    // 로아 발(화면 위에서 95%)과 무리 뒤쪽(앞에서 70%째 사람 — 28%)이 정해진 자리에 오게: 내려다보는 각도(32°)는 그대로, 카메라 높이·자리를 푼다.
    // 위쪽 4분의 1은 방송 화면 HTML(노래 글자·수)이 덮는다
    const fov = R.ph === 'red' ? 39 : 42;
    const h = (fov / 2) * (Math.PI / 180);
    const th = 0.56;
    const zr = clamp(R.rearZ ?? K.zBack, 30, K.zBack + 1); // 무리가 로아 앞까지 와도 이 이상은 다가가지 않는다(로아가 화면을 가리지 않게)
    const tr = Math.tan(th - 0.44 * h);
    const tg = Math.tan(th + 0.9 * h);
    const Z = (STAGE_Y + tg * GJ_Z - tr * zr) / (tg - tr);
    const y = tr * (zr - Z);
    const back = (y / Math.tan(th)) * (fk - 1); // 오른쪽 칸이 덮이면 그만큼 물러난다
    pos.set(Math.sin(g.clock * 0.08) * 1.5, y * (1 + (fk - 1) * 0.6), Z - back);
    tgt.set(0, 0, Z + y / Math.tan(th));
    return { id: 'mgMain', fov, k: 1.6 };
  },

  // 큰 글씨(캔버스): 도착 이름 · 걸린 수 · 결과 띠. 노래 글자와 남은 사람 수는 방송 화면 HTML(app.js mgHostUpdate)이 맨 위에 띄운다
  banner(g, t, W, H) {
    const R = g.rv;
    if (!R?.mugung) return;
    const tau = g.tau;
    // 방송 화면 HTML(노래 글자 · 수 — app.js hostMugungView)이 덮은 위쪽에는 이름표를 넣지 않는다(0.5초마다 잰다 · 시험 화면에는 없다)
    if (!(g.clock < (R.ovAt ?? -1))) {
      R.ovAt = g.clock + 0.5;
      const el = document.querySelector('[data-ref=mgHost]');
      const r = el?.getBoundingClientRect();
      const b = g.el.getBoundingClientRect();
      R.ovH = r?.height ? Math.max(0, r.bottom - b.top - g.topInset) : 0;
    }
    g.bandH = R.ovH || 0;
    const size = clamp(Math.min(W / 22, H / 15), 16, 56);
    // 노래마다 걸린 수(로아가 돌아보고 0.48초 뒤 — 판정이 끝난 다음): 뿅! N명 · 선두 견제 N명 · 꼴찌 N명 쏙
    if (R.ph === 'red' && !R.finale && R.turnK >= 0 && R.turnK !== R.outCallK && R.turnAgo >= 480) {
      R.outCallK = R.turnK;
      const t0 = (R.T ?? 0) - R.turnAgo;
      const n = [0, 0, 0];
      for (const c of g.chars) {
        const M = c.mg;
        if (M?.seen !== 'out' || M.outAt < t0 - 50 || M.outAt > t0 + 600) continue;
        n[M.why === 1 ? 2 : M.why === 2 ? 1 : 0]++;
      }
      if (n[0] + n[1]) R.calls.push({ t: tau, text: `뿅! ${fmt(n[0] + n[1])}명 걸렸어요`, color: '#ff5a6e' });
      if (n[1]) R.calls.push({ t: tau + 0.25, text: `선두 견제 ${fmt(n[1])}명`, color: '#ff8fb8' });
      if (n[2]) R.calls.push({ t: tau + 0.5, text: `꼴찌 ${fmt(n[2])}명 쏙!`, color: '#ffd23f' });
    }
    R.calls = R.calls.filter((c) => tau - c.t < 2.2);
    let y = H * 0.62;
    for (const c of R.calls.filter((c) => tau >= c.t).slice(-3)) {
      const k = (tau - c.t) / 2.2;
      this.bigTextPop(g, t, c.text, W / 2, y, size, c.color ?? '#ffd23f', k);
      y += size * 1.25;
    }
    if (R.revealAt != null && !R.finale) {
      const k = g.clock - R.revealAt;
      const s = k < 0.22 ? lerp(1.6, 1, ease(k / 0.22)) : 1;
      const top = H * 0.24;
      g.bigText(t, R.revealText ?? '', W / 2, top, size * 1.4 * s, '#ffffff');
      if (R.revealSub) g.bigText(t, R.revealSub, W / 2, top + size * 1.6, size * s, '#ffd23f');
      if (R.revealWhy) g.bigText(t, R.revealWhy, W / 2, top + size * (R.revealSub ? 2.75 : 1.6), size * 0.72 * s, '#ffffff');
    }
  },

  // 화면 가장자리 빨갛게: 로아가 보고 있는 동안(두근두근)
  red(g) {
    const R = g.rv;
    if (!R?.mugung || R.finale || R.ph !== 'red') return 0;
    return 0.16 + 0.12 * Math.abs(Math.sin(g.clock * 5));
  },

  bigTextPop(g, t, text, x, y, size, color, k) {
    const s = k < 0.08 ? back(k / 0.08) : 1;
    g.bigText(t, text, x, y, size * s, color, k > 0.75 ? (1 - k) / 0.25 : 1);
  },
};
