// 심술쟁이의 거대한 '반려' 도장(2026-10-17 사장님 "심술쟁이의 이벤트는 그 스테이지가 끝날 때쯤(뿅망치 내려친 후, 줄 타고 올라간 후,
//   로아 섬에 도착 후) 결과가 나오기 전에 살아남은 사람을 무작위로 탈락시키는 거야. 그 이펙트도 만들어 줘").
// 너무 많이 살아남은 판(이번 판에 든 사람의 40% 이상 — 서버 game.js applyVillain, 2026-10-17 밤 사장님 "수호천사든 심술쟁이든
// 정해진 퍼센트의 참여자가 탈락하거나 남는다면 나오는거야")에서만, 스테이지 연출이 다 끝나 생존자가 다 보인 뒤:
//   사이렌 · 빨간 가장자리('심술쟁이 출동!' 같은 안내 글자는 없다) — 그때서야 심술쟁이가 모퉁이에 등장(방식은 무작위)해 '살아남은 사람이 너무 많잖아!'
//   → 하늘로 뛰어올라 거대한 빨간 '반려' 도장을 타고('반려' 팻말을 들고) 내려온다
//   → 서버가 무작위로 고른 생존자(game.js applyVillain)를 하나씩 쾅! — 납작해졌다가 하늘로 날아가 반짝, 땅에는 '반려' 자국
//   → 도장은 하늘로 휙 사라진다. 고를 사람이 없으면(모두 겹친 판 등) '어라? 저격할 자리가 없네?' 하고 분해한다.
// 스테이지가 plan 에서 g.planStamp(R, 시각, 맞을 사람 [{ c, x, y, z }], 심술쟁이 자리, 보는 방향)을 부르고,
// 대본(stampVillain)·카메라(stampShots)를 끼워 넣는다. 자세·이름표·그리기·소리는 game3d.js 가 여기를 부른다.

import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, SphereGeometry } from './vendor/three.min.js';
import { clamp, ease, easeIn, lerp, smooth } from './g3d-util.js';
import { ENTRANCES, line, mood } from './g3d-villain.js';

const ENTER = 1.15; // 출동(사이렌) → 심술쟁이가 모퉁이에 내려선다(등장 방식은 장면 주사위)
const POINT = 0.95; // 내려서서 한마디 → 맞을 사람을 가리킨다(아래 시각들의 기준 S.t0)
const APPEAR = 1.0; // 가리킴 → 도장이 하늘에 나타나 내려오기 시작
const FIRST = 1.75; // 가리킴 → 첫 쾅
const GAP = 1.3; // 쾅 간격(눌러 있기 0.25 + 들기 0.3 + 옮기기 0.45 + 내리기 0.3)
const HOLD = 0.25; // 쾅 하고 눌러 있는 시간
const LIFT = 4.2; // 다음 사람으로 옮겨 갈 때 들어 올리는 높이
const KNOB = 2.9; // 도장 바닥 → 손잡이 꼭대기(심술쟁이가 서는 곳)
export const FLAT = 0.32; // 맞은 사람이 납작해져 있는 시간(그 뒤 날아간다)
const DECAL = 2.6; // 자국이 또렷한 시간(그 뒤 1초 동안 옅어진다)
const DECALS = 6;

