// 1단계 두더지굴 — 3D 레이스 스테이지(game3d.js 가 부른다). (2026-10-17 사장님)
// 혼자 도착: 쏙 들어가 뚜껑이 닫히고 초록 불. 같은 구멍: 먼저 온 사람이 고개를 내밀고 기다리다, 다음 사람이 뛰어들면
// 엉덩이가 끼어 다리만 버둥 — 레이스가 끝날 때까지 그대로 끼어 있다(사장님: "사라지게 만들지 말고 끝날 때까지 끼어 있게").
// 결과 장면(약 20초, 사장님 "결과 이펙트를 20초 정도로 길게 — 내 캐릭터가 살았는지 죽었는지 확인할 수 있게"):
//   명단 훑기(낮게 지나가며 이름표: 뚜껑 위 초록 · 끼인 다리 위 빨강)
//   → 커다란 뿅망치가 내려와 끼인 구멍들을 3~6번 휘둘러 쿵(쿵마다 다른 카메라, 날아가는 사람 따라가기 — 쿵마다 다른 사람)
//   → 생존자가 가운데부터 뚜껑을 열고 나와 만세
//   → (너무 많이 살아남은 판) 심술쟁이가 모퉁이에 등장해 '반려' 도장으로 몇 명을 쾅(g3d-stamp.js)
//   → (통과한 사람이 적은 판) 수호천사가 내려와 몇 명을 되살린다
//   → 생존자는 모두 앞쪽(미리 세워 둔 동아줄 들판 쪽)으로 돌아서서 달릴 채비 → 곧바로 2단계 레이스가 이 자리에서 이어진다(맵 잇기 — game3d.js).
//   2026-10-18 사장님 "다음 스테이지로 넘어갈 때 폭죽 효과 없애 줘" · "스테이지가 끝나면 나오는 상황판 화면을 없애 줘 — 두더지판이 끝나면 바로 달려서
//   줄다리기판으로" · "맵을 이어서" — 불꽃놀이·꽃가루·생존자 명단 훑기·결과 도장을 뺐다.
// '결과 공개!'·'뿅망치 등장!'·'생존자 나와라!' 같은 안내 글자와 느린 화면은 없다(2026-10-17 밤 사장님 "자연스럽게 넘어가게 · 슬로우모션도 하지 말고").

import { CircleGeometry, Color, CylinderGeometry, Matrix4, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, TorusGeometry } from './vendor/three.min.js';
import { CD, COL, CW, GO, HR, OUT_TAG, T, ZERO, bounce, box, clamp, ease, easeIn, fmt, lerp, merge, smooth, turn } from './g3d-util.js';
import { mood } from './g3d-villain.js';

const _m = new Matrix4();
const _r = new Matrix4();
const _t = new Matrix4();
const _c = new Color();

// 레이스가 끝난 뒤(R.end = 출발 15초 뒤)의 결과 장면 시각(초)
const FIN = {
  ROLL: 1.6, // 명단 훑기 시작
  ROLL_DUR: 3.4,
  NEXT: 5.0, // 명단 훑기 다음: 뿅망치
  HAM_IN: 1.3, // 뿅망치 등장 → 첫 쿵
  SLAMS: 6.2, // 첫 쿵 → 마지막 쿵(쿵 수에 맞춰 나눈다 — 쿵마다 날아가는 사람을 따라갈 틈이 있게 1.3초 넘게)
  EXIT: 1.3, // 마지막 쿵 → 생존자가 나오기 시작
  SPREAD: 1.5, // 가운데부터 바깥으로 차례차례
  CHEER: 1.55, // 뚜껑이 열림 → 쑥 나와 만세까지
  TURN: 0.9, // 앞쪽(다음 단계)으로 돌아서기 시작 → 장면 끝(곧바로 2단계가 이어진다)
};

// 커다란 뿅망치 휘두르기(초 · 라디안): 하늘에서 내려오기(첫 쿵 앞) · 휘두르기 · 쿵(찌그러졌다 펴짐) · 마지막 쿵 뒤 하늘로 · 뒤로 젖힌 각도
// · 망치 크기 상한(MAXS — 머리를 젖히면 손잡이 끝에서 2.6배 높이까지 올라간다. 사람이 많아 쿵 자리가 넓게 퍼진 판(S 최대 12)도
//   휘두르는 모습이 화면 안에 들어오게. 넓게 퍼진 사람은 망치 크기 대신 충격파(S)로 날아간다)
const SWING = { IN: 1.1, DUR: 0.36, HIT: 0.16, OUT: 1.1, WIND: -0.65, MAXS: 6 };
const hamS = (sl) => Math.min(sl.S, SWING.MAXS);

// 구멍 하나: 구덩이 · 흙더미 · 불빛 고리 · 뚜껑 · 신호등(기둥·전구)
function holeGeos() {
  return {
    pit: new CircleGeometry(HR, 18).rotateX(-Math.PI / 2).translate(0, 0.012, 0),
    mound: new TorusGeometry(0.66, 0.17, 4, 16).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.03, 0),
    glow: new TorusGeometry(0.66, 0.08, 4, 18).rotateX(Math.PI / 2).translate(0, 0.13, 0),
    lid: merge([new CylinderGeometry(0.6, 0.63, 0.12, 16).translate(0, 0.06, 0), box(0.34, 0.07, 0.09, 0, 0.15, 0)]),
    post: new CylinderGeometry(0.035, 0.045, 0.78, 5).translate(0, 0.39, 0),
    bulb: new SphereGeometry(0.12, 7, 5).translate(0, 0.84, 0),
  };
}

function kit(g) {
  if (!g._mole) {
    g._mole = {
      geo: holeGeos(),
      mound: new MeshLambertMaterial({ color: COL.mound, flatShading: true }),
      pit: new MeshBasicMaterial({ color: COL.pit }),
      lid: new MeshLambertMaterial({ color: COL.lid }),
      post: new MeshLambertMaterial({ color: COL.post }),
    };
  }
  return g._mole;
}

// 심술쟁이 자리(너무 많이 살아남은 판에 등장): 들판 앞 모래길 오른쪽 또는 왼쪽(숲에 가리지 않게 — 출발선 쪽 카메라를 보며 약 올린다)
const home = (W, side = 1) => [side * (W.hw * 0.6 + 1.5), 0, W.hd + 3.2]; // side: 판마다 무작위(+1 오른쪽 · −1 왼쪽)
const FACE = -0.6;

export const MOLE3D = {
  id: 'mole',

  // 바닥 그림: 구멍 둘레 흙 + 앞쪽(달려오는 쪽) 번호판
  paintCell(g, ctx, h, ppm, cx, cz) {
    ctx.fillStyle = '#c99a62';
    ctx.beginPath();
    ctx.arc(cx, cz, 0.93 * ppm, 0, Math.PI * 2);
    ctx.fill();
    const digits = String(h.k).length;
    const pw = (0.5 + 0.2 * digits) * ppm;
    const ph = 0.46 * ppm;
    const py = cz + 1.12 * ppm;
    ctx.beginPath();
    ctx.roundRect(cx - pw / 2, py - ph / 2, pw, ph, 0.1 * ppm);
    ctx.fillStyle = '#fff4d8';
    ctx.fill();
    ctx.lineWidth = 0.05 * ppm;
    ctx.strokeStyle = '#6b4523';
    ctx.stroke();
    ctx.fillStyle = '#4a2c16';
    ctx.font = `900 ${Math.round(Math.min(0.36, 0.95 / (digits * 0.62)) * ppm)}px "Arial Black", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(h.k), cx, py + 0.02 * ppm);
  },

  build(g) {
    const W = g.world;
    const K = kit(g);
    if (!g.HL || W.n > g.holeCap) {
      if (g.HL) for (const m of Object.values(g.HL)) g.drop(m);
      const cap = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, W.n))));
      g.HL = {
        pit: g.inst(K.geo.pit, K.pit, cap, false),
        mound: g.inst(K.geo.mound, K.mound, cap, false),
        glow: g.inst(K.geo.glow, g.matGlow, cap),
        lid: g.inst(K.geo.lid, K.lid, cap, false),
        post: g.inst(K.geo.post, K.post, cap, false),
        bulb: g.inst(K.geo.bulb, g.matGlow, cap),
      };
      g.holeCap = cap;
    }
    const H = g.HL;
    this.scenery(g, null); // 앞 게임에서 경치로 옮겨 둔 구멍들을 제자리로
    for (let i = 0; i < g.holeCap; i++) {
      const h = W.holes[i + 1];
      if (!h) {
        for (const m of Object.values(H)) m.setMatrixAt(i, ZERO);
        continue;
      }
      _m.makeTranslation(h.x, 0, h.z);
      H.pit.setMatrixAt(i, _m);
      H.mound.setMatrixAt(i, _m);
      H.lid.setMatrixAt(i, ZERO);
      H.glow.setMatrixAt(i, ZERO);
      _m.makeTranslation(h.x + 0.72, 0, h.z - 0.5);
      H.post.setMatrixAt(i, _m);
      H.bulb.setMatrixAt(i, _m);
      _c.set(COL.off);
      H.bulb.setColorAt(i, _c);
    }
    for (const m of Object.values(H)) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  },

  hide(g) {
    if (!g.HL) return;
    for (const m of Object.values(g.HL)) {
      for (let i = 0; i < g.holeCap; i++) m.setMatrixAt(i, ZERO);
      m.instanceMatrix.needsUpdate = true;
    }
  },

  // 구멍 옆(달려온 쪽)에 도착해서 뛰어든다
  approach(g, c, h) {
    const side = c.x < h.x ? -1 : 1;
    return { end: [h.x + side * 0.95, h.z], laneX: h.x + (side * CW) / 2, laneZ: h.z };
  },

  // 시간 초과한 사람이 서성일 곳: 구멍 사이 길
  wanderTarget(g, rnd) {
    const W = g.world;
    const ci = Math.floor(rnd() * (W.cols + 1));
    return [(ci - W.cols / 2) * CW, W.hd - CD * (0.5 + Math.floor(rnd() * Math.max(1, W.rows)))];
  },

  plan(g, R, rnd) {
    const W = g.world;
    const L = R.L;
    const E = R.end;
    for (let k = 1; k <= W.n; k++) Object.assign(W.holes[k], { closeAt: Infinity, jamAt: Infinity, hitAt: Infinity, exitAt: Infinity, releaseAt: Infinity, snipeAt: Infinity });
    // 심술쟁이 저격(너무 많이 살아남은 판)은 스테이지가 다 끝난 뒤 '반려' 도장으로(g3d-stamp.js) — 그 전까지 저격당할 사람은 생존자와 똑같이
    R.vCalled = !!L.villain?.length;
    for (let k = 1; k <= W.n; k++) {
      if (W.holes[k].kind !== 'sniped') continue;
      W.holes[k].kind = 'safe';
      R.safeHoles++;
    }
    for (const c of R.runners) if (c.plan.kind === 'sniped') Object.assign(c.plan, { kind: 'safe', vic: true });
    const many = new Map(); // 깜짝 규칙 칸(짝꿍 판 · 황금 번호): 한 구멍에 여럿이 살아 나란히 나온다
    for (const c of R.runners) {
      const p = c.plan;
      p.ryDive = Math.atan2(p.hx - p.px[16], p.hz - p.pz[16]);
      if (p.kind !== 'safe' && p.kind !== 'sniped') continue;
      const h = W.holes[c.pick];
      h.closeAt = h.closeAt < Infinity ? Math.max(h.closeAt, p.A + T.DIVE) : p.A + T.DIVE; // 마지막 사람이 들어가면 뚜껑
      if (h.twist) many.set(c.pick, [...(many.get(c.pick) ?? []), c]);
    }
    for (const list of many.values()) {
      list.sort((a, b) => a.plan.A - b.plan.A);
      list.forEach((c, i) => (c.plan.ox = (i - (list.length - 1) / 2) * Math.min(0.75, 1.8 / list.length)));
    }
    // 같은 구멍(끼임·무효)·가장 늦게 낸 사람: 들어온 순서대로 둥글게 엉덩이를 맞대고 거꾸로 박힌다
    for (const [k, list] of R.groups) {
      const h = W.holes[k];
      const m = list.length;
      const inner = Math.min(m, 8);
      const off = m === 1 ? 0 : rnd() * Math.PI * 2;
      if (m >= 2) h.jamAt = list[1].plan.A + T.DIVE * 0.85;
      list.forEach((c, i) => {
        const p = c.plan;
        const outer = i >= inner;
        const cntR = outer ? m - inner : inner;
        const idx = outer ? i - inner : i;
        const th = off + (idx / cntR) * Math.PI * 2 + (outer ? Math.PI / cntR : 0);
        const rs = m === 1 ? 0 : 0.1 + 0.035 * Math.min(m, 8) + (outer ? 0.25 : 0);
        Object.assign(p, { th, sx: h.x + Math.sin(th) * rs, sz: h.z + Math.cos(th) * rs, stuckAt: i === 0 ? h.jamAt : p.A + T.DIVE * 0.85 });
        p.cx = p.sx;
        p.cz = p.sz;
        p.apex = 0.3;
      });
    }
    R.slams = [];
    R.calls = [];
    if (L.idle) {
      R.tEnd = GO + 1.4;
      return;
    }
    const t = E + FIN.NEXT;

    // 날려 보낼 사람: 끼인 구멍(무효 판 제외) · 시간 초과(가장 늦게 낸 사람 구멍도 끼인 구멍과 같이) — 왼쪽부터 3~6번 쿵
    const targets = [];
    for (const [k, list] of R.groups) {
      const h = W.holes[k];
      if (h.kind !== 'void') targets.push({ x: h.x, z: h.z, list, h });
    }
    for (const c of R.timeouts) {
      const [x, z] = g.wanderAt(c, E);
      Object.assign(c.plan, { cx: x, cz: z, apex: 0.1, th: 0 });
      targets.push({ x, z, list: [c] });
    }
    targets.sort((a, b) => a.x - b.x);
    const slams = [];
    if (targets.length) {
      R.hamCall = t;
      const K = clamp(targets.length, 3, 6);
      const gap = clamp(FIN.SLAMS / (K - 1), 1.3, 1.7);
      const n = targets.length;
      for (let s = 0; s < K; s++) {
        const part = targets.slice(Math.floor((s * n) / K), Math.floor(((s + 1) * n) / K));
        // 사람이 쿵 수보다 적으면 앞 자리를 한 번 더 쿵(헛방도 리듬은 지킨다)
        const use = part.length ? part : (slams[slams.length - 1]?.use ?? targets.slice(0, 1));
        let x = 0;
        let z = 0;
        for (const tg of use) {
          x += tg.x;
          z += tg.z;
        }
        x /= use.length;
        z /= use.length;
        let spread = 0;
        for (const tg of use) spread = Math.max(spread, Math.hypot(tg.x - x, tg.z - z));
        slams.push({ t: t + FIN.HAM_IN + s * gap, x, z, S: clamp(4.2 + spread * 0.18, 4.2, 12), part, use, i: s });
      }
      // 맞는 시각: 쿵 자리에서 멀수록 조금 늦게(흙먼지가 퍼지듯). 날아가는 방향은 쿵 자리 반대쪽으로 높이·멀리.
      for (const sl of slams) {
        for (const tg of sl.part) {
          const d = Math.hypot(tg.x - sl.x, tg.z - sl.z);
          const hit = sl.t + Math.min(0.5, d / 40);
          if (tg.h) tg.h.hitAt = hit;
          for (const c of tg.list) {
            const p = c.plan;
            let dx = tg.x - sl.x;
            let dz = tg.z - sl.z;
            const dl = Math.hypot(dx, dz);
            if (dl < 0.3) {
              const a = rnd() * Math.PI * 2;
              dx = Math.cos(a);
              dz = Math.sin(a);
            } else {
              dx /= dl;
              dz /= dl;
            }
            Object.assign(p, {
              hit,
              vx: dx * (5 + rnd() * 4) + (rnd() - 0.5) * 2,
              vz: dz * (3 + rnd() * 3) - 3 - rnd() * 3,
              vy: 9 + rnd() * 3.5,
              wx2: (rnd() - 0.5) * 18,
              wz2: (rnd() - 0.5) * 14,
              gone: false,
            });
          }
        }
      }
    }
    const lastSlam = slams.length ? slams[slams.length - 1].t : t;
    // 무효 판: 끼인 사람은 망치 없이 풀려나 옆으로 튕겨 나온다
    const release = slams.length ? lastSlam + 0.4 : t + 0.4;
    for (const [k, list] of R.groups) {
      const h = W.holes[k];
      if (h.kind !== 'void') continue;
      h.releaseAt = release;
      for (const c of list) {
        const p = c.plan;
        const dd = 1.3 + rnd() * 0.5;
        Object.assign(p, { releaseAt: release, lx: h.x + Math.sin(p.th) * dd, lz: h.z + Math.cos(p.th) * dd });
      }
    }
    R.slams = slams;
    // 생존자: 가운데부터 차례로 뚜껑을 열고 나온다
    const exit = (slams.length ? lastSlam : t) + FIN.EXIT;
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      if (h.kind === 'safe') h.exitAt = exit + h.ripple * FIN.SPREAD;
    }
    R.exit = exit;
    // 생존자가 다 나와 만세까지(가운데부터 바깥으로 SPREAD 초 동안 차례로)
    const popDone = R.safeHoles ? exit + FIN.SPREAD + FIN.CHEER : exit + 1.2;
    // 심술쟁이(너무 많이 살아남은 판): 생존자가 다 나와 만세 한 뒤 등장해 '반려' 도장으로 무작위 생존자(서버가 고른 사람)를 쾅
    let tr = popDone;
    R.stamp = null;
    if (R.vCalled) {
      const side = R.vSide ?? 1;
      const victims = R.runners
        .filter((c) => c.plan.vic)
        .map((c) => {
          const h = W.holes[c.pick];
          return { c, x: h.x, y: 0, z: h.z + 0.8 };
        });
      tr = g.planStamp(R, popDone + 0.3, victims, home(W, side), FACE * side) + 0.5;
    }
    // 통과한 사람이 적으면 수호천사: 되살아난 사람은 자기 구멍 앞에 내려선다
    const done = g.planSavior(
      R,
      tr,
      (c, i) => {
        const h = W.holes[c.pick] ?? { x: c.plan.cx ?? 0, z: c.plan.cz ?? 0 };
        return [h.x + (i % 2 ? 0.55 : -0.55), 0, h.z + 0.95];
      },
      [0, 6.2, W.hd * 0.35],
    );
    // 다음 단계로(맵 잇기 — 폭죽·결과 도장 없이): 다 튀어나와 만세 하면(심술쟁이 도장·수호천사 부활이 있으면 그게 끝난 뒤, 무효 판은 튕겨 나와
    // 어질어질한 뒤) 모두 앞쪽(−z, 미리 세워 둔 동아줄 들판 쪽)으로 돌아서서 달릴 채비 → 장면 끝 → 곧바로 2단계 레이스가 이 자리에서 이어진다
    R.turnAt = Math.max(popDone, done > tr ? done + 0.2 : tr, R.safeHoles ? 0 : release + 1.4);
    R.tEnd = R.turnAt + FIN.TURN;
    R.vScript = this.villain(g, R);
  },

  // 심술쟁이 대본 — 너무 많이 살아남은 판에만 나온다(2026-10-17 밤 사장님 "수호천사든 심술쟁이든 정해진 퍼센트의 참여자가 탈락하거나 남는다면 나오는거야"):
  //   생존자 명단 뒤 모퉁이에 등장 → 하늘로 뛰어올라 '반려' 도장을 타고 생존자 몇 명을 쾅(g3d-stamp.js) → 다시 나타나 신나 한다
  //   (미리 고른 게임은 도장과 함께 하늘로 사라지고 다시 나타나지 않는다 — 곧바로 다음 단계로 이어지니 이어 붙인 순간 갑자기 없어지지 않게)
  villain(g, R) {
    R.vIn = null;
    if (!R.stamp || R.stamp.none) return null;
    const W = g.world;
    const side = R.vSide ?? 1;
    const face = FACE * side;
    const h0 = home(W, side);
    const [vx, , vz] = h0;
    const S = [...g.stampVillain(R)];
    if (R.L?.pre) return S;
    const ent = g.villainEntrance(R.stamp.end + 0.8, h0, face, side);
    R.vIn = { ...ent, x: vx, z: vz };
    S.push(...ent.steps);
    S.push({ t0: R.stamp.end + 0.8 + (ent.hold ?? 0), kind: 'stand', x: vx, z: vz, ry: face, pose: mood('gloat', () => g.roll()) });
    return S;
  },

  // 도착한 뒤(시간 초과는 레이스가 끝난 뒤)의 자세
  pose(g, c, tau) {
    const p = c.plan;
    const W = g.world;
    if (p.kind === 'timeout') {
      if (p.hit == null || tau < p.hit) {
        // 레이스가 끝난 자리에서 두리번
        c.x = p.cx ?? c.x;
        c.z = p.cz ?? c.z;
        g.standPose(c);
        c.ry = Math.PI + Math.sin(tau * 3.1 + c.seed) * 1.1;
        c.sL = -0.55;
        c.sR = 0.55;
        return;
      }
      g.flyPose(c, tau - p.hit);
      return;
    }
    if (tau < p.A + T.DIVE) {
      // 쏙: 구멍 옆에서 폴짝 뛰어 머리부터
      const u = (tau - p.A) / T.DIVE;
      const e = ease(u);
      c.x = lerp(p.px[16], p.hx, e);
      c.z = lerp(p.pz[16], p.hz, e);
      c.ry = p.ryDive;
      c.y = 3.2 * u * (1 - u) - 2.7 * u ** 3;
      c.rx = Math.PI * easeIn(u * 1.15);
      c.aL = -2.9;
      c.aR = -2.9;
      c.sL = -0.15;
      c.sR = 0.15;
      c.lL = 0.12;
      c.lR = -0.12;
      return;
    }
    const h = W.holes[c.pick];
    if (p.kind === 'safe') {
      // 뚜껑이 열리면 쑥 올라와 앞으로 폴짝 → 만세 → 폴짝폴짝 환호
      const t = tau - h.exitAt - 0.12;
      if (t < 0) {
        c.vis = false;
        return;
      }
      c.ry = 0;
      if (t < 0.55) {
        const u = t / 0.55;
        c.x = h.x + (p.ox ?? 0);
        c.z = lerp(h.z, h.z + 0.8, smooth((u - 0.3) / 0.7));
        c.y = u < 0.6 ? lerp(-1.6, 0.5, ease(u / 0.6)) : 0.5 * (1 - easeIn((u - 0.6) / 0.4));
        c.sL = -1.2;
        c.sR = 1.2;
        c.aL = -1.6;
        c.aR = -1.6;
        return;
      }
      c.x = h.x + (p.ox ?? 0);
      c.z = h.z + 0.8;
      if (this.ready(g, c, tau)) return;
      g.cheerPose(c, tau);
      if (t < 1.4) {
        const u = (t - 0.55) / 0.85;
        c.y = Math.sin(Math.PI * u) * 1.1; // 만세 — 크게 한 번
        c.ry = u * Math.PI * 2;
        return;
      }
      c.y = Math.abs(Math.sin((t - 1.4) * 7 + c.seed)) * 0.35;
      return;
    }
    if (p.kind === 'sniped') {
      // 심술쟁이가 뛰어들 때까지 뚜껑 안 → 같이 끼어 다리만 버둥 → 뿅망치
      if (tau < h.jamAt) {
        c.vis = false;
        return;
      }
      if (p.hit != null && tau >= p.hit) {
        g.flyPose(c, tau - p.hit);
        return;
      }
      c.x = p.sx;
      c.z = p.sz;
      c.ry = p.th;
      c.rx = Math.PI + 0.38;
      c.y = -0.8 + Math.sin(tau * 12 + c.i) * 0.04;
      c.lL = Math.sin(tau * 24 + c.i) * 0.95;
      c.lR = -c.lL;
      c.aL = 0;
      c.aR = 0;
      return;
    }
    if (p.kind === 'void' && tau >= p.releaseAt) {
      // 무효 판: 튕겨 나와 옆에 떨어진 뒤 어질어질
      const v = clamp((tau - p.releaseAt) / 0.6, 0, 1);
      c.x = lerp(p.sx, p.lx, v);
      c.z = lerp(p.sz, p.lz, v);
      c.y = lerp(-0.5, 0, v) + Math.sin(Math.PI * v) * 1.1;
      if (v >= 1 && this.ready(g, c, tau, p.th)) return;
      if (v < 1) {
        c.ry = p.th + v * 6.28;
        c.rx = 0.5 * (1 - v);
        g.flail(c, tau);
      } else {
        c.ry = p.th + Math.sin(tau * 5) * 0.4;
        c.rz = Math.sin(tau * 6) * 0.12;
        g.standPose(c);
      }
      return;
    }
    if (p.hit != null && tau >= p.hit) {
      g.flyPose(c, tau - p.hit);
      return;
    }
    if (p.order === 0 && tau < (p.stuckAt ?? Infinity)) {
      // 먼저 온 사람(또는 가장 늦게 낸 사람): 고개만 내밀고 출발선 쪽을 두리번
      c.x = p.hx;
      c.z = p.hz;
      c.ry = Math.sin(tau * 2.6 + c.seed) * 0.8;
      c.y = -0.86 + Math.sin(tau * 5) * 0.03;
      g.standPose(c);
      return;
    }
    // 끼었다: 엉덩이를 맞대고 거꾸로 박혀 다리만 버둥(망치가 올 때까지)
    c.x = p.sx;
    c.z = p.sz;
    c.ry = p.th;
    c.rx = Math.PI + 0.38;
    c.y = -0.8 + Math.sin(tau * 12 + c.i) * 0.04;
    c.lL = Math.sin(tau * 22 + c.i) * 0.9;
    c.lR = -c.lL;
    c.aL = 0;
    c.aR = 0;
  },

  // 맵 잇기: 장면 끝에 다음 단계 쪽(앞쪽 −z)으로 돌아서서 달릴 채비(출발 자세) — 곧바로 이어지는 2단계 레이스의 출발 자세와 같다
  ready(g, c, tau, from = 0) {
    const R = g.rv;
    if (R?.turnAt == null || tau < R.turnAt) return false;
    const k = clamp((tau - R.turnAt) / 0.45, 0, 1);
    g.standPose(c);
    c.ry = turn(from, Math.PI, k);
    if (k >= 1) g.readyPose(c, tau);
    return true;
  },

  // 맵 잇기: 2단계 동아줄 맵의 뒤쪽 경치로 — 끝난 모습(열린 뚜껑·불빛) 그대로 구멍들을 옮긴다(link 가 없으면 제자리)
  scenery(g, link) {
    if (!g.HL) return;
    for (const m of Object.values(g.HL)) m.position.set(0, link?.dy ?? 0, link?.dz ?? 0);
  },

  // 구멍: 끼인 구멍은 흙더미가 들썩, 혼자 들어가면 뚜껑이 닫히며 초록 불(나올 때 뒤로 벌떡 열린다), 겹치면 빨간 불.
  // 심술쟁이가 뛰어든 구멍은 뚜껑이 뻥 날아가고 빨간 불.
  draw(g, tau) {
    const W = g.world;
    const H = g.HL;
    if (!H || !W.n) return;
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      const i = k - 1;
      let sx = 1;
      let sy = 1;
      if (tau >= h.jamAt && tau < Math.min(h.hitAt, h.releaseAt)) {
        sx = 1 + 0.07 * Math.sin(tau * 40 + k);
        sy = 1 + 0.45 * Math.abs(Math.sin(tau * 23 + k * 1.7));
      }
      _m.makeScale(sx, sy, sx).setPosition(h.x, 0, h.z);
      H.mound.setMatrixAt(i, _m);
      let lid = false;
      let col = COL.off;
      if (h.kind === 'safe' && tau >= h.closeAt) {
        lid = true;
        if (tau < h.exitAt) _m.makeTranslation(h.x, lerp(1.4, 0, bounce((tau - h.closeAt) / 0.3)), h.z);
        else {
          // 뒤쪽 경첩으로 벌떡
          _m.makeTranslation(h.x, 0, h.z - 0.62);
          _r.makeRotationX(-1.95 * bounce((tau - h.exitAt) / 0.32));
          _t.makeTranslation(0, 0, 0.62);
          _m.multiply(_r).multiply(_t);
        }
        if (tau >= h.closeAt + 0.18) col = h.twist === 'gold' ? COL.yellow : COL.green;
      } else if (h.kind === 'sniped' && tau >= h.closeAt) {
        const pop = tau - (h.snipeAt + 0.36);
        if (pop < 0) {
          lid = true;
          _m.makeTranslation(h.x, lerp(1.4, 0, bounce((tau - h.closeAt) / 0.3)), h.z);
          if (tau >= h.closeAt + 0.18) col = COL.green;
        } else {
          // 뚜껑이 뻥 — 빙글빙글 날아간다
          if (pop < 0.9) {
            lid = true;
            _m.makeTranslation(h.x + pop * 2.2, 0.3 + pop * 6 - 6 * pop * pop, h.z + pop * 1.4);
            _r.makeRotationX(pop * 11);
            _m.multiply(_r);
          }
          const steady = tau >= h.hitAt;
          if (steady || Math.floor(pop * 7) % 2 === 0) col = COL.red;
        }
      } else if ((h.kind === 'clash' || h.kind === 'void') && tau >= h.jamAt) {
        const t = tau - h.jamAt;
        const steady = tau >= h.hitAt || tau >= h.releaseAt;
        if (steady || Math.floor(t * 7) % 2 === 0) col = h.kind === 'void' ? COL.yellow : COL.red;
      } else if (h.kind === 'late' && tau >= h.hitAt) col = COL.red;
      H.lid.setMatrixAt(i, lid ? _m : ZERO);
      if (col !== COL.off) {
        _m.makeTranslation(h.x, 0, h.z);
        H.glow.setMatrixAt(i, _m);
        _c.set(col);
        H.glow.setColorAt(i, _c);
      } else H.glow.setMatrixAt(i, ZERO);
      _c.set(col);
      H.bulb.setColorAt(i, _c);
    }
    H.mound.instanceMatrix.needsUpdate = true;
    H.lid.instanceMatrix.needsUpdate = true;
    H.glow.instanceMatrix.needsUpdate = true;
    H.glow.instanceColor.needsUpdate = true;
    H.bulb.instanceColor.needsUpdate = true;
    this.giant(g, tau);
  },

  // 커다란 뿅망치(2026-10-18 사장님 "뿅망치는 휘둘러서 치는 건데 그냥 위에서 그대로 내려치는 것처럼 보여"):
  //   손잡이 끝(쥔 자리)을 축으로 크게 휘둘러 머리 끝 면으로 친다 — 하늘에서 내려와 첫 자리 옆에서 머리를 뒤로 젖혔다가(손잡이가 위로)
  //   → 둥글게 휘둘러 쿵(맞는 순간 손잡이는 땅과 나란하고, 머리 끝 면이 땅에 닿아 찌그러졌다 펴진다)
  //   → 머리를 번쩍 들어 뒤로 젖히며 다음 자리로 → … → 마지막 쿵 뒤 머리를 들며 하늘로.
  //   휘두르는 쪽은 쿵마다 그때 카메라에서 보아 왼쪽 → 오른쪽(shots 가 정한 sl.f — 둥글게 휘두르는 게 화면 안에서 보이게).
  // 망치 모양: 손잡이 끝 = 원점, 손잡이 +y(길이 2S), 머리 축 z — rx 0 이면 손잡이가 위로 서고, π/2 면 sl.f 쪽으로 눕고 머리 끝 면이 아래를 본다.
  giant(g, tau) {
    const R = g.rv;
    const S = R?.slams;
    if (!S?.length) return;
    const last = S[S.length - 1];
    if (tau < S[0].t - SWING.IN || tau > last.t + SWING.OUT) {
      if (R.giantShown) g.clearHammer(0);
      R.giantShown = false;
      return;
    }
    R.giantShown = true;
    let i = 0;
    while (i < S.length - 1 && tau > S[i].t + SWING.HIT) i++;
    const sl = S[i];
    const prev = S[i - 1];
    const dir = (s) => s.f ?? [1, 0];
    // 쥔 자리: 맞는 순간의 머리 가운데(쿵 자리, 높이 0.6S — 머리 끝 면이 땅에 닿는다)에서 휘두르는 쪽 반대로 손잡이 길이(2S)만큼
    const grip = (s) => [s.x - 2 * hamS(s) * dir(s)[0], 0.6 * hamS(s), s.z - 2 * hamS(s) * dir(s)[1]];
    const yaw = (s) => Math.atan2(dir(s)[0], dir(s)[1]);
    let [x, y, z] = grip(sl);
    let ry = yaw(sl);
    let rx;
    let sc = hamS(sl);
    let sz = 1;
    const dt = tau - sl.t;
    if (dt < -SWING.DUR) {
      // 머리를 뒤로 젖힌 채 다음 자리로(첫 쿵이면 하늘에서 내려온다)
      const t0 = prev ? prev.t + SWING.HIT : S[0].t - SWING.IN;
      const u = clamp((tau - t0) / Math.max(0.05, sl.t - SWING.DUR - t0), 0, 1);
      const e = ease(u);
      if (prev) {
        const [px, py, pz] = grip(prev);
        x = lerp(px, x, e);
        y = lerp(py, y, e) + Math.sin(Math.PI * u) * 1.2;
        z = lerp(pz, z, e);
        ry = turn(yaw(prev), ry, e);
        sc = lerp(hamS(prev), hamS(sl), e);
        rx = lerp(Math.PI / 2, SWING.WIND, ease(u * 1.7)); // 쿵 자리에서 머리를 번쩍 들어 뒤로 젖힌다
      } else {
        y += 30 * (1 - e);
        rx = SWING.WIND + 0.25 * (1 - e);
      }
    } else if (dt < 0) {
      // 휘두르기: 처음엔 천천히 → 점점 빨리 → 쿵
      rx = lerp(SWING.WIND, Math.PI / 2, easeIn((dt + SWING.DUR) / SWING.DUR));
    } else if (dt < SWING.HIT) {
      // 쿵: 머리가 찌그러졌다 펴진다(머리 끝 면은 땅에 붙은 채)
      rx = Math.PI / 2;
      sz = 1 - 0.24 * Math.sin((dt / SWING.HIT) * Math.PI);
      y = 0.6 * sc * sz;
    } else {
      // 마지막 쿵 뒤: 머리를 들어 젖히며 하늘로
      const u = clamp((dt - SWING.HIT) / (SWING.OUT - SWING.HIT), 0, 1);
      rx = lerp(Math.PI / 2, SWING.WIND, ease(u * 1.6));
      y += 34 * easeIn(u);
    }
    g.setHammer(0, x, y, z, rx, ry, sc, 1, sz);
  },

  events(g, R, at) {
    const W = g.world;
    const E = R.end;
    for (const c of R.runners) {
      const p = c.plan;
      at(p.A + T.DIVE * 0.6, () => {
        g.sfx('dive', 55);
        g.dirt(p.hx, p.hz, 2, 2.2);
      });
    }
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      if (h.kind === 'safe' || h.kind === 'sniped') {
        at(h.closeAt, () => {
          g.sfx('thud', 60);
          g.sfx('greenlight', 140);
          if (h.twist === 'gold') {
            // 깜짝 규칙 황금 번호: 어디서든 보이게 크게 · 반짝이
            g.sfx('chime', 0);
            g.stars(h.x, 1.6, h.z, 16);
            g.fxText(`황금 번호 ${h.k}번!`, h.x, 2.4, h.z, '#ffd23f', 1.25, 1.9);
          } else if (h.twist === 'pair') {
            if (g.near(h.x, h.z, 22)) g.fxText('짝꿍 통과!', h.x, 1.8, h.z, '#ff9ec7', 0.85, 1.3);
          } else if (g.near(h.x, h.z, 14)) g.fxText('안전!', h.x, 1.6, h.z, '#7dffa8', 0.7, 1.1);
        });
        if (h.exitAt < Infinity) {
          at(h.exitAt, () => {
            g.sfx('lidpop', 45);
            g.dust(h.x, h.z - 0.5);
          });
        }
      } else if (h.kind === 'clash' || h.kind === 'void') {
        at(h.jamAt, () => {
          g.sfx('stuck', 80);
          if (g.near(h.x, h.z, 22)) g.fxText('끼었다!', h.x, 1.8, h.z, '#ffd23f', 0.9, 1.2);
        });
        if (h.kind === 'void' && h.releaseAt < Infinity) {
          at(h.releaseAt, () => {
            g.sfx('spring', 60);
            g.dirt(h.x, h.z, 6, 4);
          });
        }
      } else if (h.kind === 'late' && h.hitAt < Infinity) {
        at(h.hitAt - 0.75, () => g.fxText('가장 늦게 냈어요!', h.x, 3.2, h.z, '#ffd23f', 1, 1.3));
      }
    }
    if (R.timeouts.length <= 6) {
      for (const c of R.timeouts) {
        const p = c.plan;
        if (p.hit != null) at(p.hit - 0.75, () => g.fxText('시간 초과!', p.cx, 3, p.cz, '#ffd23f', 0.85, 1.1));
      }
    }
    // 결과 공개: 호루라기 · 드럼롤
    at(E, () => g.sfx('whistle', 0));
    at(E + 0.15, () => g.sfx('suspense', 0));
    // '반려' 도장 뒤 다시 나타나는 심술쟁이(방식마다 소리·알갱이)
    for (const [t, name] of R.vIn?.fx ?? []) at(t, () => g.villainFx(name, R.vIn.x, R.vIn.z));
    if (R.slams.length) {
      at(R.hamCall, () => g.sfx('whistle', 0));
      at(R.hamCall + 0.3, () => g.sfx('rumble', 0));
      let total = 0;
      R.slams.forEach((sl, si) => {
        let n = 0;
        for (const tg of sl.part) n += tg.list.length;
        total += n;
        const sum = total;
        at(sl.t, () => {
          g.sfx('slam', 0);
          g.sfx('whoosh', 0);
          g.shockwave(sl.x, sl.z, sl.S, 46);
          g.fx.push({ kind: 'text', text: '쿵!', x: sl.x, y: 1.2 * hamS(sl) + 0.6, z: sl.z, t0: g.tau, life: 0.85, size: clamp(g.H / 8, 36, 120), color: '#ffffff', rise: 1.2 });
          R.shake.push([sl.t, 0.42]);
          R.flash.push([sl.t, si === 0 ? 0.45 : 0.25]);
          if (n) g.fxText(`${fmt(sum)}명 뿅!`, sl.x, 1.2 * hamS(sl) + 2.6, sl.z, '#ffd23f', 0.8, 1.1);
        });
        let first = true;
        for (const tg of sl.part) {
          for (const c of tg.list) {
            const p = c.plan;
            const lead = first;
            first = false;
            at(p.hit, () => {
              g.stars(p.cx, 0.9, p.cz, 5);
              if (lead) g.sfx('squeak', 0);
            });
          }
        }
      });
    }
    // 생존자가 나와 만세, 환호
    if (R.safeHoles && R.exit) {
      at(R.exit + 0.4, () => g.sfx('celebrate', 0));
      at(R.exit + 1.2, () => g.sfx('cheer', 0));
    }
    // 앞쪽(다음 단계 동아줄)으로 돌아서며 몇 명이 한마디(폭죽 없음)
    if (R.turnAt != null) {
      const lead = [...R.runners.filter((c) => (c.plan.kind === 'safe' || c.plan.kind === 'void') && !c.plan.vic), ...R.revived];
      g.crowdLines(lead, at, R.turnAt + 0.15, ['동아줄로 가자!', '줄 타러 가자!', '다음은 동아줄!', '가자 가자!']);
    }
  },

  // 카메라: 크게 비출 순간(먼저 온 사람이 기다리다 다음 사람이 뛰어들어 끼는 구멍 한두 곳)과 결과 장면.
  // 결과: 넓게 → 명단 훑기 → 뿅망치마다 다른 자리(아래에서 올려다보기 · 위에서 내려다보기 · 옆 · 날아가는 사람 따라가기 —
  //   뿅망치는 그 카메라에서 보아 왼쪽 → 오른쪽으로 휘두른다)
  //   → 생존자가 나올 때 들판 앞을 낮게 → (심술쟁이 '반려' 도장 · 수호천사) → 돌아선 생존자들 뒤에서 앞쪽(미리 세운 동아줄 들판)까지 — 그대로 2단계로
  shots(g, R) {
    const W = g.world;
    const E = R.end;
    const cand = [];
    for (const [k, list] of R.groups) {
      if (list.length < 2) continue;
      cand.push({ h: W.holes[k], k: list.length, from: list[1].plan.A - 1.1, to: list[1].plan.A + T.DIVE + 1.3 });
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
      if (solo) picks.push({ h: W.holes[solo.pick], k: 1, from: solo.plan.A - 1.2, to: solo.plan.A + 1.5 });
    }
    const focus = picks.map((pk) => {
      return { from: pk.from, to: pk.to, shot: { kind: 'focus', x: pk.h.x, z: pk.h.z, dx: 2.3, dy: 5.4, dz: 4.4, ty: 0.7 } };
    });
    const lastTo = picks.length ? picks[picks.length - 1].to : 0;
    const finaleAt = Math.max(clamp(R.lastIn + 0.3, GO + 6, E - 0.6), lastTo);
    const finale = [{ t: finaleAt, kind: 'end', yaw0: -0.22, sway: [0.18, 0.55] }];
    if (R.L.idle) return { focus, finaleAt, finale };
    finale.push(g.rollCall(E + FIN.ROLL, FIN.ROLL_DUR));
    if (R.slams.length) {
      const s0 = R.slams[0];
      // 뿅망치가 하늘에서 내려온다 — 아래에서 올려다보기
      finale.push({ t: R.hamCall, kind: 'look', p0: [s0.x + 7, 1.3, s0.z + 10], p1: [s0.x + 6, 1.8, s0.z + 8.5], q0: [s0.x, 9, s0.z], q1: [s0.x, 4 + s0.S * 0.3, s0.z], dur: FIN.HAM_IN, fov: 60 });
      // 쿵마다(2026-10-17 밤 사장님 "탈락자들 보여줄 때 슬로우모션도 하지 말고 카메라를 다양하게 여러 참가자를 보여줘"):
      //   내려치기 직전 — 아래에서 올려다보기 · 위에서 · 옆 · 비스듬히(잇달아 같은 자리는 안 쓴다)
      //   → 쿵 뒤 날아가는 사람 따라가기(쿵마다 다른 사람, 이름 있는 사람 먼저)
      const kinds = ['low', 'top', 'side', 'diag'];
      let prev = null;
      const shown = new Set();
      R.slams.forEach((sl, i) => {
        const at = sl.t - 0.5;
        const next = R.slams[i + 1];
        const kind = g.pick(kinds.filter((k) => k !== prev));
        prev = kind;
        const D = 6 + sl.S * 1.3;
        if (kind === 'top') {
          finale.push({ t: at, kind: 'look', p0: [sl.x + 9, 18 + sl.S, sl.z + 10], p1: [sl.x + 8, 15 + sl.S, sl.z + 8.5], q0: [sl.x, 0, sl.z], dur: 0.6, fov: 54 });
        } else if (kind === 'side') {
          const sd = sl.x > 0 ? -1 : 1; // 들판 안쪽에서
          finale.push({ t: at, kind: 'look', p0: [sl.x + sd * (D + 5), 3.4, sl.z + 1.5], p1: [sl.x + sd * (D + 3.5), 3.8, sl.z + 1.2], q0: [sl.x, 2 + sl.S * 0.35, sl.z], dur: 0.6, fov: 54 });
        } else if (kind === 'diag') {
          const sd = g.coin();
          finale.push({ t: at, kind: 'look', p0: [sl.x - sd * D * 0.7, 2.2, sl.z + D * 0.8], p1: [sl.x - sd * D * 0.6, 2.6, sl.z + D * 0.7], q0: [sl.x, 2 + sl.S * 0.35, sl.z], dur: 0.6, fov: 58 });
        } else {
          const a = (g.roll() - 0.5) * 1.4;
          finale.push({ t: at, kind: 'look', p0: [sl.x + Math.sin(a) * D, 1.3, sl.z + Math.cos(a) * D], p1: [sl.x + Math.sin(a) * (D - 1.6), 1.7, sl.z + Math.cos(a) * (D - 1.6)], q0: [sl.x, 2 + sl.S * 0.45, sl.z], dur: 0.6, fov: 62 });
        }
        // 뿅망치를 휘두르는 쪽(giant): 이 카메라 화면의 오른쪽 — 카메라가 보는 쪽(v)을 오른쪽으로 90° 돌린 방향
        const cp = finale[finale.length - 1].p0;
        const vx = sl.x - cp[0];
        const vz = sl.z - cp[2];
        const vl = Math.hypot(vx, vz) || 1;
        sl.f = [-vz / vl, vx / vl];
        const pool = sl.part.flatMap((tg) => tg.list).filter((c) => !shown.has(c));
        const named = pool.filter((c) => c.name);
        const vic = named.length ? g.pick(named) : pool[0];
        if (!vic || (next && next.t - sl.t < 1.2)) return;
        shown.add(vic);
        const vs = g.coin();
        finale.push({
          t: sl.t + 0.1,
          kind: 'fn',
          k: 6,
          fn: (tau, pos, tgt) => {
            const y = Math.max(0.8, vic.y);
            pos.set(vic.x - 4.5 * vs, y + 2.4, vic.z + 7);
            tgt.set(vic.x, y + 0.6, vic.z);
            return 56;
          },
        });
      });
      const last = R.slams[R.slams.length - 1];
      finale.push({ t: last.t + 1.1, kind: 'end', zoom: 1.08, yaw0: 0.24, sway: [0.2, 0.45] });
    }
    if (R.safeHoles && R.exit) {
      const sx = (Math.min(W.hw, 10) + 1.5) * g.coin(); // 왼쪽 → 오른쪽 또는 반대로
      finale.push({ t: R.exit + 0.35, kind: 'look', p0: [-sx, 2.3, W.hd + 3.8], p1: [sx, 2.6, W.hd + 3.2], q0: [-sx * 0.45, 0.9, W.hd - 2.4], q1: [sx * 0.45, 0.9, W.hd - 2.4], dur: 1.9, fov: 52, k: 6 });
    }
    finale.push(...g.stampShots(R));
    finale.push(...g.saviorShots(R));
    if (R.turnAt != null) {
      // 다음 단계로: 돌아선 생존자들 뒤 조금 높은 데서 두더지굴 너머 앞쪽(미리 세워 둔 동아줄 들판)까지 바라본다 — 이 카메라 그대로 2단계가 이어진다
      const side = g.coin();
      const zn = W.pre ? W.pre.dz : -W.hd - 12;
      finale.push({ t: R.turnAt - 0.35, kind: 'look', p0: [side * (W.hw * 0.35 + 2), 4.2, W.hd + 7.5], p1: [side * (W.hw * 0.3 + 1.5), 5, W.hd + 9.5], q0: [0, 1, -W.hd * 0.3], q1: [0, 1.4, zn * 0.55], dur: FIN.TURN + 2.5, fov: 56, k: 5 });
    } else finale.push({ t: R.tEnd - 0.1, kind: 'end', zoom: 1.12, yaw0: 0, sway: [0.3, 0.28] });
    return { focus, finaleAt, finale };
  },

  // 참가자 폰(내 캐릭터 따라가기): 이 사람이 실제로 떨어지는 순간 — 이름표는 그보다 먼저 빨간 ✗ 가 되기도 하니(결과가 나오면 바로) 어두운 화면은 이 때에 맞춘다
  //   (뿅망치에 맞아 날아가는 때 — 끼인 사람·시간 초과·가장 늦게 낸 사람)
  outAt(g, c) {
    return c.plan?.hit ?? null;
  },

  tag(g, c, tau) {
    const p = c.plan;
    const W = g.world;
    const R = g.rv;
    const fade = (t) => (t < OUT_TAG && c.vis ? g.head(c, 'out', 1 - t / OUT_TAG) : null);
    if (p.kind === 'timeout') return p.hit == null || tau < p.hit ? g.head(c, 'ask') : fade(tau - p.hit);
    if (tau < p.A + T.DIVE) return null;
    const h = W.holes[c.pick];
    if (p.kind === 'safe') return tau < h.exitAt + 0.67 ? { x: h.x + (p.ox ?? 0), y: 0.95, z: h.z, style: 'safe' } : g.head(c, 'safe');
    if (p.kind === 'sniped') {
      if (tau < h.jamAt) return { x: h.x, y: 0.95, z: h.z, style: 'safe' };
      if (p.hit != null && tau >= p.hit) return fade(tau - p.hit);
      return { x: p.sx, y: 1.3, z: p.sz, style: 'out' };
    }
    if (p.kind === 'void' && tau >= p.releaseAt) return g.head(c, 'name');
    if (p.hit != null && tau >= p.hit) return fade(tau - p.hit);
    if (p.order === 0 && tau < (p.stuckAt ?? Infinity)) return { x: p.hx, y: 0.95, z: p.hz, style: tau >= R.end && h.kind !== 'void' ? 'out' : 'name' };
    // 끼인 사람: 버둥대는 다리 위에(한 구멍에 여럿이면 겹치지 않는 만큼만 보인다). 결과 장면에서는 빨간 ✗
    return { x: p.sx, y: 1.3, z: p.sz, style: tau >= R.end && h.kind !== 'void' ? 'out' : 'name' };
  },

  hud(g, R, tau) {
    let run = 0;
    let safe = 0;
    let stuck = 0;
    let out = 0;
    for (const c of R.runners) {
      const p = c.plan;
      if (tau < p.A + T.DIVE) run++;
      else if (p.hit != null && tau >= p.hit) out++;
      else if (p.kind === 'safe' || (p.kind === 'sniped' && tau < g.world.holes[c.pick].jamAt)) safe++;
      else stuck++;
    }
    for (const c of R.timeouts) if (c.plan.hit != null && tau >= c.plan.hit) out++;
    if (tau < R.end) return `달리는 중 ${fmt(run)} · 안전 ${fmt(safe)} · 끼임 ${fmt(stuck)}`;
    return `안전 ${fmt(safe)} · 끼임 ${fmt(stuck)} · 뿅 ${fmt(out)}`;
  },

  stamp(g, R) {
    return g.stampText(R, '탈락');
  },
};