// '반려' 자국 그림(투명 바탕 · 빨간 테두리 · 빨간 글씨, 살짝 기울게)
function decalTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const x = cv.getContext('2d');
  x.translate(128, 128);
  x.rotate(-0.14);
  x.strokeStyle = '#e5243b';
  x.lineWidth = 18;
  x.beginPath();
  x.roundRect(-104, -104, 208, 208, 26);
  x.stroke();
  x.fillStyle = '#e5243b';
  x.font = 'bold 92px AppFont, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('반려', 0, 6);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export const STAMP = {
  // 도장 · 자국(처음 쓸 때 한 번 짓는다 — 장면이 바뀌어도 남겨 두고 숨긴다)
  mesh(g) {
    if (g.SP) return g.SP;
    const grp = new Group();
    const red = new MeshLambertMaterial({ color: 0xd8283c });
    const deep = new MeshLambertMaterial({ color: 0x9c1b2b });
    const wood = new MeshLambertMaterial({ color: 0x6b4523 });
    const gold = new MeshLambertMaterial({ color: 0xffd23f });
    const tex = decalTexture();
    const add = (geo, m) => {
      const o = new Mesh(geo, m);
      grp.add(o);
      return o;
    };
    add(new BoxGeometry(2.2, 0.42, 2.2).translate(0, 0.21, 0), red);
    add(new BoxGeometry(1.75, 0.6, 1.75).translate(0, 0.72, 0), deep);
    add(new CylinderGeometry(0.2, 0.26, 1.25, 10).translate(0, 1.64, 0), wood);
    add(new SphereGeometry(0.44, 12, 10).translate(0, 2.5, 0), gold);
    // 바닥면 글씨(아래를 본다 — 내려오는 도장을 올려다보면 '반려')
    const face = add(new PlaneGeometry(2.1, 2.1).rotateX(Math.PI / 2).translate(0, -0.005, 0), new MeshBasicMaterial({ map: tex, transparent: true }));
    face.renderOrder = 2;
    grp.visible = false;
    g.scene.add(grp);
    const decals = [];
    for (let i = 0; i < DECALS; i++) {
      const d = new Mesh(new PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.95 }));
      d.visible = false;
      d.renderOrder = 1;
      g.scene.add(d);
      decals.push(d);
    }
    g.SP = { grp, decals };
    return g.SP;
  },

  reset(g) {
    if (!g.SP) return;
    g.SP.grp.visible = false;
    for (const d of g.SP.decals) d.visible = false;
  },

  // tCall: 출동(사이렌) 시각 · victims: [{ c, x, y, z }] 쾅 맞을 사람과 그때 서 있는 자리
  //   — 달리는 사람이면 { c, at(t) → [x, y, z] }(구명보트 판: 로아에게 달리는 도중에 쾅 — 맞는 시각의 자리로)
  // from: 심술쟁이가 등장해 설 자리 [x, y, z] · face: 보는 방향 · gap: 쾅 간격 · point: 내려서서 가리키기까지
  // 쾅은 왼쪽부터 또는 오른쪽부터(무작위). 돌려주는 값: 도장이 다 끝나는 시각
  plan(g, R, tCall, victims, from, face = 0, { gap = GAP, point = POINT } = {}) {
    R.vAt = tCall;
    // 등장: 높은 곳(다음 층 등)이면 땅속·달리기는 뺀다
    const side = R.vSide ?? (Math.sign(from[0]) || 1);
    const tLand = tCall + ENTER;
    const ent = g.villainEntrance(tLand, from, face, side, from[1] > 0.5 ? ['drop', 'umbrella', 'rocket', 'poof'] : ENTRANCES);
    const t0 = tLand + (ent.hold ?? 0) + point;
    const enter = { ...ent, tLand, x: from[0], y: from[1], z: from[2] };
    const px = (v) => (v.at ? v.at(t0 + FIRST)[0] : v.x);
    const list = [...victims].sort((a, b) => px(a) - px(b));
    if (g.roll() < 0.5) list.reverse();
    if (!list.length) {
      R.vWarn = [tCall, t0 + 1.4];
      R.stamp = { call: tCall, enter, t0, hits: [], end: t0 + 1.8, none: true, from, face };
      return R.stamp.end;
    }
    const hits = list.map((v, i) => {
      const t = t0 + FIRST + i * gap;
      const [x, y, z] = v.at ? v.at(t) : [v.x, v.y, v.z];
      return { c: v.c, x, y, z, t };
    });
    const last = hits[hits.length - 1].t;
    R.vWarn = [tCall, hits[0].t];
    R.stamp = { call: tCall, enter, t0, appear: t0 + APPEAR, hits, end: last + 1.3, from, face };
    for (const h of hits) {
      const p = h.c.plan;
      const a = g.roll() * Math.PI * 2;
      Object.assign(p, {
        stamp: { t: h.t, x: h.x, y: h.y, z: h.z },
        hit: h.t + FLAT,
        cx: h.x,
        cz: h.z,
        apex: h.y + 0.2,
        vx: Math.cos(a) * (3 + g.roll() * 3),
        vz: Math.sin(a) * 2 - 3 - g.roll() * 3,
        vy: 11 + g.roll() * 3,
        wx2: (g.roll() - 0.5) * 18,
        wz2: (g.roll() - 0.5) * 14,
        th: g.roll() * 6.28,
        gone: false,
      });
      R.shake.push([h.t, 0.45]);
      R.flash.push([h.t, 0.32]);
    }
    return R.stamp.end;
  },

  // 그 시각 도장 자리(바닥 가운데)와 눌림(sq)
  pos(R, tau) {
    const S = R?.stamp;
    if (!S?.hits?.length || tau < S.appear || tau > S.end) return null;
    const H = S.hits;
    if (tau < H[0].t) {
      // 첫 사람 위 하늘에서 내려온다
      const u = clamp((tau - S.appear) / (H[0].t - S.appear), 0, 1);
      return { x: H[0].x, y: H[0].y + 16 * (1 - easeIn(u)), z: H[0].z, sq: 1 };
    }
    for (let i = 0; i < H.length; i++) {
      const h = H[i];
      const nx = H[i + 1];
      if (nx && tau >= nx.t) continue;
      const t = tau - h.t;
      if (t < HOLD) return { x: h.x, y: h.y, z: h.z, sq: 1 - 0.18 * Math.sin((Math.PI * t) / HOLD) };
      if (nx) {
        // 들어 올려 → 옆 사람 위로 → 쾅
        const span = nx.t - h.t - HOLD;
        const u = (t - HOLD) / span;
        const up = 0.3 / span;
        const mv = 0.75 / span;
        if (u < up) return { x: h.x, y: h.y + LIFT * ease(u / up), z: h.z, sq: 1 };
        if (u < mv) {
          const k = smooth((u - up) / (mv - up));
          return { x: lerp(h.x, nx.x, k), y: lerp(h.y, nx.y, k) + LIFT, z: lerp(h.z, nx.z, k), sq: 1 };
        }
        const k = (u - mv) / (1 - mv);
        return { x: nx.x, y: nx.y + LIFT * (1 - easeIn(k)), z: nx.z, sq: 1 };
      }
      // 마지막: 하늘로 휙
      const u = clamp((t - HOLD) / 0.9, 0, 1);
      return { x: h.x, y: h.y + 22 * easeIn(u), z: h.z, sq: 1 };
    }
    return null;
  },

  // 심술쟁이가 서는 곳(손잡이 꼭대기)
  top(R, tau) {
    const p = this.pos(R, tau);
    if (p) return [p.x, p.y + KNOB * p.sq, p.z];
    const h = R?.stamp?.hits?.[0];
    return h ? [h.x, h.y + 30, h.z] : [0, 30, 0];
  },

  draw(g, tau) {
    const R = g.rv;
    if (!R?.stamp && !g.SP) return;
    const M = this.mesh(g);
    const p = this.pos(R, tau);
    M.grp.visible = !!p;
    if (p) {
      M.grp.position.set(p.x, p.y, p.z);
      M.grp.scale.set(1, p.sq, 1);
    }
    const H = R?.stamp?.hits ?? [];
    M.decals.forEach((d, i) => {
      const h = H[i];
      const t = h ? tau - h.t : -1;
      if (!h || t < 0 || t > DECAL + 1) {
        d.visible = false;
        return;
      }
      // 맵 잇기(미리 고른 게임 1·2단계): 다음 단계로 돌아설 때 자국도 옅어져 사라진다 — 이어 붙인 순간 갑자기 없어지지 않게
      const k = R.turnAt != null && R.L?.pre ? clamp(1 - (tau - R.turnAt) / 0.8, 0, 1) : 1;
      d.visible = k > 0;
      d.position.set(h.x, h.y + 0.025, h.z);
      d.material.opacity = (t < DECAL ? 0.95 : 0.95 * (1 - (t - DECAL))) * k;
    });
  },

  // 심술쟁이 대본: 모퉁이에 등장(방식은 무작위)해 약 올림 → 손가락질 → 하늘로 뛰어올라 → 도장을 타고 '반려' 팻말을 든 채 쾅 쾅 → 도장과 함께 사라진다
  villain(g, R) {
    const S = R.stamp;
    if (!S) return [];
    const [x, y, z] = S.from;
    const ry = S.face ?? 0;
    const E = S.enter;
    const enter = E ? [...E.steps, { t0: E.tLand + (E.hold ?? 0), kind: 'stand', x, y, z, ry, pose: mood('tease', () => g.roll()) }] : [];
    if (S.none) {
      return [
        ...enter,
        { t0: S.t0, kind: 'stand', x, y, z, ry, pose: 'point' },
        { t0: S.t0 + 0.9, kind: 'stand', x, y, z, ry, pose: mood('angry', () => g.roll()) },
      ];
    }
    return [
      ...enter,
      { t0: S.t0, kind: 'stand', x, y, z, ry, pose: 'point' },
      { t0: S.t0 + 0.45, t1: S.appear, kind: 'jump', from: [x, y, z], to: [x, y + 20, z], h: 0, pose: 'cheer', lin: true },
      { t0: S.appear, kind: 'ride', at: (tau) => this.top(R, tau), ry: 0, pose: 'sign' },
      { t0: S.end, kind: 'hide' },
    ];
  },

  events(g, R, at) {
    const S = R.stamp;
    if (!S) return;
    const v = () => g.npcOf('villain');
    at(S.call ?? S.t0, () => {
      g.sfx('siren', 0);
      g.sfx('evil', 0);
    });
    // 등장(방식마다 소리·알갱이) · '살아남은 사람이 너무 많잖아!'
    const E = S.enter;
    if (E) {
      for (const [t, name] of E.fx ?? []) at(t, () => g.villainFx(name, E.x, E.z, E.y));
      at(E.tLand + (E.hold ?? 0) + 0.05, () => g.say(v(), line(S.none ? 'none' : 'over'), 1.5));
    } else if (S.none) at(S.t0 + 0.3, () => g.say(v(), line('none'), 1.6));
    if (S.none) return;
    at(S.t0 + 0.4, () => g.say(v(), g.pick(['결재 들어간다~!', '반려 도장 출동!', '크하하! 결재 시간이다!', '살아남았다고? 반려!']), 1.3));
    at(S.appear, () => {
      g.sfx('whoosh', 0);
      g.sfx('rumble', 0);
    });
    S.hits.forEach((h, i) => {
      at(h.t - 0.3, () => g.sfx('whoosh', 60));
      at(h.t, () => {
        g.sfx('slam', 0);
        g.sfx('stamp', 0);
        g.sfx('thud', 0);
        g.shockwave(h.x, h.z, 2.2, 44, h.y);
        g.dust(h.x, h.z, h.y + 0.15);
        g.stars(h.x, h.y + 1.2, h.z, 12);
        g.fxText('반려!', h.x, h.y + 3.8, h.z, '#ff5a6e', i ? 1.25 : 1.6, 1.1);
        g.say(v(), line('snipe'), 1.0);
      });
      at(h.t + FLAT, () => {
        g.sfx('boing', 0);
        g.sfx('launch', 60);
      });
    });
    const last = S.hits[S.hits.length - 1];
    at(last.t + 0.6, () => g.say(v(), line('laugh'), 1.2));
  },

  // 카메라: 출동 — 모퉁이에 등장하는 심술쟁이(들판 안쪽에서) → 하늘로 뛰어오르는 걸 올려다보기
  //   → 첫 사람 옆 낮은 곳에서 하늘의 도장을 올려다보다 쾅 → 다음 사람마다 옆에서(쪽은 무작위) → 마지막에 날아가는 사람 따라가기
  shots(g, R) {
    const S = R.stamp;
    if (!S) return [];
    const [x, y, z] = S.from;
    const vs = Math.sign(x) || 1;
    const t1 = S.call ?? S.t0;
    // 등장 · 한마디 · 가리키기까지는 심술쟁이를 그대로 보다가(저격할 사람이 없으면 거기서 끝), 뛰어오를 때 같은 자리에서 올려다본다
    // 스테이지가 카메라 자리를 따로 줄 수 있다(R.stampCam — 구명보트 판의 망루·아치·구름 · R.stampHitCam — 달리는 사람들 앞에서)
    const cam = R.stampCam?.(S);
    const p0 = cam?.p0 ?? [x - 4.4 * vs, y + 2.2, z + 6.4];
    const mid = cam?.mid ?? [x - 3.6 * vs, y + 2.1, z + 5.4];
    const up = [mid[0] + (mid[0] - p0[0]) * 0.5, mid[1] + 0.4, mid[2] + (mid[2] - p0[2]) * 0.5];
    const out = [{ t: t1 - 0.05, kind: 'look', p0, p1: mid, q0: [x, y + 1.6, z], q1: [x, y + 1.4, z], dur: S.t0 + 0.25 - t1, fov: 52 }];
    if (S.none) return out;
    out.push({ t: S.t0 + 0.25, kind: 'look', p0: mid, p1: up, q0: [x, y + 1.4, z], q1: [x, y + 4.8, z], dur: APPEAR - 0.25, fov: 52, k: 9 });
    const h0 = S.hits[0];
    const s0 = g.coin();
    const c0 = R.stampHitCam?.(h0, true);
    out.push({ t: S.appear - 0.05, kind: 'look', p0: c0?.p0 ?? [h0.x + 4 * s0, h0.y + 1.2, h0.z + 7.5], p1: c0?.p1 ?? [h0.x + 3.4 * s0, h0.y + 1.6, h0.z + 6.6], q0: c0?.q0 ?? [h0.x, h0.y + 13, h0.z], q1: c0?.q1 ?? [h0.x, h0.y + 1.4, h0.z], dur: h0.t - S.appear + 0.5, fov: 58, k: 6 });
    S.hits.slice(1).forEach((h) => {
      const sd = g.coin();
      const ch = R.stampHitCam?.(h, false);
      out.push({ t: h.t - 0.75, kind: 'look', p0: ch?.p0 ?? [h.x + sd * 5.5, h.y + 3.2, h.z + 6.5], p1: ch?.p1 ?? [h.x + sd * 4.6, h.y + 2.7, h.z + 5.6], q0: ch?.q0 ?? [h.x, h.y + 2, h.z], q1: ch?.q1 ?? [h.x, h.y + 1, h.z], dur: 1.2, fov: 54 });
    });
    const last = S.hits[S.hits.length - 1];
    const vic = last.c;
    out.push({
      t: last.t + FLAT + 0.1,
      kind: 'fn',
      k: 6,
      fn: (tau, pos, tgt) => {
        const yy = Math.max(last.y + 0.8, vic.y);
        pos.set(vic.x - 4.5, yy + 2.4, vic.z + 7);
        tgt.set(vic.x, yy + 0.6, vic.z);
        return 56;
      },
    });
    return out;
  },
};

// 도장에 맞은 사람: 뒤로 납작(0.32초) → 하늘로 날아가 반짝(game3d.js flyPose · twinkles)
export function stampedPose(g, c, tau) {
  const p = c.plan;
  const st = p.stamp;
  const t = tau - st.t;
  if (t < FLAT) {
    c.vis = true;
    c.x = st.x;
    c.z = st.z;
    c.ground = st.y;
    g.standPose(c);
    c.ry = p.th ?? 0;
    c.rx = -1.52;
    c.y = st.y - 0.4;
    c.aL = -2.7;
    c.aR = -2.7;
    c.sL = -1.3;
    c.sR = 1.3;
    c.lL = 0.5;
    c.lR = -0.5;
    return;
  }
  g.flyPose(c, tau - p.hit);
}
