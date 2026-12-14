// 눈치게임 화면 — 첫 화면(/), 참가자(/1234), 방장·큰 화면(/host/1234)을 한 파일에서 그린다.
// 서버가 보내는 state(공통 상황)와 me(내 상황)만 보고 화면을 고르고, 가운데 무대(stage.js)에 장면을 그린다.
// 숫자 판은 판마다 다른 컨셉 맵(themes.js), 대기실·가위바위보·우승은 얼음 바다.

import { Stage } from './stage.js';
import { drawWormStage } from './worm-stage.js';
import { charSprite, lookFor, lookSpecFor, lookFromSpec, setLook, clearLook, LOOK_OPTIONS, LOOK_COLORS, rpsIcon } from './sprites.js';
import { cycleSound, initSound, loadMgVoice, mgVoiceReady, onSoundChange, play, playMgVoice, playSyl, setHurry, setIntensity, setTrack, soundMode, stopMgVoice } from './sound.js';
import { MARBLE, ROCK, stage3dById, stage3dFor } from './stages3d.js';
import { THEMES, themeById, themeFor } from './themes.js';
import { BRAND } from './brand.js';
import { motionPlay, motionPreload } from './motion-fx.js';
import { initVote, updateVote, voteId, voteIsMini, voteOnMessage, voteRemoteAction, voteWasRevealed, voteResultOpen, openPhoneBallot, voteRevealing } from './vote.js';
import { BANNER_BG, BANNER_H, BANNER_INK, BANNER_MAX_LINES, BANNER_NAME_MAX, BANNER_SIZES, BANNER_TEXT_MAX, BANNER_W, cleanBanner, defaultBanner, drawBanner } from './banner.js';
BRAND.BANNER0 = { ...BRAND.BANNER }; // brand.js 에 적힌 처음 현수막 글(관리자가 행사 이름을 바꿔도 '처음 모양'은 이것)
import { hostLockOnMessage, initHostLock, updateHostLock } from './hostlock.js';
import { registerAppFont } from './font.js';

const $app = document.getElementById('app');
const hostMatch = location.pathname.match(/^\/host\/(\d{4})\/?$/);
const playMatch = location.pathname.match(/^\/(\d{4})\/?$/);
const MODE = hostMatch ? 'host' : playMatch ? 'play' : 'landing';
const CODE = hostMatch ? hostMatch[1] : playMatch ? playMatch[1] : null;
// (2026-12-06 사장님 "폰 관리자 화면 — 추천대로") 좁은 세로 화면은 무대 대신 관리 리모컨.
const remoteChoice = new URLSearchParams(location.search).get('remote');
const hostRemote = () => MODE === 'host' && (remoteChoice === '1' || (remoteChoice !== '0' && matchMedia('(max-width: 600px) and (orientation: portrait)').matches));
// 참가 주소(QR · 화면에 적는 주소): 보통은 지금 주소 그대로. 방장이 localhost 로 열었으면 서버가 같은 와이파이 주소를 알려 주고(/api/joinhost) 그걸로 바꾼다
let JOIN_HOST = location.host;
let JOIN_URL = CODE ? `${location.protocol}//${JOIN_HOST}/${CODE}` : '';

const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};
// 이 탭에서만 기억하는 값(새로 고쳐도 남고, 탭을 닫으면 사라진다) — '이름은 나중에'처럼 한 번 들어온 동안만 지킬 것
const sess = {
  get(k) {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
  },
};
// 3D 방 게임 배속(2026-10-18 사장님 "게임 배속을 정할 수 있는 옵션을 시작 화면에 넣어 줘") — 서버 room.js SPEEDS 와 같다
const SPEEDS = [1, 1.5, 2];

// 채팅(2026-10-18 사장님 "채팅을 방송 화면(방장 화면)에만 뜨게 · 한 사람당 몇 초에 한 번 · 욕설 거르기도") — 서버 game.js CHAT 와 같다
const CHAT_GAP_MS = 10000; // 한 사람당 이만큼에 한 번(사장님 "채팅은 10초에 한 번씩")
const CHAT_MAX = 60; // 한 줄 글자 수(server.js CHAT_MAX 와 같게)
const JOIN_LINE_MS = 8000; // 큰 화면 채팅에 '○○님이 들어왔어요' 한 줄이 떠 있는 시간
const CHAT_SHOW_MS = 20000; // 방송 화면에 한 줄이 떠 있는 시간
const CHAT_LINES = 20; // 방송 화면에 한 번에 보이는 줄 수(사장님 "방송 화면에 20줄까지 보이게" — 자리가 모자라면 오래된 줄부터 위로 잘린다)
const PCHAT_LINES = 6; // 폰 채팅 칸에 보이는 줄 수(2026-11-02 양방향 채팅)
const PCHAT_SHOW_MS = 20000; // 폰에 한 줄이 떠 있는 시간

const KEY = {
  name: 'nunchi:name',
  look: 'nunchi:look',
  hostKey: 'nunchi:hostkey',
  want: 'nunchi:want',
  ranks: 'nunchi:ranks', // 구슬 레이스 당첨 등수(관리자가 넣은 글 그대로 — 예: '1, 7, 15')
  speed: 'nunchi:speed',
  chatOff: 'nunchi:chatoff', // 방송 화면에서 채팅을 껐나(이 기기에 기억)
  autoMin: 'nunchi:automin', // 대기실 자동 시작: 몇 분 뒤(관리자가 마지막에 넣은 값)
  tok: (c) => `nunchi:tok:${c}`,
  kick: (c) => `nunchi:kick:${c}`, // 관리자가 이 방에서 나를 내보낸 게임 번호(그 게임 동안은 참가 칸 대신 '내보냈어요')
  host: (c) => `nunchi:host:${c}`,
};

const S = {
  conn: 'connecting',
  everOpen: false,
  noroom: false,
  closed: false, // 관리자가 게임을 완전히 끝내 방이 닫혔다(서버 'closed' · 연결 끊김 4010)
  st: null, // 서버 공통 상황
  last: null, // 마지막 판 결과표
  me: { id: 0 }, // 내 상황
  isHost: false,
  typed: '',
  sending: false,
  offsets: [], // 서버 시각 - 내 시각 표본
  toast: null,
  crowd: new Map(), // 무대에 그릴 사람 표본 id → 이름
  cast: null, // 3D 큰 화면: 서버가 보낸 참가자 전원 명단(대기실·판·결과·끝마다 — room.js castMsg)
  names: new Map(), // 3D 큰 화면: 이번 게임에 들어온 사람 전원 id → 이름
  plaza: new Map(), // 대기실 광장 최신 자리(정규화 좌표)
  wormSnap: [], // 방송 전용 깊이 순위 [id, 깊이, 도착] — 폰에는 자기 것만
  subs: new Set(), // 이번 판에 이미 낸 사람 id
  winners: [], // 우승이 확정된 사람 [[id, 이름, 낸 숫자, 확정된 판], ...]
  want: Math.max(1, Number(store.get(KEY.want)) || 1), // 관리자가 정하는 우승자 수
  ranks: store.get(KEY.ranks) || '1', // 구슬 레이스: 관리자가 정하는 당첨 등수(글 — parseRanks 로 숫자들)
  speed: SPEEDS.includes(Number(store.get(KEY.speed))) ? Number(store.get(KEY.speed)) : 1, // 3D 방 게임 배속(관리자가 시작할 때 정한다)
  hideList: false, // 3D 관리자 화면: 생존자 명단을 닫았나(판마다 다시 연다)
  autoNext: null, // 3D 관리자 화면: 저절로 다음으로 { key: '게임:판', at: 보낼 시각, sent }
  pk3: null, // 3D 방 미리 고르기: 고르는 중인 세 숫자 { vals: ['', '', ''], at: 지금 칸 }
  chat: [], // 방송 화면: 받은 채팅 [{ id, name, text, at }] — 서버가 욕을 가리고 0.5초마다 모아 보낸다
  chatUntil: 0, // 참가자 폰: 다음 채팅을 보낼 수 있는 때
  // 무궁화 폰 단추: held 손가락이 누르고 있나 · on 서버에 '누름'을 보냈나 · d 내 거리(m — 서버가 노래마다 바로잡는다) · from/turn 이번에 달리기 시작한 때·그 노래가 끝나는 때(서버 시각)
  mgp: { gameNo: 0, held: false, on: false, d: 0, from: 0, turn: 0, syl: '', turned: -1, overOff: false },
  mgCycles: new Map(), // 무궁화: 지금까지 받은 노래 k → { g0, turn, end } (방송 화면이 달리던 사람을 로아가 돌아본 때에 멈춘다)
  whoArm: null, // 관리자 화면 참가자 내보내기 창: 한 번 누른 '내보내기' { id, until } — 그때까지 한 번 더 누르면 내보낸다
};

// 무궁화(방송 화면): 모두의 자리 — 서버가 보낸 자리(snap)와 움직임(ev)을 사람마다 때 순으로 쌓아 두고, 3D 무대가 VIEW_MS 늦은 때로 읽는다(mgAt).
// ev 한 줄 [때(서버 시각), 1 달림 / 0 멈춤 / 2 걸림 / 3 닿음 / 4 얼음에서 미끄러짐, 거리(m), 걸린 까닭(0 움직임 · 1 꼴찌 · 2 선두 견제 · 3 돌 · 4 밀기)] ·
// 심술쟁이 습격 raids [{ t 습격 때, kind 3 돌 / 4 밀기, ids 당할 사람 }](서버가 판정 때 미리 알린다)
const MGL = { gameNo: 0, t0: 0, ps: new Map(), raids: [] };
function mgFeed(msg) {
  if (msg.snap) {
    MGL.gameNo = S.st?.gameNo ?? 0;
    MGL.t0 = msg.t0;
    MGL.ps = new Map();
    MGL.raids = [];
    const t = msg.t0;
    for (const [id, st, cm, since] of msg.snap) {
      const kind = st === 2 ? 2 : st === 3 ? 3 : since >= 0 ? 1 : 0;
      MGL.ps.set(id, { ev: [[since >= 0 ? t + since : t, kind, cm / 100, 0]] });
    }
  }
  for (const e of msg.ev ?? []) {
    const [id, kind, t, cm, why] = e;
    if (id === 0 && kind === 5) {
      MGL.raids.push({ t: MGL.t0 + t, kind: e[3], ids: e.slice(4) });
      continue;
    }
    let p = MGL.ps.get(id);
    if (!p) MGL.ps.set(id, (p = { ev: [[MGL.t0, 0, 0, 0]] }));
    p.ev.push([MGL.t0 + t, kind, cm / 100, why || 0]);
    if (p.ev.length > 40) p.ev.splice(0, p.ev.length - 40);
  }
}

// 방장 노래의 글자 위치(0~10) · 그 위치에 닿는 때 — 서버 game.js mugungSongPos · mugungSongAt 과 같다(segs [[g0 에서 ms, 누름 1/0]…])
function mgSongPos(c, t) {
  let p = 0;
  const segs = c.segs ?? [];
  for (let i = 0; i < segs.length; i++) {
    const a = c.g0 + segs[i][0];
    if (t <= a) break;
    const b = i + 1 < segs.length ? Math.min(t, c.g0 + segs[i + 1][0]) : t;
    p += (b - a) / (segs[i][1] ? MG.SLOW_MS : MG.FAST_MS);
  }
  return p;
}
function mgSongAt(c, pos) {
  let p = 0;
  const segs = c.segs ?? [];
  for (let i = 0; i < segs.length; i++) {
    const a = c.g0 + segs[i][0];
    const ms = segs[i][1] ? MG.SLOW_MS : MG.FAST_MS;
    const b = i + 1 < segs.length ? c.g0 + segs[i + 1][0] : Infinity;
    const q = p + (b - a) / ms;
    if (q >= pos) return a + (pos - p) * ms;
    p = q;
  }
  return Infinity;
}
// 그 노래에서 로아가 돌아보는 때(방장 노래는 아직 안 돌아봤으면 지금까지의 누름·뗌이 그대로 이어진다면)
const mgTurnOf = (c) => (c.turn != null ? c.turn : c.segs ? mgSongAt(c, 10) : Infinity);

// 그 사람이 때 T 에 어디서 무엇을 하나: { st: 'run' | 'slide' 얼음에서 미끄러짐 | 'stand' | 'out' | 'fin', d: 거리(m), at: 그렇게 된 때, why: 걸린 까닭,
//   late: 로아가 돌아봤는데 아직 누르고 있다(제자리에서 허둥지둥) }
function mgAt(id, T, L = MGL) {
  const p = L.ps.get(id);
  if (!p) return { st: 'stand', d: 0, at: 0 };
  const ev = p.ev;
  let i = ev.length - 1;
  while (i > 0 && ev[i][0] > T) i--;
  const [t, kind, d, why] = ev[i];
  if (kind === 2) return { st: 'out', d, at: t, why };
  if (kind === 3) return { st: 'fin', d, at: t };
  if (kind === 0 || t > T) return { st: 'stand', d, at: t };
  // 달리는(미끄러지는) 중: 그 노래에서 로아가 돌아본 때까지만 나아간다(돌아본 뒤 0.4초 안에 뗀 것도 돌아본 때에 멈춘 자리)
  let cap = Infinity;
  for (const c of S.mgCycles.values()) if (t >= c.g0 - 200 && t < c.end) cap = mgTurnOf(c);
  const run = Math.max(0, Math.min(T, cap) - t);
  return { st: kind === 4 ? 'slide' : 'run', d: Math.min(MG.DIST, d + (run / 1000) * MG.SPEED), at: t, late: T > cap };
}

// 폰 무궁화 3D(2026-11-03 밤 사장님 "게임화면에 지금 글자만나오는데 위에 작게 내 주변의 화면을 좀 보여줬으면좋겠어" · "죽었을때는 게임화면 볼수있게해줘"):
// 살아 있는 동안은 단추 위 작은 3D 화면에 내 캐릭터와 둘레 사람(서버가 노래마다 보낸 나와 가까운 사람 — room.js mgSendDist 'mgd' near),
// 걸리거나 닿은 뒤('계속 구경하기')나 구경하는 폰은 크게 앞선 사람들('mgw' top)을 방송 화면 카메라로 그린다.
// 남의 자리는 노래가 끝날 때만 오니, 노래 동안은 '방장이 누르고 있는 동안 달리고 빨라지면 멈춘다'고 어림해 그리고(대부분 그렇게 한다)
// 다음 판정 때 서버 자리로 바로잡는다. MGL 과 같은 꼴(사람마다 [때, 1 달림 / 0 멈춤 / 2 걸림 / 3 닿음, 거리 m, 까닭])이라 mgAt 으로 읽는다. 내 캐릭터는 내 손가락 그대로(S.mgp)
const MGP = { gameNo: 0, ps: new Map(), ids: [], song: '' };
const MG_WHY_I = { Out: 0, Last: 1, Lead: 2, Rock: 3, Push: 4 };

function mgpSnap(rows, k) {
  const gameNo = S.st?.gameNo ?? 0;
  if (MGP.gameNo !== gameNo) Object.assign(MGP, { gameNo, ps: new Map(), ids: [], song: '' });
  const now = serverNow();
  const prev = S.mgCycles.get(k - 1);
  const tTurn = prev ? Math.min(now, mgTurnOf(prev)) : now;
  const ids = [];
  for (const [id, cm, st, why] of rows ?? []) {
    if (id === S.me.id) continue;
    ids.push(id);
    let p = MGP.ps.get(id);
    if (!p) MGP.ps.set(id, (p = { ev: [[0, 0, 0, 0]] }));
    const last = p.ev[p.ev.length - 1];
    if (last[1] === 2 || last[1] === 3) continue; // 이미 걸렸거나 닿았다
    // 어림해 넣은 움직임은 돌아본 때까지 · 그 뒤는 서버 자리(걸렸으면 지금부터 뿅망치)
    p.ev = p.ev.filter((e) => e[0] <= tTurn);
    p.ev.push(st === 2 ? [now, 2, cm / 100, why] : st === 3 ? [now, 3, cm / 100, 0] : [tTurn, 0, cm / 100, 0]);
    if (p.ev.length > 30) p.ev.splice(0, p.ev.length - 30);
  }
  MGP.ids = ids;
  MGP.song = '';
}

// 노래 동안 남의 움직임 어림 — 방장 누름·뗌(segs)이 바뀔 때마다 이번 노래 몫을 다시 짠다(tick 이 0.05초마다 부른다 · 바뀐 것이 없으면 그대로)
function mgpSongSync() {
  const mg = S.st?.mg;
  if (!mg || mg.wait || mg.g0 == null || !mg.segs || !MGP.ids.length) return;
  const key = `${S.st.gameNo}:${mg.k}:${mg.g0}:${mg.segs.length}:${mg.turn ?? ''}`;
  if (MGP.song === key) return;
  MGP.song = key;
  const turn = mgTurnOf(mg);
  for (const id of MGP.ids) {
    const p = MGP.ps.get(id);
    if (!p) continue;
    p.ev = p.ev.filter((e) => e[0] < mg.g0 || e[1] >= 2);
    const last = p.ev[p.ev.length - 1];
    if (!last || last[1] >= 2) continue;
    let d = last[2];
    for (let i = 0; i < mg.segs.length; i++) {
      const a = mg.g0 + mg.segs[i][0];
      if (a >= turn) break;
      const b = Math.min(turn, i + 1 < mg.segs.length ? mg.g0 + mg.segs[i + 1][0] : turn);
      p.ev.push([a, mg.segs[i][1] ? 1 : 0, d, 0]);
      if (mg.segs[i][1]) d = Math.min(MG.DIST - 0.5, d + ((b - a) / 1000) * MG.SPEED);
    }
  }
}

// 내 캐릭터: 서버 기록(걸림 · 닿음)과 내 손가락(누르고 있으면 달림 — 로아가 돌아본 때까지)
function mgpMe(T) {
  const P = S.mgp;
  const [, how, v] = /^mg(Fin|Out|Last|Lead|Rock|Push)(\d+)$/.exec(S.me.elimReason ?? '') ?? [];
  if (how === 'Fin') return { st: 'fin', d: MG.DIST, at: (P.finAt ??= serverNow()) };
  if (how) return { st: 'out', d: Number(v) / 100, at: (P.outAt ??= serverNow()), why: MG_WHY_I[how] ?? 0 };
  if (P.on) return { st: 'run', d: mgMyD(T), at: P.from, late: T > P.turn };
  return { st: 'stand', d: P.d, at: 0 };
}
const mgpAt = (id, T) => (id === S.me.id && S.me.id > 0 ? mgpMe(T) : mgAt(id, T, MGP));
// 구경(크게 · 앞선 사람들): 걸리거나 닿은 뒤 '계속 구경하기'를 눌렀거나 참가하지 않은 폰
const mgpWatching = () => !(S.me.id > 0) || (S.me.alive === false && S.mgp.overOff);
// 그릴 사람: 나(구경 중이 아니면) + 서버가 보낸 사람 — 첫 노래 전에는 출발선 명단에서 내 둘레
function mgpCast() {
  const list = [];
  const watch = mgpWatching();
  if (!watch && S.me.id > 0) list.push([S.me.id, S.me.name]);
  let ids = MGP.gameNo === S.st?.gameNo ? MGP.ids : [];
  if (!ids.length && S.cast?.list?.length) {
    const all = S.cast.list.map(([id]) => id).filter((id) => id !== S.me.id);
    const i = Math.max(0, all.findIndex((id) => id > S.me.id));
    ids = all.slice(Math.max(0, i - 8), Math.max(0, i - 8) + (watch ? 30 : 16));
  }
  for (const id of ids) list.push([id, S.names.get(id) ?? '']);
  return list;
}

// 무궁화 노래가 지금(T — 서버 시각) 어디쯤인가: { ph: 'intro' 판 소개 · 'lead' 첫 노래 전(로아가 돌아서서 방장을 기다림) · 'green' 노래 중 · 'red' 로아가 보고 있음 · 'wait',
//   i: 지금 나온 글자(0~9 · 노래 전 -1), turnAgo: 로아가 돌아본 지 ms(노래 중이면 -1), fast: 방장이 떼고 있어 빠르게, mg }
function mgPhase(st, T) {
  const mg = st?.mg;
  if (st?.phase === 'ready') return { ph: 'intro', i: -1, turnAgo: -1, mg: null };
  if (st?.phase !== 'mugung' || !mg) return { ph: 'wait', i: -1, turnAgo: -1, mg };
  if (mg.wait || mg.g0 == null || T < mg.g0) {
    // 노래 전(방장을 기다림): 첫 노래면 로아가 돌아서 있고, 아니면 앞 노래에서 돌아본 채 보고 있다
    const prev = S.mgCycles.get(mg.k - 1);
    return { ph: mg.k === 0 ? 'lead' : 'red', i: mg.k === 0 ? -1 : 9, turnAgo: prev ? T - mgTurnOf(prev) : 9999, mg };
  }
  const turn = mgTurnOf(mg);
  if (T < turn) {
    if (mg.segs) {
      const segs = mg.segs;
      let last = segs[0];
      for (const sg of segs) if (mg.g0 + sg[0] <= T) last = sg;
      return { ph: 'green', i: Math.min(9, Math.floor(mgSongPos(mg, T))), turnAgo: -1, mg, fast: !last[1] };
    }
    let i = 0;
    while (i < 9 && T >= mg.g0 + mg.syl[i + 1]) i++;
    return { ph: 'green', i, turnAgo: -1, mg };
  }
  return { ph: 'red', i: 9, turnAgo: T - turn, mg };
}

// 로아 목소리(2026-11-03 밤 사장님 "속도 조절은 방장이 한다니까" · "디자인1로 넣어 줘" — sound.js loadMgVoice): 목소리는 스스로 빨라지지 않는다.
// 방장이 누르고 있으면 글자가 바뀔 때마다 그 한 글자(느림) · 떼고 나서 처음 바뀐 글자에서 그 글자부터 끝까지 빠르게 부른 줄(꼬리) 하나 ·
// 다시 누르면 꼬리를 끊고 다음 글자부터 다시 느림. 로아가 혼자 부르는 노래(시험 화면)나 목소리를 아직 못 받았으면 옛 가락(playSyl).
// store: 화면마다 기억할 자리(방송 화면은 노래 칸 root · 폰은 S.mgp)
function mgVoiceStep(st, P, store) {
  loadMgVoice(); // 판 소개 동안 미리 받아 둔다(한 번만)
  const mg = P.mg;
  if (P.ph !== 'green' || !mg) {
    store.voice = null; // 내던 꼬리는 끝까지(짧은 꼬리는 로아가 돌아본 뒤 0.1~0.2초 더 이어진다)
    return;
  }
  const song = `${st.gameNo}:${mg.k}`;
  if (store.voice?.song !== song) store.voice = { song, i: -1, tail: false };
  const v = store.voice;
  if (!mg.segs || !mgVoiceReady()) {
    if (v.i !== P.i) playSyl(P.i, mgSylMs(P));
    v.i = P.i;
    return;
  }
  if (P.fast) {
    // 이미 낸 글자 안에서 뗐으면 다음 글자부터(같은 글자를 두 번 내지 않게) — 그 글자를 막 낸 참(0.15초 안)이면 그 글자부터 꼬리로 바꿔 낸다
    if (!v.tail && (v.i !== P.i || (performance.now() - v.at < 150 && P.i < 9))) {
      playMgVoice('tail', P.i);
      v.tail = true;
    }
  } else if (v.tail) {
    stopMgVoice();
    v.tail = false;
  } else if (v.i !== P.i) {
    playMgVoice('slow', P.i);
    v.at = performance.now();
  }
  v.i = P.i;
}

// 지금 글자의 길이(ms — 글자 소리 길이): 방장 노래는 누르고 있으면 느리게 · 떼면 빠르게
function mgSylMs(P) {
  const mg = P.mg;
  if (!mg) return 300;
  if (mg.segs) return P.fast ? MG.FAST_MS : MG.SLOW_MS;
  return mg.syl[P.i + 1] != null ? mg.syl[P.i + 1] - mg.syl[P.i] : mg.turn - mg.g0 - mg.syl[9];
}

const RPS_NAME = { 1: '가위', 2: '바위', 3: '보' };

// 3D 게임 방인가 — 2D 게임과 별개(2026-10-17 사장님 "2D 는 2D 대로, 3D 는 3D 대로")
const is3dRoom = () => S.st?.mode === '3d';
// 판 정보(이름·설명·분위기·결과 문구): 2D 는 맵, 3D 는 스테이지
const stageInfo = (round) => (is3dRoom() ? stage3dFor(round) : themeFor(round));
const stageById = (id) => stage3dById[id] ?? themeById[id] ?? THEMES[0];
// 3D 방 숫자 세 개 미리 고르기(2026-10-18 사장님 "숫자 세 개를 미리 고르고 시작하는 걸로 — 스테이지는 자동으로 전환되게"):
// 서버가 단계마다 범위(st.ranges)를 보내면 미리 고른 게임 — 1~3단계는 고르는 판 없이 판 소개 → 곧바로 레이스
const preRound = (st, round) => !!st?.ranges && round >= 1 && round <= st.ranges.length;
const SHORT3D = { mole: '두더지굴', rope: '동아줄', boat: '구명보트' }; // 세 칸에 들어갈 짧은 이름
const stageShort = (round) => SHORT3D[stageInfo(round).id] ?? stageInfo(round).title;
// 돌 굴리기에서 떨어진 장애물('rock3' → '3. 가시 덤불') · 폰 탈락 화면 윗줄(돌 굴리기면 장애물, 아니면 몇 단계)
const rockStop = (reason) => {
  const k = Number(/^rock(\d)$/.exec(reason ?? '')?.[1]);
  return k ? `${k}. ${ROCK.stops[k - 1]}` : '';
};
// 구슬 레이스 당첨 등수 글('1, 7, 15' · '3 7' · '1·2') → 숫자들(1 이상 정수 · 겹치면 하나 · 작은 수부터) — 서버가 참가자 수에 맞춰 한 번 더 다듬는다
const parseRanks = (text) => [...new Set((String(text ?? '').match(/\d+/g) ?? []).map(Number).filter((k) => k >= 1 && k <= 99999))].sort((a, b) => a - b).slice(0, 30);
const rankList = (rs) => (rs ?? []).map((r) => fmt(r)).join('·');
// 구슬 레이스에서 떨어진 구간('marble3' → '3. 로봇청소기와 고양이' — 옛 판) · 결승선에 들어온 등수('marbleL7' → '결승 7등')
const marbleStop = (reason) => {
  const k = Number(/^marble(\d)$/.exec(reason ?? '')?.[1]);
  if (k) return `${k}. ${MARBLE.stops[k - 1]}`;
  const r = Number(/^marbleL(\d+)$/.exec(reason ?? '')?.[1]);
  return r ? `결승 ${r}등` : '';
};
const outStage = (round) =>
  S.last?.kind === 'rock'
    ? `돌 굴리기${rockStop(S.me.elimReason) ? ` · ${rockStop(S.me.elimReason)}` : ''}`
    : S.last?.kind === 'marble'
      ? `구슬 레이스${marbleStop(S.me.elimReason) ? ` · ${marbleStop(S.me.elimReason)}` : ''}`
      : round
        ? `${round}단계 ${stageShort(round)}`
        : '';
// 3D 레이스가 끝나기까지(결과가 온 뒤): 곧바로 출발 + 달리기 15초 + 결과 장면 약 20초(2026-10-17 사장님 "결과 이펙트를
// 20초 정도로 길게") — 심술쟁이 저격·수호천사 부활이 있으면 더 길다. 구명보트 판은 섬에 내리자마자 로아에게 달려 약 50초.
// 우승 장면(로아에게 달리기)은 약 30초. 결승 가위바위보는 짧다.
// 방장 화면은 무대가 결과 도장을 찍을 때 명단을 연다 — 이 시간은 무대가 멈췄을 때(창이 가려졌을 때)의 대비다.
const RACE_MS = { number: 80000, race: 95000, rps: 5200, final: 45000, rock: 130000, marble: 130000, mugung: 16000, worm: 9000 }; // race: 로아에게 달리기가 붙은 구명보트 판 · rock: 돌 굴리기(약 75초) · marble: 구슬 레이스(약 80초) · mugung: 무궁화 결과 장면(약 9초)
// 무궁화 꽃이 피었습니다(3D 방 — 2026-11-03 · 서버 game.js MUGUNG 과 같다): 출발선 → 로아 100m · 누르고 있으면 1초에 5m · 노래 열 글자.
// 방송 화면은 서버 시각보다 VIEW_MS 늦게 그린다 — 움직임이 0.2초마다 모여 오니, 멈춘 사람이 앞으로 미끄러졌다 되돌아가지 않게
const MG = { DIST: 200, SPEED: 10, GRACE_MS: 800, LEAD_GRACE_MS: 400, SYL: ['무', '궁', '화', '꽃', '이', '피', '었', '습', '니', '다'], VIEW_MS: 350, SLOW_MS: 600, FAST_MS: 90, ICE: [80, 140] };
const racing = () => is3dRoom() && S.raceUntil > Date.now();
// 3D 방: 결과 장면이 끝나 명단이 나오면 이만큼 뒤 저절로 다음으로(2026-10-17 밤 사장님 "각 스테이지가 끝나면 다음 스테이지 시작
// 버튼을 누르지 않더라도 다음 스테이지로 넘어가게" · "우승자 발표 버튼을 누르지 않고 우승 화면까지") — 버튼을 누르면 바로 넘어간다.
const AUTO_NEXT_MS = 6000;

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
const q = (sel) => $app.querySelector(sel);

// 도트 그림을 <img> 로 쓸 수 있게 키워서 주소로 바꾼다
const urlCache = new Map();
function pixelURL(key, make, scale = 4) {
  if (!urlCache.has(key)) {
    const c = make();
    const v = document.createElement('canvas');
    v.width = c.width * scale;
    v.height = c.height * scale;
    const g = v.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(c, 0, 0, v.width, v.height);
    urlCache.set(key, v.toDataURL());
  }
  return urlCache.get(key);
}
const charURL = (id, pose = 'idle') => pixelURL(`c${id}|${pose}|${JSON.stringify(lookSpecFor(id))}`, () => charSprite(lookFor(id), pose), 3);
// 내 선택은 기기에 기억하고, 방의 다른 사람 것은 서버에서 받는다.
const validSpec = (v) => !!v && Object.entries(LOOK_OPTIONS).every(([k, opts]) => Number.isInteger(v[k] ?? 0) && (v[k] ?? 0) >= 0 && (v[k] ?? 0) < opts.length);
let myLook;
try { myLook = JSON.parse(store.get(KEY.look)); } catch {}
if (!validSpec(myLook)) myLook = lookSpecFor(Math.floor(Math.random() * 1000000) + 1);
myLook = Object.fromEntries(Object.keys(LOOK_OPTIONS).map((k) => [k, myLook[k] ?? 0]));
const LOOK_LABELS = { hair: '머리색', style: '머리 모양', skin: '피부', outfit: '옷', glasses: '안경', hat: '모자', held: '들 것', boots: '신발' };
let lookSheet = null;
function refreshAvatar(id, spec) {
  const sources = new Map();
  const prefix = `c${id}|`;
  for (const [key, src] of urlCache) if (key.startsWith(prefix)) {
    sources.set(src, key.slice(prefix.length).split('|')[0]);
    urlCache.delete(key);
  }
  if (!setLook(id, spec)) return;
  for (const img of document.querySelectorAll('img[src]')) {
    const pose = sources.get(img.src);
    if (pose) img.src = charURL(id, pose);
  }
  stage.chars?.get(id) && (stage.chars.get(id).look = lookFor(id));
  stage3d?.refreshLook?.(id);
}
function lookSheetHtml() {
  return `<div class="look-backdrop" data-look-backdrop><section class="look-sheet" role="dialog" aria-modal="true" aria-labelledby="look-title">
    <div class="sheet-handle" aria-hidden="true"></div>
    <header><h2 id="look-title">내 캐릭터 꾸미기</h2><button type="button" class="look-close" data-look-close aria-label="닫기">✕</button></header>
    <div class="look-scroll"><div class="look-preview"><img alt="꾸미는 캐릭터 미리보기" data-look-preview /></div>
    ${Object.entries(LOOK_OPTIONS).map(([key, opts]) => `<fieldset class="look-row"><legend>${LOOK_LABELS[key]}</legend><div class="look-chips">${opts.map((label, i) => `<button type="button" data-look-key="${key}" data-look-index="${i}" aria-label="${LOOK_LABELS[key]} ${label}" aria-pressed="false">${LOOK_COLORS[key] ? `<i style="background:${LOOK_COLORS[key][i]}"></i>` : ''}${label}</button>`).join('')}</div></fieldset>`).join('')}</div>
    <footer><button type="button" data-look-random>무작위</button><button type="button" class="look-done" data-look-done>완료</button></footer>
  </section></div>`;
}
function openLookSheet() {
  if (S.st?.features?.looks === false || lookSheet || (S.me.id && S.st?.phase !== 'lobby')) return;
  const draft = { ...(S.me.id ? lookSpecFor(S.me.id) : myLook) };
  const wrap = document.createElement('div');
  wrap.innerHTML = lookSheetHtml();
  lookSheet = wrap.firstElementChild;
  document.body.append(lookSheet);
  const trigger = document.activeElement;
  const preview = lookSheet.querySelector('[data-look-preview]');
  const redraw = () => {
    preview.src = pixelURL(`look-preview|${JSON.stringify(draft)}`, () => charSprite(lookFromSpec(draft), 'idle'), 4);
    for (const b of lookSheet.querySelectorAll('[data-look-key]')) b.setAttribute('aria-pressed', String(draft[b.dataset.lookKey] === Number(b.dataset.lookIndex)));
  };
  const close = () => { lookSheet.remove(); lookSheet = null; document.removeEventListener('keydown', keys); trigger?.focus?.(); };
  const keys = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') {
      const buttons = [...lookSheet.querySelectorAll('button')];
      if (e.shiftKey && document.activeElement === buttons[0]) { e.preventDefault(); buttons.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === buttons.at(-1)) { e.preventDefault(); buttons[0].focus(); }
    }
  };
  document.addEventListener('keydown', keys);
  lookSheet.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.lookKey) { draft[b.dataset.lookKey] = Number(b.dataset.lookIndex); redraw(); }
    else if (b?.hasAttribute('data-look-random')) { for (const [k, opts] of Object.entries(LOOK_OPTIONS)) draft[k] = Math.floor(Math.random() * opts.length); redraw(); }
    else if (b?.hasAttribute('data-look-done')) {
      myLook = { ...draft }; store.set(KEY.look, JSON.stringify(myLook));
      if (S.me.id) { refreshAvatar(S.me.id, myLook); send({ t: 'look', look: myLook }); }
      close();
    } else if (b?.hasAttribute('data-look-close')) close();
  });
  lookSheet.addEventListener('click', (e) => { if (e.target === lookSheet) close(); });
  redraw(); lookSheet.querySelector('[data-look-close]').focus();
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-look-open]')) openLookSheet(); });
const rpsURL = (n) => pixelURL(`r${n}`, () => rpsIcon[n](), 4);

// ── 시간 ─────────────────────────────────────────────
// 서버가 찍어 보낸 시각과 받은 시각의 차이 중 가장 큰 값이 실제 시차에 가장 가깝다(지연이 가장 짧았던 표본).
function serverNow() {
  return Date.now() + (S.offsets.length ? Math.max(...S.offsets) : 0);
}

function remaining() {
  return S.st ? Math.max(0, S.st.deadline - serverNow()) : 0;
}

// ── 연결 ─────────────────────────────────────────────
let ws = null;
let retry = 0;
let retryTimer = null;
let pingTimer = null;

function connect() {
  clearTimeout(retryTimer);
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws/${CODE}`);
  S.conn = 'connecting';
  ws.onopen = () => {
    retry = 0;
    S.conn = 'open';
    S.fresh = { me: false, st: false }; // 이번 연결에서 내 정보·방 상황을 받았나(다시 들어가기 판단은 둘 다 받은 뒤)
    S.everOpen = true;
    S.offsets = [];
    // 방장 화면도 참가자 열쇠를 같이 보낸다 — 방장도 게임에 참가할 수 있다
    const hello = { t: 'hello', token: store.get(KEY.tok(CODE)) || undefined, vid: voteId() };
    if (MODE === 'host') {
      hello.host = store.get(KEY.host(CODE)) || undefined;
      hello.screen = true; // 큰 화면: 3D 방이면 참가자 전원 이름을 받는다
      hello.big = true; // 방송 화면: 참가자 채팅을 받는다
      hello.hidden = document.hidden; // 탭을 내려 둔 채 붙었으면(장면이 멈춘다) 서버가 참가자 폰을 보고 넘긴다
    } else if (canWebGL()) hello.screen = true; // 3D 를 켤 수 있는 참가자 폰: 3D 방이면 내 캐릭터를 따라가며 같은 장면을 그리니 명단도 받는다
    ws.send(JSON.stringify(hello));
    clearInterval(pingTimer);
    pingTimer = setInterval(() => ws?.readyState === 1 && ws.send('ping'), 25000);
    schedule();
  };
  ws.onmessage = (ev) => {
    if (ev.data === 'pong') return;
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    onMessage(msg);
  };
  ws.onclose = (ev) => {
    clearInterval(pingTimer);
    if (ev.code === 4010 || S.closed) {
      closeDown();
      return;
    }
    if (ev.code === 4004 || S.noroom) {
      S.noroom = true;
      schedule();
      return;
    }
    // (2026-12-09 폰 검토) 강당 안에 있다가 연결이 끊겼다: 다시 붙었을 때 서버가 나를 모르면(서버가 다시 켜졌다 · 오래 끊겨 자리가 정리됐다)
    // 같은 이름으로 곧바로 다시 들어간다 — 예전에는 이름을 넣어야만 들어가는 화면으로 떨어졌다. 직접 나간 것(✕)·내보내진 것은 끊김이 아니라 해당 없다.
    if (MODE === 'play' && S.me.id > 0 && S.st?.phase === 'lobby') S.rejoin = { name: S.me.guest ? '' : (S.me.name ?? '') };
    S.fresh = null;
    S.conn = 'closed';
    S.sending = false;
    schedule();
    const wait = Math.min(5000, 400 * 2 ** retry++) + Math.random() * 600;
    retryTimer = setTimeout(connect, wait);
  };
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && MODE !== 'landing' && !S.noroom && !S.closed && ws?.readyState === WebSocket.CLOSED) {
    connect();
  }
  // 방장 화면: 탭을 내리면 3D 장면이 멈춰 다음으로 못 넘긴다 — 서버에 알려 참가자 폰이 장면을 다 보면 곧바로 넘기게
  if (MODE === 'host' && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'vis', hidden: document.hidden }));
});

// 창을 닫거나 다른 쪽으로 넘어갈 때(대기실에서 참가한 사람만): 서버에 '곧 나가요' — 서버는 잠깐 기다렸다가(새로 고침이면 곧 다시 붙는다)
// 그대로면 무대에서 뺀다(2026-11-03 밤 로아 "이거 나가기해도 캐릭터가 안사라져요 !!"). 화면이 꺼지거나 앱을 바꾸는 것(visibilitychange)으로는 보내지 않는다
addEventListener('pagehide', () => {
  if (S.me.id && S.st?.phase === 'lobby' && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'bye' }));
});

function send(obj) {
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
    return true;
  }
  S.sending = false;
  toast('연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
  return false;
}

function onMessage(msg) {
  // 투표(vote.js): 내 표 알림은 거기서 끝 · 상황(state)은 투표 몫만 챙기고 아래로 이어 간다
  if (voteOnMessage(msg)) return schedule();
  if (MODE === 'host' && hostLockOnMessage(msg)) return schedule();
  if (msg.t === 'state') {
    S.offsets.push(msg.now - Date.now());
    if (S.offsets.length > 40) S.offsets.shift();
    const prev = S.st;
    if (lookSheet && msg.phase !== 'lobby') lookSheet.querySelector('[data-look-close]')?.click();
    if (prev && (prev.gameNo !== msg.gameNo || (prev.phase === 'lobby' && msg.phase !== 'lobby'))) S.plaza.clear();
    if (prev && prev.gameNo !== msg.gameNo) {
      S.crowd = new Map();
      S.winners = [];
      S.wormSnap = [];
    }
    if (S.mgp.gameNo !== msg.gameNo) {
      S.mgp = { gameNo: msg.gameNo, held: false, on: false, d: 0, from: 0, turn: 0, syl: '', turned: -1, overOff: false };
      S.mgCycles = new Map();
      // 지난 게임 자리는 비운다(새로 붙은 방송 화면은 첫 알림보다 자리가 먼저 온다 — 게임을 모를 때 받은 자리는 그대로)
      if (MGL.gameNo && MGL.gameNo !== msg.gameNo) Object.assign(MGL, { t0: 0, ps: new Map(), raids: [] });
      MGL.gameNo = msg.gameNo;
    }
    // 노래마다 시작 · 로아가 돌아보는 때(방장 노래는 누름·뗌 segs — 돌아보면 turn) — 방송 화면이 달리던 사람을 돌아본 때에 멈춘다
    if (msg.mg && !msg.mg.wait && msg.mg.g0 != null) S.mgCycles.set(msg.mg.k, { g0: msg.mg.g0, segs: msg.mg.segs, turn: msg.mg.turn ?? null, end: msg.mg.end ?? Infinity });
    if (msg.mg?.turn != null && S.mgp.on) S.mgp.turn = msg.mg.turn;
    if (msg.last) {
      S.last = msg.last;
      // 판 결과를 단계마다 기억한다 — 폰의 어두운 탈락 화면이 내가 떨어진 판의 겹친 사람을 찾게(다음 단계 결과가 와도)
      if (S.lastBy?.gameNo !== msg.gameNo) S.lastBy = { gameNo: msg.gameNo };
      S.lastBy[msg.last.round] = msg.last;
    }
    if (msg.winners) S.winners = msg.winners;
    if (msg.full && msg.crowd) S.crowd = new Map(msg.crowd);
    if (msg.recent) for (const [id, name] of msg.recent) S.crowd.set(id, name);
    if (msg.phase === 'round' || msg.phase === 'pick3') {
      const newRound = prev?.round !== msg.round || prev?.gameNo !== msg.gameNo || prev?.phase !== msg.phase;
      if (newRound) {
        S.typed = '';
        S.sending = false;
        S.subs = new Set();
        pick3Reset();
        if (msg.phase === 'pick3') S.pk3 = { vals: msg.ranges?.map(() => '') ?? ['', '', ''], at: 0 };
        if (prev) {
          play('go');
          S.goAt = Date.now();
        }
      }
      if (msg.full) S.subs = new Set(msg.subs ?? []);
      for (const id of msg.subsNew ?? []) S.subs.add(id);
    } else {
      S.subs = new Set();
      if (S.pk3edit || S.pk3timer) pick3Reset();
    }
    // 게임이 막 시작됐다(대기실 → 게임): 관리자 큰 화면에 게임 제목 연출(motion-fx.js — 장식이라 실패해도 그대로 간다)
    if (prev?.phase === 'lobby' && msg.phase !== 'lobby' && MODE === 'host' && !hostRemote()) gameTitleFx(msg);
    if (MODE === 'host' && !hostRemote()) gameMomentFx(prev, msg);
    // 판 카운트다운에 들어설 때: 패자부활전이 열리면 되살아나는 소리, 아니면 시작 소리
    if (msg.phase === 'ready' && prev && prev.phase !== 'ready') play(msg.rep > (prev.rep ?? 0) ? 'revive' : 'start');
    // 새 결과: 숫자 판은 무대가 칸을 하나씩 여는 동안 음악을 멈춘다(드럼롤). 가위바위보는 얼음이 깨질 때 아쉬운 소리.
    if (msg.phase === 'reveal' && msg.lastRound && msg.lastRound !== prev?.lastRound) {
      S.reviewMusic = false;
      S.raceMusic = false;
      const kind = (msg.last ?? S.last)?.kind;
      if (msg.mode === '3d') {
        // 3D 방: 방송 화면에서 레이스가 끝날 때까지 방장 화면의 생존자 명단·다음 버튼을 숨긴다(폰에는 결과가 아예 없다)
        S.hideList = false;
        const wait = RACE_MS[kind === 'rps' || kind === 'rock' || kind === 'marble' || kind === 'mugung' || kind === 'worm' ? kind : (msg.last ?? S.last)?.race ? 'race' : 'number'];
        S.raceUntil = Date.now() + wait;
        clearTimeout(S.raceTimer);
        S.raceTimer = setTimeout(() => {
          S.raceUntil = 0;
          schedule();
        }, wait);
      } else if (S.me.id && S.me.elimRound === msg.lastRound && kind === 'rps') setTimeout(() => play('out'), 1700);
    }
    if (msg.mode === '3d' && msg.phase === 'done' && prev && prev.phase !== 'done') {
      S.raceMusic = false;
      S.raceUntil = Date.now() + RACE_MS.final;
      clearTimeout(S.raceTimer);
      S.raceTimer = setTimeout(() => {
        S.raceUntil = 0;
        schedule();
      }, RACE_MS.final);
    }
    if (msg.mode && msg.mode !== prev?.mode) document.title = `${BRAND.EVENT} · ${CODE}`;
    // (2026-12-05 사장님 "숨기는 기능 — 열었다 닫았다") 모두의 화면에 즉시 적용.
    if (MODE === 'host' && S.isHost && prev?.phase === 'lobby' && msg.phase === 'lobby') queueJoinToast(prev.recent, msg.recent);
    if (MODE === 'play' && prev?.phase === 'lobby' && msg.phase === 'lobby') {
      const known = new Set((prev.recent || []).map(([id]) => id));
      // 잇달아 들어오면 한 줄로 묶는다('○○님 외 3명이 들어왔어요') — 한꺼번에 입장할 때 댓글 여섯 줄이 전부 입장 알림으로 찼다
      for (const [id, name] of msg.recent || []) {
        if (known.has(id) || id === S.me.id) continue;
        const last = S.chat.at(-1);
        if (last?.joined && Date.now() - last.at < 4000) {
          last.n = (last.n ?? 1) + 1; last.id = id; last.name = name; last.text = `님 외 ${last.n - 1}명이 들어왔어요`;
        } else S.chat.push({ id, name, text: '님이 들어왔어요', joined: true, n: 1, at: Date.now() });
      }
    }
    if (prev && JSON.stringify(prev.features) !== JSON.stringify(msg.features)) curKey = null;
    if (msg.features?.games !== false && stage3d && !stage3d.failed) stage3d.wantGameFont?.(); // 게임을 켰다: 게임용 도트 글꼴을 미리
    if (msg.features?.games === true && MODE === 'host' && !hostRemote()) motionPreload(); // 게임을 켠 큰 화면: 제목 연출 파일을 미리 받아 둔다
    if (msg.features?.plaza === false && prev?.features?.plaza !== false) { S.plaza.clear(); stage3d?.clearPlaza?.(); }
    S.st = msg;
    if (S.fresh) S.fresh.st = true;
    maybeRejoin();
    maybeGuestJoin();
    setIntensity(musicLevel(msg));
    setTrack(trackFor(msg));
  } else if (msg.t === 'looks') {
    for (const [id, spec] of msg.list ?? []) if (validSpec(spec)) refreshAvatar(id, spec);
  } else if (msg.t === 'questions') {
    // 관리자 화면만 받는다: 참가자 질문 모음
    S.questions = Array.isArray(msg.list) ? msg.list : [];
    updateQuestions();
  } else if (msg.t === 'banner') {
    applyBanner(cleanBanner(msg.banner));
  } else if (msg.t === 'cast') {
    // 3D 큰 화면: 무대의 모든 캐릭터에 붙일 이름(판 장면보다 먼저 온다)
    if (S.cast?.gameNo !== msg.gameNo) S.names = new Map();
    if (msg.list) {
      S.cast = msg;
      for (const [id, name] of msg.list) S.names.set(id, name);
    }
    for (const [id, name] of msg.add ?? []) S.names.set(id, name);
    // 대기실에서 방장이 뺀 봇(무대에서 펑 사라진다)
    if (msg.del?.length) {
      const del = new Set(msg.del);
      for (const id of del) { S.names.delete(id); S.plaza.delete(id); clearLook(id); }
      if (S.cast?.list) S.cast.list = S.cast.list.filter(([id]) => !del.has(id));
    }
    if (!msg.list && S.cast?.gameNo !== msg.gameNo) S.cast = { gameNo: msg.gameNo, phase: msg.phase, round: msg.round, list: [] };
  } else if (msg.t === 'plaza') {
    if (S.st?.features?.plaza === false || (S.st?.phase && S.st.phase !== 'lobby')) return;
    for (const [id, u, v, r, s] of msg.list ?? []) {
      // 내 캐릭터는 로컬 이동을 우선해 조이스틱이 끊기지 않게 한다. (s = 1: 객석에 앉았다)
      if (id !== S.me.id || !plazaInput.active) S.plaza.set(id, [u, v, r, s ? 1 : 0]);
      if (stage3d && !stage3d.failed && (id !== S.me.id || !plazaInput.active)) stage3d.plazaPosition(id, u, v, r, false, s === 1);
    }
    for (const [id, k] of msg.emo ?? []) stage3d?.plazaEmote?.(id, k);
    return;
  } else if (msg.t === 'chat') {
    // 채팅(참가자가 폰에서 보낸 것 — 서버가 욕을 가리고 모아 보낸다. 새로 붙으면 최근 줄을 한꺼번에) — 방송 화면은 모은 줄 전부,
    // 폰은 최근 몇 줄(2026-11-02 사장님 "채팅하면 각자 플레이어의 핸드폰에 표시되도록")
    const now = Date.now();
    if (msg.full) S.chat = [];
    for (const [id, name, text, kind] of msg.list ?? []) S.chat.push({ id, name, text, ask: kind === 'q', at: msg.full ? now - (MODE === 'host' ? CHAT_SHOW_MS : PCHAT_SHOW_MS) / 2 : now });
    if (S.chat.length > 40) S.chat.splice(0, S.chat.length - 40);
    // 말한 사람 캐릭터 머리 위에도 말풍선(새로 온 줄만 — 처음 붙을 때 받는 지난 줄은 아니다 · 채팅을 끄면 말풍선도 안 뜬다) ·
    // 폰에는 다른 사람 말풍선을 띄우지 않는다(2026-12-09 폰 검토): 여러 명이 말하면 말풍선 더미가 무대 화면을 덮었고, 같은 글이 아래 댓글에도 나온다.
    // 폰의 말풍선은 내 말(보내자마자 chatok 으로)과 관리자 공지(아래 mcSay)만.
    if (!msg.full && MODE === 'host' && chatOn() && stage3d && !stage3d.failed) {
      for (const [id, , text] of msg.list ?? []) stage3d.chatBubble(id, text);
    }
    // 관리자 공지: 강당 무대의 관리자 캐릭터가 말한다(채팅을 꺼도)
    if (!msg.full && stage3d && !stage3d.failed) for (const [id, , text] of msg.list ?? []) if (id === -1) stage3d.mcSay?.(text);
  } else if (msg.t === 'wg') {
    S.wormSnap = msg.snap;
    wormHostUpdate();
    return;
  } else if (msg.t === 'wd') {
    S.me.wormDepth = msg.d;
    S.me.wormRank = msg.rank;
    wormInflight = 0;
    wormPhoneUpdate();
    return;
  } else if (msg.t === 'mg') {
    // 방송 화면: 무궁화 모두의 자리(snap)·움직임(ev) — 3D 무대가 읽는다(그리기는 기다릴 것 없이 무대가 매 장면)
    mgFeed(msg);
    return;
  } else if (msg.t === 'mgd') {
    // 폰: 노래가 끝날 때 서버가 잰 내 거리(미리 그린 막대를 바로잡는다) · 둘레 사람 자리(작은 3D 화면)
    const P = S.mgp;
    P.d = msg.d / 100;
    if (P.on) P.from = Math.max(serverNow(), S.st?.mg?.g0 ?? 0);
    mgpSnap(msg.near, msg.k);
    schedule();
    return;
  } else if (msg.t === 'mgw') {
    // 걸리거나 닿은 폰 · 구경하는 폰: 앞선 사람 자리(3D 구경 화면)
    mgpSnap(msg.top, msg.k);
    schedule();
    return;
  } else if (msg.t === 'chatok') {
    toast(msg.q ? '질문을 보냈어요! 관리자가 모아서 봐요' : '보냈어요! 모두의 화면에 떠요');
    // 폰(내 캐릭터 따라가기): 내가 보낸 말을 내 캐릭터 머리 위에도 — 서버가 욕을 가린 글 그대로(다른 사람 채팅은 폰에 오지 않는다)
    if (msg.text && stage3d && !stage3d.failed) stage3d.chatBubble(stage3d.meId, msg.text);
  } else if (msg.t === 'kicked') {
    // 방장이 대기실에서 내보냈다(2026-11-03 밤): 이번 게임에는 이 폰으로 다시 참가하지 않는다 — 새 게임이 열리면(게임 번호가 바뀌면) 다시
    store.set(KEY.kick(CODE), String(msg.gameNo));
    toast('관리자가 대기실에서 내보냈어요', true);
  } else if (msg.t === 'me') {
    if (msg.token) store.set(KEY.tok(CODE), msg.token);
    else if (!msg.id) store.del(KEY.tok(CODE)); // 참가자가 아니다(내보내기 · 참가 취소 · 새 게임) — 남은 열쇠는 버린다
    if (typeof msg.host === 'boolean') S.isHost = msg.host;
    const named = S.namePending != null && !!msg.id && !msg.guest && (msg.name === S.namePending || msg.name !== S.nameBefore);
    S.me = msg;
    S.meKnown = true;
    if (msg.id && !msg.guest && msg.name) store.set(KEY.name, msg.name); // 다음에 QR 을 찍으면 이 이름으로(겹쳐서 거절된 이름은 남기지 않는다)
    if (named) {
      // 이름 시트: 서버가 받아 준 뒤에야 닫는다
      S.namePending = null; S.nameErr = ''; S.nameSheet = false; setGuestLater();
      q('[data-ref=guestName]')?.blur();
      toast(`이제 '${msg.name}'(으)로 보여요`);
    }
    if (S.fresh) S.fresh.me = true;
    maybeRejoin();
    maybeGuestJoin();
    if (S.st?.kind === 'worm') wormPhoneUpdate();
    S.sending = false;
    if (S.pk3sent && msg.picks) {
      S.pk3sent = false;
      S.pk3edit = false;
    }
    if (msg.auto && S.autoNote !== S.st?.gameNo && (S.st?.round ?? 0) <= 1) {
      S.autoNote = S.st?.gameNo;
      toast('시간이 다 돼서 숫자 세 개를 무작위로 넣었어요');
    }
    // 무궁화 중에 다시 붙었다: 서버가 잰 거리 · 서버는 누르고 있다고 보는데 손을 뗐으면 뗌을 보낸다
    if (msg.mgd != null && !S.mgp.on) S.mgp.d = msg.mgd / 100;
    if (msg.mgRun && !S.mgp.held) send({ t: 'run', on: 0 });
    if (msg.mgRun && S.mgp.held && !S.mgp.on) Object.assign(S.mgp, { on: true, from: serverNow(), turn: S.st?.mg?.turn ?? 0 });
    // 걸렸거나 닿았다: 손을 떼도 보낼 것이 없다
    if (msg.alive === false) S.mgp.on = false;
  } else if (msg.t === 'closed') {
    return closeDown();
  } else if (msg.t === 'err') {
    if (msg.code === 'noroom') S.noroom = true;
    if (msg.code === 'chatslow') S.chatUntil = Date.now() + (Number(msg.msg.match(/\d+/)?.[0]) || 1) * 1000;
    if (msg.code === 'dupname') q('[data-ref=name]')?.select(); // 같은 닉네임: 바로 고쳐 쓰게
    S.sending = false;
    if (S.namePending != null && ['dupname', 'badname', 'empty'].includes(msg.code)) {
      // 이름 시트에서 보낸 이름이 거절됐다: 시트를 닫지 않고 칸 아래에 이유를 적고 바로 고쳐 쓰게(예전에는 시트가 닫혀 ⋯ 더보기로 다시 들어가야 했다)
      S.namePending = null; S.nameErr = msg.msg; S.nameSheet = true;
      updateGuestSheet();
      const input = q('[data-ref=guestName]'); input?.focus(); input?.select();
    } else toast(msg.msg, true);
  }
  schedule();
}

// ── 그리기 ───────────────────────────────────────────
let curKey = null;
let curView = null;
let pending = false;

// 이미 와 있는 메시지(me·state)를 다 받은 뒤 한 번에 그린다. 그리기 프레임(requestAnimationFrame)에 맡기면
// 화면이 가려지거나 절전 중일 때 새 판 화면이 늦게 바뀌어, 누른 버튼이 옛 화면에 떨어진다.
function schedule() {
  if (pending) return;
  pending = true;
  setTimeout(() => {
    pending = false;
    render();
  }, 0);
}

// 화면 열쇠(key)가 바뀔 때만 통째로 다시 만들고, 그 밖에는 숫자만 고친다 — 누르던 버튼이 사라지지 않게.
function render() {
  const view = pickView();
  if (view.key !== curKey) {
    curKey = view.key;
    curView = view;
    $app.innerHTML = view.html();
    view.mount?.();
  }
  updateCommon();
  curView.update?.();
  syncStage();
  updateVote();
  if (MODE === 'host') { updateHostLock(); updateQuestions(); } // 질문 수 표시는 화면이 새로 그려져도 맞게
  renderToast();
}

// 방장이 게임을 완전히 끝냈다(방이 닫혔다): 다시 잇지 않고, 음악·3D 무대를 멈추고, 끝난 화면으로
function closeDown() {
  S.closed = true;
  clearTimeout(retryTimer);
  clearInterval(pingTimer);
  setTrack(null);
  if (stage3d && !stage3d.failed) stage3d.stop();
  stage.onSound = null;
  updateVote();
  schedule();
}

function pickView() {
  if (MODE === 'landing') return landingView();
  if (S.closed) return closedView();
  if (S.noroom) return noRoomView();
  if (!S.st) return loadingView();
  return MODE === 'host' ? (hostRemote() ? hostRemoteView() : hostView()) : playView();
}

let lastProjectorJoined = null;
function updateCommon() {
  setRef('soundBtn', soundLabel());
  setRef('speedBtn', speedLabel());
  setRef('chatBtn', chatLabel());
  const st = S.st;
  if (!st) return;
  setRef('online', fmt(st.online));
  setRef('joined', fmt(st.joined));
  if (isProjector() && lastProjectorJoined !== null && st.joined > lastProjectorJoined) {
    for (const count of $app.querySelectorAll('.count-big, .qr-level-count')) {
      count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump');
    }
  }
  if (isProjector()) lastProjectorJoined = st.joined;
  updateProjectorControls();
  updateQrLevelButtons();
  setRef('remoteVotes', st.vote?.status === 'off' ? '—' : fmt(st.vote?.total ?? 0));
  const remoteVote = q('[data-ref=remoteVote]');
  if (remoteVote) {
    const v = st.vote ?? { status: 'off', items: [], total: 0 };
    const ready = v.items?.length >= 2;
    // 결과를 공개하지 않는 투표(publish 꺼짐)는 마감 뒤 큰 단추가 '득표 보기(나만)'
    const priv = v.status === 'closed' && !v.publish;
    remoteVote.textContent = v.status === 'open' ? '투표 마감' : priv ? '📊 득표 보기 (나만)' : v.status === 'closed' ? '🏆 결과 공개' : v.status === 'shown' ? '결과 닫기' : ready ? '투표 시작' : '🗳 투표 준비';
    remoteVote.dataset.vact = v.status === 'open' ? 'closeVote' : priv ? 'tally' : v.status === 'closed' ? 'show' : v.status === 'shown' ? 'hide' : ready ? 'openReady' : 'setup';
    const status = { off: ready ? `후보 ${v.items.length}개 준비됨 · 결과는 ${v.publish ? '모든 화면에 공개' : '관리자만 보기'}` : '후보를 넣어 주세요', open: `투표 중 · ${fmt(v.total)}표`, closed: `마감 · ${fmt(v.total)}표 · ${v.publish ? '아직 공개 전' : '결과는 관리자만'}`, shown: `결과 공개 · ${fmt(v.total)}표` };
    q('[data-ref=remoteTally]')?.classList.toggle('hidden', !(v.total > 0 && (v.status === 'open' || (v.status === 'closed' && v.publish))));
    q('[data-ref=remoteDone]')?.classList.toggle('hidden', !(priv && !v.revealed && v.total > 0));
    q('[data-ref=remoteSetup]')?.classList.toggle('hidden', v.status === 'off');
    q('[data-ref=remoteAgain]')?.classList.toggle('hidden', !(ready && (v.status === 'closed' || v.status === 'shown')));
    setRef('remoteVoteStatus', status[v.status] ?? '');
    q('[data-ref=remoteEdit]')?.classList.toggle('hidden', !(v.status === 'off' && ready));
    q('[data-ref=remoteResults]')?.classList.toggle('hidden', v.status !== 'shown');
  }
  for (const el of $app.querySelectorAll('[data-ref=programJoin], [data-ref=programPhone], [data-ref=programHost]')) {
    const html = programBanner(st);
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
  }
  for (const el of $app.querySelectorAll('[data-ref=programProgress]')) {
    const html = programProgress(st);
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
  }
  for (const b of $app.querySelectorAll('[data-step-delta]')) b.disabled = !S.isHost || st.program.idx + Number(b.dataset.stepDelta) < 0 || st.program.idx + Number(b.dataset.stepDelta) >= st.program.steps.length;
  for (const [selector, on] of [['.program-host,.program-strip,.program-phone,.program-join', st.features?.program], ['[data-look-open]', st.features?.looks]]) {
    for (const el of $app.querySelectorAll(selector)) el.classList.toggle('feature-hidden', on === false);
  }
  for (const b of document.querySelectorAll('.features-sheet [data-feature]')) b.setAttribute('aria-checked', String(!!st.features?.[b.dataset.feature]));
  // 우승 선물(방장이 시작 화면에서 정한다): 선물 줄은 정했을 때만 · 방장 단추 글
  const gift = st.gift ?? '';
  for (const el of $app.querySelectorAll('[data-ref=giftLine]')) {
    const html = gift ? `🎁 우승 선물 · <b>${esc(gift)}</b>` : '';
    if (el._html !== html) {
      el.innerHTML = html;
      el._html = html;
    }
    el.classList.toggle('hidden', !gift);
  }
  // 게임 종류(대기실에서 방장이 고른다 — nunchi 눈치게임 · rock 돌 굴리기)
  const game = st.game ?? 'nunchi';
  const remoteGame = q('[data-ref=remoteGame]');
  if (remoteGame && remoteGame.value !== game) remoteGame.value = game;
  for (const b of $app.querySelectorAll('[data-game]')) {
    const on = b.dataset.game === game;
    b.classList.toggle('primary', on);
    b.setAttribute('aria-pressed', String(on));
  }
  setRef(
    'joinHint',
    // 게임을 끈 행사: 제목('이름을 넣고 참가해요')과 같은 말을 되풀이하지 않는다
    st.features?.games === false ? '투표가 열리면 이 화면에서 바로 투표해요.' : game === 'rock' || game === 'marble'
      ? '이름만 넣으면 돼요. 게임과 결과는 이 화면에서 봐요.'
      : game === 'mugung'
        ? '게임이 시작되면 이 화면의 큰 단추를 꾹 눌러 달려요. 결과도 여기서 봐요.'
        : game === 'worm'
          ? '게임이 시작되면 이 화면의 큰 단추를 연타해서 땅굴을 파요. 결과도 여기서 봐요.'
        : '게임이 시작되면 여기서 숫자를 고르고, 결과도 이 화면에서 봐요.',
  );
  const g12 = Array.from(gift);
  setRef('giftBtn', gift ? `🎁 선물: ${g12.length > 12 ? `${g12.slice(0, 11).join('')}…` : gift} (바꾸기)` : '🎁 우승 선물 정하기');
  setRef('alive', fmt(st.alive));
  setRef('submitted', fmt(st.submitted));
  const qj = document.getElementById('qrBigJoined');
  if (qj) qj.textContent = fmt(st.joined);
  if (st.phase !== 'lobby') closeQrBig(); // 게임이 시작되면 저절로 닫는다
}

function setRef(name, text) {
  for (const el of $app.querySelectorAll(`[data-ref="${name}"]`)) {
    if (el.textContent !== text) el.textContent = text;
  }
}

// 장면별 배경음악(2026-10-17 사장님 "음악이 단조롭다"): 대기실 · 맵 분위기별 판 음악 · 결승 · 결과 살펴보기 · 우승
function trackFor(st) {
  if (!st) return null;
  if (st.phase === 'lobby') return 'lobby';
  // 무궁화: 판 소개·노래 동안은 음악 없이 로아 노래(글자 가락)와 효과음만
  if (st.kind === 'mugung' && (st.phase === 'ready' || st.phase === 'mugung')) return null;
  if (st.kind === 'worm' && (st.phase === 'ready' || st.phase === 'worm')) return 'race';
  if (st.phase === 'done') return racing() ? (S.raceMusic ? 'race' : null) : 'victory'; // 3D 우승 장면: 로아에게 달리는 동안은 레이스 음악
  // 결과 공개 중에는 정적 + 드럼롤(3D 는 출발 신호부터 레이스 음악)
  if (st.phase === 'reveal') return S.reviewMusic ? 'review' : S.raceMusic ? 'race' : null;
  if (st.phase === 'pick3') return stageInfo(1).mood; // 세 숫자 고르기: 1단계 분위기
  if (st.kind === 'rps') return 'final';
  return stageInfo(st.round).mood; // comic · arcade · thriller
}

// 무대가 알려 주는 순간: 내 칸이 열릴 때(폰 화면 가득 알림·소리·진동), 결과 도장이 찍힐 때(음악 다시)
function onStageMoment(m) {
  // 돌 굴리기·구슬 레이스 긴장 단계(구간마다 오르고 우승 자리가 가까워지면 맨 위 — 보물 상자·시상대에서 0): 배경음악 빠르기·북
  if (m.kind === 'tension') {
    S.rockLevel = { gameNo: S.st?.gameNo, level: m.level };
    setIntensity(musicLevel(S.st));
    return;
  }
  if (m.kind === 'go') {
    S.raceMusic = true; // 3D 레이스 출발
    setTrack(trackFor(S.st));
    return;
  }
  if (m.kind === 'end') {
    // 참가자 폰(3D 따라가기): 결과 장면을 다 봤다고 서버에 알린다 — 방장 화면이 넘기지 못하면(탭 내림 · 꺼짐) 서버가 넘긴다
    if (MODE === 'play' && is3dRoom() && S.me.id && S.st?.phase === 'reveal' && ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ t: 'sceneEnd', round: S.st.lastRound }));
    }
    // 3D 방 결과 장면이 끝나면 결과 명단(상황판) 없이 곧바로 다음으로(2026-10-18 사장님 "스테이지가 끝나면 나오는 상황판 화면을 없애 줘.
    // 바로 두더지판이 끝나면 바로 달려서 줄다리기판으로 가서 줄을 잡고 줄다리기가 끝나면 바로 배를 타는 거야") — 미리 고른 단계는
    // 다음 들판으로 그대로 이어지고(무대가 이어 붙인다), 마지막 단계·가위바위보는 우승 장면(또는 다음 가위바위보)으로. 우승 장면 끝은 그대로 우승자 명단.
    const st = S.st;
    if (MODE === 'host' && is3dRoom() && st?.phase === 'reveal') {
      const key = `${st.gameNo}:${st.lastRound}`;
      if (S.isHost && S.nextSent !== key) {
        S.nextSent = key;
        send({ t: 'next', round: st.lastRound });
      }
      return; // 명단은 열지 않는다(다음 장면이 곧 온다 — 다음이 안 오면 RACE_MS 뒤 명단·저절로 다음이 대신한다)
    }
    // 3D 방장 화면: 레이스가 끝났으니 옆 칸 결과(우승 장면은 우승자 명단)를 보인다
    const was = S.raceUntil;
    S.raceUntil = 0;
    clearTimeout(S.raceTimer);
    S.reviewMusic = true;
    setTrack(trackFor(S.st));
    if (MODE === 'host' && was) {
      if (S.st?.phase === 'done') confetti();
      schedule();
    } else if (was) schedule(); // 폰: 마지막 장면이 끝나면 곧바로 우승자 카드
    return;
  }
  // 참가자 폰(3D 따라가기): 내 캐릭터가 장면에서 떨어진 순간 화면이 어두워지며 까닭(겹침이면 같은 숫자를 고른 사람)을 보인다
  if (m.kind === 'meOut' && MODE === 'play') {
    const round = m.round || S.st?.lastRound || 0;
    S.outCard = { gameNo: S.st?.gameNo, round, html: outCardHtml(round), dismissed: false, stage: outStage(round) };
    play('out');
    try {
      navigator.vibrate?.([120, 60, 180]);
    } catch {}
    schedule();
    return;
  }
  if (m.kind === 'meRevive' && MODE === 'play') {
    S.outCard = null; // 수호천사가 되살렸다 — 어두운 화면을 걷는다
    pop('부활!', '수호천사가 되살려 줬어요', 'safe');
    play('revive');
    schedule();
    return;
  }
  if (m.kind !== 'me' || MODE !== 'play') return; // 큰 화면(방송)에는 개인 알림을 띄우지 않는다
  if (m.out && phoneFollow()) return; // 3D 따라가기 폰: 떨어진 것은 이미 어두운 화면으로 보였다
  const rps = m.theme === 'rps';
  const words = stageById(m.theme).words;
  const gate = m.out && S.me.elimReason === 'gate'; // 구명보트 판: 섬에는 닿았는데 로아 성문이 닫혔다
  const word = m.voided ? '무효! 다시 해요' : rps ? (m.out ? '졌어요…' : '이겼다!') : gate ? (words.meGate ?? words.meOut) : m.out ? words.meOut : (S.last?.race ? words.meRace : null) ?? words.meSafe;
  const num = rps ? (RPS_NAME[m.pick] ?? '안 냄') : m.pick != null ? `${m.pick}번` : '시간 초과';
  pop(word, num, m.voided ? 'void' : m.out ? 'out' : 'safe');
  play(m.voided ? 'boing' : m.out ? 'out' : 'yay');
  try {
    navigator.vibrate?.(m.out ? [120, 60, 180] : [60]);
  } catch {}
}

// 폰 화면 가득 잠깐 뜨는 알림(살았다 · 탈락 · 부활)
function pop(word, sub, cls) {
  const el = document.createElement('div');
  el.className = `result-pop ${cls}`;
  el.innerHTML = `<div class="rp-word outlined">${esc(word)}</div><div class="rp-num">${esc(sub)}</div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2300);
}

// 배경음악 긴장 단계: 판이 거듭될수록 빨라지고 북이 더해진다(2026-10-17 사장님). 패자부활전·가위바위보는 한 단계 더.
function musicLevel(st) {
  if (!st || st.phase === 'lobby' || st.phase === 'done') return 0;
  const sceneKind = (st.last ?? S.last)?.kind;
  if (st.phase === 'reveal' && (sceneKind === 'rock' || sceneKind === 'marble') && S.rockLevel?.gameNo === st.gameNo) return S.rockLevel.level;
  return Math.min(6, Math.max(0, st.round - 1) + (st.kind === 'rps' ? 1 : 0) + (st.rep ? 1 : 0));
}

// 남은 시간 표시는 0.05초마다 고친다. 끝 무렵에는 초마다 째깍 소리.
let lastTickKey = '';
function tick() {
  const st = S.st;
  if (st && MODE !== 'landing') {
    const left = remaining();
    const total = st.phase === 'round' ? st.ms.round : st.phase === 'pick3' ? (st.ms.pick3 ?? 20000) : st.ms.ready;
    const hurry = (st.phase === 'round' && left <= 3000) || (st.phase === 'pick3' && left <= 5000);
    for (const el of $app.querySelectorAll('[data-timer]')) {
      // 카운트다운이 끝나고 서버가 판을 여는 사이(1초 안쪽)에는 0 대신 '!'
      const txt = st.phase === 'ready' && left <= 0 ? '!' : String(Math.ceil(left / 1000));
      if (el.textContent !== txt) {
        el.textContent = txt;
        // 가운데 큰 카운트다운: 초가 바뀔 때마다 톡 튀어나온다
        if (el.hasAttribute('data-bigtimer')) {
          el.classList.remove('pop');
          void el.offsetWidth;
          el.classList.add('pop');
        }
      }
      el.classList.toggle('hurry', hurry);
    }
    for (const el of $app.querySelectorAll('[data-timerbar]')) {
      el.style.width = `${Math.max(0, Math.min(100, (left / total) * 100))}%`;
      el.parentElement.classList.toggle('hurry', hurry);
    }
    for (const s of [stage, stage3d]) {
      if (!s?.data) continue;
      s.data.hurry = hurry;
      s.data.left = left;
    }
    if (st.phase === 'pick3' && left > 0 && left <= 700) lastPick3();
    $app.classList.toggle('hurry', hurry);
    setHurry(hurry);
    if (st.phase === 'round' || st.phase === 'ready' || st.phase === 'pick3') {
      const sec = Math.ceil(left / 1000);
      const key = `${st.gameNo}:${st.phase}:${st.round}:${sec}`;
      if (sec > 0 && key !== lastTickKey) {
        lastTickKey = key;
        if (st.phase === 'ready') play('tickHi');
        else if (sec <= 3) play('heart'); // 마지막 3초: 두근두근
        else if (sec <= 5) play('tick');
      }
    }
    if (MODE === 'host') updateChat();
    else {
      updateChatSend();
      updatePhoneChat();
    }
    // 대기실 자동 시작(방장이 정한 때 — 서버 시각 st.startAt): 모든 화면에 남은 시간 · 방장 화면은 때가 되면 '시작하기'를 한 번 누른다 · 마지막 10초는 똑딱
    const sa = st.phase === 'lobby' ? (st.startAt ?? 0) : 0;
    const saLeft = sa ? sa - serverNow() : 0;
    const clock = sa ? `⏰ ${fmtClock(saLeft)} 뒤 시작!` : '';
    for (const el of $app.querySelectorAll('[data-ref=startClock]')) {
      if (el.textContent !== clock) el.textContent = clock;
      el.classList.toggle('hidden', !clock);
      el.classList.toggle('soon', !!sa && saLeft <= 10000);
    }
    setRef('autoClock', sa ? fmtClock(saLeft) : '');
    if (sa && MODE === 'host' && S.isHost) {
      const sec = Math.ceil(saLeft / 1000);
      if (sec > 0 && sec <= 10 && S.autoTick !== `${sa}:${sec}`) {
        S.autoTick = `${sa}:${sec}`;
        play(sec <= 3 ? 'tickHi' : 'tick');
      }
      if (saLeft <= 0 && S.autoSent !== sa) {
        S.autoSent = sa;
        if (!actions.start()) send({ t: 'startAt', min: 0 }); // 시작할 수 없으면(2명 미만 · 당첨 등수 없음) 카운트다운을 거둔다
      }
    }
    // 무궁화: 폰 단추 화면 · 방송 화면 노래 글자(0.05초마다 — 노래 글자는 0.1초 남짓마다 바뀐다)
    if (q('[data-ref=wormPhone]')) wormPhoneUpdate();
    if (q('[data-ref=wormCanvas]')) wormHostUpdate();
    if (q('[data-ref=mgp]')) mgUpdate();
    if (q('[data-ref=mgHost]')) mgHostUpdate();
    plazaTick();
    // 3D 방장 화면 오른쪽 참가자 목록(0.3초마다)
    if (MODE === 'host' && Date.now() - (S.roAt ?? 0) >= 300) {
      S.roAt = Date.now();
      updateRoster();
    }
    // 3D 방장 화면: 저절로 다음으로 — 남은 초를 버튼 옆에 보이고, 때가 되면 한 번만 보낸다
    const an = S.autoNext;
    if (an && !an.sent) {
      if (st.phase !== 'reveal' || `${st.gameNo}:${st.lastRound}` !== an.key) S.autoNext = null;
      else {
        const ms = an.at - Date.now();
        setRef('autoLeft', String(Math.max(0, Math.ceil(ms / 1000))));
        if (ms <= 0) {
          an.sent = true;
          send({ t: 'next', round: st.lastRound });
        }
      }
    }
  }
}

// 남은 시간 글(분:초 · 한 시간이 넘으면 시:분:초)
function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const p2 = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}` : `${Math.floor(s / 60)}:${p2(s % 60)}`;
}

// ── 무대 ─────────────────────────────────────────────
const stage = new Stage({ big: MODE === 'host' });

// 이 기기에서 3D(WebGL)를 켤 수 있나 — 참가자 폰이 3D 무대로 내 캐릭터를 따라갈지 정한다(못 켜면 지금처럼 이름·숫자만)
let webglOk = null;
function canWebGL() {
  if (webglOk == null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
      webglOk = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webglOk = false;
    }
  }
  return webglOk;
}

// 3D 방 참가자 폰이 3D 무대로 내 캐릭터를 따라갈까(2026-10-18 사장님 피드백 "참가자가 QR 을 찍어서 참가하면 그 핸드폰에서는 그 참가자를
// 쫓아가게 하고, 탈락하면 화면이 어두워지면서 '아쉽게도 다른 사람과 겹쳐서 탈락했습니다' 하고 같이 겹친 사람을 보여 줘") — 참가했고 3D 를 켤 수 있는 기기만.
// 구경꾼·3D 를 못 켜는 기기는 예전처럼 이름·숫자만(2026-10-17 "핸드폰은 이름과 숫자만 입력"을 이걸로 바꿨다)
const phoneFollow = () => MODE === 'play' && is3dRoom() && S.me.id > 0 && canWebGL() && !stage3d?.failed && !mugungRoom() && !wormRoom();
// 무궁화 게임은 판이 시작되면 폰에 3D 를 켜지 않는다(2026-11-03) — 큰 단추를 누르고 떼는 게 전부라 폰이 빠르고 가벼워야 한다(장면은 방송 화면에서).
// 대기실에서는 다른 게임처럼 3D 로 내 캐릭터를 보여 준다(2026-11-03 밤 사장님 "다른 게임들은 아이디입력하면 사용자 핸드폰에 캐릭터가 보이던데 무궁화꽃은 그냥 글자만 나와")
const wormRoom = () => S.st?.phase !== 'lobby' && (S.st?.kind === 'worm' || S.last?.kind === 'worm');
const mugungRoom = () => S.st?.phase !== 'lobby' && (S.st?.kind === 'mugung' || S.last?.kind === 'mugung');
// 무궁화 판 소개·노래 동안 폰 위쪽 작은 3D 화면(2026-11-03 밤 사장님 "위에 작게 내 주변의 화면") — 사람은 나와 둘레 몇 명만 그려 가볍다.
// 구경하는 폰도(앞선 사람들). 폰이 느리면(onSlow) 끄고 글자 화면 그대로
const phoneMg = () => MODE === 'play' && is3dRoom() && canWebGL() && !stage3d?.failed && S.st?.kind === 'mugung' && (S.st.phase === 'ready' || S.st.phase === 'mugung');

// 3D 게임 방은 방송에 나가는 큰 화면(방장 화면)에서만 3D 로 그린다(2026-10-17 사장님: randomrace 같은 그래픽).
// 참가자 폰은 줌 방송을 보며 아이디·숫자만 내므로 3D 를 그리지 않는다. three.js 가 커서 3D 방일 때만 불러온다.
let stage3d = null; // 불러오면 Game3D, 못 켜면 { failed: true }
let stage3dLoading = false;
function want3d() {
  if ((MODE !== 'host' && !phoneFollow() && !phoneMg()) || stage3d || stage3dLoading) return;
  stage3dLoading = true;
  import('./game3d.js')
    .then(({ Game3D }) => {
      stage3d = new Game3D({ big: MODE === 'host', follow: MODE === 'play', gameFont: S.st?.features?.games !== false }); // 폰: 내 캐릭터 따라가기 · 게임을 꺼 둔 행사는 게임용 도트 글꼴을 받지 않는다
      stage3d.onSound = (n) => !stage3d.data?.mini && play(n); // 폰 무궁화 3D 는 소리 없이(로아 목소리·돌아보는 소리는 단추 화면이 낸다)
      stage3d.onMoment = onStageMoment;
      // 폰이 너무 느리면(오래된 폰 · 2,000명) 3D 를 끄고 가벼운 글자 화면으로 — 내 숫자·채팅은 그대로(새로 고치면 다시 3D)
      if (MODE === 'play') {
        stage3d.onSlow = (avg) => {
          console.warn(`폰 3D 가 느려서(한 장 평균 ${Math.round(avg)}ms) 가벼운 화면으로 바꿔요`);
          stage3d.failed = true;
          toast('폰이 느려서 가벼운 화면으로 바꿨어요');
          schedule();
        };
      }
      window.nunchiStage3d = stage3d; // 개발 확인용(콘솔에서 장면 상태 보기)
    })
    .catch((e) => {
      console.warn('3D 무대를 불러오지 못했어요', e);
      stage3d = { failed: true };
    })
    .finally(schedule);
}

function roster() {
  const list = [...S.crowd];
  const me = S.me;
  if (me.id && (me.alive || S.st?.phase === 'lobby') && !S.crowd.has(me.id)) list.unshift([me.id, me.name]);
  return list;
}

function stageData() {
  if (MODE === 'landing') return landingStage;
  const st = S.st;
  if (!st) return null;
  const L = S.last;
  const base = { meId: S.me.id || 0, meName: S.me.name, subs: S.subs, subsCount: st.submitted, alive: st.alive, joined: st.joined, ready: st.phase === 'ready', hurry: false, course: is3dRoom() ? (st.ranges ?? null) : null, speed: is3dRoom() ? (st.speed ?? 1) : 1 };
  // 3D 큰 화면은 서버가 따로 보낸 전원 명단(S.cast · S.names)으로 모든 캐릭터에 이름을 붙인다
  const cast = (phase, round) => (S.cast && S.cast.gameNo === st.gameNo && phase.includes(S.cast.phase) && (round == null || S.cast.round === round) ? S.cast.list : null);
  if (st.phase === 'lobby') return { ...base, key: `g${st.gameNo}:pre`, scene: 'pre', roster: S.names.size ? [...S.names] : roster(), plaza: S.plaza, program: st.program, features: st.features, recent: st.recent, vote: st.vote, voteRevealed: voteWasRevealed(), banner: S.banner ?? null, joinUrl: JOIN_URL, joinHost: `${JOIN_HOST}/${CODE}` };
  // 3D 방 세 숫자 고르기: 1단계 장면(두더지굴 들판 앞에 모두 뛰어 들어와 선다 — 세 숫자를 낸 사람은 폴짝).
  // 1단계 소개(ready)와 같은 장면 열쇠라 그대로 이어진다.
  if (st.phase === 'pick3') {
    const roster3 = cast(['pick3'], 0) ?? roster();
    return { ...base, key: `g${st.gameNo}:r1`, scene: 'round', round: 1, roster: roster3, theme: stageInfo(1).id, n: st.ranges?.[0] ?? st.alive, myPick: null, left: remaining(), ready: true };
  }
  // 무궁화(3D): 판 소개 · 노래 · 결과가 한 장면(열쇠가 같아 이어진다) — 모두의 자리는 무대가 mgAt(늦은 때 mgNow()) 으로 매 장면 읽는다.
  // cast: 판 소개·노래 [id, 이름] 전원 · 결과 [id, 이름, 0 서 있음 / 2 걸림 / 3 닿음, 거리 cm, 우승 1/0, 닿은 순위]
  if (st.kind === 'mugung' && (st.phase === 'ready' || st.phase === 'mugung' || (st.phase === 'reveal' && L?.kind === 'mugung'))) {
    // 폰: 나와 둘레(작게) · 구경(크게 — 앞선 사람들) — 늦게 그리지 않는다(내 손가락과 맞게). 들판 크기는 방송 화면과 같게(달린 사람 수)
    if (MODE === 'play')
      return {
        ...base,
        key: `g${st.gameNo}:mugung`,
        scene: 'mugung',
        phase: st.phase,
        mini: mgpWatching() ? 'watch' : 'me',
        field: Math.max(60, st.startedWith || 0),
        cast: mgpCast(),
        last: null,
        want: st.want,
        mg: st.mg,
        mgAt: mgpAt,
        mgPhase: (T) => mgPhase(S.st, T),
        mgNow: serverNow,
        mgRaids: () => [],
        left: remaining(),
      };
    return {
      ...base,
      key: `g${st.gameNo}:mugung`,
      scene: 'mugung',
      phase: st.phase,
      cast: cast(['ready', 'mugung', 'reveal']),
      last: st.phase === 'reveal' ? L : null,
      want: st.want,
      gift: st.gift,
      mg: st.mg,
      mgAt,
      mgPhase: (T) => mgPhase(S.st, T),
      mgNow: () => serverNow() - MG.VIEW_MS,
      mgRaids: () => MGL.raids,
      left: remaining(),
    };
  }
  // 카운트다운(ready)부터 그 판 장면으로 — 각자 자기 얼음판 칸 아래 물가에 미리 모여 선다
  if (st.phase === 'ready' || st.phase === 'round') {
    const key = `g${st.gameNo}:r${st.round}`;
    if (st.kind === 'rps') return { ...base, key, scene: 'rps', duel: roster().slice(0, 2) };
    // 내가 고른 칸 표시는 내 폰에서만 — 방장 화면은 방송에 나가니 방장이 고른 칸도 숨긴다
    const myPick = MODE === 'play' && S.me.pickRound === st.round ? S.me.pick : null;
    return { ...base, key, scene: 'round', round: st.round, roster: cast(['ready', 'round'], st.round) ?? roster(), theme: stageInfo(st.round).id, n: st.range, myPick, left: remaining() };
  }
  // 돌 굴리기(3D): 전원 명단 [id, 이름, 떨어지는 장애물(0 = 끝까지), 탈락 1/0] 으로 돌이 굴러가는 장면
  if (st.phase === 'reveal' && L?.kind === 'rock') return { ...base, key: `g${st.gameNo}:rock`, scene: 'rock', last: L, cast: cast(['reveal'], 1), gift: st.gift };
  // 구슬 레이스(3D): 전원 명단 [id, 이름, 떨어지는 구간(0 = 결승선까지), 탈락 1/0, 결승 등수] 으로 공이 굴러가는 장면
  if (st.phase === 'reveal' && L?.kind === 'marble') return { ...base, key: `g${st.gameNo}:marble`, scene: 'marble', last: L, cast: cast(['reveal'], 1), gift: st.gift };
  if (st.phase === 'reveal' && L) {
    const rps = L.kind === 'rps';
    const inRound = S.me.id && (S.me.alive || S.me.elimRound === L.round || S.me.won === L.round);
    const meOut = inRound ? S.me.elimRound === L.round : null;
    base.mePick = inRound && S.me.pickRound === L.round ? S.me.pick : null;
    return {
      ...base,
      key: `g${st.gameNo}:v${L.round}`,
      scene: rps ? 'rpsReveal' : 'reveal',
      theme: rps ? null : stageInfo(L.round).id,
      last: L,
      roster: roster(),
      cast: cast(['reveal'], L.round), // [id, 이름, 낸 숫자, 탈락 1/무사 0] 이 판에 든 사람 전원
      meOut,
      duel: rps ? (L.picks ?? []).map(([id, name]) => [id, name]) : undefined,
    };
  }
  // 우승: 로아에게 달리기 — 우승자 + 마지막에 떨어진 사람들이 같이 달린다(cast: [id, 이름, 탈락한 판, 우승 확정된 판])
  return { ...base, key: `g${st.gameNo}:done`, scene: 'done', winners: S.winners, winnerCount: st.winnerCount, want: st.want, last: L, cast: cast(['done']), yields: st.yields, gift: st.gift };
}

function syncStage() {
  if (q('[data-ref=wormCanvas]')) return; // 별도 2D 흙 단면 무대 — 다른 게임의 3D 장면에 섞지 않는다
  const slot = q('[data-stage]');
  if (!slot) return;
  const data = stageData();
  if (!data) return;
  if (MODE !== 'landing' && is3dRoom()) {
    if (MODE !== 'host' && !phoneFollow() && !phoneMg()) return; // 3D 방 폰: 구경꾼·3D 를 못 켜는 기기는 무대를 그리지 않는다(이름·숫자만)
    want3d();
    if (!stage3d) return; // 아직 불러오는 중 — 다 불러오면 다시 그린다
    if (stage3d.failed) {
      if (MODE !== 'host') return schedule(); // 폰: 3D 를 못 켜면 이름·숫자 화면으로
      return miniStage(slot, '이 기기에서는 3D 화면을 켤 수 없어요(그래픽 가속을 켜 주세요)');
    }
    // 화면 위에 겹친 윗줄(로고·참가 주소 · 폰은 이름) 아래로 3D 큰 글씨·현황판을 그리고,
    // 오른쪽에 겹친 칸(대기실 QR · 생존자 명단 · 우승자)이 있으면 장면을 그 왼쪽 빈 곳에 맞춘다
    stage3d.topInset = q('.h3-top, .p3f-top')?.offsetHeight ?? 0;
    const side = MODE === 'host' ? q('.h3-right:not(.hidden)') : null;
    stage3d.rightInset = side && innerWidth > 760 ? side.offsetWidth + 14 : 0;
    // (2026-12-08 사장님 "새로 설계") 큰 화면 대기실: QR·투표·결과가 모두 강당 무대 화면에 뜬다. 얼마나 크게 볼지는 카메라 거리로 —
    // 투표 중·결과는 화면이 읽히게 다가가고, 그 밖에는 QR 크기(크게·보통·작게)를 따른다. 왼쪽 채팅만큼 장면을 오른쪽으로 비킨다.
    const hall = MODE === 'host' && !hostRemote() && S.st?.phase === 'lobby' && innerWidth > 760;
    // (2026-12-10 사장님 "투표판을 좀 더 키워봐") 투표판이 떠 있는 동안(투표 중 · 마감 안내 · 결과)은 더 다가간다.
    // 투표 중 · 마감은 전자 현수막(왼쪽 입장 QR)까지 한 화면에, 결과 발표는 투표판에 더 가까이(현수막 양옆 빈 곳은 화면 밖으로 나가도 된다).
    const v = S.st?.vote;
    const boardUp = v?.status === 'open' || v?.status === 'shown' || (v?.status === 'closed' && (v.total ?? 0) > 0 && !voteWasRevealed());
    const hallView = !hall ? '' : boardUp ? (v.status === 'shown' ? 'result' : 'vote') : (S.st?.view?.qr ?? 'normal');
    if (hall) document.documentElement.dataset.hallView = hallView; else delete document.documentElement.dataset.hallView;
    // (2026-12-07 사장님 "채팅이 더 위에서 시작되게") 큰 화면 대기실: 채팅이 왼쪽 위부터 내려오므로 현수막·무대를 그만큼 오른쪽으로 비켜 준다
    // 투표판이 떠 있을 때는 채팅 오른쪽 끝 ~ 화면 오른쪽(오른쪽 칸이 있으면 그 왼쪽)의 한가운데에 무대가 오게 민다 — 양옆 여유가 같아야 가장 크게 잡힌다
    const board = hallView === 'vote' || hallView === 'result';
    const chatEdge = board ? (q('.h3-chat')?.getBoundingClientRect().right ?? 0) + 22 : 0;
    stage3d.leftInset = !hall ? 0 : board ? Math.round(Math.max(innerWidth * 0.12, chatEdge - 16)) : Math.round(innerWidth * (hallView === 'big' ? 0.24 : 0.12));
    // 큰 QR이 무대를 절반 가리는 낮은 해상도에서는 현수막 전체가 두 판 사이에 들게 한 걸음 물린다.
    const [fit, lookY] = !hall ? [1, 4.9] : board ? [0.3, 6.6] : hallView === 'big' ? [0.22, 4.4] : hallView === 'mini' ? [1, 4.9] : [0.66, 5.4];
    // 투표판 구도는 무대 치수로 계산한다(lobby-stage.js hallVoteShot) — 왼쪽 채팅 옆으로 현수막 QR · 투표판이 다 보이는 데까지만 다가간다
    // (오른쪽 칸 — 게임을 켠 방의 참가 판 — 이 있으면 game3d 가 그 폭만큼 더 비운다)
    stage3d.lobbyFrame = board ? { kind: hallView, left: chatEdge, right: 16 } : null;
    stage3d.lobbyFit = fit;
    stage3d.lobbyLookY = lookY;
    stage3d.mount(slot);
    stage3d.sync(data);
    return;
  }
  stage.mount(slot);
  stage.sync(data);
}

// 3D 를 켤 수 없는 방장 기기: 무대 자리에 안내만
function miniStage(slot, note) {
  let el = slot.querySelector('.stage-mini');
  if (!el) {
    el = document.createElement('div');
    el.className = 'stage-mini';
    slot.appendChild(el);
  }
  const html = `<div><b class="outlined">3D 레이스</b><span>${esc(note)}</span></div>`;
  if (el.dataset.html !== html) {
    el.dataset.html = html;
    el.innerHTML = html;
  }
}

// 첫 화면 무대: 귀여운 캐릭터 몇이 물가에서 기다린다
const landingStage = {
  key: 'landing',
  scene: 'pre',
  meId: 0,
  subs: new Set(),
  roster: ['철수', '영희', '민수', '지영', '하늘', '봄이', '도윤', '서연', '하준', '지우', '서준', '하은'].map((n, i) => [i + 1, n]),
};

// ── 공통 조각 ────────────────────────────────────────

function rulesHtml() {
  if (MODE !== 'landing' && is3dRoom()) return rules3dHtml();
  return `<section class="rules card">
    <h3>눈치게임 규칙</h3>
    <ol>
      <li>참가한 사람 수만큼 칸(숫자)이 생겨요. <span class="muted">(100명이면 1 ~ 100)</span></li>
      <li>숫자 하나를 골라요. 첫 판은 <b>7초</b>, 판마다 <b>0.5초씩 빨라져요</b>(최소 4초). 한 번 내면 못 고쳐요.</li>
      <li>남과 <b>같은 숫자를 고르면 탈락</b>! 시간 안에 못 내도 탈락. ${
        is3dRoom()
          ? '시간이 끝나면 곧바로 출발! 모두 고른 번호 구멍으로 15초 동안 달려가요. 혼자 들어가면 안전, 같이 들어가면 끼어서 뿅망치!'
          : '판마다 맵이 바뀌어요(칼퇴근 오피스·팝콘 기계·지옥철…).'
      }</li>
      ${
        is3dRoom()
          ? '<li>너무 많이 살아남으면(<b>40% 이상</b>) <b>심술쟁이</b>가 나타나 몇 명을 \'반려\' 도장으로 탈락시키고, 너무 많이 떨어지면(살아남은 사람이 <b>30% 미만</b>) <b>수호천사</b>가 몇 명을 되살려요.</li>' +
            '<li><b>구명보트 판(3·6·9번째 판)</b>에서 로아 섬에 내리면 <b>그 자리에서 곧바로</b> 로아에게 달리기! 남은 우승 자리만큼만 <b>무작위로</b> 로아 앞에 닿고, 나머지는 성문이 닫혀 탈락. 살아남은 사람이 우승 자리 이하면 수호천사가 떨어진 사람을 <b>우승 자리 수만큼</b> 되살려 같이 달려요(아무도 안 남았으면 한 명 더). 가끔 <b>창살이 늦게 닫혀 한 명 더</b> 들어오면 맨 뒤 두 사람이 <b>가위바위보</b>로 마지막 자리를!</li>' +
            '<li>결과가 나오고 <b>6초 뒤</b> 저절로 다음 판이 열려요. 관리자가 넣은 <b>봇</b>도 같이 겨루는데, 봇이 우승하면 탈락한 사람 가운데 한 명에게 <b>우승을 양보</b>해요.</li>'
          : ''
      }
      <li>아무도 안 겹치면 <b>가장 늦게 낸 1명</b>이 ${is3dRoom() ? '뿅망치를 맞고' : '미끄러져'} 탈락.</li>
      <li>낸 사람이 모두 겹치면 그 판은 무효, 다시 해요.</li>
      <li>진행자가 정한 <b>우승자 수</b>만큼 남으면 끝! 그보다 적게 남으면, 그 판에 떨어진 사람끼리 <b>패자부활전</b>으로 남은 자리를 채워요.</li>
      <li>한 자리를 두고 <b>2명이 남으면 가위바위보</b>로 결판!</li>
    </ol>
  </section>`;
}

// 3D 게임 규칙: 시작하자마자 숫자 세 개 → 1·2·3단계는 저절로(2026-10-18 사장님)
function rules3dHtml() {
  return `<section class="rules card">
    <h3>눈치게임 규칙</h3>
    <ol>
      <li>시작하면 <b>20초</b> 안에 <b>숫자 세 개</b>를 한꺼번에 골라요 — 1단계 두더지굴 · 2단계 운명의 동아줄 · 3단계 구명보트에 낼 숫자. <span class="muted">(100명이면 1단계 1 ~ 100 · 2단계 1 ~ 40 · 3단계 1 ~ 16)</span> 세 칸을 다 쓰면 <b>저절로</b> 내지고, 시간 안에는 <b>수정하기</b>로 고칠 수 있어요(고치면 낸 차례도 그때로). 모두 고르면 3초 뒤 시작.</li>
      <li>그다음부터는 <b>저절로</b>, 맵이 쭉 이어져요! 두더지굴에서 튀어나오면 곧바로 앞쪽 <b>동아줄</b>로 달려가 줄을 잡고, 줄이 하늘 위 다음 층으로 올라가면 거기 떠 있는 <b>구명보트</b>로 달려가 올라타요. 혼자면 안전, <b>남과 같은 번호면 탈락</b>!</li>
      <li>세 숫자를 시간 안에 못 고르면 <b>무작위</b>로 넣어 줘요(쓴 칸은 그대로 · 낸 차례는 맨 뒤). 아무도 안 겹치면 <b>세 숫자를 가장 늦게 낸 1명</b>이 뿅망치를 맞고 탈락. 모두 겹치면 그 단계는 무효 — 모두 다음 단계로.</li>
      <li><b>판마다 깜짝 규칙</b> 하나! 1·2단계 가운데 한 단계가 <b>짝꿍 판</b>(둘까지는 겹쳐도 같이 살아요) 또는 <b>황금 번호</b>(숨은 번호 하나는 겹쳐도 모두 살아요) — 숫자를 고를 때 알려 줘요.</li>
      <li>너무 많이 살아남으면(<b>40% 이상</b>) <b>심술쟁이</b>가 나타나 몇 명을 '반려' 도장으로 탈락시키고, 너무 많이 떨어지면(살아남은 사람이 <b>30% 미만</b>) <b>수호천사</b>가 몇 명을 되살려요.</li>
      <li><b>3단계 구명보트</b>에서 로아 섬에 내리면 곧바로 로아에게 달리기! 진행자가 정한 <b>우승자 수</b>만큼만 무작위로 로아 앞에 닿아 <b>우승</b> — 우승자는 여기서 정해져요. 살아남은 사람이 우승자 수 이하면 수호천사가 떨어진 사람(앞 단계 탈락자도)을 <b>우승자 수만큼</b> 되살려 같이 달려요(아무도 안 남았으면 한 명 더).</li>
      <li>가끔 <b>창살이 늦게 닫혀 한 명 더</b> 들어오면 맨 뒤 두 사람이 <b>가위바위보</b>로 마지막 자리를! 이것만 그 자리에서 직접 내요.</li>
      <li>단계 사이에 결과 화면 없이 곧바로 다음 단계로 이어져요. 관리자가 넣은 <b>봇</b>도 같이 겨루는데, 봇이 우승하면 탈락한 사람 가운데 한 명에게 <b>우승을 양보</b>해요.</li>
    </ol>
  </section>`;
}

const repTag = (rep) => (rep ? `<span class="rep-tag">패자부활전${rep > 1 ? ` ${rep}` : ''}</span> ` : '');

// 좁은 폰 머리줄과 첫 화면: 현수막의 행사 이름을 두 줄로 나눠 쓴다.
function eventLogoHtml(cls = '') {
  const [first, ...rest] = BRAND.EVENT.split(' ');
  return `<span class="logo event-logo ${cls}"><span class="logo-pre">${esc(first)}</span><span class="logo-main">${esc(rest.join(' '))}</span></span>`;
}

// 게임 이름: 로아의 눈치게임! (2026-10-17 사장님)
function logoHtml(cls = '') {
  return `<span class="logo outlined ${cls}">${BRAND.ORG ? `<span class="logo-pre">${esc(BRAND.ORG)}</span>` : ''}<span class="logo-main">${esc(BRAND.TITLE)}</span></span>`;
}

const soundLabel = () => ({ all: '♪ 음악+소리', sfx: '효과음만', off: '소리 끔' })[soundMode()];
const soundBtn = () => `<button class="btn tiny sound-btn" type="button" data-act="sound" data-ref="soundBtn">${soundLabel()}</button>`;
// 큰 화면 전체 화면(프로젝터에서 주소창·작업 표시줄을 가린다) — 단추 또는 F 키
const canFullscreen = () => !!document.documentElement.requestFullscreen;
const fsLabel = () => (document.fullscreenElement ? '⤡ 전체 화면 나가기' : '⤢ 전체 화면');
const fsBtn = () => (MODE === 'host' && canFullscreen() ? `<button class="btn tiny" type="button" data-act="fullscreen" data-ref="fsBtn" title="전체 화면 (F 키)">${fsLabel()}</button>` : '');
const helpBtn = () => (MODE === 'host' && S.isHost ? '<button class="btn tiny" type="button" data-act="help" title="진행 도움말 (H 키)">❔ 도움말</button>' : '');
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => toast('이 브라우저에서는 전체 화면을 켤 수 없어요', true));
}
document.addEventListener('fullscreenchange', () => setRef('fsBtn', fsLabel()));
document.addEventListener('keydown', (e) => {
  if (MODE !== 'host' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.key !== 'f' && e.key !== 'F')) return;
  if (e.target.closest?.('input, textarea, [contenteditable]')) return;
  e.preventDefault();
  toggleFullscreen();
});
// 게임 속도 단추(3D 방 방장 화면, 소리 단추 옆 — 2026-10-18 사장님 "게임을 하는 중간에도 속도를 바꿀 수 있게 효과음 옆에 속도도"):
// 누를 때마다 1배 → 1.5배 → 2배 → 1배. 대기실에서는 시작할 때 쓸 속도(아래 '게임 속도'와 같다), 게임 중에는 지금 방의 속도(서버 state.speed)
const roomSpeed = () => (S.st?.phase === 'lobby' ? S.speed : (S.st?.speed ?? 1));
const speedLabel = () => `속도 ${roomSpeed()}배`;
const speedBtn = () => (MODE === 'host' && S.isHost && is3dRoom() ? `<button class="btn tiny speed-btn" type="button" data-act="speedNext" data-ref="speedBtn">${speedLabel()}</button>` : '');
// 방송 화면 채팅 켜기·끄기(방장 · 이 기기에 기억 — 끄면 방송 화면에 안 뜬다. 참가자는 그래도 보낼 수 있다)
const chatOn = () => store.get(KEY.chatOff) !== '1';
const chatLabel = () => (chatOn() ? '채팅 켬' : '채팅 끔');
const chatBtn = () => (MODE === 'host' && S.isHost && is3dRoom() ? `<button class="btn tiny speed-btn" type="button" data-act="chatToggle" data-ref="chatBtn">${chatLabel()}</button>` : '');
// 방장 말하기(2026-12-03): 방장도 모두의 화면에 한마디 — '방장' 이름으로 뜬다
const sayBtn = () => (MODE === 'host' && S.isHost ? '<button class="btn tiny speed-btn" type="button" data-act="hostSay">📢 공지 보내기</button>' : '');
const CHAT_INK = ['#ffd23f', '#7dffa8', '#8fd3ff', '#ff9ec7', '#ffb36b', '#c7a6ff'];

// 채팅 줄 그리기: 새 줄만 아래에 붙이고 남는 줄은 그대로 · 사라질 줄만 뺀다(2026-11-02 — 통째로 다시 그리면 새 줄이 올 때마다
// 모든 줄의 들어오는 움직임이 다시 돌아 깜빡였다 · 1,000명이 채팅하면 0.5초마다) · 폰은 내 줄을 '나'로
const IM_BUBBLE = ['#ffffff', '#e8f3ff', '#e6f6ee', '#f0ecfd', '#fff4d6', '#ffeef0']; // 큰 화면 말풍선 — 블루 디자인의 옅은 색 여섯(글자 #111 대비 모두 15:1 이상)
function drawChatLines(box, list, cls) {
  const have = box._keys ?? (box._keys = new Map());
  const keys = list.map((c) => `${c.id}|${c.at}|${c.text}`);
  const keep = new Set(keys);
  for (const [k, el] of have) {
    if (keep.has(k)) continue;
    el.remove();
    have.delete(k);
  }
  list.forEach((c, i) => {
    if (have.has(keys[i])) return;
    const host = c.id === -1; // 관리자가 '말하기'로 보낸 줄
    const me = MODE !== 'host' && !host && c.id === S.me.id;
    const el = document.createElement('div');
    el.className = `${cls}${me ? ' me' : ''}${host ? ' host' : ''}`;
    if (cls === 'pchat-line' && c.joined) {
      el.classList.add('joined');
      el.textContent = `${c.name}${c.text}`;
    } else if (cls === 'pchat-line') {
      const color = CHAT_INK[Math.abs(c.id | 0) % CHAT_INK.length];
      el.innerHTML = host ? `<span class="live-notice">공지</span> ${esc(c.text)}` : `${c.ask ? '<span class="live-notice ask">질문</span> ' : ''}<b style="--chat-name:${color}">${me ? '나' : esc(c.name)}</b> ${esc(c.text)}`;
    } else if (cls === 'h3-chat-line' && c.joined) {
      // (2026-12-08 사장님 "참가자 패널 — 라이브 방송처럼, 추천대로") 입장은 채팅 흐름 속 잠깐 뜨는 한 줄
      el.classList.add('joined');
      el.innerHTML = `<img alt="" src="${charURL(c.id, 'idle')}" /><span><b>${esc(c.name)}</b>${esc(c.text)}</span>`;
    } else if (cls === 'h3-chat-line' && MODE === 'host' && !hostRemote()) {
      // (2026-12-07 사장님 "채팅창 6번 — IM 말풍선", 참고: doodlekuma IM 스타일) 큰 화면 채팅:
      // 내 캐릭터 얼굴 · 흰 알약 이름표 · 두꺼운 검은 테두리 말풍선(사람마다 파스텔색, 방장 공지는 초록) · 톡 튀어나오는 등장
      if (!host) el.style.setProperty('--im', c.ask ? '#ffe9a8' : IM_BUBBLE[Math.abs(c.id | 0) % IM_BUBBLE.length]);
      if (c.ask) el.classList.add('ask');
      const face = host ? '<span class="im-face im-host" aria-hidden="true">📢</span>' : `<img class="im-face" alt="" src="${charURL(c.id, 'idle')}" />`;
      const tag = host ? '<b>관리자</b><i>공지</i>' : `<b style="color:${CHAT_INK[Math.abs(c.id | 0) % CHAT_INK.length]}">${esc(c.name)}</b>${c.ask ? '<i>질문</i>' : ''}`;
      el.innerHTML = `${face}<div class="im-body"><span class="im-name">${tag}</span><div class="im-bubble">${esc(c.text)}</div></div>`;
    } else
    el.innerHTML = host ? `<b>📢 관리자</b> ${esc(c.text)}` : `${c.ask ? '🙋 ' : ''}<b style="color:${CHAT_INK[Math.abs(c.id | 0) % CHAT_INK.length]}">${me ? '나' : esc(c.name)}</b> ${esc(c.text)}`;
    box.appendChild(el);
    have.set(keys[i], el);
  });
}

// 방송 화면 채팅창(왼쪽 위, 로고 아래): 최근 CHAT_LINES 줄 — 한 줄은 CHAT_SHOW_MS 뒤 사라진다(tick 이 0.05초마다 살핀다)
function updateChat() {
  const box = q('[data-ref=chatBox]');
  if (!box) return;
  const now = Date.now();
  const list = chatOn() ? (hostRemote() ? S.chat.slice(-CHAT_LINES) : S.chat.filter((c) => now - c.at < (c.joined ? JOIN_LINE_MS : CHAT_SHOW_MS)).slice(-CHAT_LINES)) : [];
  drawChatLines(box, list, 'h3-chat-line');
  box.classList.toggle('over', (box.firstElementChild?.offsetTop ?? 0) < 0); // 줄이 넘쳐 맨 위 줄이 칸 위로 밀려났을 때만(아래 정렬이라 scrollHeight 로는 안 잡힌다)
}

// 참가자 폰 채팅 칸: 최근 PCHAT_LINES 줄(한 줄은 PCHAT_SHOW_MS 뒤 사라진다 · tick 이 살핀다) — 이 폰에서 숨길 수 있다(💬 단추 · 이 기기에 기억)
const pchatHtml = () => '<div class="pchat" data-ref="pchat"></div>';
function updatePhoneChat() {
  const box = q('[data-ref=pchat]');
  const btn = q('[data-ref=pchatBtn]');
  if (btn) {
    const lab = chatOn() ? '💬' : '💬끔';
    if (btn.textContent !== lab) btn.textContent = lab;
  }
  if (!box) return;
  const now = Date.now();
  const list = chatOn() ? S.chat.filter((c) => now - c.at < PCHAT_SHOW_MS).slice(-PCHAT_LINES) : [];
  drawChatLines(box, list, 'pchat-line');
  box.classList.toggle('over', list.length >= PCHAT_LINES);
}

// 참가자 폰 채팅 입력줄(방송 화면과 모든 참가자 폰에 뜬다) — 보내고 나면 몇 초 기다린다 · 💬 = 이 폰에서 채팅 보이기/숨기기
// noReact: 캐릭터가 보이지 않는 가벼운 화면에서는 ❤️·😊(내 캐릭터 반응)를 빼고 댓글과 ⋯만
function chatBarHtml(cls = '', noReact = false) {
  if (cls === 'p3f-chat') return `<form class="chat-bar p3f-chat live-chat-bar" data-ref="chatForm"><span class="live-chat-pill"><input class="field" data-ref="chatInput" aria-label="댓글 달기" maxlength="${CHAT_MAX}" placeholder="댓글 달기…" enterkeyhint="send" autocomplete="off" /><span class="live-chat-count" data-ref="chatCount" aria-live="polite"></span><button type="submit" data-ref="chatSend" aria-label="댓글 보내기">➤</button></span>${noReact || S.st?.features?.plaza === false ? '' : '<button type="button" class="live-action" data-act="heartReaction" aria-label="하트 보내기">❤️</button><button type="button" class="live-action" data-act="reactionTray" aria-label="반응 열기" aria-expanded="false">😊</button>'}<button type="button" class="live-action" data-act="liveMenu" aria-label="더보기">⋯</button></form>`;
  return `<form class="chat-bar ${cls}" data-ref="chatForm">
    <button class="btn pchat-btn" type="button" data-act="chatToggle" data-ref="pchatBtn" aria-label="채팅 보이기·숨기기">${chatOn() ? '💬' : '💬끔'}</button>
    <input class="field" data-ref="chatInput" aria-label="모두에게 보낼 채팅" maxlength="${CHAT_MAX}" placeholder="모두에게 한마디 (${CHAT_MAX}자)" enterkeyhint="send" autocomplete="off" />
    <button class="btn primary" type="submit" data-ref="chatSend">보내기</button>
  </form>`;
}

function bindChat() {
  // 글을 쓰는 동안(입력칸에 커서가 있는 동안)만 ❤️·😊 를 접어 입력칸을 넓힌다
  // 접었던 단추는 입력칸에서 커서가 빠지고 조금 뒤에 되돌린다 — 곧바로 되돌리면 ➤ 를 누르는 순간(커서가 빠지는 순간) 단추들이 다시 나타나
  // ➤ 가 옆으로 밀려, 손을 뗄 때는 그 자리에 다른 단추가 있어 댓글이 보내지지 않았다(2026-12-09 전체 회귀에서 찾음)
  let typingOff = 0;
  q('[data-ref=chatInput]')?.addEventListener('focus', () => { clearTimeout(typingOff); q('.live-chat-bar')?.classList.add('typing'); });
  q('[data-ref=chatInput]')?.addEventListener('blur', () => { clearTimeout(typingOff); typingOff = setTimeout(() => { if (document.activeElement !== q('[data-ref=chatInput]')) q('.live-chat-bar')?.classList.remove('typing'); }, 350); });
  q('[data-ref=chatInput]')?.addEventListener('input', (e) => {
    q('.live-chat-bar')?.classList.toggle('has-text', !!e.target.value.trim());
    // 글자 수: 끝이 가까워지면(남은 15자부터) 입력칸 옆에 '52/60'
    const n = q('[data-ref=chatCount]');
    if (n) { const len = e.target.value.length; n.textContent = len >= CHAT_MAX - 15 ? `${len}/${CHAT_MAX}` : ''; n.classList.toggle('full', len >= CHAT_MAX); }
  });
  q('[data-ref=chatForm]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = q('[data-ref=chatInput]');
    const text = input?.value.trim();
    if (!text) return;
    if (Date.now() < S.chatUntil) return toast(`${Math.ceil((S.chatUntil - Date.now()) / 1000)}초 뒤에 다시 보낼 수 있어요`, true);
    if (send({ t: 'chat', text })) {
      input.value = '';
      q('.live-chat-bar')?.classList.remove('has-text');
      setRef('chatCount', '');
      S.chatUntil = Date.now() + CHAT_GAP_MS;
      updateChatSend();
    }
  });
}

// 채팅 보내기 단추: 기다리는 동안 남은 초
function updateChatSend() {
  const b = q('[data-ref=chatSend]');
  if (!b) return;
  const left = S.chatUntil - Date.now();
  const live = !!b.closest('.live-chat-bar');
  // 라이브 댓글 줄: 기다리는 동안 ➤ 대신 남은 초(끄지 않는다 — 눌러도·엔터를 쳐도 '몇 초 뒤에' 안내가 뜨게. 꺼 두면 엔터도 먹지 않아 고장처럼 보였다)
  const txt = left > 0 ? (live ? String(Math.ceil(left / 1000)) : `${Math.ceil(left / 1000)}초`) : live ? '➤' : '보내기';
  if (b.textContent !== txt) b.textContent = txt;
  if (live) {
    b.classList.toggle('wait', left > 0);
    b.setAttribute('aria-label', left > 0 ? `${Math.ceil(left / 1000)}초 뒤에 보낼 수 있어요` : '댓글 보내기');
    q('.live-chat-bar')?.classList.toggle('cooling', left > 0);
  } else b.disabled = left > 0;
}

function topBar() {
  return `<header class="top">
    ${logoHtml()}
    <span class="top-info">방 <b>${CODE}</b> · 접속 <b data-ref="online">-</b>명</span>
    ${soundBtn()}
  </header>`;
}

function countHtml(sub = '') {
  return `<section class="count">
    <div class="count-num outlined" data-timer></div>
    <div class="bar"><i data-timerbar></i></div>
    ${sub ? `<div class="count-sub">${sub}</div>` : ''}
  </section>`;
}

const stageSlot = (cls = '', over = '') => `<div class="stage-slot ${cls}" data-stage>${over}</div>`;

// 판 소개 카드(카운트다운 동안 무대 위에): STAGE 번호 · 맵 이름 · 설명 · 남은 사람·범위·시간
function introHtml() {
  const st = S.st;
  const sec = st.ms.round / 1000;
  const secTxt = Number.isInteger(sec) ? sec : sec.toFixed(1);
  const label = st.rep ? `패자부활전${st.rep > 1 ? ` ${st.rep}` : ''}` : `STAGE ${st.round}`;
  if (st.kind === 'rps') {
    return `<div class="intro-card final"><div class="ic-stage">${label}</div><div class="ic-title outlined">${st.want > 1 ? '마지막 한 자리!' : '가위바위보 결승'}</div>
      <div class="ic-desc">${is3dRoom() ? '지면 뿅망치!' : '지면 얼음이 깨져 풍덩!'} 가위·바위·보 중 하나</div><div class="ic-info">${secTxt}초</div></div>`;
  }
  const th = stageInfo(st.round);
  const seats = st.want > 1 ? ` · 우승 ${fmt(st.need)}자리` : '';
  const how = preRound(st, st.round) ? '미리 고른 숫자로 출발!' : `${secTxt}초`;
  return `<div class="intro-card ${th.mood}"><div class="ic-stage">${label}</div><div class="ic-title outlined">${th.title}</div>
    <div class="ic-desc">${th.desc}</div><div class="ic-info">${fmt(st.alive)}명 · 1 ~ ${fmt(st.range)} · ${how}${seats}</div></div>`;
}

// 판이 열리는 순간 무대 위에 GO!
// 판마다 한 번만(숫자를 빨리 내서 화면이 바뀌어도 다시 뜨지 않게)
function goHtml() {
  const key = `${S.st?.gameNo}:${S.st?.round}`;
  if (Date.now() - (S.goAt ?? 0) > 1500 || S.goShown === key) return '';
  S.goShown = key;
  return '<div class="go-pop outlined">GO!</div>';
}

function statsHtml(L) {
  if (!L) return '';
  if (L.kind === 'rps') return '';
  // 무궁화: 참가 · 로아에게 닿음 · 걸림 · 가까워서 우승
  if (L.kind === 'worm') return `<div class="stats"><div class="stat"><b>${fmt(L.entrants)}</b><span>참가</span></div><div class="stat good"><b>${fmt(L.arrived)}</b><span>바닥 도착</span></div><div class="stat warn"><b>${fmt(L.fill)}</b><span>깊이로 우승</span></div></div>`;
  if (L.kind === 'mugung') {
    return `<div class="stats">
      <div class="stat"><b>${fmt(L.entrants)}</b><span>참가</span></div>
      <div class="stat good"><b>${fmt(L.arrived)}</b><span>로아에게 닿음</span></div>
      <div class="stat bad"><b>${fmt(L.caught)}</b><span>걸림(뿅망치)</span></div>
      ${L.fill ? `<div class="stat warn"><b>${fmt(L.fill)}</b><span>가장 가까이 와서 우승</span></div>` : ''}
    </div>`;
  }
  return `<div class="stats">
    <div class="stat"><b>${fmt(L.entrants)}</b><span>이번 판</span></div>
    <div class="stat good"><b>${fmt(L.survivorCount)}</b><span>${L.voided ? (L.pre ? '모두 통과' : '다시 해요') : L.race ? '로아 앞 도착' : '무사'}</span></div>
    <div class="stat bad"><b>${fmt(L.dup)}</b><span>겹쳐서 탈락</span></div>
    <div class="stat warn"><b>${fmt(L.timeout)}</b><span>시간 초과</span></div>
    ${L.villain?.length ? `<div class="stat villain"><b>${fmt(L.villain.length)}</b><span>심술쟁이 저격</span></div>` : ''}
    ${L.savior?.length ? `<div class="stat savior"><b>${fmt(L.savior.length)}</b><span>수호천사 부활</span></div>` : ''}
    ${L.race?.late ? `<div class="stat gate"><b>${fmt(L.race.late)}</b><span>로아 성문 마감(달리기에서 늦음)</span></div>` : ''}
  </div>`;
}

function noticeHtml(L) {
  if (!L) return '';
  let text = '';
  if (L.kind === 'worm') return `<div class="notice">${L.why === 'time' ? `45초가 지났어요. 가장 깊이 판 ${fmt(L.fill)}명이 남은 자리에 우승!` : `${fmt(L.arrived)}명이 먼저 바닥에 닿았어요!`}</div>`;
  if (L.kind === 'mugung') {
    text =
      L.why === 'full'
        ? `노래 ${fmt(L.songs)}번째에 ${fmt(L.arrived)}명이 로아에게 닿았어요!`
        : L.why === 'time'
          ? `노래 ${fmt(L.songs)}번이 다 끝났어요! ${L.arrived ? `로아에게 닿은 ${fmt(L.arrived)}명 · ` : ''}가장 가까이 온 ${fmt(L.fill)}명이 우승`
          : '남은 사람이 우승 자리만큼이라 모두 우승!';
    return `<div class="notice">${text}</div>`;
  }
  if (L.kind === 'rps') {
    if (L.idle) text = '둘 다 안 냈어요. 다시 해요!';
    else if (L.draw) {
      const p = L.picks?.[0]?.[2];
      text = `둘 다 ${RPS_NAME[p] ?? ''}! 비겼어요. 다시 해요`;
    } else if (L.loserId == null && L.timeouts?.length) text = `${esc(L.timeouts[0][1])}님이 시간 안에 못 냈어요`;
  } else if (L.idle) text = L.pre ? '아무도 숫자를 안 골랐어요. 이번 단계는 무효 — 모두 다음 단계로!' : '아무도 숫자를 내지 않았어요. 무효! 다시 해요';
  else if (L.voided) text = L.pre ? '낸 사람이 모두 겹쳤어요. 이번 단계는 무효 — 모두 다음 단계로!' : '낸 사람이 모두 겹쳤어요. 무효! 같은 사람끼리 다시 해요';
  else if (L.slowest) {
    text = L.pre
      ? `모두 안 겹쳐서 세 숫자를 가장 늦게 낸 ${esc(L.slowest.name)}님(${L.slowest.pick})이 탈락했어요!`
      : `모두 안 겹쳐서 가장 늦게 낸 ${esc(L.slowest.name)}님(${L.slowest.pick})이 미끄러졌어요!`;
  }
  // 빌런 심술쟁이(너무 많이 살아남은 판, 저절로)
  if (L.villain?.length) {
    const vt = `살아남은 사람이 많아서 심술쟁이가 ${fmt(L.villain.length)}명을 저격했어요! ${L.villain
      .slice(0, 5)
      .map(([, name, pick]) => `${esc(name)}(${pick})`)
      .join(' · ')}`;
    text = text ? `${text}<br />${vt}` : vt;
  }
  // 부활 수호천사(통과한 사람이 적은 판, 저절로)
  if (L.savior?.length) {
    const why = L.saviorRace ? '로아에게 달릴 사람이 우승 자리보다 적어서' : '통과한 사람이 적어서';
    const how = L.saviorRace ? '되살려 같이 달리게 했어요' : '되살렸어요';
    const back = L.savior.filter((s) => s[4]).length; // 앞 단계에서 떨어졌던 사람(미리 고른 게임 3단계)
    const st = `${why} 수호천사가 ${fmt(L.savior.length)}명을 ${how}${back ? `(앞 단계에서 떨어진 ${fmt(back)}명 포함)` : ''}! ${L.savior
      .slice(0, 5)
      .map(([, name, pick]) => `${esc(name)}${pick != null ? `(${pick})` : ''}`)
      .join(' · ')}`;
    text = text ? `${text}<br />${st}` : st;
  }
  // 로아에게 달리기(구명보트 판): 섬에 닿은 사람 가운데 무작위로 남은 자리만큼만 로아 앞에
  if (L.race) {
    const late = (L.race.lateList ?? [])
      .slice(0, 5)
      .map(([, name, pick]) => `${esc(name)}${pick != null ? `(${pick})` : ''}`)
      .join(' · ');
    const rt = L.race.late
      ? `로아 섬에 닿은 ${fmt(L.race.runners)}명이 로아에게 달렸어요! 먼저 닿은 ${fmt(L.race.arrive)}명만 로아 앞에 서고 ${fmt(L.race.late)}명은 성문에 막혔어요${late ? ` — 아깝다! ${late}` : ''}`
      : `로아 섬에 닿은 ${fmt(L.race.runners)}명이 모두 로아 앞까지 달려왔어요!`;
    text = text ? `${text}<br />${rt}` : rt;
    // 성문이 늦게 닫혀 한 명 더(맨 뒤 우승자와 그 사람이 다음 판 가위바위보로 마지막 자리)
    if (L.race.duel) text += `<br />창살이 늦게 닫혀 한 명 더 들어왔어요! 마지막 한 자리는 가위바위보로 — <b>${esc(L.race.duel[0][1])}</b> vs <b>${esc(L.race.duel[1][1])}</b>`;
  }
  // 우승자 수를 정한 게임: 이번 판에서 우승이 확정됐거나 패자부활전으로 넘어갈 때
  let win = '';
  if (L.after === 'repechage') {
    win = `우승 확정 ${fmt(L.clinched)}명! 남은 <b>${fmt(L.need)}자리</b>는 패자부활전으로 — 이번 판에 떨어진 ${fmt(L.pool)}명이 다시 겨뤄요`;
  } else if (L.race?.duel && L.after === 'round') {
    win = `${L.clinched ? `우승 확정 ${fmt(L.clinched)}명! ` : ''}마지막 한 자리는 <b>가위바위보</b>로 정해요`;
  } else if (L.after === 'end' && L.clinched) win = '우승자가 모두 정해졌어요!';
  else if (L.after === 'end') win = '두 판 내리 아무도 안 내서 게임이 끝났어요';
  return `${text ? `<div class="notice">${text}</div>` : ''}${win ? `<div class="notice win">${win}</div>` : ''}`;
}

function survivorsHtml(L, big = false) {
  if (!L || L.kind === 'rps') return '';
  const shown = L.survivors.slice(0, big ? 60 : 24);
  if (!shown.length) return '';
  const more = L.survivorCount - shown.length;
  return `<div class="card">
    <div class="small muted" style="margin-bottom:6px">${L.clinched ? '우승 확정' : L.voided ? '다시 하는 사람' : '살아남은 사람'}</div>
    <div class="chips">${shown
      .map(([, name, pick]) => `<span class="chip good">${esc(name)}${pick != null ? ` <b>${pick}</b>` : ''}</span>`)
      .join('')}${more > 0 ? `<span class="chip">외 ${fmt(more)}명</span>` : ''}</div>
  </div>`;
}

function myCard() {
  const L = S.last;
  const me = S.me;
  if (!me.id || !L) {
    return `<div class="mycard card"><div></div><div><div class="title">구경 중</div><p class="muted">이번 게임은 구경만 할 수 있어요</p></div></div>`;
  }
  const pick = me.pickRound === L.round ? me.pick : null;
  const rps = L.kind === 'rps';
  const group = !rps && pick != null ? (L.crowds ?? []).find(([n]) => n === pick) : null;
  // 나와 겹친 사람: 버튼을 누르면 카드 아래에 펼쳐진다(2026-10-17 사장님)
  const dup = group ? dupHtml(group, me.id) : null;
  let cls;
  let pose;
  let title;
  let text;
  let extra = '';
  if (me.won === L.round) {
    cls = 'win';
    pose = 'cheer';
    title = '우승 확정!';
    text = rps ? `${RPS_NAME[pick]}로 이겼어요` : pick != null ? `${pick}번을 나 혼자 골랐어요` : '끝까지 살아남았어요';
    if (L.race) {
      const k = (L.survivors ?? []).findIndex(([id]) => id === me.id);
      text = `로아에게 달려 ${k >= 0 ? `${k + 1}등으로 ` : ''}로아 앞에 닿았어요${pick != null ? ` (${pick})` : ''}`;
    }
  } else if (me.elimRound === L.round) {
    cls = 'bad';
    pose = 'fall';
    title = '탈락!';
    if (me.elimReason === 'dup') {
      text = `${pick}번에 ${L.counts[pick - 1]}명이 몰렸어요`;
      extra = dup?.btn ?? '';
    } else if (me.elimReason === 'slow') text = `모두 안 겹쳤는데 내가 가장 늦게 냈어요 (${pick})`;
    else if (me.elimReason === 'villain') text = `${pick}번에 혼자 살아남았는데 심술쟁이의 '반려' 도장에 맞았어요`;
    else if (me.elimReason === 'gate') text = `로아 섬까지 갔는데 성문이 닫혔어요! 먼저 닿은 ${fmt(L.race?.arrive ?? L.survivorCount)}명만 로아 앞에${pick != null ? ` (${pick})` : ''}`;
    else if (me.elimReason === 'rps') {
      const mine = L.picks?.find(([id]) => id === me.id)?.[2];
      const theirs = L.picks?.find(([id]) => id !== me.id)?.[2];
      text = `${RPS_NAME[mine]}로 ${RPS_NAME[theirs]}에 졌어요`;
    } else text = L.pre ? '세 숫자를 시간 안에 못 골랐어요' : '시간 안에 못 냈어요';
    if (L.after === 'repechage') extra += `<p class="with"><b>패자부활전 기회!</b> 남은 ${fmt(L.need)}자리를 두고 다시 겨뤄요</p>`;
  } else if (me.alive) {
    if (L.idle) {
      cls = 'void';
      pose = 'worry';
      title = '무효 판';
      text = L.pre ? '아무도 안 골랐어요. 모두 다음 단계로!' : '아무도 안 냈어요. 다시 해요!';
    } else if (L.voided) {
      cls = 'void';
      pose = 'worry';
      title = rps ? '비겼어요' : '무효 판';
      text = rps ? `둘 다 ${RPS_NAME[pick] ?? ''}! 다시 해요` : L.pre ? `다 같이 겹쳤어요 (${pick}). 이번 단계는 무효 — 다음 단계로!` : `다 같이 겹쳤어요 (${pick}). 같은 사람끼리 다시!`;
      extra = dup?.btn ?? '';
    } else if (L.savior?.some(([id]) => id === me.id)) {
      cls = 'good';
      pose = 'cheer';
      title = '부활!';
      text = `떨어졌는데 수호천사가 되살려 줬어요${pick != null ? ` (${pick})` : ''}`;
    } else {
      cls = 'good';
      pose = 'cheer';
      title = '무사!';
      text = rps ? `${RPS_NAME[pick]}로 이겼어요` : `${pick}번을 나 혼자 골랐어요`;
    }
  } else if (me.won) {
    cls = 'win';
    pose = 'cheer';
    title = '우승 확정!';
    text = `${me.won}번째 판에서 우승이 정해졌어요. 남은 자리를 구경해요`;
  } else {
    cls = 'watch';
    pose = 'idle';
    title = '구경 중';
    text = me.elimRound ? `${me.elimRound}번째 판에서 탈락했어요` : '이번 판에는 안 나갔어요';
  }
  const card = `<div class="mycard card ${cls}"><img alt="" src="${charURL(me.id, pose)}" /><div><div class="title">${title}</div><p>${text}</p>${extra}</div></div>`;
  return extra.includes('data-act="dup"') ? card + dup.list : card;
}

// 나와 같은 숫자를 낸 사람 — 서버가 숫자마다 60명까지 이름을 싣는다
function dupHtml([, count, list], meId) {
  const others = list.filter(([id]) => id !== meId);
  const more = count - 1 - others.length;
  return {
    btn: `<button class="btn tiny dup-btn" type="button" data-act="dup" data-ref="dupBtn">나와 겹친 사람 ${fmt(count - 1)}명 보기 ▼</button>`,
    list: `<section class="card dup-list hidden" data-ref="dupList">
      <div class="small muted">나와 같은 숫자를 고른 사람</div>
      <div class="dup-people">${others
        .map(([id, name]) => `<span class="dup-person"><img alt="" src="${charURL(id, 'fall')}" /><b>${esc(name)}</b></span>`)
        .join('')}${more > 0 ? `<span class="chip">외 ${fmt(more)}명</span>` : ''}</div>
    </section>`,
  };
}

// 우승자 — 한 명이면 크게, 여러 명이면 모아서
function winnersHtml() {
  const st = S.st;
  const list = S.winners;
  const count = st.winnerCount ?? list.length;
  const mine = !!(S.me.id && S.me.won);
  const gave = new Map((st.yields ?? []).map(([, botName, id]) => [id, botName])); // 봇에게 양보받은 사람 → 봇 이름
  const early = st.endReason === 'idle' && count < st.want ? `<div class="w-sub">두 판 내리 아무도 안 내서 일찍 끝났어요 (목표 ${fmt(st.want)}명)</div>` : '';
  if (!count) {
    return `<section class="winner card"><div class="w-label">게임 끝</div>
      <div class="w-sub">아무도 내지 않아 우승자 없이 끝났어요</div></section>`;
  }
  if (count === 1 && list[0]) {
    const [id, name, pick] = list[0];
    const rock = ['rock', 'marble', 'mugung', 'worm'].includes(S.last?.kind);
    const how =
      S.last?.kind === 'rps'
        ? '가위바위보로'
        : S.last?.kind === 'worm'
          ? S.last.arrived ? '땅굴 바닥에 가장 먼저 닿아' : '땅굴을 가장 깊이 파서'
        : S.last?.kind === 'mugung'
          ? pick
            ? `로아에게 가장 먼저 닿아 · 노래 <b>${fmt(S.last.songs)}</b>번 만에`
            : '로아에게 가장 가까이 와서'
        : S.last?.kind === 'marble'
          ? '구슬 레이스 당첨 등수로 들어와'
          : rock
            ? '돌 굴리기에서 끝까지 버텨'
            : S.last?.race
              ? '로아에게 달리기로'
              : `마지막 숫자 <b>${pick ?? '-'}</b>`;
    return `<section class="winner card${mine ? ' mine' : ''}">
      <img alt="" src="${charURL(id, 'cheer')}" />
      <div class="w-label">${mine ? '내가 우승했어요!' : '우승'}</div>
      <div class="w-name outlined">${esc(name)}</div>
      <div class="w-sub">${gave.has(id) ? `<b>♥ ${esc(gave.get(id))}의 양보</b>로 우승` : `${how} · <b>${fmt(st.startedWith)}</b>명 중 ${(S.last?.kind === 'marble' || S.last?.kind === 'mugung' || S.last?.kind === 'worm') && pick ? `<b>${fmt(pick)}</b>` : 1}등`}${rock ? '' : ` · <b>${st.round}</b>판 만에`}</div>
      ${st.gift ? `<div class="w-gift">🎁 ${esc(st.gift)}</div>` : ''}
      ${early}
    </section>`;
  }
  const shown = list.slice(0, 60);
  const more = count - shown.length;
  return `<section class="winner card many${mine ? ' mine' : ''}">
    <div class="w-label">${mine ? '내가 우승했어요!' : '우승'}</div>
    <div class="w-name outlined">${fmt(count)}명</div>
    ${st.gift ? `<div class="w-gift">🎁 ${esc(st.gift)}</div>` : ''}
    <div class="w-grid">${shown
      .map(([id, name, pick]) => `<div class="w-one${id === S.me.id ? ' me' : ''}"><img alt="" src="${charURL(id, 'cheer')}" /><b>${esc(name)}</b>${(S.last?.kind === 'marble' || S.last?.kind === 'mugung' || S.last?.kind === 'worm') && pick ? `<span class="w-rank">${fmt(pick)}등</span>` : S.last?.kind === 'mugung' && !gave.has(id) ? '<span class="w-rank">가까이</span>' : ''}${gave.has(id) ? `<span class="w-yield">♥ ${esc(gave.get(id))}의 양보</span>` : ''}</div>`)
      .join('')}${more > 0 ? `<div class="w-one more">외 ${fmt(more)}명</div>` : ''}</div>
    <div class="w-sub"><b>${fmt(st.startedWith)}</b>명 중 ${fmt(count)}명${S.last?.kind === 'rock' ? ' · 돌 굴리기에서 끝까지 버텼어요' : S.last?.kind === 'marble' ? ` · 구슬 레이스 당첨 등수 ${rankList(S.last.ranks)}등` : S.last?.kind === 'mugung' ? ` · 무궁화 꽃 노래 <b>${fmt(S.last.songs)}</b>번 만에` : S.last?.kind === 'worm' ? ` · 지렁이 땅굴, 바닥 도착 ${fmt(S.last.arrived)}명` : ` · <b>${st.round}</b>판 만에`}${st.rep ? ` · 패자부활전 ${st.rep}번` : ''}</div>
    ${early}
  </section>`;
}

function confetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const scale = 4;
  c.width = Math.ceil(innerWidth / scale);
  c.height = Math.ceil(innerHeight / scale);
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const colors = ['#ffd23f', '#4cc38a', '#ff6f91', '#4dabf7', '#ffffff', '#ffa94d'];
  const parts = Array.from({ length: 90 }, () => ({
    x: Math.random() * c.width,
    y: -Math.random() * c.height * 0.6,
    vx: (Math.random() - 0.5) * 0.5,
    vy: 0.5 + Math.random() * 0.8,
    s: 1 + Math.round(Math.random()),
    color: colors[(Math.random() * colors.length) | 0],
  }));
  const start = performance.now();
  const frame = (t) => {
    const el = t - start;
    g.clearRect(0, 0, c.width, c.height);
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s + (Math.floor(t / 150 + p.x) % 2));
    }
    if (el < 5000) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

// ── 숫자·가위바위보 입력 ──────────────────────────────
// masked: 방장 큰 화면에서 내는 숫자는 점으로 가린다(화면을 보는 사람이 많으니까)
const input = { masked: false };

function keypadHtml(mini = false) {
  return `<div class="keypad${mini ? ' mini' : ''}">
    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}
    <button type="button" data-k="del" aria-label="지우기">◀</button>
    <button type="button" data-k="0">0</button>
    <button type="button" data-k="ok" class="ok">내기</button>
  </div>`;
}

function rpsHtml(mini = false) {
  return `<div class="rps${mini ? ' mini' : ''}">
    ${[1, 2, 3].map((n) => `<button type="button" data-rps="${n}"><img alt="" src="${rpsURL(n)}" />${RPS_NAME[n]}</button>`).join('')}
  </div>`;
}

function bindInput() {
  q('.keypad')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]');
    if (b) pressKey(b.dataset.k);
  });
  q('.pk3-slots')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-slot]');
    if (b) pick3Slot(Number(b.dataset.slot));
  });
  q('.rps')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-rps]');
    if (b) pickRps(Number(b.dataset.rps));
  });
  drawDisplay();
}

function canPick() {
  const st = S.st;
  return st && st.phase === 'round' && S.me.id && S.me.alive && !S.me.won && S.me.pickRound !== st.round && !S.sending;
}

function pressKey(k) {
  if (S.st?.phase === 'pick3') return pressKey3(k);
  if (!canPick() || S.st.kind === 'rps') return;
  const range = S.st.range;
  if (k === 'ok') return submitPick();
  if (k === 'del') S.typed = S.typed.slice(0, -1);
  else if (/^\d$/.test(k)) {
    if (S.typed.length >= String(range).length) return;
    if (S.typed === '' && k === '0') return;
    S.typed += k;
  }
  play('click');
  drawDisplay();
}

function pickRps(n) {
  if (!canPick() || S.st.kind !== 'rps') return;
  S.sending = send({ t: 'pick', n });
  if (S.sending) play('submit');
}

function drawDisplay() {
  if (S.st?.phase === 'pick3') return drawPick3();
  const el = q('[data-ref=display]');
  if (!el) return;
  const range = S.st.range;
  const over = S.typed !== '' && Number(S.typed) > range;
  el.textContent = S.typed ? (input.masked ? '●'.repeat(S.typed.length) : S.typed) : '?';
  el.classList.toggle('empty', !S.typed);
  el.classList.toggle('bad', over);
  const hint = q('[data-ref=hint]');
  if (hint) {
    hint.textContent = S.sending
      ? '보내는 중…'
      : over
        ? `${fmt(range)}보다 클 수 없어요`
        : S.typed
          ? '내기를 누르면 확정! 못 고쳐요'
          : input.masked
            ? '내가 고른 숫자는 화면에 점으로만 보여요'
            : '남과 안 겹칠 숫자를 골라요';
  }
}

function submitPick() {
  const range = S.st.range;
  const n = Number(S.typed);
  if (!S.typed || n < 1 || n > range) return toast(`1 ~ ${fmt(range)} 사이 숫자를 넣어 주세요`, true);
  S.sending = send({ t: 'pick', n });
  if (S.sending) play('submit');
  drawDisplay();
}

// ── 3D 방 미리 고르기: 1·2·3단계 숫자 세 칸 ──────────
// 칸을 눌러 고르거나, 숫자를 다 쓰면(한 자리 더 붙일 수 없으면) 다음 빈 칸으로 넘어간다. 세 칸이 다 맞으면 저절로 낸다(autoPick3 —
// 2026-11-02 사장님 "핸드폰에서 제출하기 버튼이 잘 안 보여서 … 번호를 다 누르면 자동으로 제출되게") · '세 개 내기'는 바로 내기.
// 낸 뒤에는 '수정하기'로 다시 열어 고친다(낸 숫자가 칸에 채워진다 — 찬 칸을 누르고 쓰면 그 칸이 바뀐다) · 마감 0.7초 앞에 못 냈으면 lastPick3.
function pick3InputHtml(mini = false) {
  const R = S.st.ranges ?? [];
  const edit = S.pk3edit && S.me.picks;
  return `<div class="pk3${mini ? ' mini' : ''}">
    ${edit ? '<div class="pk3-edit-bar"><b>고치는 중</b> <button class="btn tiny" type="button" data-act="pk3keep">그대로 두기</button></div>' : ''}
    <div class="pk3-slots">${R.map(
      (r, i) => `<button type="button" class="pk3-slot" data-slot="${i}">
        <span class="pk3-st">${i + 1}단계 <small>${esc(stageShort(i + 1))}</small></span>
        <b class="pk3-val empty" data-ref="pk3v${i}">?</b>
        <span class="pk3-rg">1 ~ ${fmt(r)}</span>
      </button>`,
    ).join('')}</div>
    <div class="hint" data-ref="hint"></div>
    ${keypadHtml(mini)}
  </div>`;
}

// 깜짝 규칙 알림(2026-10-18 밤 사장님 "판마다 깜짝 규칙: 황금 번호, 짝꿍 판 같은 것"): 게임마다 1·2단계 가운데 한 단계 — 서버 st.twist { stage, kind }.
// 숫자를 고르기 전에 알린다(짝꿍 판이면 같이 고를 사람끼리 짝을 맞출 수 있다) · 황금 번호가 몇 번인지는 그 단계 결과 때 무대가 보여 준다
const TWIST_INFO = {
  pair: { name: '짝꿍 판', rule: '둘까지는 겹쳐도 같이 살아요!', short: '둘까지 같이 살아요' },
  gold: { name: '황금 번호', rule: '숨은 번호 하나는 겹쳐도 모두 살아요!', short: '숨은 번호는 겹쳐도 살아요' },
};
// mini: 폰 세 숫자 고르기 — 한 줄로 작게(키패드가 한 화면에 들어가게)
function twistHtml(cls = '', mini = false) {
  const tw = S.st?.twist;
  const T = tw && TWIST_INFO[tw.kind];
  if (!T) return '';
  if (mini) return `<div class="twist mini ${cls}">⚡ <b>${tw.stage}단계 ${T.name}</b> — ${T.short}</div>`;
  return `<div class="twist ${cls}"><b class="twist-tag">⚡ 깜짝 규칙</b> <span><b>${tw.stage}단계 ${esc(stageShort(tw.stage))}</b> · <b class="twist-name">${T.name}</b> — ${T.rule}</span></div>`;
}

// 낸 뒤: 단계마다 고른 숫자(폰에서만 — 방송 화면에는 안 보인다)
function picksDoneHtml(picks) {
  return `<div class="pk3-done">${picks.map((n, i) => `<span><small>${i + 1}단계 ${esc(stageShort(i + 1))}</small><b>${fmt(n)}</b></span>`).join('')}</div>`;
}

function canPick3() {
  const st = S.st;
  return st && st.phase === 'pick3' && S.me.id && S.me.alive && (!S.me.picks || S.pk3edit) && !S.sending;
}

// 세 숫자 고르기 상태 비우기: 고치는 중 · 저절로 내기 기다림 · 보낸 표시
function pick3Reset() {
  clearTimeout(S.pk3timer);
  S.pk3timer = null;
  S.pk3edit = false;
  S.pk3sent = false;
}

// 칸 숫자가 맞나 · 더 붙일 수 없나(자릿수가 찼거나 한 자리 더 붙이면 범위를 넘는다)
const pk3Ok = (v, r) => v !== '' && Number(v) >= 1 && Number(v) <= r;
const pk3Full = (v, r) => v.length >= String(r).length || Number(v) * 10 > r;

// 세 칸이 다 맞으면 저절로 낸다: 지금 칸에 숫자를 더 붙일 수 없으면 0.4초 뒤, 더 붙일 수 있으면(예: 1~30 칸에 '1') 1.5초 기다렸다가.
// 그사이 누르면 다시 센다 · 남은 시간이 짧으면 기다리지 않는다
function autoPick3(wait = null) {
  clearTimeout(S.pk3timer);
  S.pk3timer = null;
  if (!canPick3()) return;
  const P = pick3State();
  const R = S.st.ranges;
  if (!P.vals.every((v, j) => pk3Ok(v, R[j]))) return;
  const ms = Math.min(wait ?? (pk3Full(P.vals[P.at], R[P.at]) ? 400 : 1500), Math.max(0, remaining() - 1200));
  S.pk3timer = setTimeout(() => {
    S.pk3timer = null;
    const Q = pick3State();
    const R2 = S.st?.ranges;
    if (canPick3() && R2 && Q.vals.every((v, j) => pk3Ok(v, R2[j]))) sendPick3(Q.vals.map(Number));
    else drawPick3();
  }, ms);
  drawPick3();
}

function sendPick3(nums) {
  clearTimeout(S.pk3timer);
  S.pk3timer = null;
  S.sending = send({ t: 'picks', n: nums });
  if (S.sending) {
    S.pk3sent = true;
    play('submit');
  }
  drawPick3();
}

// 마감 0.7초 앞까지 못 냈으면: 처음 내는 중이면 쓴 칸은 그대로 · 빈(틀린) 칸은 무작위로 채워 낸다(아무것도 안 썼으면 서버가 무작위로 채운다).
// 고치는 중이면 세 칸이 다 맞을 때만 다시 낸다(아니면 먼저 낸 그대로)
function lastPick3() {
  if (!canPick3() || S.pk3last === S.st.gameNo) return;
  S.pk3last = S.st.gameNo;
  const P = pick3State();
  const R = S.st.ranges;
  const ok = P.vals.map((v, j) => pk3Ok(v, R[j]));
  if (S.me.picks) {
    if (ok.every(Boolean)) sendPick3(P.vals.map(Number));
    return;
  }
  if (!ok.some(Boolean)) return;
  const rnd = [];
  const nums = P.vals.map((v, j) => {
    if (ok[j]) return Number(v);
    rnd.push(j + 1);
    return 1 + Math.floor(Math.random() * R[j]);
  });
  sendPick3(nums);
  if (rnd.length) toast(`시간이 다 돼서 ${rnd.join('·')}단계는 무작위로 넣었어요`);
}

// 낸 뒤 '수정하기' 단추(폰 · 방장 참가 칸)
function pick3EditBtn(cls = 'primary') {
  return `<button class="btn ${cls} pk3-edit" type="button" data-act="pk3edit">수정하기</button>`;
}

function pick3State() {
  const R = S.st?.ranges ?? [];
  if (!S.pk3 || S.pk3.vals.length !== R.length) S.pk3 = { vals: R.map(() => ''), at: 0 };
  return S.pk3;
}

function pressKey3(k) {
  if (!canPick3()) return;
  const P = pick3State();
  const R = S.st.ranges;
  const i = P.at;
  if (k === 'ok') return okPick3();
  P.auto = false;
  if (k === 'del') {
    // 찬 칸을 누른 뒤 지우면 그 칸을 통째로
    if (P.replace) P.vals[i] = '';
    else if (P.vals[i]) P.vals[i] = P.vals[i].slice(0, -1);
    else if (i > 0) P.at = i - 1;
    P.replace = false;
  } else if (/^\d$/.test(k)) {
    // 찬 칸을 누른 뒤 쓰면 그 칸을 새로 쓴다(고치기)
    if (P.replace) {
      if (k === '0') return;
      P.vals[i] = '';
      P.replace = false;
    }
    const cur = P.vals[i];
    if (cur.length >= String(R[i]).length) return;
    if (cur === '' && k === '0') return;
    P.vals[i] = cur + k;
    // 더 붙일 수 없으면(자릿수가 찼거나 한 자리 더 붙이면 범위를 넘으면) 다음 빈 칸으로
    if (Number(P.vals[i]) <= R[i] && pk3Full(P.vals[i], R[i])) {
      const next = P.vals.findIndex((x, j) => j > i && x === '');
      if (next >= 0) {
        P.at = next;
        P.auto = true; // 저절로 넘어왔다 — 바로 '다음'을 눌러도 오류 없이 이 칸에 머문다
      }
    }
  }
  play('click');
  drawPick3();
  autoPick3(k === 'del' ? 1500 : null);
}

function okPick3() {
  const P = pick3State();
  const R = S.st.ranges;
  const okAt = (j) => P.vals[j] !== '' && Number(P.vals[j]) >= 1 && Number(P.vals[j]) <= R[j];
  const bad = P.vals.findIndex((_, j) => !okAt(j));
  // 세 칸 모두 맞다 — 바로 낸다
  if (bad < 0) return sendPick3(P.vals.map(Number));
  // 숫자를 넣어 저절로 다음 칸으로 넘어온 뒤 습관처럼 '다음'을 누른 것 — 빈 칸 오류를 띄우지 않는다
  if (P.auto && P.vals[P.at] === '') {
    P.auto = false;
    return;
  }
  if (okAt(P.at)) {
    P.at = bad; // 지금 칸이 맞으면 다음 빈(또는 틀린) 칸으로
    P.replace = false;
    play('click');
  } else toast(`${P.at + 1}단계는 1 ~ ${fmt(R[P.at])} 사이 숫자를 넣어 주세요`, true);
  drawPick3();
}

function pick3Slot(i) {
  if (!canPick3()) return;
  clearTimeout(S.pk3timer);
  S.pk3timer = null;
  const P = pick3State();
  P.at = i;
  P.replace = P.vals[i] !== ''; // 찬 칸을 누르면 새로 쓰는 숫자가 그 칸을 바꾼다
  play('click');
  drawPick3();
}

function drawPick3() {
  const R = S.st?.ranges;
  if (!R || !q('.pk3')) return;
  const P = pick3State();
  let all = true;
  R.forEach((r, i) => {
    const v = P.vals[i];
    const over = v !== '' && Number(v) > r;
    if (v === '' || over) all = false;
    const el = q(`[data-ref=pk3v${i}]`);
    if (el) {
      el.textContent = v ? (input.masked ? '●'.repeat(v.length) : v) : '?';
      el.classList.toggle('empty', !v);
      el.classList.toggle('bad', over);
    }
    q(`.pk3-slot[data-slot="${i}"]`)?.classList.toggle('on', i === P.at);
  });
  const edit = !!(S.pk3edit && S.me.picks);
  const ok = q('.pk3 .keypad [data-k=ok]');
  if (ok) ok.textContent = all ? (edit ? '다시 내기' : '세 개 내기') : '다음 ▶';
  ok?.classList.toggle('ready', all);
  const hint = q('[data-ref=hint]');
  if (hint) {
    const cur = P.vals[P.at];
    hint.textContent = S.sending
      ? '보내는 중…'
      : cur !== '' && Number(cur) > R[P.at]
        ? `${P.at + 1}단계는 ${fmt(R[P.at])}보다 클 수 없어요`
        : all && S.pk3timer
          ? '곧 저절로 내요 · 낸 뒤에도 고칠 수 있어요'
          : all
            ? edit
              ? '고칠 칸을 눌러 다시 써요 · 다 쓰면 저절로 다시 내요'
              : "'세 개 내기'를 누르면 바로 내요"
            : `${P.at + 1}단계 숫자 (1 ~ ${fmt(R[P.at])}) — 세 칸을 다 쓰면 저절로 내요`;
  }
}

document.addEventListener('keydown', (e) => {
  if (!q('.keypad, .rps') || e.target.closest?.('input, textarea')) return;
  if (S.st?.kind === 'rps' && /^[123]$/.test(e.key)) pickRps(Number(e.key));
  else if (/^\d$/.test(e.key)) pressKey(e.key);
  else if (e.key === 'Backspace') pressKey('del');
  else if (e.key === 'Enter') pressKey('ok');
  else return;
  e.preventDefault();
});

// ── 첫 화면 ──────────────────────────────────────────
let landingFeatures = null;
if (MODE === 'landing') {
  fetch('/api/features', { cache: 'no-store' })
    .then((r) => r.ok ? r.json() : null)
    .then((features) => { if (features) { landingFeatures = features; curKey = null; schedule(); } })
    .catch(() => {});
}

// 3D 레이스 방만 연다(2026-10-18 사장님 "3D 방만 쓸 거야, 3D 방만 배포해 줘") — 2D 방 만들기 버튼과 첫 화면 2D 무대(얼음판)는 뺐다.
// 참가 코드 칸도 뺐다(2026-10-19 사장님 "참가 코드 넣는 걸 지워 줘. 쓰지 않을 거야, 방은 1개만 개설될 거니까") — 참가자는 방장 화면의 QR·참가 주소로 들어온다.
function landingView() {
  return {
    key: 'landing',
    html: () => `<main class="page landing">
      <div class="hero-logo">${eventLogoHtml('hero')}</div>
      ${landingFeatures?.games === true ? `<p class="tag">${esc(BRAND.TAGLINE ?? '')}</p>` : ''}
      ${landingFeatures?.games === true ? '' : '<p class="landing-intro">오늘 행사는 QR 입장 · 우수 논문 투표 · 채팅으로 함께해요.</p>'}
      <div class="landing-box">
        <section class="card stack landing-card">
          <span class="landing-who">${landingFeatures?.games === true ? '게임을 진행하는 사람' : '행사 관리자'}</span>
          <h2>${landingFeatures?.games === true ? '방을 만들어 주세요' : '행사 방을 열어 주세요'}</h2>
          <p>${landingFeatures?.games === true ? '참가 링크(QR)를 나눠 주면 모두 자기 폰·PC에서 참가하고 결과도 각자 화면에서 봐요.' : '방을 만들면 큰 화면에 입장 QR이 나와요. 참가자는 QR을 찍어 자기 폰으로 들어옵니다.'}</p>
          <button class="btn big btn-3d" type="button" data-act="create3d">방 만들기</button>
          <div class="stack hidden" data-ref="keyBox">
            <input class="field" type="password" placeholder="관리자 비밀번호" aria-label="관리자 비밀번호" autocomplete="off" data-ref="keyInput" />
            <button class="btn primary" type="button" data-act="createWithKey">확인</button>
          </div>
        </section>
        ${landingFeatures?.games === true ? rules3dHtml() : ''}
      </div>
    </main>`,
  };
}

let createMode = '3d';
async function createRoom(mode = createMode) {
  createMode = mode;
  const key = store.get(KEY.hostKey) || '';
  let res;
  try {
    const headers = { 'content-type': 'application/json' };
    if (key) headers['x-host-key'] = key;
    res = await fetch('/api/rooms', { method: 'POST', headers, body: JSON.stringify({ mode }) });
  } catch {
    return toast('방을 만들지 못했어요. 인터넷 연결을 확인해 주세요', true);
  }
  if (res.status === 401) {
    q('[data-ref=keyBox]')?.classList.remove('hidden');
    q('[data-ref=keyInput]')?.focus();
    return toast(key ? '관리자 비밀번호가 맞지 않아요' : '관리자 비밀번호를 넣어 주세요', true);
  }
  if (!res.ok) return toast('방을 만들지 못했어요. 잠시 뒤 다시 해 주세요', true);
  const { code, hostToken } = await res.json();
  store.set(KEY.host(code), hostToken);
  location.href = `/host/${code}`;
}

function loadingView() {
  return {
    key: 'loading',
    html: () => `<main class="page"><div class="loading"><div class="spinner"></div><p>연결 중…</p></div></main>`,
  };
}

function closedView() {
  const host = MODE === 'host';
  return {
    key: 'closed',
    html: () => `<main class="page page-msg">
      <section class="card stack center">
        <h2>${S.st?.features?.games === true ? (host ? '게임을 완전히 끝냈어요' : '게임이 끝났어요') : (host ? '행사를 끝냈어요' : '행사가 끝났어요')}</h2>
        <p class="muted">${host ? '방을 닫았어요. 참가자가 모두 나갔고, 이 방 코드로는 다시 들어올 수 없어요.' : S.st?.features?.games === true ? '진행자가 게임을 마쳤어요. 참여해 줘서 고마워요!' : '함께해 주셔서 고맙습니다.'}</p>
        <a class="btn primary big" href="/">${host ? '새 방 만들기' : '첫 화면으로'}</a>
      </section>
    </main>`,
  };
}

function noRoomView() {
  return {
    key: 'noroom',
    html: () => `<main class="page page-msg">
      <section class="card stack center">
        <h2>방을 찾을 수 없어요</h2>
        <p class="muted">코드를 다시 확인하거나, 진행하는 사람에게 새 링크를 받아 주세요.</p>
        <a class="btn primary big" href="/">첫 화면으로</a>
      </section>
    </main>`,
  };
}

// ── 참가자 화면 ──────────────────────────────────────

function playView() {
  if (kickedNow()) return kickedView();
  if (is3dRoom()) return phone3dView();
  const st = S.st;
  const me = S.me;
  const joined = me.id > 0;
  if (st.phase === 'lobby') return joined ? waitView() : joinView();
  if (st.phase === 'ready') return readyView();
  if (st.phase === 'round') {
    if (joined && me.alive && !me.won) return me.pickRound === st.round ? sentView() : inputView();
    return watchView();
  }
  if (st.phase === 'reveal') return resultView();
  return doneView();
}

// 방장이 대기실에서 내보낸 폰(2026-11-03 밤): 그 게임 대기실 동안은 참가 칸을 보이지 않는다 — 새 게임이 열리면 다시 참가할 수 있다
const kickedNow = () => S.st?.phase === 'lobby' && !(S.me.id > 0) && store.get(KEY.kick(CODE)) === String(S.st.gameNo);

function kickedView() {
  const inner = `<section class="card stack center">
      <h2>관리자가 내보냈어요</h2>
      <p class="muted">이번 게임에는 이 폰으로 다시 참가할 수 없어요. 다음 게임이 열리면 다시 들어올 수 있어요.</p>
    </section>`;
  return { key: `p-kicked-${S.st.gameNo}`, html: () => (is3dRoom() ? phone3dPage(inner) : page({ stage: stageSlot(), side: inner })) };
}

// ── 3D 방 참가자 폰: 이름과 숫자만 낸다 ─────────────────
// 2026-10-17 사장님 "참가자는 숫자만 고를 수 있고 나머지는 전부 관리자만 보면 된다. 핸드폰은 이름과 숫자만 입력".
// 장면·결과·생존자 명단은 방송(방장 화면)으로만 본다 — 폰에는 무대·결과 카드·결과 알림이 없다.
// 다음 판이 열렸는데 숫자 판이 안 나오는 까닭(탈락·우승 확정)만 한 줄로 알린다. 결과가 막 나온 동안은 아무 말도 안 한다.
// (2026-12-05 사장님 "무대 로비 C안") 순서 표시만 갱신하며 투표·게임의 시작은 별도 단추로 한다.
function programLine(st = S.st) {
  const p = st?.program;
  if (!p?.steps?.[p.idx]) return '';
  if (p.steps[p.idx].k === 'vote') return st.vote?.status === 'open' ? `QR을 찍고 투표해 주세요 · ${fmt(st.vote?.total ?? 0)}명 투표` : `곧 투표를 시작해요 · ${fmt(st.joined ?? 0)}명 입장`;
  if (p.steps[p.idx].k === 'welcome') return `QR로 들어와 주세요 · ${fmt(st.joined ?? 0)}명 입장`;
  if (p.steps[p.idx].k === 'game') return '게임을 고르고 시작하면 모두 함께!';
  return '결과 발표';
}
function programBanner(st = S.st) {
  const label = st?.program?.steps?.[st.program.idx]?.label;
  return label ? `<b>지금: ${esc(label)}</b><small>${esc(programLine(st))}</small>` : '';
}
function programProgress(st = S.st) {
  const p = st?.program;
  if (!p) return '';
  return p.steps.map((s, i) => `<span class="${i < p.idx ? 'done' : i === p.idx ? 'now' : 'later'}">${i < p.idx ? '✓' : i === p.idx ? '▶' : '·'} ${esc(s.label)}</span>`).join('');
}

function phone3dPage(inner) {
  return `<main class="page phone3d"><header class="top">${eventLogoHtml()}${soundBtn()}</header>${inner}</main>`;
}

// 남은 시간(판 소개 카운트다운 · 숫자 고르기)
const phoneTimer = () => `<section class="count"><div class="count-num outlined" data-timer></div><div class="bar"><i data-timerbar></i></div></section>`;

function phone3dView() {
  const st = S.st;
  const me = S.me;
  const joined = me.id > 0;
  if (st.phase === 'lobby' && !joined) {
    return {
      key: 'p3-join',
      html: () => `<main class="live-join"><div class="live-join-bg"><div class="live-join-top"><span class="live-badge">● LIVE</span><span>👤 ${fmt(st.joined)}명 참여 중</span></div><h1>${esc(BRAND.EVENT)}</h1></div><section class="live-join-sheet" aria-label="행사 입장"><div class="sheet-handle"></div><div class="program-join" data-ref="programJoin">${programBanner()}</div><h2>이름을 정하고 들어가기</h2><p class="start-clock hidden" data-ref="startClock"></p><p class="gift-line hidden" data-ref="giftLine"></p>${joinFormHtml('들어가기')}<button class="btn guest-later" type="button" data-act="guestJoin">이름 없이 들어가기</button></section></main>`,
      mount: bindJoin,
    };
  }
  // 시작하자마자 20초: 1·2·3단계 숫자를 한꺼번에(낸 뒤 '수정하기'를 누르면 다시 이 화면)
  if (st.phase === 'pick3' && joined && me.alive && (!me.picks || S.pk3edit)) {
    const edit = !!me.picks;
    return {
      key: `p3-pick3-${st.gameNo}-${edit ? 'edit' : 'new'}`,
      html: () =>
        phone3dPage(
          `${phoneTimer()}<p class="ask">${edit ? '고칠 칸을 눌러 <b>다시</b> 골라요' : '단계마다 하나씩, 숫자 <b>세 개</b>를 골라요'}</p>${twistHtml('', true)}${pick3InputHtml()}`,
        ),
      mount() {
        input.masked = false;
        bindInput();
      },
    };
  }
  const rps = st.kind === 'rps';
  const sent = st.phase === 'round' && joined && me.alive && me.pickRound === st.round;
  if (st.phase === 'round' && joined && me.alive && !me.won && !sent) {
    return {
      key: `p3-input-${st.gameNo}-${st.round}`,
      html: () =>
        phone3dPage(`${phoneTimer()}
          <p class="ask">${rps ? '가위·바위·보 중 하나!' : `1 ~ <b>${fmt(st.range)}</b> 중 하나`}</p>
          ${rps ? rpsHtml() : `<div class="display empty" data-ref="display">?</div><div class="hint" data-ref="hint"></div>${keypadHtml()}`}`),
      mount() {
        input.masked = false;
        bindInput();
      },
    };
  }
  // 무궁화: 판 소개부터 노래가 끝날 때까지 큰 '꾹 누르기' 단추 화면(구경하는 사람은 단추 없이 노래만)
  if (st.kind === 'mugung' && (st.phase === 'ready' || st.phase === 'mugung')) return mgPhoneView();
  if (st.kind === 'worm' && (st.phase === 'ready' || st.phase === 'worm' || st.phase === 'reveal' || st.phase === 'done')) return wormPhoneView();
  // 3D 를 켤 수 있는 폰: 내 캐릭터를 따라가는 3D 무대(못 켜는 기기는 아래 글자 화면)
  if (phoneFollow()) return phone3dFollowView();
  // (2026-12-09) 3D 를 못 켜는 폰 · 느려서 3D 를 끈 폰의 대기실: 같은 라이브 화면에서 3D 자리만 가벼운 그림으로(윗줄·댓글·이름 시트·더보기·투표는 그대로)
  if (st.phase === 'lobby' && joined) return phone3dFollowView(true);
  let title = '잠깐만요';
  let text = '';
  let big = '';
  let timer = '';
  let extra = '';
  let after = '';
  if (st.phase === 'lobby') {
    title = '참가 완료!';
    text =
      st.game === 'rock'
        ? '진행자가 시작하면 돌이 굴러가요! 고르는 것 없이 끝까지 매달려 있으면 우승. 이 화면을 켜 두세요.'
        : st.game === 'marble'
          ? '진행자가 시작하면 내 구슬이 굴러가요! 탈락 없이 모두 결승선까지 — 관리자가 정한 등수로 들어오면 우승. 이 화면을 켜 두세요.'
          : st.game === 'worm'
            ? '게임이 시작되면 이 화면의 큰 단추를 연타해서 땅굴을 파요. 결과도 여기서 봐요.'
          : st.game === 'mugung'
            ? '진행자가 시작하면 <b>무궁화 꽃이 피었습니다!</b> 로아가 노래하는 동안 이 폰의 큰 단추를 <b>꾹</b> 누르고 있으면 달리고, 노래가 빨라지면 바로 손을 떼요. 이 화면을 켜 두세요.'
            : '진행자가 시작하면 여기서 숫자 세 개(1·2·3단계)를 한꺼번에 골라요. 이 화면을 켜 두세요.';
    extra = '<p class="start-clock hidden" data-ref="startClock"></p><p class="gift-line hidden" data-ref="giftLine"></p>';
  } else if (st.phase === 'pick3' && joined && me.picks) {
    title = '냈어요!';
    extra = picksDoneHtml(me.picks) + pick3EditBtn() + twistHtml();
    text = '바꾸고 싶으면 수정하기! 모두 고르면 곧 1단계가 시작돼요.';
    timer = phoneTimer();
  } else if (st.phase === 'reveal' && S.last?.kind === 'rock') {
    title = '돌 굴리기!';
    text = '돌이 굴러가요! 끝나면 결과가 여기에 나와요.';
  } else if (st.phase === 'reveal' && S.last?.kind === 'marble') {
    title = '구슬 레이스!';
    text = `구슬이 굴러가요! 당첨 등수는 ${rankList(S.last.ranks)}등 — 끝나면 내 구슬 등수가 여기에 나와요.`;
  } else if ((st.phase === 'reveal' || st.phase === 'done') && S.last?.kind === 'mugung') {
    // 무궁화 결과: 어떻게 우승했나 · 어디서 걸렸나 · 어디까지 갔나(우승자 발표 때 봇이 양보했으면 그것도)
    const r = joined ? mgResult(me) : null;
    const gave = (st.yields ?? []).find(([, , id]) => id === me.id);
    title = st.phase === 'done' && !r?.win && !gave ? '게임 끝!' : (r?.title ?? '게임 끝!');
    big = r?.big ?? '';
    text = gave ? `♥ ${esc(gave[1])}이(가) 우승을 양보했어요!` : (r?.text ?? (st.phase === 'done' ? '' : '곧 결과가 나와요.'));
    if (gave) title = '우승!';
    // 최종 등수(2026-11-03 밤 사장님 "최종 몇등인지 나오게해줘" — 서버 mgRank: 닿은 차례 → 안 걸린 사람 → 걸린 사람, 로아에게 가까운 순) · 큰 글씨는 등수, 거리는 아래 글
    if (joined && me.mgRank) {
      if (r?.big && !/등$/.test(r.big)) text += ` (${esc(r.big)} 지점)`;
      big = `${fmt(me.mgRank)}등`;
      extra = `<p class="mg-rank">최종 <b>${fmt(me.mgRank)}</b>등 <small>/ 참가 ${fmt(me.mgRankN)}명</small></p>`;
    }
    if (st.phase === 'done') extra += winnersHtml();
  } else if (st.phase === 'reveal') {
    // 미리 고른 단계(판 소개 없이 곧바로 이어진다): 지금 단계와 그 단계에 미리 고른 숫자
    const r = st.lastRound;
    if (preRound(st, r) && joined && me.picks && (me.alive || me.won === r || me.elimRound === r)) {
      title = `${r}단계 ${stageShort(r)}`;
      big = String(me.picks[r - 1]);
    }
    // 이번 단계 내 결과(글자 화면은 장면이 없으니 결과를 곧바로 알린다)
    const L = S.last;
    if (joined && me.elimRound === r && !me.alive) {
      const o = outInfo(r);
      title = o.title;
      big = '';
      text = o.msg;
      extra = o.where ? `<p class="p3-where">${o.where}</p>` : '';
      after = o.people;
    } else if (joined && me.won === r) {
      title = '우승 확정!';
      text = '축하해요! 게임이 끝나면 우승자를 모두 알려 드려요.';
    } else if (joined && me.alive && L?.savior?.some(([id]) => id === me.id)) {
      title = '부활!';
      text = '떨어질 뻔했는데 수호천사가 되살려 줬어요. 다음 단계를 기다려요.';
    } else if (joined && me.alive) {
      title = '통과!';
      text = L?.survivorCount != null ? `${fmt(L.survivorCount)}명이 살아남았어요. 다음 단계를 기다려요.` : '다음 단계를 기다려요.';
    } else if (!joined) text = L?.survivorCount != null ? `${fmt(L.survivorCount)}명이 살아남았어요.` : '결과를 기다려요.';
    else {
      title = '탈락했어요';
      text = '게임이 끝나면 우승자를 여기서 알려 드려요.';
    }
  } else if (st.phase === 'done') {
    title = joined && me.won ? '우승!' : '게임 끝!';
    extra = winnersHtml();
  } else if (!joined) text = '이번 게임은 구경만 할 수 있어요. 끝나면 우승자를 여기서 알려 드려요.';
  else if (me.won) {
    title = '우승 확정!';
    text = '남은 자리를 두고 겨루는 중이에요. 게임이 끝나면 우승자를 모두 알려 드려요.';
  } else if (!me.alive) {
    title = '탈락했어요';
    text = '게임이 끝나면 우승자를 여기서 알려 드려요.';
  } else if (sent) {
    title = '냈어요!';
    big = rps ? RPS_NAME[me.pick] : String(me.pick);
    text = '결과를 기다려요.';
    timer = phoneTimer();
  } else if (!rps && preRound(st, st.round)) {
    // 미리 고른 단계 소개(ready): 고르는 판 없이 미리 고른 숫자로 곧바로 달린다
    const n = me.picks?.[st.round - 1];
    title = `${st.round}단계 ${stageShort(st.round)}`;
    big = n != null ? String(n) : '';
    text = n != null ? '미리 고른 숫자로 곧바로 달려요! 곧 결과가 나와요.' : '숫자를 안 골라서 이번 단계는 시간 초과예요.';
    timer = phoneTimer();
  } else {
    // 판 소개(ready): 곧 숫자 판이 열린다
    title = st.rep && me.rev === st.rep ? '패자부활전!' : '곧 시작!';
    text = rps ? '가위·바위·보를 낼 준비!' : `1 ~ ${fmt(st.range)} 중 하나를 골라요.`;
    timer = phoneTimer();
  }
  return {
    key: `p3-wait-${st.phase}-${st.gameNo}-${st.round}-${st.lastRound ?? 0}-${me.id}-${me.alive}-${me.won ?? 0}-${sent}-${me.picks ? me.picks.join('.') : 0}-${me.mgRank ?? 0}-${me.elimRound ?? 0}-${st.winnerCount ?? 0}-${S.last?.survivorCount ?? ''}`,
    html: () =>
      phone3dPage(`${timer}<section class="card p3-wait">
          ${joined ? `<div class="p3-name">${esc(me.name)}</div>` : ''}
          <div class="title outlined">${title}</div>
          ${big ? `<div class="p3-big outlined">${esc(big)}</div>` : ''}
          ${extra}
          ${text ? `<p>${text}</p>` : ''}
          ${after}
        </section>${joined ? pchatHtml() + chatBarHtml() : ''}`),
    mount: bindChat,
  };
}

// 지렁이 폰: pointerdown마다 한 번씩 세고 150ms마다 묶어 보낸다. 서버의 순위/깊이가 최종 값이다.
let wormPending = 0;
let wormInflight = 0; // 보냈지만 아직 서버 깊이(wd)에 안 담긴 탭 — 화면 숫자가 보낸 뒤 잠깐 되돌아가지 않게
let wormFlushAt = 0;
function wormFlush() {
  if (!wormPending || S.st?.phase !== 'worm' || !S.me.id || !S.me.alive || S.me.won) {
    wormPending = 0;
    return;
  }
  if (send({ t: 'dig', n: wormPending })) {
    wormInflight += wormPending;
    wormPending = 0;
  }
}
setInterval(wormFlush, 150);
function wormTap() {
  if (S.st?.phase !== 'worm' || !S.me.id || !S.me.alive || S.me.won || ws?.readyState !== WebSocket.OPEN) return;
  wormPending = Math.min(30, wormPending + 1);
  if (Date.now() - wormFlushAt >= 150) {
    wormFlushAt = Date.now();
    wormFlush();
  }
  navigator.vibrate?.(10);
  wormPhoneUpdate();
}
function wormPhoneView() {
  const st = S.st;
  return {
    key: `p3-worm-${st.gameNo}-${S.me.id}`,
    html: () => `<main class="page phone3d worm-phone" data-ref="wormPhone">
      <header class="top">${eventLogoHtml()}${soundBtn()}</header>
      <div class="worm-phone-title">지렁이 땅굴</div>
      <p class="worm-phone-hint" data-ref="wormHint"></p>
      <div class="worm-phone-stat"><span>내 깊이 <b data-ref="wormDepth">0</b> / 150</span><span>내 순위 <b data-ref="wormRank">—</b></span></div>
      <div class="worm-phone-bar" role="progressbar" aria-label="땅굴 깊이" aria-valuemin="0" aria-valuemax="150" aria-valuenow="0" data-ref="wormBar"><i data-ref="wormFill"></i></div>
      <div class="worm-phone-ground"><span>🌱 지표면</span><span>🏁 바닥</span></div>
      <button class="worm-dig" type="button" data-ref="wormButton">파기!<small>손가락으로 연타 · PC는 Space / Enter</small></button>
      <div class="worm-phone-result" data-ref="wormResult"></div>
    </main>`,
    mount() {
      q('[data-ref=wormButton]')?.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        wormTap();
      });
      q('[data-ref=wormButton]')?.addEventListener('contextmenu', (e) => e.preventDefault());
    },
    update: wormPhoneUpdate,
  };
}
document.addEventListener('keydown', (e) => {
  if (!q('[data-ref=wormButton]') || !['Space', 'Enter'].includes(e.code) || e.target.closest?.('input, textarea')) return;
  e.preventDefault();
  if (!e.repeat) wormTap();
});
function wormPhoneUpdate() {
  const st = S.st;
  if (!q('[data-ref=wormPhone]') || !st) return;
  const me = S.me;
  const goal = st.worm?.goal || 150;
  const d = Math.min(goal, (me.wormDepth || 0) + (st.phase === 'worm' ? wormPending + wormInflight : 0));
  const active = st.phase === 'worm' && me.id > 0 && me.alive && !me.won;
  setRef('wormDepth', fmt(d));
  // 우승(도착·깊이·봇 양보)하면 순위 대신 '우승' — 양보로 우승한 사람은 깊이 순위가 뒤라 숫자가 헷갈린다
  setRef('wormRank', !me.id ? '구경 중' : me.won ? '우승' : me.wormRank ? `${fmt(me.wormRank)} / ${fmt(st.startedWith)}` : '집계 중');
  q('[data-ref=wormFill]').style.width = `${d / goal * 100}%`;
  q('[data-ref=wormBar]').setAttribute('aria-valuenow', String(d));
  const btn = q('[data-ref=wormButton]');
  btn.disabled = !active;
  btn.firstChild.textContent = !me.id ? '구경 중' : me.won ? (st.phase === 'worm' ? '도착!' : '우승!') : st.phase === 'ready' ? '곧 시작!' : st.phase === 'worm' ? '파기!' : '게임 끝';
  setRef('wormHint', st.phase === 'ready' ? `큰 단추를 연타해서 땅굴을 파요! 먼저 바닥에 닿으면 우승 · ${Math.ceil(remaining() / 1000)}초 뒤 시작` : st.phase === 'worm' ? `남은 시간 ${fmtClock(st.worm.end - serverNow())} · 먼저 바닥에 닿으면 우승` : st.phase === 'reveal' ? '땅굴 경주가 끝났어요! 결과를 확인해요.' : '지렁이 땅굴 결과');
  const result = q('[data-ref=wormResult]');
  const key = `${st.phase}:${me.won}:${me.wormRank}:${st.winnerCount}`;
  if (result.dataset.key !== key) {
    result.dataset.key = key;
    result.innerHTML = st.phase === 'reveal' || st.phase === 'done'
      ? `<strong>${me.id ? me.won ? '🏆 우승!' : `${fmt(me.wormRank)}등 · 아쉬워요` : '구경 중'}</strong><p>${me.id ? `총 ${fmt(me.wormDepth)}번 팠어요` : '다음 게임에서 참가할 수 있어요'}</p>${st.phase === 'done' ? winnersHtml() : ''}`
      : !me.id ? '구경 중이에요 — 누가 먼저 바닥에 닿는지 지켜봐요.' : me.won ? '바닥에 닿았어요! 결과를 기다려요.' : '';
  }
}

// ── 무궁화 꽃이 피었습니다 — 참가자 폰(2026-11-03) ─────────────────
// 위: 노래 몇 번째 · 닿은 사람 · 걸린 사람 / 길: 출발선 → 로아, 내 자리(내 캐릭터)와 앞선 사람(점선) / 가운데: 로아(뒤돌아 노래 · 돌아봄)와 노래 열 글자 /
// 아래: 큰 단추 — 꾹 누르고 있으면 달리고 떼면 멈춘다. 로아가 보는 동안 누르면 걸린다. 걸리거나 닿으면 화면 가득 알림(계속 구경하기).
// 방송은 몇 초 늦게 나가니, 이 폰 화면만 보고 해야 한다 — 화면은 다시 만들지 않고(누르던 손가락이 떨어지지 않게) tick 이 0.05초마다 글자·색만 고친다(mgUpdate).
const GONJU_PHONE = {
  key: 'gonju',
  hair: ['#5b3421', '#3f2214', '#8a5634'],
  skin: ['#ffe0c8', '#f2b896'],
  outfit: { type: 'dress', main: '#fff1d8', shade: '#ffffff', sleeve: '#fff1d8', belt: '#e8b84a', legs: 'skin', shoes: '#ffffff' },
  style: 'bun',
  glasses: false,
}; // g3d-castle.js GONJU_LOOK 과 같다(그 파일은 three.js 를 불러 폰에서는 쓰지 않는다)
const gonjuURL = (pose) => pixelURL(`gonju|${pose}`, () => charSprite(GONJU_PHONE, pose), 6);

function mgPhoneView() {
  const st = S.st;
  const me = S.me;
  const player = me.id > 0;
  return {
    key: `p3-mg-${st.gameNo}-${me.id}`,
    html: () => `<main class="page phone3d mgp" data-ref="mgp">
      <header class="top">${eventLogoHtml()}${player ? `<span class="mgp-name">${esc(me.name)}</span>` : ''}${soundBtn()}</header>
      <div class="mgp-stat" data-ref="mgStat"></div>
      ${canWebGL() ? `<div class="mgp-3d">${stageSlot('mgp-slot')}</div>` : ''}
      <div class="mgp-track">
        <div class="mgp-line"><i class="mgp-ice" style="left:${(MG.ICE[0] / MG.DIST) * 100}%;width:${((MG.ICE[1] - MG.ICE[0]) / MG.DIST) * 100}%"></i><i class="mgp-lead" data-ref="mgLead"></i>${player ? `<img class="mgp-me" data-ref="mgMe" alt="" src="${charURL(me.id, 'idle')}" />` : ''}<img class="mgp-goal" alt="로아" src="${gonjuURL('idle')}" /></div>
        ${player ? `<div class="mgp-dist">내 자리 <b data-ref="mgDist">0.0</b>m <small>/ 로아까지 ${MG.DIST}m</small></div>` : ''}
      </div>
      <section class="mgp-stage">
        <img class="mgp-gonju" data-ref="mgFace" alt="" src="${gonjuURL('back')}" />
        <div class="mgp-msg outlined" data-ref="mgMsg"></div>
        <div class="mgp-song" data-ref="mgSong">${MG.SYL.map((c, i) => `<span data-i="${i}">${c}</span>`).join('')}</div>
        <div class="mgp-warn hidden" data-ref="mgWarn"></div>
      </section>
      ${
        player
          ? '<button class="mgp-btn" type="button" data-ref="mgBtn"><b data-ref="mgBtnText">꾹 누르기</b><small data-ref="mgBtnSub"></small></button>'
          : '<p class="mgp-watch">구경 중이에요 — 누가 먼저 로아에게 닿는지 지켜봐요. 끝나면 결과가 여기에 나와요</p>'
      }
      <div class="mgp-over hidden" data-ref="mgOver"></div>
      ${player ? pchatHtml() + chatBarHtml('mgp-chat') : ''}
    </main>`,
    mount() {
      bindChat();
      mgBind();
      q('[data-ref=mgOver]')?.addEventListener('click', (e) => {
        if (!e.target.closest('[data-act=mgOverClose]')) return;
        S.mgp.overOff = true;
        mgUpdate();
        schedule(); // 3D 화면을 구경(앞선 사람들 · 크게)으로
      });
    },
    update: mgUpdate,
  };
}

// 큰 단추: 손가락을 대는 동안만 누름(손가락이 단추 밖으로 미끄러져도 떼기 전까지는 누름 — setPointerCapture) · 컴퓨터는 스페이스바
function mgBind() {
  const b = q('[data-ref=mgBtn]');
  if (!b) return;
  const down = (e) => {
    e.preventDefault();
    try {
      b.setPointerCapture(e.pointerId);
    } catch {}
    mgHold(true);
  };
  const up = (e) => {
    e.preventDefault();
    mgHold(false);
  };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('lostpointercapture', () => mgHold(false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || !q('[data-ref=mgBtn]') || e.target.closest?.('input, textarea')) return;
  e.preventDefault();
  if (!e.repeat) mgHold(true);
});
document.addEventListener('keyup', (e) => {
  if (e.code !== 'Space' || !q('[data-ref=mgBtn]')) return;
  e.preventDefault();
  mgHold(false);
});
// 화면이 꺼지거나 다른 앱으로 가면 손을 뗀 것으로
document.addEventListener('visibilitychange', () => document.visibilityState !== 'visible' && mgHold(false));
window.addEventListener('blur', () => mgHold(false));

function mgHold(on) {
  if (S.mgp.held === on) return;
  S.mgp.held = on;
  mgSync();
  if (q('[data-ref=mgp]')) mgUpdate();
}

// 손가락 상태를 서버에 맞춘다: 누르고 있는데 안 보냈으면 '누름'(첫 노래 전이면 노래가 시작될 때 — tick 이 다시 부른다) · 뗐는데 보낸 채면 '뗌'
function mgSync() {
  const P = S.mgp;
  const st = S.st;
  const mg = st?.mg;
  const live = st?.phase === 'mugung' && mg && S.me.id > 0 && S.me.alive;
  if (!live) {
    if (P.on && st?.phase === 'mugung') send({ t: 'run', on: 0 });
    P.on = false;
    return;
  }
  const now = serverNow();
  if (P.held && !P.on) {
    if (mg.k === 0 && (mg.wait || mg.g0 == null || now < mg.g0 - 100)) return;
    if (send({ t: 'run', on: 1 })) Object.assign(P, { on: true, from: Math.max(now, mg.g0 ?? now), turn: mg.turn ?? Infinity });
  } else if (!P.held && P.on) {
    P.d = mgMyD(now);
    P.on = false;
    send({ t: 'run', on: 0 });
  }
}

// 내 거리(m): 서버가 노래마다 바로잡은 값 + 지금 누르고 있으면 그만큼(로아가 돌아본 때까지만)
function mgMyD(now) {
  const P = S.mgp;
  if (!P.on) return P.d;
  return Math.min(MG.DIST, P.d + (Math.max(0, Math.min(now, P.turn) - P.from) / 1000) * MG.SPEED);
}

// 무궁화 내 결과(서버 elimReason — mgFin<순위> · mgNear<cm> · mgSave<cm> · mgOut<cm> · mgStop<cm> ·
// 사람을 줄이는 규칙 mgLast<cm> 꼴찌 · mgLead<cm> 선두 견제 · mgRock<cm> 심술쟁이 돌 · mgPush<cm> 심술쟁이 밀기)
const MG_OUT_TEXT = {
  Out: '로아가 돌아봤을 때 움직여서 걸렸어요',
  Last: '노래가 끝났을 때 맨 뒤(꼴찌)라서 로아가 데려갔어요',
  Lead: `선두라서 로아가 더 매섭게 봤어요 — 돌아본 뒤 ${MG.LEAD_GRACE_MS / 1000}초 안에 떼야 했어요`,
  Rock: '심술쟁이가 던진 돌에 맞았어요!',
  Push: '심술쟁이가 뒤에서 밀어서 로아에게 걸렸어요!',
};
function mgResult(me) {
  const [, how, v] = /^mg(Fin|Near|Save|Out|Stop|Last|Lead|Rock|Push)(\d+)$/.exec(me.elimReason ?? '') ?? [];
  const m = (cm) => `${(Number(cm) / 100).toFixed(1)}m`;
  const L = S.last;
  if (how === 'Fin') return { win: true, title: '우승!', big: `${v}등`, text: `로아에게 ${fmt(v)}번째로 닿았어요!` };
  if (how === 'Near') return { win: true, title: '우승!', big: m(v), text: '안 걸리고 로아에게 가장 가까이 왔어요!' };
  if (how === 'Save') return { win: true, title: '우승!', big: m(v), text: '걸렸지만 로아에게 가까이 갔던 사람이라 우승이에요' };
  if (MG_OUT_TEXT[how]) return { win: false, title: how === 'Last' ? '꼴찌 탈락' : how === 'Rock' || how === 'Push' ? '심술쟁이 습격!' : '걸렸어요', big: m(v), text: MG_OUT_TEXT[how] };
  if (how === 'Stop')
    return { win: false, title: '아쉬워요', big: m(v), text: L?.kind === 'mugung' && L.why === 'full' ? `${fmt(L.arrived)}명이 먼저 로아에게 닿았어요` : '로아에게 더 가까이 간 사람이 우승했어요' };
  if (me.won) return { win: true, title: '우승!', big: '', text: '축하해요!' };
  return null;
}

function mgUpdate() {
  const root = q('[data-ref=mgp]');
  const st = S.st;
  if (!root || !st) return;
  const me = S.me;
  const P = S.mgp;
  mgSync();
  const now = serverNow();
  const P2 = mgPhase(st, now);
  const { ph, i, turnAgo, mg } = P2;
  const out = me.id > 0 && me.alive === false && /^mg(Out|Last|Lead|Rock|Push)/.test(me.elimReason ?? '');
  const fin = me.id > 0 && /^mgFin/.test(me.elimReason ?? '');
  const mine = me.id > 0 && me.alive !== false;
  const turning = ph === 'red' && turnAgo >= 0 && turnAgo < 450;
  mgpSongSync();
  const has3d = !!q('.mgp-3d') && !!stage3d && !stage3d.failed;
  const cls = `page phone3d mgp ph-${ph}${turning ? ' turning' : ''}${P.held && mine ? ' held' : ''}${out ? ' is-out' : ''}${fin ? ' is-fin' : ''}${has3d ? ' has3d' : ''}${has3d && mgpWatching() ? ' watching' : ''}`;
  if (root.className !== cls) root.className = cls;
  // 노래 글자: 나온 글자까지 밝게(지금 글자는 크게) · 로아가 보고 있으면 모두 빨갛게
  const songKey = `${ph}:${i}`;
  if (root._song !== songKey) {
    root._song = songKey;
    for (const el of root.querySelectorAll('.mgp-song span')) {
      const k = Number(el.dataset.i);
      el.classList.toggle('on', ph === 'green' ? k <= i : ph === 'red');
      el.classList.toggle('now', ph === 'green' && k === i);
    }
    const face = q('[data-ref=mgFace]');
    const pose = ph === 'red' || ph === 'intro' ? 'idle' : 'back';
    if (face && face._pose !== pose) {
      face._pose = pose;
      face.src = gonjuURL(pose);
    }
  }
  // 로아 목소리 · 로아가 돌아보는 소리(폰 소리가 켜져 있을 때)
  mgVoiceStep(st, P2, P);
  if (ph === 'red' && mg && turnAgo >= 0 && turnAgo < 600) {
    const k = mg.wait || mg.g0 == null || now < mg.g0 ? mg.k - 1 : mg.k;
    if (P.turned !== k) {
      P.turned = k;
      play('spot');
      if (mine && P.held)
        try {
          navigator.vibrate?.(200);
        } catch {}
    }
  }
  // 한 줄 알림 · 단추 글
  const last = mg && mg.k === mg.n - 1;
  let msg = '';
  let btn = '꾹 누르기';
  let sub = '';
  if (ph === 'intro') {
    msg = `${Math.max(1, Math.ceil(remaining() / 1000))}초 뒤 시작!`;
    btn = '곧 시작!';
    sub = '노래가 끝나기 전에 손을 떼요';
  } else if (ph === 'lead') {
    msg = '로아가 곧 노래해요…';
    btn = P.held ? '준비!' : '꾹 누르기';
    sub = '노래가 시작되면 달려요';
  } else if (ph === 'green') {
    msg = P2.fast ? '빨라졌다! 손 떼요!' : last ? '마지막 노래!' : '지금 달려요!';
    btn = P.held ? '달리는 중!' : '꾹 누르기';
    sub = P.held ? '노래가 빨라지면 바로 손 떼기!' : '누르고 있는 동안 달려요';
  } else if (ph === 'red') {
    msg = '로아가 보고 있어요!';
    btn = P.held ? '손 떼요!!' : '멈춰!';
    sub = P.held ? '움직이면 걸려요' : '노래가 다시 시작되면 눌러요';
  }
  if (out) {
    btn = '걸렸어요';
    sub = q('.mgp.has3d') ? '위 화면에서 끝까지 구경해요' : '끝나면 결과가 여기에 나와요';
  } else if (fin) {
    btn = '도착!';
    sub = '로아에게 닿았어요';
  } else if (me.id > 0 && me.alive === false) {
    btn = '끝';
    sub = '';
  }
  setRef('mgMsg', msg);
  setRef('mgBtnText', btn);
  setRef('mgBtnSub', sub);
  // 위 줄: 노래 몇 번째 · 닿은 사람/우승 자리 · 걸린 사람 · 남은 사람
  const stat =
    ph === 'intro'
      ? `무궁화 꽃이 피었습니다 · 우승 <b>${fmt(st.want)}</b>명`
      : mg
        ? `노래 <b>${Math.min(mg.n, mg.k + 1)}</b>/${mg.n} · 도착 <b>${fmt(mg.fin)}</b>/${fmt(st.want)} · 걸림 <b>${fmt(mg.out)}</b> · 남은 <b>${fmt(st.alive)}</b>명`
        : '';
  const sb = q('[data-ref=mgStat]');
  if (sb && sb._html !== stat) {
    sb.innerHTML = stat;
    sb._html = stat;
  }
  // 길: 내 자리 · 앞선 사람(걸린 뒤에는 걸린 자리 — 서버 elimReason)
  const outCm = out ? Number(/^mg(?:Out|Last|Lead|Rock|Push)(\d+)$/.exec(me.elimReason)?.[1] ?? 0) : 0;
  const d = me.id > 0 ? (fin ? MG.DIST : out ? outCm / 100 : mgMyD(now)) : 0;
  // 규칙 경고(내 자리로): 얼음 구간 · 선두 견제(앞선 10명 안) · 꼴찌 위험(맨 뒤 10% 안) — 노래 동안만
  let warn = ph === 'intro' ? '노래가 빨라지면 바로 손 떼기 · ❄ 80~140m 얼음 · 맨 뒤 10% 탈락 · 👑 선두는 더 매섭게 · 심술쟁이 조심!' : '';
  if (mine && mg && (ph === 'green' || ph === 'red')) {
    if (mg.lead10 != null && d * 100 >= mg.lead10 && d > 0) warn = '👑 선두! 로아가 더 매섭게 봐요 — 더 일찍 떼요';
    else if (d >= MG.ICE[0] && d < MG.ICE[1]) warn = '❄ 얼음 구간 — 손을 떼도 0.3초 미끄러져요';
    else if (mg.cut != null && d * 100 <= mg.cut) warn = '⚠ 꼴찌 위험! 노래가 끝나면 맨 뒤 10%는 탈락';
  }
  const wb = q('[data-ref=mgWarn]');
  if (wb && wb.textContent !== warn) {
    wb.textContent = warn;
    wb.classList.toggle('hidden', !warn);
  }
  const lead = mg ? Math.max(mg.lead / 100, d) : d;
  const meEl = q('[data-ref=mgMe]');
  if (meEl) meEl.style.left = `${(d / MG.DIST) * 100}%`;
  const ld = q('[data-ref=mgLead]');
  if (ld) ld.style.left = `${(lead / MG.DIST) * 100}%`;
  setRef('mgDist', d.toFixed(1));
  // 걸림·도착 알림(화면 가득) — '계속 구경하기'로 닫는다
  const over = q('[data-ref=mgOver]');
  if (over) {
    let html = '';
    if ((out || fin) && !P.overOff) {
      const r = mgResult(me);
      html = `<div class="mgp-card ${fin ? 'win' : 'out'}">
        <div class="mgp-card-title outlined">${fin ? '도착!' : `${esc(r?.title ?? '걸렸어요')}!`}</div>
        <div class="mgp-card-big outlined">${esc(r?.big ?? '')}</div>
        <p>${fin ? `로아에게 ${esc(r?.big ?? '')}로 닿았어요 — 우승!` : `${esc(r?.text ?? '')} (${esc(r?.big ?? '')} 지점)`}</p>
        <button class="btn big" type="button" data-act="mgOverClose">계속 구경하기</button>
      </div>`;
    }
    if (over._html !== html) {
      over._html = html;
      over.innerHTML = html;
      over.classList.toggle('hidden', !html);
      if (html) {
        play(fin ? 'win' : 'squeak');
        try {
          navigator.vibrate?.(fin ? [60, 40, 60] : [120, 60, 180]);
        } catch {}
        if (fin) confetti();
      }
    }
  }
  const b = q('[data-ref=mgBtn]');
  if (b) b.disabled = !mine || ph === 'intro';
}

// 3D 방 참가자 폰 — 내 캐릭터 따라가기(2026-10-18 사장님 피드백): 3D 무대가 화면을 채우고 카메라가 내 캐릭터를 따라간다.
// 위: 로고·내 이름·소리 / 아래: 지금 단계와 내 숫자(결과는 싣지 않는다 — 장면이 보여 줄 때까지) /
// 내 캐릭터가 장면에서 떨어지면(무대 meOut) 화면이 어두워지며 까닭과 겹친 사람(outCardHtml) → '계속 구경하기'.
// 숫자 세 개 고르기·가위바위보처럼 낼 것이 있을 때는 위의 입력 화면이 먼저다. 무대는 그대로 두었다가 돌아오면 이어서 그린다.
// 대기실 광장 조이스틱·WASD (2026-12-05 사장님 "메타버스 같은 느낌").
const plazaInput = { x: 0, y: 0, pointer: null, keys: new Set(), active: false, last: 0, frame: 0, sent: 0, emoAt: 0 };
const MOVED_KEY = 'nunchi:moved'; // 이 폰에서 끌어서 걸어 본 적이 있나(움직이는 법 안내를 그만 띄운다)
const plazaOpen = () => S.st?.features?.plaza !== false && MODE === 'play' && S.st?.phase === 'lobby' && phoneFollow() && !!q('.plaza-controls');
// 3D 장면이 옮겨 놓은 내 자리를 읽어 둔다(서버에 보낼 값 · 화면을 다시 맞출 때 쓰는 값) — 늦은 값이 남으면 캐릭터가 한 발 되돌아간다
function plazaReadMe(r) {
  const at = stage3d && !stage3d.failed ? stage3d.plazaOf?.(S.me.id) : null;
  if (at) S.plaza.set(S.me.id, [at[0], at[1], r ?? at[2], at[3] ?? 0]);
  return at;
}
function plazaTick() {
  const J = plazaInput;
  if (!plazaOpen()) { J.active = false; J.frame = 0; J.keys.clear(); stage3d?.plazaDrive?.(0, 0, 0); return; }
  const x = Math.max(-1, Math.min(1, J.x + Number(J.keys.has('d') || J.keys.has('arrowright')) - Number(J.keys.has('a') || J.keys.has('arrowleft'))));
  const y = Math.max(-1, Math.min(1, J.y + Number(J.keys.has('s') || J.keys.has('arrowdown')) - Number(J.keys.has('w') || J.keys.has('arrowup'))));
  const now = performance.now();
  const moving = !!(x || y);
  // (2026-12-08 사장님 "폰에서 캐릭터를 움직일 때 버벅거린다") 움직임 자체는 3D 장면이 그리는 장면마다 한다(game3d plazaDrive) —
  // 이 0.05초 타이머는 방향을 넘기고, 장면이 옮긴 자리를 읽어 서버에 알리기만 한다. 예전에는 여기서 목표 자리를 옮겨 초당 20번으로 끊겼다.
  // 눌러서 가는 중(game3d plazaWalkTo): 방향은 장면이 정한다 — 여기서는 자리만 읽어 서버에 알린다
  const walking = !moving && !!stage3d && !stage3d.failed && !!stage3d.plazaWalking?.(S.me.id);
  if (moving && stage3d && !stage3d.failed && stage3d.plazaDrive) {
    stage3d.plazaDrive(S.me.id, x, y);
    const r = Math.atan2(-x, -y);
    const at = plazaReadMe(r);
    if (at && now - J.sent >= 155) { send({ t: 'pos', u: at[0], v: at[1], r }); J.sent = now; }
  } else if (walking) {
    const at = plazaReadMe();
    if (at && now - J.sent >= 155) { send({ t: 'pos', u: at[0], v: at[1], r: at[2] }); J.sent = now; }
    J.active = true;
  } else if (J.active) {
    stage3d?.plazaDrive?.(0, 0, 0);
    plazaReadMe(S.plaza.get(S.me.id)?.[2]);
    // 손을 떼면 서버 입력 제한(120ms)을 지난 뒤 마지막 자리를 한 번 더 보낸다.
    if (now - J.sent >= 140) {
      const [u, v, r, s] = S.plaza.get(S.me.id) ?? [0.5, 0.5, 0, 0];
      send({ t: 'pos', u, v, r, ...(s ? { s: 1 } : {}) }); J.sent = now; J.active = false; // s: 객석에 앉았다
    }
  }
  if (moving) J.active = true;
  J.frame = now;
}
function bindPlaza() {
  const pad = q('[data-ref=plazaPad]');
  const scene = q('.p3f .stage-slot.full');
  if (!pad || !scene) return;
  const J = plazaInput;
  const knob = pad.querySelector('.plaza-knob');
  const move = (e) => {
    const dx = e.clientX - J.originX, dy = e.clientY - J.originY;
    const mag = Math.max(1, Math.hypot(dx, dy) / 42);
    J.x = dx / 42 / mag; J.y = dy / 42 / mag;
    knob.style.transform = `translate(${J.x * 42}px, ${J.y * 42}px)`;
    if (plazaOpen()) stage3d?.plazaDrive?.(S.me.id, J.x, J.y); // 방향은 손가락을 움직이는 즉시(다음 타이머를 기다리지 않는다)
  };
  scene.addEventListener('pointerdown', (e) => {
    if (!plazaOpen() || e.target.closest('button,input,form')) return;
    e.preventDefault();
    if (e.isTrusted) scene.setPointerCapture(e.pointerId);
    J.pointer = e.pointerId; J.originX = e.clientX; J.originY = e.clientY;
    J.downAt = performance.now(); J.far = 0;
    pad.style.left = `${e.clientX}px`; pad.style.top = `${e.clientY}px`;
    pad.classList.add('active'); move(e);
  });
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerId !== J.pointer) return;
    move(e);
    J.far = Math.max(J.far, Math.hypot(e.clientX - J.originX, e.clientY - J.originY));
    // 처음으로 끌어서 걸었다: 움직이는 법 안내를 걷는다(이 폰에서는 다시 안 뜬다)
    if (!store.get(MOVED_KEY) && Math.hypot(e.clientX - J.originX, e.clientY - J.originY) > 14) { store.set(MOVED_KEY, '1'); q('[data-ref=moveCoach]')?.classList.add('hidden'); }
  });
  const release = (e) => {
    if (e.pointerId !== J.pointer) return;
    J.pointer = null; J.x = J.y = 0; knob.style.transform = ''; pad.classList.remove('active');
    if (!J.keys.size) { stage3d?.plazaDrive?.(0, 0, 0); plazaReadMe(S.plaza.get(S.me.id)?.[2]); } // 손을 떼는 즉시 멈추고 멈춘 자리를 기억
    // (2026-12-09 — 눌러서 이동) 끌지 않고 톡 눌렀다 뗐으면 그 바닥 자리로 걸어간다. 방금 반응 창을 닫으려고 바깥을 누른 것은 빼고.
    const now = performance.now();
    if (e.type === 'pointerup' && J.far < 10 && now - J.downAt < 400 && now - (J.skipTap ?? 0) > 600 && plazaOpen() && stage3d && !stage3d.failed) {
      const box = scene.querySelector('canvas')?.getBoundingClientRect();
      if (box && stage3d.plazaWalkTo?.(S.me.id, e.clientX - box.left, e.clientY - box.top)) {
        J.active = true;
        if (!store.get(MOVED_KEY)) { store.set(MOVED_KEY, '1'); q('[data-ref=moveCoach]')?.classList.add('hidden'); }
      }
    }
  };
  scene.addEventListener('pointerup', release); scene.addEventListener('pointercancel', release);
  q('.p3f')?.addEventListener('click', (e) => {
    const k = e.target.closest('[data-emo]')?.dataset.emo;
    if (!k || !plazaOpen() || Date.now() - J.emoAt < 1000) return;
    J.emoAt = Date.now(); send({ t: 'emo', k }); stage3d?.plazaEmote?.(S.me.id, k);
    q('.live-reaction-tray')?.remove(); q('[data-act=reactionTray]')?.setAttribute('aria-expanded','false');
  });
}
addEventListener('keydown', (e) => {
  if (!plazaOpen() || (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]')) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (!'wasd'.includes(k) && !k.startsWith('arrow')) return;
  e.preventDefault(); plazaInput.keys.add(k);
});
addEventListener('keyup', (e) => plazaInput.keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { plazaInput.keys.clear(); plazaInput.x = plazaInput.y = 0; });

// (2026-12-08 사장님 "QR만 찍은 사람도 강당 안에서 — 추천대로") 손님 자동 입장: 3D 대기실에 이름 없이 들어온 폰은 서버가 '손님 N'으로
// 바로 강당에 세운다(이 폰에 남은 예전 이름이 있으면 그 이름). 이름은 강당 위에 뜨는 시트에서 정하거나 나중에 ⋯ 더보기에서.
// 한 번만 묻는다 — 직접 나간 뒤(✕) 다시 자동으로 들어가지 않게. 내보내진 폰은 들어가지 않는다.
let guestAsked = false;
function maybeGuestJoin() {
  if (S.me.id > 0) guestAsked = true; // 이미 들어와 있던 폰(새로 고침으로 이어 붙은 경우 포함)은 나간 뒤 다시 자동으로 넣지 않는다
  if (guestAsked || MODE !== 'play' || !S.meKnown || !S.st || S.st.phase !== 'lobby' || !is3dRoom() || kickedNow()) return;
  guestAsked = true;
  send({ t: 'join', guest: true, name: store.get(KEY.name) || '', look: myLook });
}
// 투표지·투표 결과 시트가 떠 있는 동안에는 이름 시트를 겹쳐 띄우지 않는다(결과 중에 들어온 폰에 시트 두 장이 겹쳤다)
// 연결이 끊겼다 다시 붙었는데 서버가 나를 모른다 → 같은 이름으로 다시(이름이 그새 겹치면 서버가 손님 이름을 준다)
function maybeRejoin() {
  if (!S.rejoin || !S.fresh?.me || !S.fresh?.st) return;
  const r = S.rejoin;
  S.rejoin = null;
  if (MODE !== 'play' || S.me.id > 0 || S.st?.phase !== 'lobby' || !is3dRoom() || kickedNow()) return;
  guestAsked = true;
  send({ t: 'join', guest: true, name: r.name, look: myLook }); // 손님이었으면 손님으로(새 번호), 이름이 있었으면 그 이름으로
}
// '이름은 나중에'는 이 탭에서 계속 지킨다(새로 고칠 때마다 다시 묻지 않게)
const GUEST_LATER_KEY = `nunchi:guestLater:${CODE}`;
const guestLaterOn = () => !!S.guestLater || sess.get(GUEST_LATER_KEY) === '1';
function setGuestLater() { S.guestLater = true; sess.set(GUEST_LATER_KEY, '1'); }
const guestSheetOn = () => S.me.id > 0 && (S.nameSheet || (!!S.me.guest && !guestLaterOn())) && S.st?.phase === 'lobby' && S.st?.vote?.status !== 'open' && !voteResultOpen();
const guestSheetHtml = () => `<section class="live-join-sheet guest-name-sheet hidden" data-ref="guestSheet" aria-label="이름 정하기">
        <div class="sheet-handle"></div>
        <h2>이름을 정해 주세요</h2>
        <p class="guest-note">지금 이름: <b data-ref="guestNow"></b> · 정하지 않아도 구경하고 투표할 수 있어요.</p>
        <form class="join" data-ref="guestForm"><label class="join-label" for="guestName">이름(닉네임)</label><input class="field" id="guestName" data-ref="guestName" maxlength="12" placeholder="예: 흙살림 (12자까지)" autocomplete="nickname" enterkeyhint="done" aria-describedby="guestNameErr" /><p class="guest-name-err" id="guestNameErr" data-ref="guestNameErr" role="alert"></p><button class="btn primary big" type="submit" data-ref="guestNameGo">이 이름으로</button></form>
        <button class="btn guest-later" type="button" data-act="guestLater">나중에 정할게요</button>
      </section>`;
function bindGuestSheet() {
  q('[data-ref=guestForm]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = q('[data-ref=guestName]').value.trim();
    if (!name) { S.nameErr = '이름을 적어 주세요'; return updateGuestSheet(); }
    if (S.namePending != null) return; // 서버 답을 기다리는 중
    // 시트는 서버가 받아 준 뒤에 닫는다(me) — 겹치거나 쓸 수 없는 이름이면 시트에 그대로 이유를 적는다(err)
    S.nameErr = '';
    S.nameBefore = S.me.name;
    if (!send({ t: 'join', name })) return;
    S.namePending = name;
    updateGuestSheet();
  });
  q('[data-ref=guestName]')?.addEventListener('input', () => { if (S.nameErr) { S.nameErr = ''; updateGuestSheet(); } });
}
function updateGuestSheet() {
  const sheet = q('[data-ref=guestSheet]');
  if (!sheet) return;
  const on = guestSheetOn();
  if (on === sheet.classList.contains('hidden')) sheet.classList.toggle('hidden', !on);
  if (on) setRef('guestNow', S.me.name ?? '');
  setRef('guestNameErr', S.nameErr ?? '');
  q('[data-ref=guestName]')?.toggleAttribute('aria-invalid', !!S.nameErr);
  const go = q('[data-ref=guestNameGo]');
  if (go) { const t = S.namePending != null ? '확인하는 중…' : '이 이름으로'; if (go.textContent !== t) go.textContent = t; }
}

// lite: 3D 없이(못 켜는 폰 · 느린 폰) — 강당 자리에 가벼운 안내 그림
function phone3dFollowView(lite = false) {
  const st = S.st;
  return {
    key: `p3f-${lite ? 'lite-' : ''}${st.gameNo}-${S.me.id}`,
    html: () => `<main class="p3f${lite ? ' p3f-lite' : ''}">
      ${lite ? `<section class="lite-hall" aria-label="행사장"><div class="lite-card"><p class="lite-kicker">행사장에 들어와 있어요</p><p class="lite-me" data-ref="liteName">${esc(S.me.name ?? '')}</p><p class="lite-note">이 폰에서는 3D 강당 대신 가벼운 화면으로 보여 드려요.<br />댓글과 투표는 그대로 할 수 있어요.</p></div></section>` : stageSlot('full')}
      <header class="p3f-top"><span class="live-badge">● LIVE</span><strong class="live-title">${esc(BRAND.EVENT)}</strong><span class="live-viewers" aria-label="참가 인원">👤 <span data-ref="liveJoined">${fmt(st.joined)}</span></span><button type="button" class="live-icon" data-act="leaveAsk" aria-label="행사장 나가기">✕</button></header>
      <div class="program-phone" data-ref="programPhone">${programBanner()}</div>
      ${pchatHtml()}
      ${lite ? '' : `<div class="plaza-controls${st.phase === 'lobby' ? '' : ' hidden'}" aria-label="대기실 광장 조작">
        <div class="plaza-pad" data-ref="plazaPad" role="img" aria-label="드래그 이동 방향"><div class="plaza-knob"></div></div>
      </div>
      <p class="stage-loading" data-ref="stageLoading" role="status"><span class="boot-dot" aria-hidden="true"></span>강당을 불러오는 중…</p>
      <div class="move-coach hidden" data-ref="moveCoach" role="note"><span class="move-coach-hand" aria-hidden="true">👆</span><span>끌면 걷고, 바닥을 톡 누르면 그리로 가요</span></div>`}
      <div class="p3f-status" data-ref="p3fStatus"></div>
      ${chatBarHtml('p3f-chat', lite)}
      ${guestSheetHtml()}
      <div class="p3f-out hidden" data-ref="p3fOut"></div>
    </main>`,
    mount: () => { bindChat(); bindPlaza(); bindGuestSheet(); },
    update() {
      updateGuestSheet();
      if (lite) setRef('liteName', S.me.name ?? '');
      if (stage3d && !stage3d.failed) stage3d.stageFocus = voteRevealing(); // 결과 발표 중에는 폰 카메라가 무대 화면을
      // 3D 강당 파일을 받는 동안(느린 통신에서는 십여 초) 빈 화면 대신 한 줄 — 장면이 뜨면 걷는다
      q('[data-ref=stageLoading]')?.classList.toggle('hidden', !!stage3d);
      // 움직이는 법: 이름 시트·투표지가 걷힌 뒤, 이 폰에서 처음 걸어 볼 때까지만(예전에는 들어오는 순간 이름 시트와 같이 잠깐 뜨는 알림이 전부였다)
      q('[data-ref=moveCoach]')?.classList.toggle('hidden', !(plazaOpen() && !store.get(MOVED_KEY) && !guestSheetOn() && !document.querySelector('.vote-full.phone, .live-backdrop, .look-sheet')));
      q('.plaza-controls')?.classList.toggle('hidden', S.st?.phase !== 'lobby' || S.st?.features?.plaza === false);
      // 장면이 내가 떨어지는 순간을 보여 주기 전에 다음 단계로 넘어갔으면(폰 화면이 꺼져 있었다 · 새로 고침) 그때라도 어두운 화면을 보인다
      const st = S.st;
      const me = S.me;
      const r = st.phase === 'reveal' ? st.lastRound : st.round;
      if (st.phase === 'done' && !racing() && me.won && S.wonPop !== st.gameNo) {
        // 우승자 발표: 떨어졌어도 봇이 우승 자리를 양보해 내가 우승했으면 어두운 탈락 화면을 걷고 알린다(2026-10-19 돌 굴리기 시험에서 찾음)
        S.wonPop = st.gameNo;
        S.outCard = null;
        const gave = (st.yields ?? []).find(([, , id]) => id === me.id);
        pop('우승!', gave ? `♥ ${gave[1]}의 양보` : '축하해요!', 'safe');
        play('yay');
      }
      if (!me.alive && !me.won && me.elimRound && r > me.elimRound && S.outCard?.gameNo !== st.gameNo) {
        S.outCard = { gameNo: st.gameNo, round: me.elimRound, html: outCardHtml(me.elimRound), dismissed: false, stage: outStage(me.elimRound) };
      }
      setRef('liveJoined', fmt(st.joined));
      const html = followStatusHtml();
      const box = q('[data-ref=p3fStatus]');
      if (box && box._html !== html) {
        box.innerHTML = html;
        box._html = html;
      }
      const out = q('[data-ref=p3fOut]');
      // 게임 끝: 마지막 장면이 끝나면 모두의 폰에 우승자 카드(닫으면 장면을 그대로 본다)
      const win = st.phase === 'done' && !racing() && S.winClosed !== st.gameNo ? { html: phoneWinHtml() } : null;
      const card = win ?? (S.outCard?.gameNo === S.st.gameNo && !S.outCard.dismissed ? S.outCard : null);
      if (out) {
        out.classList.toggle('hidden', !card);
        if (card && out._html !== card.html) {
          out.innerHTML = card.html;
          out._html = card.html;
        }
      }
    },
  };
}

// 따라가기 화면 아래 한 줄: 지금 단계와 내 숫자만(살았나 떨어졌나는 장면이 보여 준다)
function followStatusHtml() {
  const st = S.st;
  const me = S.me;
  const card = S.outCard?.gameNo === st.gameNo ? S.outCard : null;
  if (st.phase === 'done') {
    if (racing()) return me.won ? '<b class="win-text">우승!</b> 마지막 장면을 봐요' : '게임 끝! 곧 우승자가 나와요';
    return me.won ? '<b class="win-text">우승!</b> 축하해요' : `게임 끝! 우승 ${winnerNames()}`;
  }
  if (card?.dismissed) return `탈락 · 구경 중 <small>${esc(card.stage)}</small>`;
  if (st.phase === 'lobby' && st.features?.games === false) {
    return '';
  }
  if (st.phase === 'lobby') return `<span class="start-clock hidden" data-ref="startClock"></span>진행자가 시작하면 ${st.game === 'rock' ? '돌이 굴러가요' : st.game === 'marble' ? '구슬이 굴러가요' : st.game === 'mugung' ? '무궁화 꽃이 피었습니다! 노래하는 동안 큰 단추를 꾹 눌러 달려요' : st.game === 'worm' ? '지렁이 땅굴! 큰 단추를 연타해서 파요' : '숫자 세 개를 골라요'}${st.gift ? ` <small>🎁 ${esc(st.gift)}</small>` : ''}`;
  if (st.phase === 'pick3') {
    if (!me.picks) return '이번 게임은 구경해요';
    return `냈어요! ${me.picks.map((n, i) => `${i + 1}단계 <b>${fmt(n)}</b>`).join(' · ')} <span class="p3f-left" data-timer></span> ${me.alive ? pick3EditBtn('tiny') : ''}`;
  }
  if (S.last?.kind === 'rock') return '돌 굴리기 · 끝까지 매달려요!';
  if (S.last?.kind === 'marble') return `구슬 레이스 · 당첨 <b>${rankList(S.last.ranks)}</b>등`;
  if (st.kind === 'rps' && st.phase !== 'reveal') return '마지막 한 자리 — 가위바위보!';
  const r = st.phase === 'reveal' ? st.lastRound : st.round;
  if (!me.alive && me.elimRound && r > me.elimRound) return `탈락 · 구경 중 <small>${me.elimRound}단계 ${esc(stageShort(me.elimRound))}</small>`;
  if (!preRound(st, r)) return st.kind === 'rps' || S.last?.kind === 'rps' ? '가위바위보 · 결과를 지켜봐요' : `${r}단계 ${esc(stageShort(r))} · 결과를 지켜봐요`;
  const n = me.picks?.[r - 1];
  const tw = st.twist?.stage === r ? TWIST_INFO[st.twist.kind] : null;
  return `${r}단계 ${esc(stageShort(r))} · ${n != null ? `내 숫자 <b>${fmt(n)}</b>` : '숫자를 못 골랐어요'}${tw ? ` <small>⚡${tw.name}</small>` : ''}`;
}

// 우승자 이름(폰 아래 줄) — 많으면 앞의 몇 명과 '외 N명'
function winnerNames() {
  const list = S.winners ?? [];
  const count = S.st?.winnerCount ?? list.length;
  if (!count) return '없음';
  const shown = list.slice(0, 3).map(([, name]) => `<b>${esc(name)}</b>`).join(' · ');
  return count > 3 ? `${shown} 외 ${fmt(count - 3)}명` : shown;
}

// 게임 끝: 폰 화면 가득 우승자 카드(방장 화면과 같은 카드) — 닫으면 마지막 장면을 구경한다
function phoneWinHtml() {
  return `<div class="p3f-card p3f-win">${winnersHtml()}<button class="btn big" type="button" data-act="winClose">닫기</button></div>`;
}

// 어두운 탈락 화면: 몇 단계에서 · 왜(겹쳤으면 같은 숫자를 고른 사람 — 서버가 숫자마다 60명까지 이름을 싣는다) · '계속 구경하기'.
// 까닭은 서버 결과에서 — 수호천사가 되살릴 사람은 서버가 이미 살려 두었으니(장면은 떨어진 뒤 되살린다) 원래 떨어진 까닭을 부활 명단에서 찾는다
function outInfo(round) {
  const me = S.me;
  const L = (S.lastBy?.gameNo === S.st?.gameNo ? S.lastBy[round] : null) ?? (S.last?.round === round ? S.last : null);
  const rps = L?.kind === 'rps';
  const pick = rps ? null : (me.picks?.[round - 1] ?? (me.pickRound === round ? me.pick : null));
  let reason = me.elimRound === round ? me.elimReason : null;
  if (!reason) {
    const saved = L?.savior?.find(([id]) => id === me.id);
    if (saved) reason = saved[3];
    else if (L?.villain?.some(([id]) => id === me.id)) reason = 'villain';
    else if (L?.slowest?.id === me.id) reason = 'slow';
    else if (rps) reason = 'rps';
    else reason = pick == null ? 'timeout' : 'dup';
  }
  let msg;
  let people = '';
  if (reason === 'dup') {
    msg = '아쉽게도 다른 사람과 겹쳐서 탈락했습니다';
    const group = (L?.crowds ?? []).find(([n]) => n === pick);
    if (group) {
      const [, count, list] = group;
      const others = list.filter(([id]) => id !== me.id);
      const more = count - 1 - others.length;
      people = `<div class="p3f-with"><b>${fmt(pick)}번</b>을 나까지 <b>${fmt(count)}명</b>이 골랐어요</div>
        <div class="dup-people p3f-people">${others
          .map(([id, name]) => `<span class="dup-person"><img alt="" src="${charURL(id, 'fall')}" /><b>${esc(name)}</b></span>`)
          .join('')}${more > 0 ? `<span class="chip">외 ${fmt(more)}명</span>` : ''}</div>`;
    }
  } else if (reason === 'slow') msg = '모두 안 겹쳤는데, 숫자를 가장 늦게 내서 탈락했습니다';
  else if (reason === 'villain') msg = "혼자 살아남았는데 심술쟁이의 '반려' 도장에 맞아 탈락했습니다";
  else if (reason === 'gate') msg = '로아 섬까지 갔는데 성문이 닫혀 탈락했습니다';
  else if (reason === 'rps') msg = '가위바위보에서 져서 탈락했습니다';
  else if (rockStop(reason)) msg = `${esc(ROCK.stops[Number(reason.slice(4)) - 1])}에서 떨어져 탈락했습니다`;
  else if (/^marble\d$/.test(reason ?? '')) msg = `${esc(MARBLE.stops[Number(reason.slice(6)) - 1])}에서 떨어져 탈락했습니다`;
  else if (/^marbleL\d+$/.test(reason ?? '')) msg = L?.ranks ? `결승선에 ${fmt(Number(reason.slice(7)))}등으로 들어왔어요 — 당첨 등수는 ${rankList(L.ranks)}등이에요` : `결승선에 ${fmt(Number(reason.slice(7)))}등으로 들어왔지만 우승은 ${fmt(L?.survivorCount ?? 1)}등까지예요`;
  else msg = '시간 안에 숫자를 못 골라 탈락했습니다';
  const where = L?.kind === 'rock' ? '돌 굴리기' : L?.kind === 'marble' ? '구슬 레이스' : round ? `${round}단계 ${esc(stageShort(round))}${pick != null ? ` · 내 숫자 ${fmt(pick)}` : ''}` : '';
  return { msg, people, where, title: L?.kind === 'marble' ? '아쉬워요' : '탈락' };
}

function outCardHtml(round) {
  const { msg, people, where, title } = outInfo(round);
  return `<div class="p3f-card">
      ${where ? `<div class="p3f-where">${where}</div>` : ''}
      <div class="p3f-title outlined">${title}</div>
      <p class="p3f-msg">${msg}</p>
      ${people}
      <button class="btn big" type="button" data-act="outClose">계속 구경하기</button>
    </div>`;
}

// 참가자 화면 틀: 머리(카운트·내 결과) / 무대 / 옆칸(입력·카드).
// 폰에서는 위에서 아래로 쌓고, 넓은 화면(웹)에서는 무대를 왼쪽에 크게, 옆칸을 오른쪽에 둔다.
// compact: 숫자를 내는 동안 폰에서는 카운트·무대·키패드를 줄여 한 화면(스크롤 없이)에 담는다
function page({ head = '', stage = '', side = '' }, cls = '') {
  return `<main class="page ${cls}">${topBar()}${head}
    <div class="page-grid"><div class="page-main">${stage}</div><div class="page-side">${side}</div></div>
  </main>`;
}

// 닉네임 칸(2026-11-03 밤 사장님 "닉네임 입력칸에 이름(닉네임)을 적어 주세요 라고 분명하게 써줘") — 칸 위 굵은 글 + 빈 칸 안내 글.
// 지난번 닉네임이 미리 채워져 칸 안 글이 안 보여도 위 글은 늘 보인다
function joinFormHtml(btn = '참가하기') {
  return `<form class="join" data-ref="joinForm">
    <label class="join-label" for="joinName">이름(닉네임)을 적어 주세요</label>
    <input class="field" id="joinName" data-ref="name" maxlength="12" placeholder="예: 흙살림 (12자까지)" autocomplete="nickname" enterkeyhint="go" value="${esc(store.get(KEY.name) || '')}" />
    <button class="btn primary big" type="submit">${btn}</button>
  </form>`;
}

function bindJoin() {
  q('[data-ref=joinForm]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = q('[data-ref=name]').value.trim();
    store.set(KEY.name, name);
    store.set(KEY.look, JSON.stringify(myLook));
    send({ t: 'join', name, look: myLook });
  });
}

function joinView() {
  return {
    key: 'p-join',
    html: () =>
      page({
        stage: stageSlot(),
        side: `<section class="card stack center">
          <div class="count-line"><b data-ref="joined">0</b>명이 모였어요</div>
          ${joinFormHtml()}
        </section>
        ${rulesHtml()}`,
      }),
    mount: bindJoin,
  };
}

function waitView() {
  const me = S.me;
  return {
    key: `p-wait-${S.st.gameNo}-${me.id}`,
    html: () =>
      page({
        stage: stageSlot('tall'),
        side: `<section class="card stack">
          <div class="me-line">
            <img alt="" src="${charURL(me.id, 'cheer')}" />
            <div>
              <span class="pill">참가 완료</span>
              <div class="me-name">${esc(me.name)} <small>#${me.id}</small></div>
            </div>
          </div>
          <p class="muted">진행자가 시작하면 바로 첫 판이 열려요. 이 화면을 켜 두세요!</p>
          <div class="count-line"><b data-ref="joined">0</b>명 참가 중</div>
        </section>
        ${rulesHtml()}`,
      }),
  };
}

// 판 카운트다운 문구: 이번 판 범위와 입력 시간(판마다 빨라진다), 우승 자리
function readySub() {
  const st = S.st;
  if (st.kind !== 'rps' && preRound(st, st.round)) {
    return `<b>${st.round}단계</b> ${esc(stageInfo(st.round).title)} · <b>${fmt(st.alive)}명</b> · 1 ~ ${fmt(st.range)} · 미리 고른 숫자로 곧바로 출발!${st.want > 1 ? ` · 우승 ${fmt(st.need)}자리` : ''}`;
  }
  const sec = `<b>${Math.round(st.ms.round / 1000)}초</b>`;
  if (st.kind === 'rps') return `${repTag(st.rep)}<b>${st.want > 1 ? '마지막 한 자리!' : '결승!'}</b> 가위바위보 준비 · ${sec}`;
  if (st.rep) return `${repTag(st.rep)}<b>${fmt(st.alive)}명</b>이 ${fmt(st.need)}자리를 두고! 1 ~ ${fmt(st.range)} · ${sec}`;
  if (st.round === 1) {
    return `<b>${fmt(st.startedWith)}명</b> 출발! 1 ~ ${fmt(st.range)} 중 하나 · ${sec}${st.want > 1 ? ` · 우승 <b>${fmt(st.want)}명</b>` : ''}`;
  }
  return `${st.round}번째 판 준비! 1 ~ ${fmt(st.range)} · ${sec}${st.want > 1 ? ` · 우승 ${fmt(st.need)}자리` : ''}`;
}

function readyView() {
  const st = S.st;
  const me = S.me;
  let note;
  if (!me.id) note = '이번 게임은 구경만 할 수 있어요';
  else if (me.won) note = '<b>우승 확정!</b> 남은 자리를 두고 겨루는 걸 구경해요';
  else if (!me.alive) note = '구경 중이에요';
  else if (st.rep && me.rev === st.rep) note = '<b>패자부활전 진출!</b> 다시 기회가 왔어요. 이번엔 겹치지 마세요!';
  else note = st.kind === 'rps' ? '지면 풍덩! 가위·바위·보 중 하나를 내요' : '남과 같은 숫자를 고르면 탈락!';
  return {
    key: `p-ready-${st.gameNo}-${st.round}-${me.id}-${me.alive}`,
    html: () =>
      page({
        head: countHtml(readySub()),
        stage: stageSlot('tall', introHtml()),
        side: `<p class="sub">${note}</p>`,
      }),
  };
}

function roundSub() {
  const st = S.st;
  const seats = st.want > 1 ? ` · 우승 ${fmt(st.need)}자리` : '';
  return st.kind === 'rps'
    ? `${repTag(st.rep)}<b>${st.want > 1 ? '마지막 한 자리!' : '결승!'}</b> 가위바위보 · <b data-ref="submitted">0</b> / 2명 냈어요`
    : `${repTag(st.rep)}${st.round}번째 판 · 1 ~ <b>${fmt(st.range)}</b> · <b data-ref="submitted">0</b> / <span data-ref="alive"></span>명 ${is3dRoom() ? '골랐어요' : '올라감'}${seats}`;
}

function inputView() {
  const st = S.st;
  const rps = st.kind === 'rps';
  return {
    key: `p-input-${st.gameNo}-${st.round}`,
    html: () =>
      page(
        {
          head: countHtml(roundSub()),
          stage: stageSlot('', goHtml()),
          side: rps
            ? `<p class="ask">무엇을 낼까요? <b>지면 풍덩!</b></p>${rpsHtml()}`
            : `<div class="display empty" data-ref="display">?</div><div class="hint" data-ref="hint"></div>${keypadHtml()}`,
        },
        'compact',
      ),
    mount() {
      input.masked = false;
      bindInput();
    },
  };
}

function sentView() {
  const st = S.st;
  const me = S.me;
  const rps = st.kind === 'rps';
  return {
    key: `p-sent-${st.gameNo}-${st.round}`,
    html: () =>
      page({
        head: countHtml(roundSub()),
        stage: stageSlot('tall', goHtml()),
        side: `<div class="sent card">
          <p class="muted">${rps ? '내가 낸 것' : '내가 고른 숫자'}</p>
          ${rps ? `<img alt="" src="${rpsURL(me.pick)}" /><b>${RPS_NAME[me.pick]}</b>` : `<div class="sent-num outlined">${me.pick}</div>`}
          <p>${rps ? '이기기를 빌어요…' : '아무도 안 겹치기를…'}</p>
        </div>`,
      }),
  };
}

function watchView() {
  const st = S.st;
  const me = S.me;
  return {
    key: `p-watch-${st.gameNo}-${st.round}-${me.id}`,
    html: () =>
      page({
        head: countHtml(roundSub()),
        stage: stageSlot('tall', goHtml()),
        side: me.won
          ? `<div class="out-card won card"><img alt="" src="${charURL(me.id, 'cheer')}" /><div><div class="title">우승 확정!</div><p>${me.won}번째 판에서 우승이 정해졌어요.</p><p class="small muted">남은 자리를 두고 겨루는 걸 구경해요.</p></div></div>`
          : me.id
            ? `<div class="out-card card"><img alt="" src="${charURL(me.id, 'fall')}" /><div><div class="title">탈락했어요</div><p>${me.elimRound}번째 판에서 빠졌어요. 이번 게임은 끝까지 구경만 해요.</p><p class="small muted">살아남은 사람만 판마다 새 숫자를 내요.</p></div></div>`
            : `<div class="watch card">이번 게임은 구경만 할 수 있어요</div>`,
      }),
  };
}

// 결과를 보는 동안: 진행자가 다음 스테이지를 열 때까지 기다린다(방송용 — 저절로 넘어가지 않는다)
function nextWhat() {
  const st = S.st;
  if (racing()) return '레이스가 끝나면 나와요'; // 3D 레이스 동안은 몇 명 남았는지도 숨긴다
  if (st.after === 'end') return '우승자 발표';
  if (st.after === 'repechage') return `패자부활전 · ${fmt(st.pool)}명이 ${fmt(st.need)}자리를 두고`;
  if (st.alive === 2 && st.need === 1) return st.want > 1 ? '마지막 한 자리 가위바위보' : '가위바위보 결승';
  if (preRound(st, st.round + 1)) return `${st.round + 1}단계 ${stageInfo(st.round + 1).title} · 미리 고른 숫자로`;
  return `${st.round + 1}번째 판 · 1 ~ ${fmt(st.alive)}`;
}

function waitNextHtml() {
  return `<div class="next wait">다음: <b>${nextWhat()}</b><br /><span class="small">진행자가 열면 바로 시작해요</span></div>`;
}

function resultView() {
  const st = S.st;
  return {
    key: `p-result-${st.gameNo}-${st.lastRound}-${S.me.id}-${S.me.elimRound ?? 0}-${S.me.won ?? 0}`,
    html: () =>
      page({
        head: myCard(),
        stage: `${stageSlot('tall')}${noticeHtml(S.last)}`,
        side: `${waitNextHtml()}${statsHtml(S.last)}${survivorsHtml(S.last)}`,
      }),
  };
}

function doneView() {
  const st = S.st;
  const mine = !!(S.me.id && S.me.won);
  return {
    key: `p-done-${st.gameNo}-${S.me.id}`,
    html: () =>
      page({
        head: winnersHtml(),
        stage: stageSlot(),
        side: `${S.me.id && !mine ? myCard() : ''}<p class="muted center">진행자가 새 게임을 열면 다시 참가할 수 있어요</p>`,
      }),
    mount() {
      play('fanfare');
      if (mine) confetti();
    },
  };
}

// ── 방장·큰 화면 ─────────────────────────────────────

// 폰 리모컨은 stageSlot을 만들지 않아 3D를 내려받거나 장착하지 않는다.
function hostRemoteView() {
  const st = S.st;
  return {
    key: `h-remote-${st.gameNo}-${st.phase}-${S.isHost}-${st.features?.games}`,
    html: () => `<main class="host-remote">
      <header class="remote-head"><h1>${esc(BRAND.EVENT)}</h1><div class="remote-stats"><div>참가 <b data-ref="joined">${fmt(st.joined)}</b>명</div><div>투표 <b data-ref="remoteVotes">—</b>표</div></div></header>
      <section class="remote-qr" aria-label="프로젝터 QR 크기"><h2>입장 QR 크기</h2><div class="qr-levels">${qrLevelButtons()}</div></section>
      <section class="remote-control"><button class="btn primary remote-primary" data-ref="remoteVote" type="button" data-vact="setup">🗳 투표 준비</button><p data-ref="remoteVoteStatus" class="muted"></p><button class="remote-text hidden" data-ref="remoteEdit" type="button" data-vact="setup">후보 고치기</button><button class="remote-text hidden" data-ref="remoteResults" type="button" data-vact="results">결과 보기</button><button class="remote-text hidden" data-ref="remoteTally" type="button" data-vact="tally">📊 득표 보기 (나만)</button><button class="remote-text hidden" data-ref="remoteDone" type="button" data-vact="done">참가자 화면의 마감 안내 내리기</button><button class="remote-text hidden" data-ref="remoteAgain" type="button" data-vact="again">🔄 처음부터 다시 투표</button><button class="remote-text hidden" data-ref="remoteSetup" type="button" data-vact="setup">투표 준비 · 결과 공개 방식</button></section>
      ${st.features?.games === false || !S.isHost ? '' : `<section class="remote-games"><h2>레크리에이션 게임</h2><label for="remoteGame">게임 고르기</label><select class="field" id="remoteGame" data-ref="remoteGame">${Object.entries(GAME_NAME).map(([k, name]) => `<option value="${k}">${esc(name)}</option>`).join('')}</select><button class="btn primary" data-act="start" data-ref="startBtn" type="button" ${st.phase !== 'lobby' ? 'disabled' : ''}>게임 시작</button></section>`}
      <section class="remote-recent"><h2>👋 방금 들어온 사람</h2><div class="recent" data-ref="recent"></div></section>
      <section class="remote-chat"><h2>채팅</h2><div class="remote-chat-list" data-ref="chatBox" aria-live="polite"></div><form data-ref="remoteSay" class="remote-say"><input class="field" maxlength="${CHAT_MAX}" aria-label="관리자 말하기" placeholder="모두에게 말하기" enterkeyhint="send"/><button class="btn primary" type="submit">보내기</button></form></section>
      <nav class="remote-nav" aria-label="관리 도구"><button class="btn" data-act="who" type="button">👥 참가자</button><button class="btn" data-act="featuresOpen" type="button" aria-expanded="false">⚙ 기능</button><button class="btn" data-act="bannerEdit" type="button">🖥 현수막</button><button class="btn" data-act="questionsOpen" type="button">🙋 질문 <b class="q-count" data-ref="qCount"></b></button></nav>
      ${whoPopHtml()}
    </main>`,
    mount() {
      recentHtml = '';
      q('.host-remote')?.addEventListener('click', (e) => {
        const level = e.target.closest('button[data-qr-level]'); if (level) { setQrLevel(level.dataset.qrLevel); return; }
        const b = e.target.closest('[data-vact]');
        if (b && !b.disabled) voteRemoteAction(b.dataset.vact);
      });
      q('[data-ref=remoteGame]')?.addEventListener('change', (e) => setGame(e.target.value));
      const form = q('[data-ref=remoteSay]');
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('input');
        if (input.value.trim() && send({ t: 'chat', text: input.value.trim(), host: true })) input.value = '';
      });
      q('[data-ref=whoFind]')?.addEventListener('input', drawWho);
      q('[data-ref=whoList]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-kick]'); if (b) kickTap(Number(b.dataset.kick)); });
      q('[data-ref=recent]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) actions.who(S.names.get(Number(b.dataset.id)) ?? ''); });
    },
    update() {
      const box = q('[data-ref=recent]');
      const html = (S.st.recent ?? []).slice(-5).reverse().map(([id, name]) => `<button type="button" class="recent-person" data-id="${id}">${esc(name)}</button>`).join('') || '<span class="muted">아직 아무도 없어요</span>';
      if (box && box.innerHTML !== html) box.innerHTML = html;
      q('[data-ref=startBtn]')?.toggleAttribute('disabled', S.st.phase !== 'lobby' || S.st.joined < 2);
      drawWho();
    },
  };
}

function hostView() {
  switch (S.st.phase) {
    case 'lobby':
      return hostLobbyView();
    case 'pick3':
      return hostPick3View();
    case 'ready':
      return S.st.kind === 'worm' ? hostWormView() : S.st.kind === 'mugung' ? hostMugungView() : hostReadyView();
    case 'mugung':
      return hostMugungView();
    case 'worm':
      return hostWormView();
    case 'round':
      return hostRoundView();
    case 'reveal':
      return S.st.kind === 'worm' ? hostWormView() : hostRevealView();
    default:
      return S.st.kind === 'worm' ? hostWormView() : hostDoneView();
  }
}

function hostPage(inner) {
  const st = S.st;
  const resetBtn = S.isHost && st.phase !== 'lobby' ? `<button class="btn tiny" data-act="reset">새 게임</button>` : '';
  return `<main class="host-page">
    <header class="host-top">
      ${logoHtml()}
      <div class="room-code">참가 주소 <b>${esc(JOIN_HOST)}/${CODE}</b></div>
      <div class="host-meta"><span>접속 <b data-ref="online">-</b>명</span>${soundBtn()}${fsBtn()}${helpBtn()}${resetBtn}</div>
    </header>
    ${inner}
  </main>`;
}

// 게임 종류 이름(시작하기 화면 가운데 제목 · 고르기 단추 — 단추에 길면 GAME_BTN)
const GAME_NAME = { nunchi: '눈치게임', rock: '돌 굴리기', marble: '구슬 레이스', mugung: '무궁화 꽃이 피었습니다', worm: '지렁이 땅굴' };
const GAME_BTN = { mugung: '무궁화 꽃' };

// 돌 굴리기 고르기 단추: 3D 장면(g3d-rock.js — 정글 유적 길·장애물 7·보물 신전)이 다 만들어져 배포한 곳에도 보인다(2026-10-19).
// false 로 바꾸면 다시 내 컴퓨터 개발 서버에서만 보인다
const ROCK_READY = true;
const rockShown = () => ROCK_READY || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

// 게임 제목 연출에 쓰는 한 줄 소개와 색(큰 화면 · 게임 시작 때 한 번)
const GAME_FX = {
  nunchi: ['아무도 안 고른 숫자를 고르면 살아남아요', '#1f6fe8'],
  rock: ['굴러오는 돌을 끝까지 버텨요', '#e07b1c'],
  marble: ['가장 먼저 내려오는 구슬이 우승', '#8e5bd6'],
  mugung: ['돌아보면 멈춰요 · 움직이면 탈락', '#e5367a'],
  worm: ['연타로 땅굴을 가장 깊이 파요', '#b0713a'],
};
function gameTitleFx(st) {
  const game = st.game ?? 'nunchi';
  const [sub, color] = GAME_FX[game] ?? GAME_FX.nunchi;
  // 눈치게임은 판 소개가 3.2초뿐이라 제목을 짧게(뒤의 소개 카드 — 숫자 범위 · 인원 — 를 읽을 시간)
  motionPlay('title', { title: GAME_NAME[game] ?? '게임', sub, color, kicker: 'GAME START', fast: game === 'nunchi' });
}
// 게임이 흘러가는 고비마다 큰 화면에 띄우는 짧은 연출(장식 — 소리 · 진행은 그대로, 관리자 큰 화면만)
function gameMomentFx(prev, msg) {
  if (!prev || msg.mode !== '3d' || msg.gameNo !== prev.gameNo) return;
  const color = (GAME_FX[msg.game ?? 'nunchi'] ?? GAME_FX.nunchi)[1];
  // 다음 판 소개(눈치게임 2단계부터 · 패자부활전 · 결승 가위바위보): 'STAGE 2 · 동아줄'
  if (msg.phase === 'ready' && prev.phase !== 'ready' && prev.phase !== 'lobby') {
    const revive = msg.rep > (prev.rep ?? 0);
    motionPlay('sweep', { kicker: revive ? 'ONE MORE CHANCE' : msg.kind === 'rps' ? 'FINAL' : `STAGE ${msg.round}`, title: revive ? '패자부활전' : msg.kind === 'rps' ? '가위바위보 결승' : stageInfo(msg.round).title, color: revive ? '#2fbf71' : color });
  }
  // 달리기 시작: 숫자 레이스는 결과가 온 순간 · 무궁화와 지렁이는 판 소개가 끝난 순간
  const L = msg.last ?? S.last;
  if (msg.phase === 'reveal' && msg.lastRound && (msg.lastRound !== prev.lastRound || prev.phase !== 'reveal') && L?.kind === 'number') {
    // 첫 단계는 '출발!', 숫자를 미리 고른 게임의 다음 단계(판 소개 없이 곧바로 이어 달린다)는 단계 이름 띠
    if (msg.lastRound > 1 && prev.phase === 'reveal') motionPlay('sweep', { kicker: `STAGE ${msg.lastRound}`, title: stageInfo(msg.lastRound).title, color });
    else motionPlay('burst', { text: '출발!', color });
  }
  if (prev.phase === 'ready' && (msg.phase === 'mugung' || msg.phase === 'worm')) motionPlay('burst', { text: '시작!', color });
  // 우승자 발표
  if (msg.phase === 'done' && prev.phase !== 'done') motionPlay('sweep', { kicker: 'WINNER', title: '우승자 발표', color: '#ffb331' });
}

// 게임 고르기(3D 방 시작하기 화면 — 2026-10-19 사장님 "시작 화면에서 게임의 종류를 선택하는 버튼을 만들어 줘"): 방장만, 시작하기 전에
function gamePickHtml() {
  if (!S.isHost || !is3dRoom() || !rockShown()) return '';
  return `<div class="game-pick" role="group" aria-label="게임 종류">
    ${Object.entries(GAME_NAME)
      .map(([k, name]) => `<button class="btn game-btn" type="button" data-act="game_${k}" data-game="${k}" aria-pressed="false">${GAME_BTN[k] ?? name}</button>`)
      .join('')}
  </div>`;
}

function setGame(game) {
  if (!send({ t: 'game', game })) return toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
  for (const b of $app.querySelectorAll('[data-game]')) b.classList.toggle('primary', b.dataset.game === game);
  play('click');
}

// 우승 선물 입력창(방장만 — 시작 화면의 '🎁 우승 선물 정하기'를 누르면 뜬다): 2026-10-19 사장님 "시작 화면에서 방장이 선물을 지정할 수 있게
// 선물 입력창을 띄우는 버튼을 만들어 줘". 정한 선물은 시작 화면 가운데 · 참가자 폰 · 우승자 칸 · 로아가 선물을 주는 장면에 나온다
function giftPopHtml() {
  if (!S.isHost) return '';
  return `<div class="gift-pop hidden" data-ref="giftPop" role="dialog" aria-label="우승 선물 정하기">
    <section class="card stack">
      <h3>🎁 우승 선물</h3>
      <p class="muted small">우승자에게 줄 선물을 적어 주세요. 시작 화면 · 참가자 폰 · 우승자 화면에 나와요.</p>
      <input class="field" maxlength="40" placeholder="예: 치킨 기프티콘" autocomplete="off" data-ref="giftInput" />
      <div class="gift-pop-btns">
        <button class="btn primary" type="button" data-act="giftSave">저장</button>
        <button class="btn" type="button" data-act="giftClear">선물 없음</button>
        <button class="btn" type="button" data-act="giftClose">닫기</button>
      </div>
    </section>
  </div>`;
}

// 참가자 보기 · 내보내기 창(방장만 — 시작 화면 '👥 참가자 보기 · 내보내기' · 방금 들어온 이름을 눌러도 뜬다): 2026-11-03 밤 사장님
// "내보내기나 방장 참여취소 버튼도 만들수있나?". 대기실 전원(3D 큰 화면이 받는 명단 S.names)을 나중에 들어온 사람부터 WHO_MAX 줄까지 —
// 넘치면 이름으로 찾는다. 줄의 '내보내기'는 한 번 누르면 3초 동안 '정말 내보내기'로 바뀌고, 그때 한 번 더 눌러야 내보낸다(확인창은 쓰지 않는다)
const WHO_MAX = 100;
function whoPopHtml() {
  if (!S.isHost || !is3dRoom()) return '';
  return `<div class="gift-pop who-pop hidden" data-ref="whoPop" role="dialog" aria-label="참가자 보기 · 내보내기">
    <section class="card stack">
      <h3>👥 참가자 <b data-ref="whoCount">0</b>명</h3>
      <p class="muted small">내보낸 사람은 이번 게임에 그 폰으로 다시 못 들어와요. 새 게임을 열면 다시 들어올 수 있어요.</p>
      <input class="field" maxlength="12" placeholder="이름으로 찾기" autocomplete="off" data-ref="whoFind" aria-label="이름으로 찾기" />
      <ol class="who-list" data-ref="whoList"></ol>
      <div class="gift-pop-btns"><button class="btn" type="button" data-act="whoClose">닫기</button></div>
    </section>
  </div>`;
}

// 열려 있을 때만 그린다(대기실 알림마다 · 찾는 글이 바뀔 때) — 내용이 바뀔 때만 다시
function drawWho() {
  const pop = q('[data-ref=whoPop]');
  const box = q('[data-ref=whoList]');
  if (!pop || !box || pop.classList.contains('hidden')) return;
  const find = (q('[data-ref=whoFind]')?.value ?? '').trim().toLowerCase();
  const all = [...S.names].reverse();
  const hit = find ? all.filter(([, name]) => String(name).toLowerCase().includes(find)) : all;
  const arm = S.whoArm && S.whoArm.until > Date.now() ? S.whoArm.id : 0;
  let html = hit
    .slice(0, WHO_MAX)
    .map(
      ([id, name]) =>
        `<li><img alt="" src="${charURL(id)}" /><span class="who-name">${esc(name)}</span><small>#${id}</small>${
          id === S.me.id
            ? '<em>관리자(나)</em>'
            : `<button class="btn tiny${id === arm ? ' pink' : ''}" type="button" data-kick="${id}">${id === arm ? '정말 내보내기' : '내보내기'}</button>`
        }</li>`,
    )
    .join('');
  if (hit.length > WHO_MAX) html += `<li class="who-more">외 ${fmt(hit.length - WHO_MAX)}명 — 이름으로 찾아 주세요</li>`;
  if (!hit.length) html = `<li class="who-more">${find ? '그런 이름이 없어요' : '아직 아무도 없어요'}</li>`;
  if (box._html !== html) {
    box._html = html;
    box.innerHTML = html;
  }
  setRef('whoCount', fmt(all.length));
}

// 줄의 '내보내기': 처음 누르면 3초 동안 '정말 내보내기' — 그동안 한 번 더 누르면 서버에 보낸다
function kickTap(id) {
  const now = Date.now();
  if (S.whoArm?.id === id && S.whoArm.until > now) {
    S.whoArm = null;
    if (!send({ t: 'kick', id })) return toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
    toast(`${S.names.get(id) ?? '참가자'}님을 내보냈어요`);
  } else {
    S.whoArm = { id, until: now + 3000 };
    clearTimeout(S.whoArmTimer);
    S.whoArmTimer = setTimeout(drawWho, 3100); // 안 누르면 3초 뒤 '내보내기'로 돌아간다
  }
  play('click');
  drawWho();
}

// 게임 완전 종료 단추(방장만 — 누르면 한 번 더 묻고 방을 닫는다): 2026-10-19 사장님 "완전 종료 버튼은 우승자가 나온 화면과
// 시작하기 화면의 왼쪽 아래 모서리에 만들어 줘"(처음에는 윗줄에 두었다)
const endCornerHtml = () => ''; // 되돌릴 수 없는 동작은 ⚙ 기능 안에만 둔다

// 3D 방 방장 화면: 3D 무대가 화면을 꽉 채우고(2026-10-17 사장님 "레퍼런스처럼 꽉 차게") 안내·버튼은 그 위에 겹친다.
// over: 무대 위 한가운데에 띄울 것(판 소개 카드 · GO!)
function host3dPage(inner, over = '') {
  const st = S.st;
  const resetBtn = S.isHost && st.phase !== 'lobby' ? `<button class="btn tiny" data-act="reset">새 게임</button>` : '';
  const roster = rosterOn() ? rosterHtml() : '';
  return `<main class="host3d${roster ? ' with-roster' : ''}${st.phase === 'lobby' ? ' in-lobby' : ''}">
    ${stageSlot('full', over)}
    <header class="h3-top">
      <div class="h3-brand">${logoHtml()}</div>
      <div class="h3-pill h3-meta">${st.features?.games === false ? '' : speedBtn()}${resetBtn}</div>
    </header>
    <div class="h3-chat" data-ref="chatBox" aria-live="polite"></div>
    ${inner}${roster}
  </main>`;
}

// 3D 방장 화면 오른쪽 참가자 목록(2026-10-18 사장님 "오른쪽에 참가자의 목록을 계속 띄워 주고 한 번에 30명까지 보이게 해 줘. 마우스 휠로
// 내려서 볼 수 있게 해 줘. 달리기가 시작되면 순위로 바꿔서 보여 줘"): 시작하기를 누른 뒤(세 숫자 고르기)부터 우승 장면이 끝날 때까지.
//   평소: 참가자 전원 — 남은 사람이 위(세 숫자 고르기 때는 낸 사람 ✓), 떨어진 사람은 아래에 흐리게. 결과는 장면이 보여 준 만큼만 바뀐다(무대 rosterSeen).
//   로아에게 달리기가 시작되면(구명보트 판 섬 출발 · 우승 장면): 지금 순위 — 1·2·3등 금·은·동, 도착! · 마감 · 반려.
//   30줄이 보이고 나머지는 마우스 휠로 내려 본다(장면이 바뀌어도 내려 본 자리를 기억한다). 우승 장면이 끝나면 우승자 칸이 대신 선다.
function rosterOn() {
  const st = S.st;
  if (MODE !== 'host' || !is3dRoom() || !st || st.phase === 'lobby' || st.kind === 'worm') return false;
  if (st.phase === 'done' || st.phase === 'reveal') return racing(); // 장면이 끝나면(멈춘 경우 등) 우승자 칸·결과 명단이 대신 선다
  return true;
}

function rosterHtml() {
  return `<aside class="h3-panel h3-right h3-roster" data-ref="roster">
    <div class="ro-head" data-ref="roHead"></div>
    <ol class="ro-list" data-ref="roList"></ol>
  </aside>`;
}

const RO_WORD = { in: '생존', out: '탈락', sub: '✓ 냄', wait: '고르는 중', run: '', done: '도착!', late: '마감', win: '우승', gone: '반려', drop: '탈락', miss: '아깝다' };

// 참가자 목록 채우기(tick 이 0.3초마다) — 내용이 바뀔 때만 다시 그린다.
// 2026-10-19 사장님 "950명 넣고 시작하니까 숫자 칠 때 엄청 느려진다" — 전에는 바뀔 때마다(세 숫자 고르는 동안 0.4초마다 — 낸 사람 ✓) 950줄을
// 통째로 다시 그려 한 번에 25~60ms(내 PC)씩 화면이 멈췄다. 이제 보이는 줄(+ 위아래 10줄)만 그리고 나머지는 빈 칸 높이로 채운다(drawRoster).
function updateRoster() {
  const box = q('[data-ref=roList]');
  const g = stage3d && !stage3d.failed ? stage3d : null;
  if (g) g.rosterOn = !!box;
  if (!box) return;
  if (!box.dataset.bound) {
    box.dataset.bound = '1';
    box.addEventListener(
      'scroll',
      () => {
        S.roScroll = { mode: box.dataset.mode, top: box.scrollTop };
        if (!box._raf) box._raf = requestAnimationFrame(() => ((box._raf = 0), drawRoster(box))); // 휠로 내리면 그 자리 줄을 그린다
      },
      { passive: true },
    );
  }
  const st = S.st;
  const v = g?.rosterView?.() ?? { mode: 'list', seen: new Map() };
  const rows = []; // [id, 이름, 상태, 순위 번호를 보이나]
  let head;
  if (v.mode === 'rank') {
    const arrived = v.rows.filter((r) => r[2] === 'done' || r[2] === 'win').length;
    head = `★ ${v.title ?? '로아에게 달리기 순위'} <small>${fmt(v.rows.length)}명 · 도착 ${fmt(arrived)}</small>`;
    for (const [id, name, state] of v.rows) rows.push([id, name, state, true]);
  } else {
    // 이번 게임 참가자 전원(큰 화면 명단) — 지금 장면에 나선 사람이면 남은 사람, 아니면(앞 단계에서 떨어짐) 떨어진 사람.
    // 장면에 드러난 결과가 있으면 그것을 먼저 따른다(빨간 ✗ → 탈락 · 하트 → 되살아남)
    const inScene = S.cast?.gameNo === st.gameNo && S.cast.list?.length && st.phase !== 'done' ? new Set(S.cast.list.map(([id]) => id)) : null;
    const pick3 = st.phase === 'pick3';
    const alive = [];
    const out = [];
    for (const [id, name] of S.names) {
      const seen = v.seen?.get(id);
      const gone = seen ? seen === 'out' : inScene ? !inScene.has(id) : false;
      (gone ? out : alive).push([id, name]);
    }
    head = `참가자 <b>${fmt(alive.length + out.length)}</b>명 <small>· 남은 사람 ${fmt(alive.length)}명</small>`;
    for (const [id, name] of alive) rows.push([id, name, pick3 ? (S.subs.has(id) ? 'sub' : 'wait') : 'in', false]);
    for (const [id, name] of out) rows.push([id, name, 'out', false]);
  }
  const h = q('[data-ref=roHead]');
  if (h && h.innerHTML !== head) h.innerHTML = head;
  const was = box.dataset.mode;
  if (was !== v.mode) {
    box.dataset.mode = v.mode;
    box._html = null;
    if (was) box.scrollTop = 0; // 같은 목록 칸에서 순위로 바뀌면 맨 위부터
  }
  box._rows = rows;
  drawRoster(box);
  // 장면이 바뀌어 목록 칸을 새로 만들었으면 내려 본 자리로(같은 모양일 때만 — 순위로 바뀌면 맨 위부터)
  if (!was && S.roScroll?.mode === v.mode && S.roScroll.top && box.scrollTop === 0) {
    box.scrollTop = S.roScroll.top;
    drawRoster(box);
  }
}

// 참가자 목록의 보이는 줄만(+ 위아래 10줄) — 위·아래 나머지는 빈 칸 높이(줄 높이 × 줄 수)로 채워 휠·스크롤 막대는 950줄 그대로다.
// 줄 높이는 화면 높이에 맞춰 15~25px(style.css --roh) — 그려 본 줄로 재 두고, 처음 재었거나 바뀌었으면 한 번 더 그린다
function drawRoster(box, again = true) {
  const rows = box._rows ?? [];
  const me = S.me.id;
  const rh = box._rowH || 20;
  const top = box.scrollTop;
  const view = box.clientHeight || rh * 30;
  const a = Math.max(0, Math.floor(top / rh) - 10);
  const b = Math.min(rows.length, Math.ceil((top + view) / rh) + 10);
  let html = a > 0 ? `<li class="ro-pad" style="height:${(a * rh).toFixed(2)}px"></li>` : '';
  for (let i = a; i < b; i++) {
    const [id, name, state, rank] = rows[i];
    html += `<li class="ro-${state}${id === me ? ' me' : ''}${i % 2 ? ' e' : ''}">${rank ? `<b class="ro-n${i < 3 ? ` m${i + 1}` : ''}">${i + 1}</b>` : ''}<span class="ro-name">${esc(name || '?')}</span><em>${RO_WORD[state === 'out' && rank ? 'gone' : state] ?? ''}</em></li>`;
  }
  if (b < rows.length) html += `<li class="ro-pad" style="height:${((rows.length - b) * rh).toFixed(2)}px"></li>`;
  if (box._html !== html) {
    box.innerHTML = html;
    box._html = html;
  }
  const li = box.querySelector('li:not(.ro-pad)');
  const h = li ? li.getBoundingClientRect().height : 0;
  if (h > 0 && Math.abs(h - rh) > 0.01) {
    box._rowH = h;
    if (again) drawRoster(box, false);
  }
}

// 3D 방장 화면: 살아남은 사람 명단(캐릭터 + 이름 + 고른 번호) — 레이스가 끝나면 화면 오른쪽에 겹쳐 띄운다
function survivorBoard(L) {
  if (!L || L.kind === 'rps') return '';
  const list = L.survivors.slice(0, 60);
  if (!list.length) return '';
  const more = L.survivorCount - list.length;
  const title = L.clinched ? '우승 확정' : L.voided ? (L.pre ? '다음 단계로' : '다시 하는 사람') : '생존자';
  return `<section class="card sv-board">
    <div class="sv-title outlined">${title} ${fmt(L.survivorCount)}명</div>
    <div class="sv-grid">${list
      .map(([id, name, pick]) => `<div class="sv-one"><img alt="" src="${charURL(id, 'cheer')}" /><b>${esc(name)}</b>${pick != null ? `<span>${pick}</span>` : ''}</div>`)
      .join('')}${more > 0 ? `<div class="sv-one more">외 ${fmt(more)}명</div>` : ''}</div>
  </section>`;
}

// 방장 참가 칸: 대기실에서는 참가하기, 판이 열리면 몰래 내기
function hostMeHtml() {
  const st = S.st;
  const me = S.me;
  if (!me.id) {
    if (st.phase !== 'lobby') return '';
    return `<section class="card me-panel join-card">
      <h3>관리자도 같이 해요</h3>
      <p class="small muted">진행하면서 참가자로도 겨룰 수 있어요. 고른 숫자는 이 화면에 점으로만 보여요.</p>
      ${joinFormHtml('나도 참가')}
    </section>`;
  }
  const head = `<div class="me-line"><img alt="" src="${charURL(me.id, me.alive || me.elimReason === 'mgSinger' ? 'idle' : 'fall')}" /><div><span class="pill">관리자 참가</span><div class="me-name">${esc(me.name)} <small>#${me.id}</small></div></div></div>`;
  if (st.phase === 'pick3' && me.alive) {
    if (me.picks && !S.pk3edit) {
      return `<section class="card me-panel">${head}<p><b>세 숫자를 냈어요!</b> <span class="muted">무엇을 냈는지는 화면에 숨겨요</span></p>${pick3EditBtn('tiny')}</section>`;
    }
    return `<section class="card me-panel">${head}${pick3InputHtml(true)}</section>`;
  }
  if (st.phase === 'round' && me.alive) {
    if (me.pickRound === st.round) {
      return `<section class="card me-panel">${head}<p><b>냈어요!</b> <span class="muted">무엇을 냈는지는 화면에 숨겨요</span></p></section>`;
    }
    return `<section class="card me-panel">${head}${
      st.kind === 'rps' ? rpsHtml(true) : `<div class="display empty" data-ref="display">?</div><div class="hint" data-ref="hint"></div>${keypadHtml(true)}`
    }</section>`;
  }
  const status = me.won
    ? `<b class="win-text">우승 확정!</b> · ${me.won}번째 판에서 정해졌어요`
    : me.elimReason === 'mgSinger'
      ? '이번 판은 관리자가 무대 위 로아예요 — 꾹 눌러 노래를 불러 주세요(달리지 않아요)'
      : me.alive
      ? st.game === 'mugung' && is3dRoom()
        ? '무궁화에서는 관리자가 무대 위 로아예요 — 달리지 않고 노래를 불러요'
        : st.phase === 'lobby' && is3dRoom()
        ? '시작하면 여기서 숫자 세 개를 몰래 골라요'
        : preRound(st, st.phase === 'reveal' ? st.round + 1 : st.round)
          ? '미리 고른 숫자로 달려요'
          : st.phase === 'lobby' || st.phase === 'ready'
            ? '판이 열리면 여기서 몰래 내요'
            : '살아 있어요! 다음 판에 또 내요'
      : `<b class="out-text">${me.elimRound}번째 판에서 탈락</b> · 이제 진행만 해요`;
  // 대기실: 참가 취소(2026-11-03 밤 사장님 "방장 참여취소 버튼") — 누르면 방장은 진행만 하고, 다시 '나도 참가'를 할 수 있다
  const leave = st.phase === 'lobby' ? '<button class="btn tiny me-leave" type="button" data-act="leave">참가 취소</button>' : '';
  return `<section class="card me-panel">${head}<p class="small muted">${status}</p>${leave}</section>`;
}

let recentHtml = '';

function hostLobbyView() {
  const st = S.st;
  // (2026-12-07 사장님 "QR 쪽·참가 UI 마감 · 링크 주소는 없어도") 두 카드를 같은 머리 띠·같은 폭으로 맞추고, 주소 글자는 뺐다(링크 복사 단추가 대신한다).
  // (2026-12-08 사장님 "새로 설계") 3D 강당에서는 QR 이 강당 무대 화면 하나뿐 — QR 카드는 3D 가 아닌 방에만, 오른쪽 판은 게임을 켠 행사(게임 고르기·시작)에만 선다.
  const qrCard = () => `<section class="card qr-card">
          <h3 class="panel-head">📱 QR로 입장</h3>
          <div class="qr" data-ref="qr" data-act="qrBig" role="button" tabindex="0" aria-label="입장 QR 크게 보기" title="눌러서 크게 보기"></div>
          <p class="qr-big-intro">휴대폰 카메라로 찍고 입장하세요</p>
          <p class="qr-big-event">${esc(BRAND.EVENT)}</p>
          <p class="qr-level-count"><b data-ref="joined">0</b>명 참가</p>
          <p class="qr-hint">휴대폰 카메라로 찍으면 바로 들어와요</p>
          <div class="qr-btns"><button class="btn" data-act="copy">🔗 링크 복사</button><button class="btn" data-act="qrBig">🔍 QR 크게</button></div>
        </section>`;
  const panels = () => `${is3dRoom() ? '' : qrCard()}
        <section class="card count-card${st.features?.games === false ? ' feature-hidden' : ''}">
          ${st.features?.games === false ? '' : gamePickHtml()}
          <h3 class="panel-head">👋 참가</h3>
          <div class="count-big"><b data-ref="joined">0</b><span>명 참가</span></div>
          <section class="recent-card" aria-label="방금 들어온 사람"><h3>방금 들어온 사람</h3><div class="recent" data-ref="recent"></div></section>
          ${S.isHost && is3dRoom() ? '<button class="btn who-btn" type="button" data-act="who">👥 참가자 보기 · 내보내기</button>' : ''}
          ${
            S.isHost && st.features?.games !== false
              ? `<div class="win-set" data-ref="wantSet">
                   <span class="win-set-label">우승자</span>
                   <button class="btn tiny" type="button" data-act="wantDown" aria-label="우승자 한 명 줄이기">−</button>
                   <input class="field win-input" type="number" inputmode="numeric" min="1" max="999" data-ref="wantInput" value="${S.want}" aria-label="우승자 수" />
                   <button class="btn tiny" type="button" data-act="wantUp" aria-label="우승자 한 명 늘리기">+</button>
                   <span>명</span>
                 </div>
                 <div class="rank-box hidden" data-ref="rankSet">
                   <div class="win-set rank-set">
                     <span class="win-set-label">당첨 등수</span>
                     <input class="field rank-input" type="text" inputmode="numeric" autocomplete="off" data-ref="rankInput" placeholder="숫자" aria-label="당첨 등수 넣기" />
                     <button class="btn tiny primary" type="button" data-act="rankAdd">+ 추가</button>
                   </div>
                   <div class="rank-chips" data-ref="rankChips"></div>
                 </div>
                 <p class="muted small" data-ref="wantHint"></p>
                 ${
                   is3dRoom()
                     ? `<div class="win-set bot-set">
                          <span class="win-set-label">봇 넣기</span>
                          <button class="btn tiny" type="button" data-act="bots10">+10</button>
                          <button class="btn tiny" type="button" data-act="bots50">+50</button>
                          <button class="btn tiny" type="button" data-act="bots100">+100</button>
                          <span class="small">지금 <b data-ref="bots">0</b>명</span>
                        </div>
                        <div class="win-set bot-set">
                          <span class="win-set-label">봇 빼기</span>
                          <button class="btn tiny" type="button" data-act="botsOut10" data-botout aria-label="나중에 넣은 봇 10명 빼기">−10</button>
                          <button class="btn tiny" type="button" data-act="botsOut50" data-botout aria-label="나중에 넣은 봇 50명 빼기">−50</button>
                          <button class="btn tiny" type="button" data-act="botsOut100" data-botout aria-label="나중에 넣은 봇 100명 빼기">−100</button>
                        </div>
                        <p class="muted small">봇이 우승하면 탈락한 사람 가운데 한 명에게 양보해요</p>
                        <div class="win-set speed-set">
                          <span class="win-set-label">게임 속도</span>
                          ${SPEEDS.map((v) => `<button class="btn tiny${v === S.speed ? ' primary' : ''}" type="button" data-act="speed${String(v).replace('.', '')}" data-speed="${v}" aria-pressed="${v === S.speed}">${v}배속</button>`).join('')}
                        </div>`
                     : ''
                 }
                 <button class="btn big gift-btn" type="button" data-act="gift" data-ref="giftBtn">🎁 우승 선물 정하기</button>
                 ${
                   is3dRoom()
                     ? `<div class="win-set auto-set" data-ref="autoSet">
                          <span class="win-set-label">⏰ 자동 시작</span>
                          <input class="field win-input" type="number" inputmode="numeric" min="1" max="180" data-ref="autoMin" value="${esc(store.get(KEY.autoMin) || '15')}" aria-label="몇 분 뒤 시작" />
                          <span>분 뒤</span>
                          <button class="btn tiny primary" type="button" data-act="autoStart">카운트다운 시작</button>
                        </div>
                        <div class="win-set auto-on hidden" data-ref="autoOn">
                          <span>⏰ <b data-ref="autoClock"></b> 뒤 저절로 시작해요</span>
                          <button class="btn tiny" type="button" data-act="autoCancel">취소</button>
                        </div>`
                     : ''
                 }
                 <button class="btn primary huge" data-act="start" data-ref="startBtn">시작하기</button>
                 <p class="muted small">2명 이상 모이면 시작할 수 있어요. 시작하면 더 들어올 수 없어요. <span data-ref="startHint"></span></p>`
              : S.isHost ? '' : `<p class="muted">이 화면은 구경용이에요. 방을 만든 기기에서만 시작할 수 있어요.</p>`
          }
        </section>
        ${S.isHost && st.features?.games !== false ? hostMeHtml() : ''}`;
  return {
    key: `h-lobby-${st.gameNo}-${S.isHost}-${S.me.id}`,
    html: () =>
      is3dRoom()
        ? // 게임 설명(규칙 칸)은 뺐다 — 2026-10-19 사장님 "시작하기 화면에 게임 설명은 필요 없어. 그냥 가운데에 로아의 눈치게임이라고"
          host3dPage(
            `${st.features?.games === false ? '' : `<aside class="h3-panel h3-right">${panels()}</aside>`}<div class="program-host${st.features?.program === false ? ' feature-hidden' : ''}" data-ref="programHost">${programBanner()}</div><div class="program-strip${st.features?.program === false ? ' feature-hidden' : ''}">${S.isHost ? '<button type="button" data-act="stepBack" data-step-delta="-1" aria-label="이전 순서">◀</button>' : ''}<div data-ref="programProgress">${programProgress()}</div>${S.isHost ? '<button type="button" data-act="stepNext" data-step-delta="1">다음 순서 ▶</button>' : ''}</div><div class="h3-title h3-lobby-notices"><div class="h3-gift hidden" data-ref="giftLine"></div><div class="h3-clock hidden" data-ref="startClock"></div></div><div class="join-toast feature-hidden" data-ref="joinToast" role="status"></div>${endCornerHtml()}${giftPopHtml()}${whoPopHtml()}`,
          )
        : hostPage(`${stageSlot('lobby')}<div class="lobby-grid">${panels()}</div>${rulesHtml()}${giftPopHtml()}`),
    mount() {
      recentHtml = '';
      drawQr();
      q('[data-ref=qr]')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } });
      bindJoin();
      q('[data-ref=wantInput]')?.addEventListener('input', (e) => setWant(e.target.value, false));
      q('[data-ref=wantInput]')?.addEventListener('change', (e) => setWant(e.target.value));
      // 당첨 등수: Enter 로 추가 · 쉼표·띄어쓰기를 치면 그 앞 숫자를 바로 추가 · 딱지를 누르면 뺀다
      const rin = q('[data-ref=rankInput]');
      rin?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          actions.rankAdd();
        }
      });
      rin?.addEventListener('input', (e) => {
        if (/[^0-9]/.test(e.target.value) && /\d/.test(e.target.value)) actions.rankAdd();
      });
      q('[data-ref=rankChips]')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rank]');
        if (!b) return;
        setRanks(parseRanks(S.ranks).filter((r) => r !== Number(b.dataset.rank)));
      });
      drawRankChips();
      // 선물 입력창: Enter 저장 · Esc 닫기
      q('[data-ref=giftInput]')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') actions.giftSave();
        else if (e.key === 'Escape') actions.giftClose();
      });
      // 참가자 내보내기 창: 이름으로 찾기(Esc 닫기) · 줄의 '내보내기'(두 번 눌러야 내보낸다) · 방금 들어온 이름을 누르면 그 사람을 찾아 둔 창
      q('[data-ref=whoFind]')?.addEventListener('input', () => drawWho());
      q('[data-ref=whoFind]')?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') actions.whoClose();
      });
      q('[data-ref=whoList]')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-kick]');
        if (b) kickTap(Number(b.dataset.kick));
      });
      if (S.isHost && is3dRoom()) {
        q('[data-ref=recent]')?.addEventListener('click', (e) => {
          const c = e.target.closest('[data-id]');
          if (c) actions.who(S.names.get(Number(c.dataset.id)) ?? c.textContent);
        });
      }
    },
    update() {
      const box = q('[data-ref=recent]');
      if (box) {
        const html =
          (S.st.recent || [])
            .slice(-5)
            .reverse()
            .map(([id, name, at], i) => `<div class="recent-person${i === 0 && Date.now() - at < 8000 ? ' recent-new' : ''}"${S.isHost && is3dRoom() && projectorMode === 'host' ? ` data-id="${id}" title="눌러서 참가자 보기"` : ''}><img class="recent-face" src="${charURL(id, 'idle')}" alt=""/><b>${esc(name)}</b><small>${at && Date.now() - at >= 60000 ? `${Math.floor((Date.now() - at) / 60000)}분 전` : '방금'}</small></div>`)
            .join('') || '<span class="muted">아직 아무도 없어요</span>';
        if (html !== recentHtml) {
          recentHtml = html;
          box.innerHTML = html;
        }
        // (2026-12-07 "참가 UI 마감") 칸 높이에 다 들어가는 줄만 보인다 — 화면이 낮으면 오래된 이름부터 숨겨 반쯤 잘린 줄이 없게
        const room = box.clientHeight;
        for (const row of box.children) row.hidden = false;
        if (room > 0) {
          const bottom = box.getBoundingClientRect().bottom;
          const fits = [...box.children].map(row => row.getBoundingClientRect().bottom <= bottom + 1);
          [...box.children].forEach((row, i) => { row.hidden = !fits[i]; });
        }
      }
      drawWho();
      // 대기실 자동 시작: 정해 두었으면 남은 시간 줄(취소) · 아니면 몇 분 뒤 넣는 줄
      q('[data-ref=autoSet]')?.classList.toggle('hidden', !!S.st.startAt);
      q('[data-ref=autoOn]')?.classList.toggle('hidden', !S.st.startAt);
      const btn = q('[data-ref=startBtn]');
      if (btn) btn.disabled = S.st.joined < 2;
      setRef('bots', fmt(S.st.bots ?? 0));
      for (const b of document.querySelectorAll('[data-botout]')) b.disabled = !(S.st.bots > 0);
      const rock = S.st.game === 'rock';
      const marble = S.st.game === 'marble';
      const mugung = S.st.game === 'mugung';
      const worm = S.st.game === 'worm';
      q('[data-ref=wantSet]')?.classList.toggle('hidden', is3dRoom() && marble);
      q('[data-ref=rankSet]')?.classList.toggle('hidden', !(is3dRoom() && marble));
      setRef(
        'startHint',
        !is3dRoom()
          ? ''
          : rock
            ? '시작하면 곧바로 돌이 굴러가요 — 고르는 것 없이 무작위로 우승!'
            : marble
              ? '시작하면 곧바로 구슬이 굴러가요 — 탈락 없이 모두 결승선까지!'
              : mugung
                ? '시작하면 로아가 노래해요 — 참가자는 폰 단추를 꾹 눌러 달리고, 노래가 끝나기 전에 손을 떼요.'
                : worm
                  ? '큰 단추를 연타해서 땅굴을 파요! 먼저 바닥에 닿으면 우승'
                : '시작하면 모두 20초 안에 숫자 세 개를 골라요.',
      );
      const hint = q('[data-ref=wantHint]');
      if (hint) {
        const max = Math.max(1, S.st.joined - 1);
        const rs = parseRanks(S.ranks);
        const over = S.st.joined >= 2 ? rs.filter((r) => r > S.st.joined) : [];
        const ok = rs.filter((r) => !over.includes(r));
        const text = is3dRoom() && marble
          ? !rs.length
            ? "당첨 등수를 넣고 '+ 추가'를 눌러 주세요 — 여러 개 넣을 수 있어요"
            : over.length === rs.length
              ? `지금 ${fmt(S.st.joined)}명 — 그보다 큰 등수뿐이라 1등이 우승해요`
              : `결승선에 ${rankList(ok)}등으로 들어온 ${fmt(ok.length)}명이 우승해요(무작위) · 등수는 여러 개 넣을 수 있어요${over.length ? ` · 지금 ${fmt(S.st.joined)}명이라 ${rankList(over)}등은 빠져요` : ''}`
          : S.want > max && S.st.joined >= 2
            ? `참가자보다 적어야 해요 — 지금 시작하면 ${fmt(max)}명`
            : is3dRoom() && mugung
              ? `로아에게 먼저 닿은 ${fmt(S.want)}명이 우승해요 — 노래 12번이 끝나도 자리가 남으면 가장 가까이 간 사람`
            : is3dRoom() && worm
              ? `먼저 바닥에 닿은 ${fmt(S.want)}명이 우승해요 — 45초 뒤 자리가 남으면 가장 깊이 판 사람`
            : is3dRoom() && rock
              ? `돌에서 끝까지 버틴 ${fmt(S.want)}명이 우승해요(무작위)`
              : is3dRoom() && marble
              ? `결승선에 먼저 들어온 ${fmt(S.want)}명이 우승해요(무작위)`
              : is3dRoom()
              ? `3단계 로아에게 달리기에서 ${fmt(S.want)}명이 우승해요`
              : S.want > 1
                ? `${fmt(S.want)}명이 남으면 끝! 모자라면 패자부활전으로 채워요`
                : '마지막 1명이 우승해요';
        if (hint.textContent !== text) hint.textContent = text;
      }
    },
  };
}

// 게임 배속 고르기(3D 대기실 '게임 속도' · 윗줄 속도 단추): 고른 단추를 칠한다 — 다음에 방을 열어도 그대로.
// 방장이면 서버에도 알린다(게임 중에 바꾸면 큰 화면·참가자 폰 무대가 곧바로 그 빠르기로)
function setSpeed(v) {
  if (!SPEEDS.includes(v)) return;
  S.speed = v;
  store.set(KEY.speed, String(v));
  for (const b of document.querySelectorAll('[data-speed]')) {
    const on = Number(b.dataset.speed) === v;
    b.classList.toggle('primary', on);
    b.setAttribute('aria-pressed', String(on));
  }
  if (MODE === 'host' && S.isHost && is3dRoom()) send({ t: 'speed', speed: v });
}

// 당첨 등수 고치기(딱지 — 작은 수부터): 이 기기에 기억 · 안내 글도 다시
function setRanks(list) {
  S.ranks = list.join(', ');
  store.set(KEY.ranks, S.ranks);
  drawRankChips();
  curView?.update?.();
}

function drawRankChips() {
  const box = q('[data-ref=rankChips]');
  if (!box) return;
  const rs = parseRanks(S.ranks);
  box.innerHTML = rs.length
    ? rs.map((r) => `<button class="rank-chip" type="button" data-rank="${r}" aria-label="${r}등 빼기">${fmt(r)}등 <b>✕</b></button>`).join('')
    : '<span class="muted small">아직 없어요</span>';
}

// 우승자 수 고치기: 입력칸·−·+ (다 쓰기 전에는 칸을 건드리지 않는다)
function setWant(v, redraw = true) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 1) {
    if (redraw) setWant(S.want);
    return;
  }
  S.want = Math.min(999, n);
  store.set(KEY.want, String(S.want));
  const el = q('[data-ref=wantInput]');
  if (redraw && el && el.value !== String(S.want)) el.value = String(S.want);
  curView?.update?.();
}

// 지렁이 방송 화면: 2D 흙 단면을 별도로 그려 앞선 10명 이름과 땅굴 깊이를 크게 보여 준다.
function hostWormView() {
  const st = S.st;
  return {
    key: `h-worm-${st.gameNo}-${st.phase}`,
    html: () => host3dPage(`<canvas class="worm-canvas" data-ref="wormCanvas" aria-label="지렁이가 땅속으로 파고드는 화면"></canvas>
      <section class="worm-hud">
        <div class="worm-hud-head"><h1>지렁이 땅굴</h1><div data-ref="wormHostStat"></div></div>
        <aside class="worm-leaders"><b>앞서 가는 지렁이</b><ol data-ref="wormLeaders"></ol></aside>
        <div class="worm-hud-result" data-ref="wormHostResult"></div>
      </section>`),
    update: wormHostUpdate,
  };
}
function wormHostUpdate() {
  const canvas = q('[data-ref=wormCanvas]');
  const st = S.st;
  if (!canvas || !st) return;
  let snap = S.wormSnap;
  if (!snap.length && S.cast?.list) snap = S.cast.list.map(([id]) => [id, 0, 0]);
  if (st.phase === 'reveal' || st.phase === 'done') {
    if (S.cast?.phase === 'reveal' || S.cast?.phase === 'done') snap = S.cast.list.map(([id, , d, won]) => [id, d, won]);
  }
  // 오른쪽 '앞서 가는 지렁이' 명단 밑으로 지렁이가 숨지 않게 그 폭만큼 비운다
  const panel = q('.worm-leaders')?.getBoundingClientRect();
  const cr = canvas.getBoundingClientRect();
  drawWormStage(canvas, snap, S.names, st.worm?.goal || 150, { right: panel?.width ? cr.right - panel.left : 0, game: st.gameNo });
  const top = [...snap].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 10);
  const list = q('[data-ref=wormLeaders]');
  const rows = top.map(([id, d], i) => `<li><b>${i + 1}</b><span>${esc(S.names.get(id) || `#${id}`)}</span><strong>${d}/150</strong></li>`).join('');
  if (list.dataset.rows !== rows) { list.innerHTML = rows; list.dataset.rows = rows; }
  setRef('wormHostStat', st.phase === 'ready' ? `준비 · ${Math.ceil(remaining() / 1000)}초` : st.phase === 'worm' ? `남은 시간 ${fmtClock(st.worm.end - serverNow())} · 도착 ${fmt(st.worm.arrived)} / ${fmt(st.want)}` : `완료 · 우승 ${fmt(st.winnerCount)}명`);
  const result = q('[data-ref=wormHostResult]');
  const key = `${st.phase}:${st.winnerCount}`;
  if (result.dataset.key !== key) {
    result.dataset.key = key;
    result.innerHTML = st.phase === 'ready'
      ? '<div class="worm-intro">큰 단추를 연타해서 땅굴을 파요!<br><small>먼저 바닥에 닿으면 우승</small><div class="worm-count" data-timer></div></div>'
      : st.phase === 'reveal'
        ? `<div class="worm-end"><b>경주 끝!</b><p>${st.last?.why === 'time' ? `45초! 가장 깊이 판 ${fmt(st.last.fill)}명이 남은 자리에 우승` : `${fmt(st.last?.arrived)}명이 바닥에 닿았어요!`}</p>${S.isHost ? '<button class="btn primary big" data-act="next">우승자 발표 ▶</button>' : ''}</div>`
        : st.phase === 'done'
          ? `<div class="worm-end worm-winners">${winnersHtml()}${S.isHost ? '<button class="btn primary big" data-act="reset">새 게임 열기</button>' : ''}</div>`
          : '';
  }
}

function hostReadyView() {
  const st = S.st;
  return {
    key: `h-ready-${st.gameNo}-${st.round}`,
    html: () =>
      is3dRoom()
        ? host3dPage(`<div class="h3-count">${countHtml(readySub())}</div>`, introHtml())
        : hostPage(`${countHtml(readySub())}${stageSlot('', introHtml())}`),
  };
}

// 무궁화 방송 화면(판 소개 · 노래): 3D 무대 위 가운데 위에 노래 열 글자(나온 글자까지 밝게) · 로아가 보면 '로아가 보고 있어요!' ·
// 위 줄에 노래 몇 번째 · 도착 · 걸림 · 남은 사람. 판 소개 때는 규칙 카드와 카운트다운.
// 글자·로아는 3D 무대와 같은 늦은 때(VIEW_MS)로 — 캐릭터가 멈추는 때와 로아가 돌아보는 때가 맞게
function hostMugungView() {
  const st = S.st;
  return {
    key: `h-mg-${st.gameNo}-${S.isHost}`,
    html: () =>
      host3dPage(
        S.isHost
          ? `<div class="h3-sing" data-ref="mgSingBox">
              <button class="h3-sing-btn" type="button" data-ref="mgSingBtn"><b data-ref="mgSingText">🎤 꾹 누르면 로아가 노래해요</b><small data-ref="mgSingSub">누르고 있으면 느리게 · 떼면 빠르게 — 스페이스바도 돼요</small></button>
            </div>`
          : '',
        `<div class="h3-mg" data-ref="mgHost">
          <div class="h3-mg-stat" data-ref="mgHStat"></div>
          <div class="h3-mg-rules">❄ 80~140m 얼음(떼도 미끄러짐) · 👑 선두 10명은 더 매섭게 · ⚠ 노래마다 꼴찌 10% 탈락 · 😈 심술쟁이 습격</div>
          <div class="h3-mg-song" data-ref="mgHSong">${MG.SYL.map((c, i) => `<span class="outlined" data-i="${i}">${c}</span>`).join('')}</div>
          <div class="h3-mg-msg outlined" data-ref="mgHMsg"></div>
          <div class="h3-mg-intro" data-ref="mgHIntro">
            <div class="h3-mg-title outlined">무궁화 꽃이 피었습니다</div>
            <ol>
              <li>로아가 노래하는 동안 폰의 큰 단추를 <b>꾹</b> 누르고 있으면 달려요</li>
              <li>노래가 빨라지면 로아가 곧 돌아봐요 — <b>돌아보기 전에</b> 손을 떼요(움직이면 뿅망치!)</li>
              <li>❄ 80~140m 는 얼음이라 떼도 0.3초 미끄러져요 · 👑 앞선 10명은 로아가 더 매섭게 봐요</li>
              <li>⚠ 노래가 끝날 때마다 맨 뒤 10%는 탈락 · 😈 가끔 심술쟁이가 돌을 던지거나 뒤에서 밀어요</li>
              <li>로아에게 먼저 닿은 <b data-ref="mgHWant"></b>명이 우승!</li>
            </ol>
            <div class="h3-mg-count outlined" data-timer data-bigtimer></div>
          </div>
        </div>`,
      ),
    mount: mgSingBind,
    update: mgHostUpdate,
  };
}

// 방장이 로아 노래를 부른다(2026-11-03 사장님 "마우스를 누른 상태에선 느리게 말이 나오고 떼면 빠르게 — 시작은 방장이 마우스나 스페이스키를 누르는 방식"):
// 아래 가운데 큰 단추 · 3D 무대 아무 곳 · 스페이스바 — 누르면 { t: 'sing', on: 1 } · 떼면 on: 0. 서버가 받은 때로 노래가 흐른다(game.js mugungHostSing)
function mgSingBind() {
  const btn = q('[data-ref=mgSingBtn]');
  const slot = q('[data-stage]');
  if (!btn) return;
  const down = (e) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    mgSing(true);
  };
  const up = () => mgSing(false);
  for (const el of [btn, slot]) {
    if (!el) continue;
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

function mgSing(on) {
  if (S.mgHeld === on) return;
  S.mgHeld = on;
  mgSingSync();
  q('[data-ref=mgSingBox]')?.classList.toggle('held', on);
}

// 방장 손 상태를 서버에 맞춘다: 판 소개(ready) 동안 누르고 있던 손은 노래 판이 열리면 그때 보낸다(서버는 판 소개 동안의 누름을 받지 않는다)
function mgSingSync() {
  const st = S.st;
  if (MODE !== 'host' || !S.isHost || st?.phase !== 'mugung') return;
  const on = !!S.mgHeld;
  const fresh = S.mgSentGame !== st.gameNo;
  if (!fresh && S.mgSentOn === on) return;
  if (fresh && !on) {
    S.mgSentGame = st.gameNo;
    S.mgSentOn = false;
    return;
  }
  if (ws?.readyState !== WebSocket.OPEN) return; // 끊긴 동안은 조용히 — 다시 이어지면 0.05초 갱신이 보낸다
  if (send({ t: 'sing', on: on ? 1 : 0 })) {
    S.mgSentGame = st.gameNo;
    S.mgSentOn = on;
  }
}

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || !q('[data-ref=mgSingBtn]') || e.target.closest?.('input, textarea')) return;
  e.preventDefault();
  if (!e.repeat) mgSing(true);
});
document.addEventListener('keyup', (e) => {
  if (e.code !== 'Space' || !q('[data-ref=mgSingBtn]')) return;
  e.preventDefault();
  mgSing(false);
});
window.addEventListener('blur', () => S.mgHeld && mgSing(false));

function mgHostUpdate() {
  const root = q('[data-ref=mgHost]');
  const st = S.st;
  if (!root || !st) return;
  mgSingSync();
  const T = serverNow() - MG.VIEW_MS;
  const P = mgPhase(st, T);
  const { ph, i, turnAgo, mg } = P;
  const turning = ph === 'red' && turnAgo >= 0 && turnAgo < 450;
  const cls = `h3-mg ph-${ph}${turning ? ' turning' : ''}${P.fast ? ' fast' : ''}`;
  if (root.className !== cls) root.className = cls;
  const songKey = `${ph}:${i}`;
  if (root._song !== songKey) {
    root._song = songKey;
    for (const el of root.querySelectorAll('.h3-mg-song span')) {
      const k = Number(el.dataset.i);
      el.classList.toggle('on', ph === 'green' ? k <= i : ph === 'red');
      el.classList.toggle('now', ph === 'green' && k === i);
    }
  }
  // 로아 목소리(방송 화면 소리 — 늦은 때에 맞춰)
  mgVoiceStep(st, P, root);
  const last = mg && mg.k === mg.n - 1;
  setRef('mgHMsg', ph === 'lead' ? '로아가 곧 노래해요…' : ph === 'red' ? '로아가 보고 있어요!' : ph === 'green' && P.fast ? '빨라졌다!' : ph === 'green' && last && i < 3 ? '마지막 노래!' : '');
  setRef('mgHWant', fmt(st.want));
  const stat = mg
    ? `노래 <b>${Math.min(mg.n, mg.k + 1)}</b>/${mg.n} · 도착 <b>${fmt(mg.fin)}</b>/${fmt(st.want)}명 · 걸림 <b>${fmt(mg.out)}</b> · 남은 <b>${fmt(st.alive)}</b>명`
    : `우승 <b>${fmt(st.want)}</b>명 · 참가 <b>${fmt(st.alive)}</b>명`;
  const sb = q('[data-ref=mgHStat]');
  if (sb && sb._html !== stat) {
    sb.innerHTML = stat;
    sb._html = stat;
  }
  // 방장 노래 단추 글(방장만 — 지금 시각으로)
  const box = q('[data-ref=mgSingBox]');
  if (box) {
    const now = serverNow();
    let text = '🎤 꾹 누르면 로아가 노래해요';
    let sub = '누르고 있으면 느리게 · 떼면 빠르게 — 스페이스바도 돼요';
    if (st.phase === 'ready') sub = `판 소개가 끝나면 눌러요 · ${Math.max(1, Math.ceil(remaining() / 1000))}초`;
    else if (mg?.wait || mg?.g0 == null) {
      if (mg && now < mg.earliest) {
        text = mg.k === 0 ? '로아가 돌아서는 중…' : '로아가 보고 있어요…';
        sub = '잠깐만요 — 곧 누를 수 있어요';
      } else if (mg) {
        text = mg.k === 0 ? '🎤 꾹 눌러서 첫 노래 시작!' : '🎤 꾹 눌러서 다음 노래!';
        sub = '관리자가 누를 때만 로아가 노래해요 — 누르면 느리게 · 떼면 빠르게';
      }
    } else if (mg.segs) {
      const done = mgTurnOf(mg) <= now;
      const lastSeg = mg.segs[mg.segs.length - 1];
      text = done ? '로아가 돌아봤어요!' : lastSeg[1] ? '🎤 노래 중 — 떼면 빨라져요' : '⚡ 빨라지는 중! — 다시 누르면 느려져요';
      sub = done ? '다음 노래는 잠깐 뒤에' : '돌아보는 때는 관리자 마음대로';
    } else {
      text = '로아가 혼자 부르는 중';
      sub = '다음 노래는 눌러서 부를 수 있어요';
    }
    setRef('mgSingText', text);
    setRef('mgSingSub', sub);
    box.classList.toggle('held', !!S.mgHeld);
  }
}

// 3D 방: 시작하자마자 모두 숫자 세 개를 고르는 동안(20초) — 무대는 1단계 들판 앞에 모두 모이고, 한가운데 큰 카운트다운
function hostPick3View() {
  const st = S.st;
  const me = S.me;
  const playing = S.isHost && me.id && me.alive;
  return {
    key: `h-pick3-${st.gameNo}-${playing ? (me.picks ? (S.pk3edit ? 'edit' : 'done') : 'new') : 'x'}`,
    html: () => host3dPage(playing ? `<aside class="h3-panel h3-me">${hostMeHtml()}</aside>` : '', pick3BigHtml()),
    mount() {
      input.masked = true;
      bindInput();
    },
  };
}

function pick3BigHtml() {
  const st = S.st;
  const key = `${st.gameNo}:pick3`;
  const fresh = S.pickShown !== key;
  S.pickShown = key;
  const seats = st.want > 1 ? ` · 우승 <b>${fmt(st.want)}명</b>` : '';
  return `<div class="h3-pick${fresh ? ' fresh' : ''}">
    <div class="h3-pick-msg outlined">지금 빨리 번호 세 개를 골라요!</div>
    <div class="h3-pick-num outlined" data-timer data-bigtimer></div>
    <div class="bar"><i data-timerbar></i></div>
    <div class="h3-pick-stages">${(st.ranges ?? [])
      .map((r, i) => `<span><b>${i + 1}단계</b> ${esc(stageShort(i + 1))} <b class="rg">1 ~ ${fmt(r)}</b></span>`)
      .join('')}</div>
    <div class="h3-pick-sub"><b data-ref="submitted">0</b> / <span data-ref="alive"></span>명 골랐어요${seats}</div>
    ${twistHtml('h3-twist')}
  </div>`;
}

function hostRoundView() {
  const st = S.st;
  const me = S.me;
  const playing = S.isHost && me.id && me.alive;
  return {
    key: `h-round-${st.gameNo}-${st.round}-${playing ? me.pickRound === st.round : 'x'}`,
    html: () =>
      is3dRoom()
        ? host3dPage(playing ? `<aside class="h3-panel h3-me">${hostMeHtml()}</aside>` : '', pickHtml())
        : hostPage(`${countHtml(roundSub())}
      ${playing ? `<div class="round-grid">${stageSlot('', goHtml())}${hostMeHtml()}</div>` : stageSlot('', goHtml())}`),
    mount() {
      input.masked = true;
      bindInput();
    },
  };
}

// 3D 방송 화면: 숫자를 고르는 동안 무대 한가운데에 큰 카운트다운(2026-10-17 밤 사장님 "지금 빨리 번호를 선택하라는 문구와 함께
// 가운데에 크게 카운트다운") — 남은 초는 tick() 이 [data-timer] 로 고친다(마지막 3초는 빨갛게). 판마다 처음 한 번만 튀어나온다.
function pickHtml() {
  const st = S.st;
  const rps = st.kind === 'rps';
  const key = `${st.gameNo}:${st.round}`;
  const fresh = S.pickShown !== key;
  S.pickShown = key;
  const seats = !rps && st.want > 1 ? ` · 우승 ${fmt(st.need)}자리` : '';
  const sub = rps
    ? `${repTag(st.rep)}<b>${st.want > 1 ? '마지막 한 자리!' : '결승!'}</b> 가위바위보 · <b data-ref="submitted">0</b> / 2명 냈어요`
    : `${repTag(st.rep)}${st.round}번째 판 · <b>1 ~ ${fmt(st.range)}</b> 중 하나 · <b data-ref="submitted">0</b> / <span data-ref="alive"></span>명 골랐어요${seats}`;
  return `<div class="h3-pick${fresh ? ' fresh' : ''}">
    <div class="h3-pick-msg outlined">${rps ? '지금 빨리 가위·바위·보를 골라요!' : '지금 빨리 번호를 골라요!'}</div>
    <div class="h3-pick-num outlined" data-timer data-bigtimer></div>
    <div class="bar"><i data-timerbar></i></div>
    <div class="h3-pick-sub">${sub}</div>
  </div>`;
}

// 3D 방장 화면: 결과 장면이 끝나 명단이 나오면 AUTO_NEXT_MS 뒤 저절로 다음으로(서버는 방장이 보낸 것만 받는다 — tick() 이 보낸다)
function armAutoNext() {
  const st = S.st;
  if (MODE !== 'host' || !S.isHost || !is3dRoom() || st?.phase !== 'reveal' || racing()) return;
  const key = `${st.gameNo}:${st.lastRound}`;
  if (S.autoNext?.key !== key) S.autoNext = { key, at: Date.now() + AUTO_NEXT_MS, sent: false };
}

// 결과 화면: 방장이 버튼을 눌러 다음으로 넘긴다(2D 방송용, 2026-10-17 사장님). 3D 방은 결과 장면이 끝나고 6초 뒤 저절로(armAutoNext).
function hostRevealView() {
  const st = S.st;
  const L = S.last;
  const race = racing();
  const label = race ? '다음으로' : st.after === 'end' ? '우승자 발표' : st.after === 'repechage' ? '패자부활전 시작' : '다음 스테이지 시작';
  if (is3dRoom()) {
    // 3D: 레이스 동안은 화면을 비워 두고, 끝나면 오른쪽에 생존자 명단 · 오른쪽 아래에 다음 버튼
    return {
      key: `h3-reveal-${st.gameNo}-${st.lastRound}-${S.isHost}-${S.me.id}-${race}`,
      html: () =>
        host3dPage(
          race
            ? ''
            : `<aside class="h3-panel h3-right h3-list${S.hideList ? ' hidden' : ''}" data-ref="h3list">
                <div class="h3-head"><h2>${repTag(L?.rep)}${L?.kind === 'rps' ? '가위바위보 결과' : `STAGE ${L?.round ?? st.round} 결과`}</h2>
                  <button class="btn tiny" type="button" data-act="h3list">닫기</button></div>
                ${noticeHtml(L)}${S.isHost && S.me.id ? myCard() : ''}${survivorBoard(L)}${statsHtml(L)}
              </aside>
              <div class="h3-next">
                <button class="btn tiny${S.hideList ? '' : ' hidden'}" type="button" data-act="h3list" data-ref="h3show">명단 보기</button>
                ${
                  S.isHost
                    ? `<span class="next">다음: <b>${nextWhat()}</b> · <b data-ref="autoLeft">${Math.ceil(AUTO_NEXT_MS / 1000)}</b>초 뒤 저절로</span><button class="btn primary big next-btn" type="button" data-act="next">${label} ▶</button>`
                    : `<span class="next">다음: <b>${nextWhat()}</b> · 곧 저절로 시작해요</span>`
                }
              </div>`,
        ),
      update: armAutoNext,
    };
  }
  return {
    key: `h-reveal-${st.gameNo}-${st.lastRound}-${S.isHost}-${S.me.id}-${race}`,
    html: () =>
      hostPage(`<div class="reveal-head">
          <h2>${repTag(L?.rep)}${L?.kind === 'rps' ? '가위바위보 결과' : `STAGE ${L?.round ?? st.round} ${race ? '레이스' : '결과'} <small>${stageInfo(L?.round ?? st.round).title}</small>`}</h2>
          ${
            S.isHost
              ? `<div class="next-box"><span class="next">다음: <b>${nextWhat()}</b></span>
                  <button class="btn primary big next-btn" type="button" data-act="next">${label} ▶</button></div>`
              : `<div class="next">다음: <b>${nextWhat()}</b> · 진행자가 열면 시작해요</div>`
          }
        </div>
        <div class="reveal-grid">
          ${stageSlot()}
          <div class="reveal-side">
            ${
              race
                ? `<section class="card race-card"><div class="title outlined">레이스 중!</div><p class="small muted">결과는 레이스가 끝나면 여기 나와요</p></section>`
                : `${noticeHtml(L)}${S.isHost && S.me.id ? myCard() : ''}${statsHtml(L)}${survivorsHtml(L, true)}`
            }
          </div>
        </div>`),
  };
}

// 우승: 3D 방은 '로아에게 달리기'가 끝날 때까지 화면을 비워 두고(누가 먼저 닿는지 미리 보이지 않게), 끝나면 우승자 명단
function hostDoneView() {
  const st = S.st;
  const race = racing();
  return {
    key: `h-done-${st.gameNo}-${S.isHost}-${race}`,
    html: () =>
      is3dRoom()
        ? host3dPage(
            race
              ? ''
              : `<aside class="h3-panel h3-right h3-win">${winnersHtml()}</aside>${
                  S.isHost
                    ? `<div class="h3-next">${
                        S.last?.kind === 'rock' || S.last?.kind === 'marble' || S.last?.kind === 'mugung' || S.last?.kind === 'worm' ? '' : '<button class="btn big next-btn" type="button" data-act="replay">📺 명장면 다시 보기</button>' // 돌 굴리기·구슬 레이스는 명장면이 없다(한 장면)
                      }<button class="btn primary big next-btn" type="button" data-act="reset">새 게임 열기</button></div>`
                    : ''
                }${endCornerHtml()}`,
          )
        : hostPage(`${winnersHtml()}
        ${stageSlot()}
        ${S.isHost ? '<div class="center"><button class="btn primary big" style="max-width:420px" data-act="reset">새 게임 열기</button></div>' : ''}`),
    mount() {
      if (is3dRoom()) return; // 3D: 소리·꽃가루는 무대와 레이스 끝 알림(onStageMoment)이 낸다
      play('fanfare');
      if (st.winnerCount) confetti();
    },
  };
}

// 참가 QR 크게 보기(대기실): 강당 뒤쪽에서도 찍을 수 있게 화면 가득 — 아무 데나 누르거나 Esc 로 닫는다.
// 화면을 다시 그려도 사라지지 않게 #app 밖(body)에 붙이고, 참가 인원은 updateCommon 이 고친다
function qrSvg(cell = 4) {
  if (typeof window.qrcode !== 'function') return '';
  const qr = window.qrcode(0, 'M');
  qr.addData(JOIN_URL);
  qr.make();
  return qr.createSvgTag({ cellSize: cell, margin: 0, scalable: true });
}
function closeQrBig() {
  document.getElementById('qrBig')?.remove();
}
function openQrBig() {
  closeQrBig();
  const el = document.createElement('div');
  el.id = 'qrBig';
  el.className = 'qr-big';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '참가 QR 크게 보기');
  el.innerHTML = `<div class="qr-big-card">
      <div class="qr-big-img">${qrSvg(8)}</div>
      <div class="qr-big-side">
        <p class="qr-big-title">📱 폰 카메라로 찍어서 참가!</p>
        <p class="qr-big-url">${esc(JOIN_HOST)}/<b>${CODE}</b></p>
        <p class="qr-big-count">지금 <b id="qrBigJoined">${fmt(S.st?.joined ?? 0)}</b>명 참가</p>
        <p class="qr-big-hint">아무 데나 누르면 닫혀요</p>
      </div>
    </div>`;
  el.addEventListener('click', closeQrBig);
  document.body.appendChild(el);
}
document.addEventListener('keydown', (e) => e.key === 'Escape' && (closeQrBig(), closeHelp(), closeHostSay()));

// 방장 말하기 칸: 화면 위 가운데에 뜨는 작은 입력줄(#app 밖이라 장면이 바뀌어도 쓰던 글이 지워지지 않는다).
// 보내도 닫히지 않아 이어서 말할 수 있다 · Esc 나 닫기로 닫는다
function closeHostSay() {
  document.getElementById('hostSay')?.remove();
}
function openHostSay() {
  if (document.getElementById('hostSay')) return document.querySelector('#hostSay input')?.focus();
  const el = document.createElement('form');
  el.id = 'hostSay';
  el.className = 'host-say';
  el.innerHTML = `<input class="field" maxlength="${CHAT_MAX}" placeholder="모두에게 보여요 (${CHAT_MAX}자)" aria-label="모두에게 보여요 — 공지 입력" enterkeyhint="send" autocomplete="off" />
    <button class="btn primary" type="submit">보내기</button>
    <button class="btn" type="button" data-close>닫기</button>`;
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = el.querySelector('input');
    const text = input.value.trim();
    if (!text) return;
    if (send({ t: 'chat', text, host: true })) input.value = '';
    input.focus();
  });
  el.querySelector('[data-close]').addEventListener('click', closeHostSay);
  document.body.appendChild(el);
  el.querySelector('input').focus();
}

// 방장 진행 도움말: 행사 진행 순서 · 단축키 · 폰이 안 들어올 때(진행을 맡은 사람이 처음 봐도 따라 할 수 있게)
function closeHelp() {
  document.getElementById('hostHelp')?.remove();
}
// (2026-12-09) 참가자 폰의 이용 안내 — 예전에는 ⋯ 더보기의 '도움말'이 관리자용 진행 도움말(투표 준비·단축키·방화벽)을 띄웠다.
// 지금 켜져 있는 기능만 적는다(이동·반응은 3D 강당이 보이는 폰에서만).
function openGuide() {
  if (document.querySelector('.live-guide-backdrop')) return;
  const f = S.st?.features ?? {};
  const in3d = phoneFollow();
  const rows = [
    in3d && f.plaza !== false ? ['🚶', '움직이기', '화면을 누른 채 끌면 그쪽으로 걷고, 바닥을 톡 누르면 그 자리로 걸어가요. 객석 사이 통로로 강당 뒤까지 갈 수 있어요.'] : null,
    in3d && f.plaza !== false ? ['💺', '객석에 앉기', '빈 의자를 톡 누르면 통로로 걸어가 그 자리에 앉아요. 끌거나 다른 곳을 누르면 일어나요.'] : null,
    ['💬', '댓글', `아래 '댓글 달기'에 쓰면 큰 화면과 모든 폰에 보여요. ${CHAT_GAP_MS / 1000}초에 한 번, ${CHAT_MAX}자까지 쓸 수 있어요.`],
    in3d && f.plaza !== false ? ['❤️', '반응', '❤️를 누르면 하트, 😊를 누르면 박수·인사·춤·만세를 내 캐릭터가 해요.'] : null,
    ['🗳', '투표', '관리자가 투표를 열면 투표지가 올라와요. 번호를 고르고 투표하기를 누르면 끝 — 마감 전까지 바꿀 수 있고, 이름을 정하지 않아도 돼요.'],
    f.questions !== false ? ['🙋', '질문', `⋯ 더보기 → 질문하기로 발표자에게 물을 것을 보내요(${ASK_MAX}자까지). 댓글에 '질문' 표시로 뜨고 관리자가 모아서 봐요.`] : null,
    ['✏️', `이름${f.looks === false ? '' : ' · 꾸미기'}`, `⋯ 더보기에서 이름을 정할 수 있어요${f.looks === false ? '' : '. 캐릭터 옷·모자·머리도 바꿀 수 있어요'}.`],
    ['✕', '나가기', '오른쪽 위 ✕를 누르면 나가요. 투표한 표는 그대로 남아요.'],
  ].filter(Boolean);
  const wrap = document.createElement('div');
  wrap.className = 'live-backdrop live-guide-backdrop';
  wrap.innerHTML = `<section class="live-sheet live-guide" role="dialog" aria-modal="true" aria-labelledby="live-guide-title"><div class="sheet-handle"></div><h2 id="live-guide-title">이용 안내</h2><dl>${rows.map(([icon, name, text]) => `<div><dt><span aria-hidden="true">${icon}</span>${esc(name)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl><button type="button" class="btn primary" data-guide-close>알겠어요</button></section>`;
  document.body.append(wrap);
  const trigger = document.activeElement;
  const dismiss = () => { wrap.remove(); document.removeEventListener('keydown', keys); trigger?.focus?.(); };
  const keys = (e) => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-guide-close]')) dismiss(); });
  document.addEventListener('keydown', keys);
  wrap.querySelector('[data-guide-close]').focus();
}

// (2026-12-09 폰 검토) 발표 논문 목록: 투표가 열리기 전에도 ⋯ 더보기에서 후보(제목·발표자)를 볼 수 있다 — 예전에는 투표지가 올라와야만 보였다.
// 관리자가 투표 준비에 넣어 둔 후보 그대로(득표는 여기 없다). 투표 중이면 여기서 투표지로 간다.
function openPapers() {
  const v = S.st?.vote;
  if (!v?.items?.length || document.querySelector('.live-papers-backdrop')) return;
  const wrap = document.createElement('div');
  wrap.className = 'live-backdrop live-papers-backdrop';
  wrap.innerHTML = `<section class="live-sheet live-papers" role="dialog" aria-modal="true" aria-labelledby="live-papers-title"><div class="sheet-handle"></div><h2 id="live-papers-title">발표 논문 ${v.items.length}편</h2><ol class="paper-list">${v.items.map((it, i) => `<li><span class="vote-no">${i + 1}</span><span class="vote-txt"><b>${esc(it.title)}</b>${it.by ? `<small>${esc(it.by)}</small>` : ''}</span></li>`).join('')}</ol><p class="paper-note">${v.status === 'open' ? '지금 투표 중이에요.' : v.status === 'off' ? '관리자가 투표를 열면 이 중에서 골라요.' : '투표는 마감됐어요.'}</p>${v.status === 'open' ? '<button type="button" class="btn primary" data-papers-vote>🗳 투표하러 가기</button>' : ''}<button type="button" class="btn" data-papers-close>닫기</button></section>`;
  document.body.append(wrap);
  const trigger = document.activeElement;
  const dismiss = () => { wrap.remove(); document.removeEventListener('keydown', keys); trigger?.focus?.(); };
  const keys = (e) => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-papers-vote]')) { dismiss(); openPhoneBallot(); }
    else if (e.target === wrap || e.target.closest('[data-papers-close]')) dismiss();
  });
  document.addEventListener('keydown', keys);
  wrap.querySelector('[data-papers-close]').focus();
}

// 폰 아래에서 올라오는 시트 하나(바깥·Esc 로 닫힘, 닫으면 눌렀던 단추로 초점) — 더보기에서 여는 시트들이 같이 쓴다
function liveSheet(cls, html, onClick) {
  const wrap = document.createElement('div');
  wrap.className = `live-backdrop ${cls}-backdrop`;
  wrap.innerHTML = `<section class="live-sheet ${cls}" role="dialog" aria-modal="true" aria-labelledby="${cls}-title"><div class="sheet-handle"></div>${html}</section>`;
  document.body.append(wrap);
  const trigger = document.activeElement;
  const dismiss = () => { wrap.remove(); document.removeEventListener('keydown', keys); trigger?.focus?.(); };
  const keys = (e) => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-sheet-close]')) dismiss(); else onClick?.(e, dismiss); });
  document.addEventListener('keydown', keys);
  return { wrap, dismiss };
}

// (2026-12-09 폰 검토 — 질문하기) 발표자에게 물을 것을 적어 보낸다: 모든 화면 댓글에 '질문' 표시로 뜨고, 관리자는 따로 모아 본다(openQuestions)
const ASK_MAX = 100; // server.js QUESTION_MAX 와 같게
function openAsk() {
  if (document.querySelector('.live-ask')) return;
  const { wrap, dismiss } = liveSheet('live-ask', `<h2 id="live-ask-title">질문하기</h2>
    <form data-ref="askForm"><label class="ask-label" for="askText">발표자에게 묻고 싶은 것을 적어 주세요</label>
    <textarea class="field" id="askText" data-ref="askText" rows="3" maxlength="${ASK_MAX}" placeholder="예: 3번 논문 — 표본은 몇 반복으로 하셨나요?" enterkeyhint="send"></textarea>
    <p class="ask-note"><span>모든 화면에 '질문' 표시로 뜨고, 관리자가 모아서 봐요.</span><b data-ref="askCount">0/${ASK_MAX}</b></p>
    <button class="btn primary" type="submit">질문 보내기</button></form>
    <button type="button" class="btn" data-sheet-close>닫기</button>`);
  const text = wrap.querySelector('[data-ref=askText]');
  text.addEventListener('input', () => { wrap.querySelector('[data-ref=askCount]').textContent = `${text.value.length}/${ASK_MAX}`; });
  wrap.querySelector('[data-ref=askForm]').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = text.value.trim();
    if (!v) return text.focus();
    if (Date.now() < S.chatUntil) return toast(`${Math.ceil((S.chatUntil - Date.now()) / 1000)}초 뒤에 다시 보낼 수 있어요`, true);
    if (!send({ t: 'ask', text: v })) return;
    S.chatUntil = Date.now() + CHAT_GAP_MS;
    updateChatSend();
    dismiss();
  });
  text.focus();
}

// (2026-12-09 폰 검토) 내 폰으로 입장 QR 보여 주기: 큰 화면이 멀거나 가려진 자리에서 옆 사람이 내 폰을 찍고 들어온다
function openMyQr() {
  if (document.querySelector('.live-myqr')) return;
  const svg = qrSvg(6);
  const canShare = typeof navigator.share === 'function';
  liveSheet('live-myqr', `<h2 id="live-myqr-title">옆 사람에게 보여 주세요</h2>
    ${svg ? `<div class="myqr-code" role="img" aria-label="입장 QR 코드">${svg}</div>` : ''}
    <p class="myqr-url">${esc(JOIN_URL.replace(/^https?:\/\//, ''))}</p>
    <p class="myqr-note">휴대폰 카메라로 찍으면 바로 강당에 들어와요.</p>
    ${canShare ? '<button type="button" class="btn primary" data-myqr-share>🔗 링크 보내기</button>' : ''}
    <button type="button" class="btn" data-sheet-close>닫기</button>`, (e) => {
    if (e.target.closest('[data-myqr-share]')) navigator.share({ title: BRAND.EVENT, url: JOIN_URL }).catch(() => {});
  });
}

// 관리자: 질문 모아 보기(큰 화면 ⚙ 기능 → 진행 도구 · 폰 리모컨 아래 줄) — 새 질문이 오면 열려 있는 목록이 바로 바뀐다
function questionsHtml() {
  const list = S.questions ?? [];
  const hm = (at) => { const d = new Date(at); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  if (!list.length) return '<p class="q-empty">아직 들어온 질문이 없어요. 참가자는 폰의 ⋯ 더보기 → 질문하기로 보내요.</p>';
  return `<ol class="q-list">${[...list].reverse().map((x) => `<li class="${x.done ? 'done' : ''}"><div class="q-meta"><b>${esc(x.name)}</b><span>${x.at ? hm(x.at) : ''}</span></div><p>${esc(x.text)}</p><button type="button" class="btn tiny" data-q-done="${x.n}" aria-pressed="${!!x.done}">${x.done ? '✓ 답했어요' : '답했으면 누르기'}</button></li>`).join('')}</ol>`;
}
function updateQuestions() {
  const n = (S.questions ?? []).filter((x) => !x.done).length;
  for (const el of document.querySelectorAll('[data-ref=qCount]')) { const t = n ? String(n) : ''; if (el.textContent !== t) el.textContent = t; }
  const body = document.querySelector('#hostQuestions [data-ref=qBody]');
  if (body) { const html = questionsHtml(); if (body._html !== html) { body.innerHTML = html; body._html = html; } }
  const head = document.querySelector('#hostQuestions [data-ref=qHead]');
  if (head) head.textContent = `🙋 질문 ${(S.questions ?? []).length}개${n ? ` · 안 답한 것 ${n}개` : ''}`;
}
function closeQuestions() {
  document.getElementById('hostQuestions')?.remove();
  document.removeEventListener('keydown', questionKeys);
}
function questionKeys(e) { if (e.key === 'Escape' && !document.getElementById('hostAsk')) closeQuestions(); }
function openQuestions() {
  if (!S.isHost || document.getElementById('hostQuestions')) return;
  const el = document.createElement('div');
  el.id = 'hostQuestions';
  el.className = 'vote-pop banner-pop';
  el.innerHTML = `<section class="card q-card" role="dialog" aria-modal="true" aria-labelledby="hostQuestionsTitle"><h2 id="hostQuestionsTitle" data-ref="qHead">🙋 질문</h2><div class="q-body" data-ref="qBody"></div><div class="vote-pop-btns"><button class="btn" type="button" data-q-clear>모두 지우기</button><button class="btn primary" type="button" data-q-close>닫기</button></div></section>`;
  el.addEventListener('click', async (e) => {
    const done = e.target.closest('[data-q-done]');
    if (done) return void send({ t: 'questions', n: Number(done.dataset.qDone), done: done.getAttribute('aria-pressed') !== 'true' });
    if (e.target.closest('[data-q-clear]')) { if ((S.questions ?? []).length && (await ask('모아 둔 질문을 모두 지울까요? 되돌릴 수 없어요.', '모두 지우기', true))) send({ t: 'questions', clear: true }); return; }
    if (e.target === el || e.target.closest('[data-q-close]')) closeQuestions();
  });
  document.body.append(el);
  document.addEventListener('keydown', questionKeys);
  updateQuestions();
  el.querySelector('[data-q-close]').focus();
}

function openHelp() {
  closeHelp();
  const el = document.createElement('div');
  el.id = 'hostHelp';
  el.className = 'vote-pop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '진행 도움말');
  el.innerHTML = `<section class="card stack help-card">
      <h3>❔ 진행 도움말</h3>
      <h4>행사 순서 (게임 → 투표 → 게임 → 결과)</h4>
      <ol class="help-steps">
        <li><b>미리</b> — 왼쪽 아래 <b>🗳 투표 준비</b>에서 논문 제목·발표자를 넣고 저장</li>
        <li><b>참가</b> — 오른쪽 QR(또는 <b>🔍 QR 크게</b>)을 띄워 모두 폰으로 들어오게</li>
        <li><b>1번째 게임</b> — 게임을 고르고 <b>시작하기</b></li>
        <li><b>투표</b> — 게임이 끝나면 <b>🗳 투표 준비 → 저장하고 투표 시작</b>, 다 모이면 <b>투표 마감</b></li>
        <li><b>2번째 게임</b> — <b>새 게임 열기</b> → 다시 참가 → <b>시작하기</b></li>
        <li><b>결과</b> — 투표 준비 창의 <b>결과 공개 방식</b>이 <b>🔒 관리자만 보기</b>(처음 값)면 득표수는 <b>📊 득표 보기</b>에서 관리자만 보고 파일로 저장해요(폰 리모컨에서 보면 스크린에 비치지 않아요). <b>📣 모든 화면에 공개</b>로 바꾸면 마감 뒤 <b>🏆 결과 공개</b>(꼴찌부터 차례로)가 생겨요</li>
      </ol>
      <h4>단축키 (발표용 리모컨도 돼요)</h4>
      <ul class="help-keys">
        <li><kbd>→</kbd> <kbd>PageDown</kbd> '다음' 단추가 보일 때 누른 것과 같아요 (3D 게임은 장면이 끝나면 저절로 넘어가요)</li>
        <li><kbd>F</kbd> 전체 화면 켜기·끄기</li>
        <li><kbd>Q</kbd> 입장 QR 크게·보통·작게 전환</li>
        <li><kbd>Space</kbd> 무궁화 꽃: 누르고 있는 동안 노래 · 지렁이 땅굴: 폰에서 파기</li>
        <li>지렁이 땅굴: 게임이 시작되면 이 화면의 큰 단추를 연타해서 땅굴을 파요. 결과도 여기서 봐요.</li>
        <li><kbd>H</kbd> 이 도움말 · <kbd>Esc</kbd> 닫기</li>
      </ul>
      <h4>폰이 안 들어올 때</h4>
      <ul class="help-tips">
        <li>폰이 이 컴퓨터와 <b>같은 와이파이</b>에 있는지 확인</li>
        <li>서버를 처음 켤 때 뜬 <b>Windows 방화벽 창에서 '허용'</b>을 눌렀는지 확인</li>
        <li>참가 주소: <b>${esc(JOIN_HOST)}/${CODE}</b></li>
      </ul>
      <button class="btn primary" type="button" data-help-close>닫기</button>
    </section>`;
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('[data-help-close]')) closeHelp();
  });
  document.body.appendChild(el);
}

// 발표용 리모컨의 다음 장면 단축키. 나머지 방장 단축키는 projectorKeys에 모은다.
document.addEventListener('keydown', (e) => {
  if (MODE !== 'host' || !S.isHost || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input, textarea, [contenteditable]')) return;
  const popup = document.querySelector('.vote-pop, .gift-pop:not(.hidden), .qr-big');
  if (e.key === 'ArrowRight' || e.key === 'PageDown') {
    if (popup || S.st?.phase !== 'reveal' || !q('[data-act=next]')) return;
    e.preventDefault();
    actions.next();
  }
});

// 화면 꺼짐 막기: 게임·투표 중에 폰이 저절로 어두워지거나 잠기지 않게, 방장 노트북도 발표 중에 꺼지지 않게.
// 브라우저가 지원할 때만(https 주소 또는 localhost — 학내 와이파이의 http://192.168… 주소에서는 브라우저가 막는다).
// 앱을 바꾸면 브라우저가 풀어 버리니, 화면이 다시 보이거나 화면을 누를 때 다시 건다
let wakeLock = null;
async function keepAwake() {
  if (MODE === 'landing' || wakeLock || document.visibilityState !== 'visible' || !navigator.wakeLock?.request) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener?.('release', () => (wakeLock = null));
  } catch {
    wakeLock = null;
  }
}
document.addEventListener('visibilitychange', keepAwake);
addEventListener('pointerdown', keepAwake, { passive: true });
keepAwake();

function drawQr() {
  const box = q('[data-ref=qr]');
  if (!box || typeof window.qrcode !== 'function') return;
  const qr = window.qrcode(0, 'M');
  qr.addData(JOIN_URL);
  qr.make();
  box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

// ── 버튼 ─────────────────────────────────────────────

const actions = {
  featuresOpen() { openFeatures(); },
  bannerEdit() { openBannerEditor(); },
  questionsOpen() { openQuestions(); },
  voteAction(action) { voteRemoteAction(action); },
  stepBack() { if (S.isHost && S.st?.program) send({ t: 'step', idx: S.st.program.idx - 1 }); },
  stepNext() { if (S.isHost && S.st?.program) send({ t: 'step', idx: S.st.program.idx + 1 }); },
  // 낸 세 숫자 고치기(2026-11-02 사장님 "수정하기 버튼을 만들어서 수정 가능하게") — 낸 숫자를 칸에 채워 다시 연다 ·
  // 고치면 저절로 다시 낸다(안 고치면 먼저 낸 그대로 · 고치면 낸 차례도 고친 때로)
  pk3edit() {
    const st = S.st;
    if (st?.phase !== 'pick3' || !S.me.picks || !S.me.alive) return;
    if (remaining() < 1500) return toast('곧 시작해서 고칠 시간이 없어요', true);
    S.pk3 = { vals: S.me.picks.map(String), at: 0, replace: true };
    S.pk3edit = true;
    play('click');
    schedule();
  },
  pk3keep() {
    pick3Reset();
    schedule();
  },
  // 확인창 없이 바로 시작(2026-10-17 사장님). 우승자 수는 참가자보다 적게.
  start() {
    const n = S.st?.joined ?? 0;
    if (n < 2) return void toast('2명 이상 모여야 시작할 수 있어요', true);
    const marble = is3dRoom() && S.st?.game === 'marble';
    if (marble && /\d/.test(q('[data-ref=rankInput]')?.value ?? '')) actions.rankAdd();
    if (marble && !parseRanks(S.ranks).length) return void toast("당첨 등수를 넣고 '+ 추가'를 눌러 주세요", true);
    return send({ t: 'start', winners: Math.min(S.want, n - 1), ranks: marble ? parseRanks(S.ranks) : undefined, speed: is3dRoom() ? S.speed : 1 });
  },
  // 대기실 자동 시작 카운트다운(방장): 넣은 분 뒤 · 취소
  autoStart() {
    const min = Math.round(Number(q('[data-ref=autoMin]')?.value) * 10) / 10;
    if (!(min > 0 && min <= 180)) return toast('1~180분 사이로 넣어 주세요', true);
    store.set(KEY.autoMin, String(min));
    if (send({ t: 'startAt', min })) toast(`${fmt(min)}분 뒤 저절로 시작해요 — 모든 화면에 카운트다운이 떠요`);
  },
  autoCancel() {
    if (send({ t: 'startAt', min: 0 })) toast('자동 시작을 취소했어요');
  },
  // 당첨 등수 칸의 숫자(여러 개도)를 딱지로 더한다 — 30개까지
  rankAdd() {
    const el = q('[data-ref=rankInput]');
    const add = parseRanks(el?.value ?? '');
    if (el) el.value = '';
    if (!add.length) return toast('등수를 숫자로 넣어 주세요', true);
    const all = parseRanks([...parseRanks(S.ranks), ...add].join(','));
    if (all.length >= 30 && add.some((r) => !all.includes(r))) toast('당첨 등수는 30개까지예요', true);
    setRanks(all);
    el?.focus();
  },
  next() {
    if (S.st?.phase !== 'reveal') return;
    if (S.autoNext) S.autoNext.sent = true;
    send({ t: 'next', round: S.st.lastRound });
  },
  // 3D 대기실: 방장이 봇을 넣는다(서버가 판마다 대신 낸다)
  bots10: () => send({ t: 'bots', n: 10 }),
  bots50: () => send({ t: 'bots', n: 50 }),
  bots100: () => send({ t: 'bots', n: 100 }),
  // 잘못 넣은 봇 빼기(나중에 넣은 봇부터 — 2026-10-18 사장님 "잘못 넣었을 경우를 생각해서 봇 빼기도")
  botsOut10: () => send({ t: 'botsOut', n: 10 }),
  botsOut50: () => send({ t: 'botsOut', n: 50 }),
  botsOut100: () => send({ t: 'botsOut', n: 100 }),
  // 3D 대기실: 게임 배속(시작할 때 서버에 보낸다)
  // 방송 화면 채팅 켜기·끄기
  hostSay: () => openHostSay(),
  chatToggle() {
    store.set(KEY.chatOff, chatOn() ? '1' : '0');
    if (MODE === 'host') toast(chatOn() ? '채팅을 이 화면에 띄워요' : '채팅을 이 화면에서 숨겨요');
    else toast(chatOn() ? '채팅을 이 폰에 띄워요' : '이 폰에서 채팅을 숨겨요(보내기는 돼요)');
    updateChat();
    updatePhoneChat();
    schedule();
  },
  // 윗줄 속도 단추: 1배 → 1.5배 → 2배 → 1배(게임 중에도)
  speedNext() {
    const v = SPEEDS[(SPEEDS.indexOf(roomSpeed()) + 1) % SPEEDS.length];
    setSpeed(v);
    toast(`게임 속도 ${v}배`);
    schedule();
  },
  speed1: () => setSpeed(1),
  speed15: () => setSpeed(1.5),
  speed2: () => setSpeed(2),
  wantUp: () => setWant(S.want + 1),
  wantDown: () => setWant(Math.max(1, S.want - 1)),
  // 3D 방장 화면: 생존자 명단 닫기·다시 보기(뒤의 3D 장면을 가리지 않게)
  h3list() {
    S.hideList = !S.hideList;
    q('[data-ref=h3list]')?.classList.toggle('hidden', S.hideList);
    q('[data-ref=h3show]')?.classList.toggle('hidden', !S.hideList);
    syncStage();
    play('click');
  },
  // 나와 겹친 사람 펼치기·접기
  dup() {
    const list = q('[data-ref=dupList]');
    if (!list) return;
    const open = list.classList.toggle('hidden') === false;
    const btn = q('[data-ref=dupBtn]');
    if (btn) btn.textContent = btn.textContent.replace(open ? '보기 ▼' : '접기 ▲', open ? '접기 ▲' : '보기 ▼');
    play('click');
  },
  // 명장면 다시 보기(3D 방장 화면 — 우승 장면이 끝나면 저절로 한 번, 이 단추로 언제든 다시)
  replay() {
    const g = stage3d && !stage3d.failed ? stage3d : null;
    if (!g?.replayHighlight()) toast(g?.replay ? '지금 다시 보는 중이에요' : '다시 볼 장면이 없어요', true);
  },
  reset() {
    ask('새 게임을 열까요?\n지금 게임은 끝나고, 접속해 있는 참가자와 봇은 그대로 새 게임 대기실에 들어가요.', '새 게임').then((ok) => ok && send({ t: 'reset' }));
  },
  // 게임 고르기(시작하기 화면 오른쪽 칸 맨 위)
  game_nunchi: () => setGame('nunchi'),
  game_rock: () => setGame('rock'),
  game_marble: () => setGame('marble'),
  game_mugung: () => setGame('mugung'),
  game_worm: () => setGame('worm'),
  // 우승 선물 입력창 열기 · 저장 · 선물 없음 · 닫기
  gift() {
    const pop = q('[data-ref=giftPop]');
    if (!pop) return;
    const box = q('[data-ref=giftInput]');
    if (box) box.value = S.st?.gift ?? '';
    pop.classList.remove('hidden');
    box?.focus();
  },
  giftSave() {
    const text = q('[data-ref=giftInput]')?.value ?? '';
    if (!send({ t: 'gift', text })) return toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
    q('[data-ref=giftPop]')?.classList.add('hidden');
    toast(text.trim() ? '우승 선물을 정했어요' : '우승 선물을 지웠어요');
  },
  giftClear() {
    const box = q('[data-ref=giftInput]');
    if (box) box.value = '';
    actions.giftSave();
  },
  giftClose() {
    q('[data-ref=giftPop]')?.classList.add('hidden');
  },
  // 참가자 보기 · 내보내기 창 열기(find: 방금 들어온 이름을 눌렀으면 그 이름을 찾아 둔다) · 닫기
  who(find = '') {
    const pop = q('[data-ref=whoPop]');
    if (!pop) return;
    const box = q('[data-ref=whoFind]');
    if (box) box.value = typeof find === 'string' ? find : '';
    S.whoArm = null;
    pop.classList.remove('hidden');
    drawWho();
    box?.focus();
  },
  whoClose() {
    q('[data-ref=whoPop]')?.classList.add('hidden');
    S.whoArm = null;
  },
  // 방장 참가 취소(대기실 방장 칸 — 방장은 진행만 하고 다시 '나도 참가'를 누를 수 있다) · 폰 대기실 '나가기'(다시 참가 칸이 나온다)
  heartReaction() {
    if (!plazaOpen() || Date.now() - plazaInput.emoAt < 1000) return;
    plazaInput.emoAt = Date.now();
    send({t:'emo', k:'heart'}); stage3d?.plazaEmote?.(S.me.id,'heart');
    const b = q('[data-act=heartReaction]');
    for (let i=0;i<3;i++) {
      const heart = document.createElement('span'); heart.className='floating-heart'; heart.textContent='❤️';
      heart.style.setProperty('--drift', `${(i-1)*24}px`);
      b?.append(heart); setTimeout(()=>heart.remove(),1600);
    }
  },
  reactionTray() {
    const tray=q('.live-reaction-tray');
    if (tray) { tray.remove(); q('[data-act=reactionTray]')?.setAttribute('aria-expanded','false'); return; }
    if (!plazaOpen()) return;
    const t=document.createElement('div');t.className='live-reaction-tray';t.innerHTML='<button type="button" class="wide" data-emo="clap" aria-label="박수">👏 박수</button><button type="button" data-emo="wave" aria-label="인사">👋 인사</button><button type="button" data-emo="dance" aria-label="춤">💃 춤</button><button type="button" data-emo="jump" aria-label="만세">🙌 만세</button><button type="button" data-emo="heart" aria-label="하트">❤️ 하트</button>';
    q('.p3f')?.append(t);q('[data-act=reactionTray]')?.setAttribute('aria-expanded','true');
    t.querySelector('button')?.focus();
    // 바깥(강당·댓글 칸)을 누르면 닫힌다 — 예전에는 😊 를 다시 눌러야만 닫혔다
    const away = (e) => {
      if (!t.isConnected) return document.removeEventListener('pointerdown', away, true);
      if (e.target.closest?.('.live-reaction-tray, [data-act=reactionTray]')) return;
      plazaInput.skipTap = performance.now(); // 창을 닫으려고 누른 것 — 그 자리로 걸어가지 않는다
      t.remove(); q('[data-act=reactionTray]')?.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', away, true);
    };
    document.addEventListener('pointerdown', away, true);
  },
  liveMenu() {
    if (MODE !== 'play' || document.querySelector('.live-menu-backdrop')) return;
    const wrap = document.createElement('div');
    wrap.className = 'live-backdrop live-menu-backdrop';
    wrap.innerHTML = `<section class="live-sheet" role="dialog" aria-modal="true" aria-label="더보기"><div class="sheet-handle"></div>${S.st?.vote?.items?.length ? '<button type="button" data-live-papers>📄 발표 논문 목록</button>' : ''}${S.st?.features?.looks === false ? '' : '<button type="button" data-live-look>🎨 캐릭터 꾸미기</button>'}${S.st?.features?.questions !== false && S.me.id > 0 ? '<button type="button" data-live-ask>🙋 질문하기</button>' : ''}${S.st?.phase === 'lobby' && S.me.id > 0 ? '<button type="button" data-live-name>✏️ 이름 정하기</button>' : ''}<button type="button" data-live-qr>📱 내 폰으로 QR 보여 주기</button><button type="button" data-live-sound>${soundMode() === 'off' ? '소리 켜기' : '소리 끄기'}</button><button type="button" data-live-help>❔ 이용 안내</button><button type="button" data-live-dismiss>닫기</button></section>`;
    document.body.append(wrap);
    const trigger = document.activeElement;
    const dismiss = () => { wrap.remove(); document.removeEventListener('keydown', keys); trigger?.focus?.(); };
    const keys = e => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('[data-live-dismiss]')) dismiss();
      else if (e.target.closest('[data-live-papers]')) { dismiss(); openPapers(); }
      else if (e.target.closest('[data-live-ask]')) { dismiss(); openAsk(); }
      else if (e.target.closest('[data-live-qr]')) { dismiss(); openMyQr(); }
      else if (e.target.closest('[data-live-look]')) { dismiss(); openLookSheet(); }
      else if (e.target.closest('[data-live-name]')) { dismiss(); actions.nameAsk(); }
      else if (e.target.closest('[data-live-sound]')) {
        const off = soundMode() !== 'off';
        for (let i = 0; i < 3 && (soundMode() === 'off') !== off; i++) cycleSound();
        e.target.textContent = off ? '소리 켜기' : '소리 끄기';
      } else if (e.target.closest('[data-live-help]')) { dismiss(); openGuide(); }
    });
    document.addEventListener('keydown', keys);
    wrap.querySelector('button').focus();
  },
  // 손님 이름 시트: 나중에 정하기 · ⋯ 더보기에서 이름 정하기(이미 정한 이름도 대기실에서는 다시 바꿀 수 있다)
  guestLater() {
    setGuestLater();
    S.nameSheet = false;
    S.nameErr = '';
    updateGuestSheet();
    toast('⋯ 더보기에서 언제든 이름을 정할 수 있어요');
  },
  // 나간 뒤 · 이름 없이 다시 들어가기(손님으로)
  guestJoin() {
    if (S.me.id > 0) return;
    guestAsked = true;
    send({ t: 'join', guest: true, name: '', look: myLook });
  },
  nameAsk() {
    S.nameErr = '';
    S.nameSheet = true;
    updateGuestSheet();
    q('[data-ref=guestName]')?.focus();
  },
  leaveAsk() {
    if (MODE !== 'play') return;
    if (S.st?.phase !== 'lobby') return toast('게임이 진행 중일 때는 나갈 수 없어요', true);
    const wrap = document.createElement('div');
    wrap.className = 'live-backdrop';
    wrap.innerHTML = `<section class="live-sheet" role="alertdialog" aria-modal="true" aria-labelledby="live-leave-title"><div class="sheet-handle"></div><h2 id="live-leave-title">행사장에서 나갈까요?</h2><p>내 캐릭터가 행사장에서 사라져요. 투표한 표는 그대로 남아요.</p><button type="button" class="btn primary" data-live-cancel>계속 보기</button><button type="button" class="btn live-warning" data-live-confirm>나가기</button></section>`;
    document.body.append(wrap);
    const trigger = document.activeElement;
    const dismiss = () => { wrap.remove(); document.removeEventListener('keydown', keys); trigger?.focus?.(); };
    const keys = e => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('[data-live-cancel]')) dismiss();
      else if (e.target.closest('[data-live-confirm]')) { dismiss(); actions.leave(); }
    });
    document.addEventListener('keydown', keys);
    wrap.querySelector('[data-live-cancel]').focus();
  },
  leave() {
    if (!send({ t: 'leave' })) return toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
    toast(MODE === 'host' ? '참가를 취소했어요 — 이제 진행만 해요' : '나갔어요');
  },
  // 게임 완전 종료: 모든 화면에서 같은 확인 창을 거친다.
  close() {
    if (!S.isHost || document.getElementById('closeRoomAsk')) return;
    const ask = document.createElement('div');
    ask.id = 'closeRoomAsk';
    ask.className = 'vote-pop close-room-ask';
    ask.innerHTML = `<section class="card stack" role="alertdialog" aria-modal="true" aria-label="방 완전 종료 확인"><h2>방을 닫으면 모두 나가요. 닫을까요?</h2><div class="vote-pop-btns"><button class="btn" type="button" data-cancel>취소</button><button class="btn pink" type="button" data-confirm>완전 종료</button></div></section>`;
    const dismiss = () => { ask.remove(); document.removeEventListener('keydown', onKey); };
    ask.addEventListener('click', (e) => {
      if (e.target === ask || e.target.closest('[data-cancel]')) dismiss();
      if (e.target.closest('[data-confirm]')) {
        if (!send({ t: 'close' })) toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
        dismiss();
      }
    });
    const onKey = (e) => { if (e.key === 'Escape') dismiss(); };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ask);
    ask.querySelector('[data-cancel]').focus();
  },
  async copy() {
    try {
      await navigator.clipboard.writeText(JOIN_URL);
      toast('참가 링크를 복사했어요');
    } catch {
      toast(JOIN_URL);
    }
  },
  sound() {
    cycleSound();
    updateCommon();
  },
  fullscreen: () => toggleFullscreen(),
  qrBig: () => { if (isProjector() || hostRemote()) setQrLevel('big'); else openQrBig(); },
  help: () => openHelp(),
  // 참가자 폰(3D 따라가기): 어두운 탈락 화면을 닫고 남은 장면을 구경한다
  outClose() {
    if (S.outCard) S.outCard.dismissed = true;
    schedule();
  },
  winClose() {
    S.winClosed = S.st?.gameNo;
    schedule();
  },
  create: () => createRoom('2d'),
  create3d: () => createRoom('3d'),
  createWithKey() {
    const k = q('[data-ref=keyInput]')?.value.trim();
    if (k) store.set(KEY.hostKey, k);
    createRoom();
  },
};

$app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) actions[b.dataset.act]?.();
});

// 모바일 가상 키보드가 열린 동안 댓글/입장 입력줄을 실제 보이는 영역에 둔다.
// (2026-12-09 사장님 "채팅창을 누르면 순간 화면이 확 달라진다") 키보드가 올라올 때 폰 브라우저는 셋 중 하나로 군다:
//   ① 화면 높이 자체를 줄인다(앱 속 브라우저·삼성 인터넷 등) → 예전에는 3D 장면이 줄어든 높이에 맞춰 통째로 다시 잡혀 구도가 확 바뀌었다
//   ② 높이는 그대로 두고 보이는 부분만 줄인다(크롬) ③ 거기에 더해 화면을 위로 밀어 올린다(아이폰) → 위쪽 줄이 화면 밖으로 나갔다
// 어느 쪽이든 3D 장면은 키보드가 없을 때 크기 그대로 두고(--live-full) 키보드 높이의 0.6배만 부드럽게 올린다(--live-shift — 내 캐릭터가 입력줄 위에 보이게).
// 위쪽 줄은 실제 보이는 영역의 위(--live-top), 입력줄은 실제 보이는 영역의 아래(--live-keyboard)에 둔다.
if (window.visualViewport) {
  const root = document.documentElement, vv = window.visualViewport;
  let fullH = 0, fullW = 0, later = 0;
  const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
  const syncKeyboard = () => {
    const W = root.clientWidth, H = root.clientHeight; // 고정 배치(.p3f)가 기준 삼는 높이 — innerHeight 는 브라우저마다 뜻이 달라 쓰지 않는다
    clearTimeout(later);
    if (W !== fullW || H >= fullH) { fullW = W; fullH = H; } // 폰을 돌렸거나 화면이 커졌다
    else if (!typing()) {
      // 글 쓰는 중이 아닌데 낮아졌다: 주소창이 나온 정도(작은 차이)면 바로 따르고, 키보드가 내려가는 중(큰 차이)이면 잠깐 기다렸다가 따른다
      if (fullH - H < 120) fullH = H; else later = setTimeout(() => { fullH = 0; syncKeyboard(); }, 700);
    }
    const kb = fullH - vv.height >= 120 ? fullH - vv.height : 0; // 키보드 높이(주소창 정도의 차이는 키보드로 치지 않는다)
    const top = kb ? Math.max(0, vv.offsetTop) : 0;
    root.style.setProperty('--live-keyboard', `${Math.max(0, H - vv.height - vv.offsetTop)}px`);
    root.style.setProperty('--live-top', `${top}px`);
    root.style.setProperty('--live-full', `${fullH}px`);
    root.style.setProperty('--live-shift', `${Math.round(kb * 0.62 - top)}px`);
    root.toggleAttribute('data-live-kb', kb > 0);
  };
  vv.addEventListener('resize', syncKeyboard);
  vv.addEventListener('scroll', syncKeyboard);
  window.addEventListener('resize', syncKeyboard);
  document.addEventListener('focusin', syncKeyboard);
  document.addEventListener('focusout', syncKeyboard);
  syncKeyboard();
}

// ── 알림 ─────────────────────────────────────────────
let toastTimer = null;

function toast(msg, warn = false) {
  S.toast = { msg, warn, until: Date.now() + 3500 };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(renderToast, 3600);
  renderToast();
}

function renderToast() {
  const el = document.getElementById('toast');
  const t = S.toast && S.toast.until > Date.now() ? S.toast : null;
  const lost = MODE !== 'landing' && S.everOpen && !S.noroom && S.conn !== 'open';
  if (t) {
    el.className = `toast${t.warn ? ' warn' : ''}`;
    el.textContent = t.msg;
  } else if (lost) {
    el.className = 'toast';
    el.textContent = '연결이 끊겼어요. 다시 연결하는 중…';
  } else {
    el.className = 'toast hidden';
  }
}

// ── 시작 ─────────────────────────────────────────────
// 방장 링크(/host/1234#k=열쇠)로 열면 이 브라우저를 방장으로 기억하고, 주소창에서 열쇠를 지운다.
if (MODE === 'host') {
  const key = location.hash.match(/^#k=([\w-]+)$/)?.[1];
  if (key) {
    store.set(KEY.host(CODE), key);
    history.replaceState(null, '', location.pathname);
  }
}
document.title = CODE ? `${BRAND.EVENT} · ${CODE}` : BRAND.EVENT;

// ── 방장 화면 나가기 확인(2026-12-03 "방장이 뒤로가기를 연속으로 누르다가 방을 나가지니까 나갈 건지 물어봐 줘") ──
// 뒤로가기: 방장 화면 앞에 같은 주소로 한 칸(guard)을 더 쌓아 두고, 뒤로가기로 그 칸이 빠지면(popstate) 곧바로 다시 쌓고 '방을 나갈까요?'를 띄운다 —
//   연달아 눌러도 매번 이 칸만 빠졌다 다시 쌓여 방을 떠나지 않는다. Chrome 은 사용자가 화면을 누르기 전에 쌓은 칸을 뒤로가기에서 건너뛰므로
//   처음 누를 때(그리고 '계속 있기'를 누를 때) 다시 쌓는다.
// 창 닫기 · 새로 고침 · 주소 바꾸기: 브라우저 기본 '사이트에서 나가시겠습니까?'(beforeunload — 아이폰 사파리는 띄우지 않는다)
// 방이 닫혔거나(완전 종료) '나가기'를 고른 뒤에는 묻지 않는다.
let leaving = false;
const guardOn = () => MODE === 'host' && !leaving && !S.closed && !S.noroom;
function pushGuard() {
  if (guardOn() && !history.state?.nunchiGuard) history.pushState({ nunchiGuard: true }, '', location.href);
}
function closeLeaveAsk() {
  document.getElementById('leaveAsk')?.remove();
}
function openLeaveAsk() {
  if (document.getElementById('leaveAsk')) return;
  const el = document.createElement('div');
  el.id = 'leaveAsk';
  el.className = 'leave-pop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '방 나가기 확인');
  el.innerHTML = `<section class="card stack leave-card">
      <h2>방을 나갈까요?</h2>
      <p class="muted">나가도 방과 진행 중인 게임은 그대로예요. 이 주소(<b>/host/${CODE}</b>)로 다시 들어오면 관리자로 이어서 진행할 수 있어요.</p>
      <div class="leave-btns">
        <button class="btn primary big" type="button" data-stay>계속 있기</button>
        <button class="btn big" type="button" data-leave>나가기</button>
      </div>
    </section>`;
  const stay = () => {
    closeLeaveAsk();
    pushGuard();
  };
  el.querySelector('[data-stay]').addEventListener('click', stay);
  el.querySelector('[data-leave]').addEventListener('click', () => {
    leaving = true;
    closeLeaveAsk();
    location.replace('/');
  });
  el.addEventListener('click', (e) => e.target === el && stay()); // 바깥을 누르면 계속 있기
  document.body.appendChild(el);
  el.querySelector('[data-stay]').focus();
}
if (MODE === 'host') {
  pushGuard();
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, pushGuard, { capture: true, passive: true });
  addEventListener('popstate', () => {
    if (!guardOn()) return;
    pushGuard();
    openLeaveAsk();
  });
  addEventListener('beforeunload', (e) => {
    if (!guardOn()) return;
    e.preventDefault();
    e.returnValue = '';
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && document.getElementById('leaveAsk') && (closeLeaveAsk(), pushGuard()));
}

// 큰 화면: 폰이 들어올 주소를 서버에 묻는다(localhost 로 열었을 때 · config.json publicHost) — 바뀌면 화면을 통째로 다시 그려 QR 도 새로
if (MODE === 'host') {
  fetch('/api/joinhost', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      // host 는 'game.example.com:8787' 또는 'https://game.example.com' 처럼 온다
      const m = String(j?.host ?? '').match(/^(https?:\/\/)?([^/\s]+)/);
      if (!m || m[2] === JOIN_HOST) return;
      JOIN_HOST = m[2];
      JOIN_URL = `${m[1] || 'http://'}${JOIN_HOST}/${CODE}`;
      curKey = null; // 다음 그리기에서 화면을 새로 만든다(주소·QR)
      schedule();
    })
    .catch(() => {});
}
if (MODE !== 'landing') {
  initVote({
    mode: MODE,
    get joinUrl() {
      return JOIN_URL;
    },
    send,
    toast,
    ask,
    play,
    confetti,
    esc,
    fmt,
    isHost: () => S.isHost,
    remote: hostRemote,
    inWorld: () => hallScreenOn(),
    closed: () => S.closed,
    phase: () => S.st?.phase ?? '',
    refresh: schedule,
  });
  if (MODE === 'host') {
    initHostLock({
      send,
      toast,
      saveToken: (token) => store.set(KEY.host(CODE), token),
      isHost: () => S.isHost,
      locked: () => !!S.st?.hostLock,
    });
  }
  connect();
}
// 글꼴(font.js — 프리텐다드 또는 갈무리)을 받은 뒤 그려야 무대 이름표가 바로 그 글씨로 나온다
registerAppFont().finally(render);
// 소리: 방장 큰 화면은 음악까지, 참가자는 효과음만으로 시작(버튼으로 바꿀 수 있다)
initSound({ music: MODE === 'host' });
stage.onSound = play;
stage.onMoment = onStageMoment;
onSoundChange(() => updateCommon());
render();
setInterval(tick, 50);
// 창 크기가 바뀌면 3D 장면을 겹친 칸에 다시 맞춘다
addEventListener('resize', () => {
  if (MODE === 'host' && is3dRoom()) {
    const wasRemote = !!q('.host-remote');
    if (wasRemote !== hostRemote()) {
      if (hostRemote() && stage3d && !stage3d.failed) stage3d.stop();
      curKey = null; schedule();
    } else syncStage();
  }
});

const QR_LEVELS = [['big', '크게'], ['normal', '보통'], ['mini', '작게']];
const qrLevelButtons = () => QR_LEVELS.map(([key, label]) => `<button type="button" data-qr-level="${key}" aria-pressed="false">${label}</button>`).join('');
function updateQrLevelButtons() {
  const value = S.st?.view?.qr ?? 'normal';
  const changed = document.documentElement.dataset.qrLevel !== value;
  document.documentElement.dataset.qrLevel = value;
  for (const b of document.querySelectorAll('button[data-qr-level]')) b.setAttribute('aria-pressed', String(b.dataset.qrLevel === value));
  if (changed && MODE === 'host' && !hostRemote()) requestAnimationFrame(syncStage);
}
function setQrLevel(qr) { if (S.isHost && QR_LEVELS.some(([key]) => key === qr)) send({ t: 'view', set: { qr } }); }
function cycleQrLevel() {
  const idx = QR_LEVELS.findIndex(([key]) => key === (S.st?.view?.qr ?? 'normal'));
  setQrLevel(QR_LEVELS[(idx + 1) % QR_LEVELS.length][0]);
}
// ── 전자 현수막 ─────────────────────────────────────────
// (2026-12-08 사장님 "문구를 직접 쓰고 글자 크기·줄 수·글자 색을 진짜 전자 현수막처럼") 서버가 보낸 현수막 설정을 받아 3D 무대에 넘기고,
// 행사 이름(폰 화면 위쪽·탭 제목)도 같이 바꾼다. 관리자는 ⚙ 기능 → '전자 현수막 고치기'(폰 리모컨에도)에서 고친다 — 그리는 법은 banner.js.
function applyBanner(banner) {
  const before = BRAND.EVENT;
  S.banner = banner;
  BRAND.BANNER.TITLE = banner?.name || BRAND.BANNER0.TITLE;
  if (BRAND.EVENT !== before) {
    document.title = CODE ? `${BRAND.EVENT} · ${CODE}` : BRAND.EVENT;
    curKey = null; // 화면 위쪽 행사 이름을 다시 그린다
  }
}
let bannerDraft = null;
function closeBannerEditor() {
  document.getElementById('bannerEdit')?.remove();
  document.removeEventListener('keydown', bannerKeys);
  bannerDraft = null;
}
function bannerKeys(e) { if (e.key === 'Escape' && !document.getElementById('hostAsk')) closeBannerEditor(); }
function bannerBodyHtml() {
  const d = bannerDraft;
  const swatches = (list, cur, kind, i = '') => `${list.map(([hex, name]) => `<button type="button" class="swatch" style="--c:${hex}" data-${kind}="${hex}"${i === '' ? '' : ` data-i="${i}"`} aria-pressed="${cur === hex}" aria-label="${name}" title="${name}"></button>`).join('')}<label class="swatch-custom" title="다른 색"><input type="color" data-${kind}-custom${i === '' ? '' : ` data-i="${i}"`} value="${cur}" aria-label="다른 색 고르기" /></label>`;
  return `<label class="label small" for="bannerName">행사 이름 <small>— 폰 화면 위쪽과 탭 제목에 나와요</small></label>
    <input class="field" id="bannerName" data-bf="name" maxlength="${BANNER_NAME_MAX}" value="${esc(d.name)}" autocomplete="off" />
    <div class="banner-row"><span class="label small">바탕색</span><div class="swatches">${swatches(BANNER_BG, d.bg, 'bg')}</div>
      <label class="banner-led"><input type="checkbox" data-bf="led"${d.led ? ' checked' : ''} /> 전광판 알갱이</label></div>
    <ol class="banner-lines">${d.lines.map((l, i) => `<li class="banner-line">
        <span class="banner-no">${i + 1}줄</span>
        <input class="field" data-bl="text" data-i="${i}" maxlength="${BANNER_TEXT_MAX}" value="${esc(l.text)}" placeholder="이 줄에 쓸 글" aria-label="${i + 1}번째 줄 글" autocomplete="off" />
        <select class="field" data-bl="size" data-i="${i}" aria-label="${i + 1}번째 줄 글자 크기">${BANNER_SIZES.map(([v, n]) => `<option value="${v}"${v === l.size ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <button type="button" class="btn tiny" data-b="del" data-i="${i}" aria-label="${i + 1}번째 줄 빼기"${d.lines.length <= 1 ? ' disabled' : ''}>✕</button>
        <div class="swatches" role="group" aria-label="${i + 1}번째 줄 글자 색">${swatches(BANNER_INK, l.color, 'ink', i)}</div>
      </li>`).join('')}</ol>
    ${d.lines.length < BANNER_MAX_LINES ? '<button type="button" class="btn tiny banner-add" data-b="add">+ 줄 더하기</button>' : ''}`;
}
function drawBannerPreview() {
  const cv = document.querySelector('#bannerEdit .banner-preview');
  if (!cv || !bannerDraft) return;
  const g = cv.getContext('2d');
  g.setTransform(cv.width / BANNER_W, 0, 0, cv.height / BANNER_H, 0, 0);
  drawBanner(g, bannerDraft);
}
function openBannerEditor() {
  if (!S.isHost || document.getElementById('bannerEdit')) return;
  bannerDraft = structuredClone(S.banner ?? defaultBanner());
  const el = document.createElement('div');
  el.id = 'bannerEdit';
  el.className = 'vote-pop banner-pop';
  el.innerHTML = `<section class="card banner-edit" role="dialog" aria-modal="true" aria-labelledby="bannerEditTitle">
      <h2 id="bannerEditTitle">🖥 전자 현수막</h2>
      <canvas class="banner-preview" width="1248" height="256" role="img" aria-label="현수막 미리보기"></canvas>
      <div class="banner-body" data-ref="bannerBody">${bannerBodyHtml()}</div>
      <div class="vote-pop-btns"><button class="btn" type="button" data-b="reset">처음 모양으로</button><button class="btn" type="button" data-b="close">닫기</button><button class="btn primary" type="button" data-b="save">현수막에 올리기</button></div>
    </section>`;
  const body = el.querySelector('[data-ref=bannerBody]');
  const redraw = () => { body.innerHTML = bannerBodyHtml(); drawBannerPreview(); };
  const lineOf = (t) => bannerDraft.lines[Number(t.dataset.i)];
  el.addEventListener('input', (e) => {
    const t = e.target, d = bannerDraft;
    if (t.dataset.bf === 'name') d.name = t.value;
    else if (t.dataset.bf === 'led') d.led = t.checked;
    else if (t.dataset.bl === 'text') lineOf(t).text = t.value;
    else if (t.dataset.bl === 'size') lineOf(t).size = Number(t.value);
    else if ('bgCustom' in t.dataset) { d.bg = t.value; for (const b of el.querySelectorAll('[data-bg]')) b.setAttribute('aria-pressed', String(b.dataset.bg === t.value)); }
    else if ('inkCustom' in t.dataset) { lineOf(t).color = t.value; for (const b of el.querySelectorAll(`[data-ink][data-i="${t.dataset.i}"]`)) b.setAttribute('aria-pressed', String(b.dataset.ink === t.value)); }
    drawBannerPreview();
  });
  el.addEventListener('click', (e) => {
    const d = bannerDraft;
    const bg = e.target.closest('[data-bg]'), ink = e.target.closest('[data-ink]'), b = e.target.closest('[data-b]')?.dataset.b;
    if (bg) { d.bg = bg.dataset.bg; redraw(); }
    else if (ink) { lineOf(ink).color = ink.dataset.ink; redraw(); }
    else if (b === 'add') { if (d.lines.length < BANNER_MAX_LINES) d.lines.push({ text: '', size: 3, color: d.lines.at(-1)?.color ?? '#ffffff' }); redraw(); body.querySelector('.banner-line:last-child [data-bl=text]')?.focus(); }
    else if (b === 'del') { if (d.lines.length > 1) d.lines.splice(Number(e.target.closest('[data-b]').dataset.i), 1); redraw(); }
    else if (b === 'close') closeBannerEditor();
    else if (b === 'save') {
      const clean = cleanBanner(d);
      if (!clean) return toast('행사 이름과 글을 한 줄 이상 적어 주세요', true);
      if (!send({ t: 'banner', set: clean })) return toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
      closeBannerEditor();
      toast('현수막을 바꿨어요');
    } else if (b === 'reset') {
      ask('현수막을 처음 모양으로 돌릴까요?\n지금 고친 글과 색이 지워져요.', '처음 모양으로', true).then((ok) => {
        if (!ok) return;
        if (send({ t: 'banner', set: null })) { closeBannerEditor(); toast('현수막을 처음 모양으로 돌렸어요'); }
      });
    }
  });
  document.addEventListener('keydown', bannerKeys);
  document.body.appendChild(el);
  drawBannerPreview();
  document.fonts?.ready?.then(drawBannerPreview);
}

// 사이트 안 확인 창(브라우저 기본 confirm 은 전체 화면을 풀어 버린다). 첫 줄 = 제목, 나머지 = 설명. Enter = 확인, Esc = 취소.
function ask(text, okLabel = '확인', danger = false) {
  return new Promise((resolve) => {
    document.getElementById('hostAsk')?._done?.(false);
    const el = document.createElement('div');
    el.id = 'hostAsk';
    el.className = 'vote-pop close-room-ask host-ask';
    const [head, ...rest] = String(text).split('\n');
    el.innerHTML = `<section class="card stack" role="alertdialog" aria-modal="true" aria-labelledby="hostAskTitle"><h2 id="hostAskTitle">${esc(head)}</h2>${rest.length ? `<p>${esc(rest.join(' '))}</p>` : ''}<div class="vote-pop-btns"><button class="btn" type="button" data-cancel>취소</button><button class="btn ${danger ? 'pink' : 'primary'}" type="button" data-confirm>${esc(okLabel)}</button></div></section>`;
    const before = document.activeElement;
    const done = (ok) => {
      el.remove();
      document.removeEventListener('keydown', onKey, true);
      before?.focus?.();
      resolve(ok);
    };
    el._done = done;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      else if (e.key === 'Tab') {
        const btns = [...el.querySelectorAll('button')];
        e.preventDefault();
        btns[(btns.indexOf(document.activeElement) + (e.shiftKey ? btns.length - 1 : 1)) % btns.length].focus();
      }
    };
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-cancel]')) done(false);
      else if (e.target.closest('[data-confirm]')) done(true);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(el);
    el.querySelector('[data-confirm]').focus();
  });
}

// 프로젝터 진행 줄(2026-12-08 사장님 "방장 화면이 불편해 — 추천대로"): 모드 전환 없이 마우스를 움직이면 아래에 나타나고 멈추면 사라진다
// (Mentimeter·AhaSlides·Poll Everywhere 발표 화면과 같은 방식). 줄이 떠 있는 동안만 html[data-projector-mode=host] — 관객 화면에는 진행 단추가 없다.
// 투표는 이 줄 한 곳에서만: 지금 상태 + 다음 단계 단추 하나. 후보 고치기·참가자 관리는 ⚙ 창 안. QR 크기는 서버가 공유한다.
// (2026-12-10 사장님 "마우스를 치우면 없어지는 시간을 좀 더 단축") 마우스가 멈추거나 줄에서 벗어난 뒤 1.5초(전에는 4초). 줄 위에 올려 둔 동안과 창이 열려 있는 동안은 그대로 떠 있다.
const DOCK_HIDE_MS = 1500;
let projectorMode = 'audience', projectorActivity = 0, dockHover = false, lastMouse = '';
const isProjector = () => MODE === 'host' && !hostRemote();
// 강당 무대 화면이 투표·결과를 보여 주는 때(3D 대기실) — 아니면 예전 2D 투표 창
const hallScreenOn = () => isProjector() && is3dRoom() && S.st?.phase === 'lobby' && !stage3d?.failed;
const voteDock = () => {
  const v = S.st?.vote ?? { status: 'off', items: [], total: 0 };
  const n = fmt(v.total ?? 0);
  if (v.status === 'open') return [`투표 중 · ${n}표`, ['투표 마감', 'closeVote'], hallScreenOn() ? null : voteIsMini() ? ['크게 보기', 'big'] : ['작게 보기', 'mini']];
  // (2026-12-09 사장님 "투표 결과는 일단 나만 보는 걸로") 결과를 공개하지 않는 투표(publish 꺼짐): '결과 공개' 대신
  // 마감 안내를 내리는 단추와 관리자만 보는 '득표 보기'. 공개하는 투표에서도 득표 보기는 둘째 단추로.
  // (2026-12-10 "투표가 끝나고 나서 다시 투표하는 기능") 마감한 뒤 · 결과를 보여 준 뒤에는 셋째 단추 '다시 투표'(같은 후보로 표를 지우고 바로 다시 연다 — 확인 창을 거친다)
  const again = ['🔄 다시 투표', 'again'];
  if (v.status === 'closed' && !v.publish) return v.revealed ? [`투표 끝 · ${n}표 · 결과는 관리자만`, ['📊 득표 보기', 'tally'], null, again] : [`마감 · ${n}표 · 결과는 관리자만`, ['마감 안내 내리기', 'done'], ['📊 득표 보기', 'tally'], again];
  if (v.status === 'closed') return [`마감 · ${n}표`, ['🏆 결과 공개', 'show'], ['📊 득표 보기', 'tally'], again];
  if (v.status === 'shown') return ['결과 공개 중', ['결과 닫기', 'hide'], ['📄 결과 저장', 'csv'], again];
  return v.items?.length >= 2 ? [`후보 ${v.items.length}개 준비됨`, ['투표 시작', 'openReady'], null] : ['후보 없음', ['투표 준비', 'setup'], null];
};
// 줄을 띄운 채로 둘 때: 마우스가 줄 위에 있거나, 공지 칸·창이 열려 있을 때
const dockBusy = () => dockHover || !!document.querySelector('#hostSay, .features-backdrop, .vote-pop, .gift-pop:not(.hidden), #projectorShortcuts');
function setProjectorMode(mode) {
  if (mode === 'host') projectorActivity = Math.max(projectorActivity, Date.now());
  if (projectorMode === mode) return;
  projectorMode = mode;
  updateProjectorControls();
}
const showDock = () => { if (isProjector() && S.isHost) setProjectorMode('host'); };
function hideDock() {
  closeHostSay();
  if (featureSheet) closeFeatures();
  document.getElementById('projectorShortcuts')?.remove();
  dockHover = false;
  setProjectorMode('audience');
}
function updateProjectorControls() {
  const root = document.documentElement;
  if (!isProjector()) { delete root.dataset.projectorMode; document.getElementById('projectorControls')?.remove(); return; } // 폰 리모컨·참가자 폰에는 프로젝터 규칙이 걸리지 않게
  const enabled = S.isHost;
  let dock = document.getElementById('projectorControls');
  if (!enabled) { root.dataset.projectorMode = 'audience'; dock?.remove(); return; }
  if (!dock) {
    dock = document.createElement('div'); dock.id = 'projectorControls';
    dock.innerHTML = `<nav class="projector-tools" aria-label="관리자 진행 줄">
        <div class="dock-group dock-vote"><span class="dock-status" data-dock="voteStatus" role="status"></span><button type="button" class="dock-primary" data-projector="vote"></button><button type="button" data-projector="vote2"></button><button type="button" data-projector="vote3"></button></div>
        <button type="button" data-projector="notice">📢 공지</button>
        <div class="dock-group projector-qr-level" role="group" aria-label="QR 크기"><span class="dock-label">QR</span>${qrLevelButtons()}</div>
        <button type="button" data-projector="features">⚙ 기능</button>
        <button type="button" data-projector="fullscreen"></button>
        <button type="button" data-projector="help" aria-label="단축키 도움말">?</button>
      </nav>`;
    document.body.append(dock);
    const tools = dock.querySelector('.projector-tools');
    tools.addEventListener('mouseenter', () => { dockHover = true; });
    tools.addEventListener('mouseleave', () => { dockHover = false; projectorActivity = Date.now(); });
    dock.addEventListener('click', (e) => {
      projectorActivity = Date.now();
      const q = e.target.closest('button[data-qr-level]'); if (q) { setQrLevel(q.dataset.qrLevel); return; }
      const a = e.target.closest('[data-projector]')?.dataset.projector;
      if (a === 'notice') openHostSay();
      else if (a === 'vote') voteRemoteAction(voteDock()[1][1]);
      else if (a === 'vote2') { voteRemoteAction(voteDock()[2]?.[1]); setTimeout(updateProjectorControls); }
      else if (a === 'vote3') { voteRemoteAction(voteDock()[3]?.[1]); setTimeout(updateProjectorControls); }
      else if (a === 'features') openFeatures();
      else if (a === 'fullscreen') toggleFullscreen();
      else if (a === 'help') openShortcutHelp();
    });
    // 처음 한 번은 줄을 잠깐(3초) 보여 준다(어디서 조작하는지 알게) — 그 뒤로는 마우스를 움직일 때만.
    // (2026-12-10 사장님 "마우스를 움직이면 줄이 생겨요 — 이 알림은 없애줘") 줄 위에 뜨던 안내 글은 없다(? 단추의 단축키 도움말에 같은 설명이 있다).
    projectorMode = 'host';
    projectorActivity = Date.now() + 3000 - DOCK_HIDE_MS;
  }
  root.dataset.projectorMode = projectorMode;
  const [status, primary, second, third] = voteDock();
  const set = (sel, text) => { const el = dock.querySelector(sel); if (el.textContent !== text) el.textContent = text; return el; };
  set('[data-dock=voteStatus]', `🗳 ${status}`);
  set('[data-projector=vote]', primary[0]);
  set('[data-projector=vote2]', second?.[0] ?? '').hidden = !second;
  set('[data-projector=vote3]', third?.[0] ?? '').hidden = !third;
  set('[data-projector=fullscreen]', fsLabel());
  updateQrLevelButtons();
}
function openShortcutHelp() {
  const old = document.getElementById('projectorShortcuts'); if (old) { old.remove(); return; }
  const el = document.createElement('div'); el.id = 'projectorShortcuts'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '단축키 도움말');
  el.innerHTML = '<div><button type="button" aria-label="닫기">✕</button><h2>단축키</h2><p>마우스를 움직이면 진행 줄이 나와요</p><p>H 진행 줄 켜기·끄기 · Esc 닫기</p><p>N 공지 · V 투표 다음 단계 · Q QR 크기</p><p>F 전체 화면 · ? 이 도움말</p></div>';
  el.querySelector('button').onclick = () => el.remove(); document.body.append(el);
}
addEventListener('mousemove', (e) => {
  if (!isProjector()) return;
  const at = `${e.screenX},${e.screenY}`;
  if (at === lastMouse) return; // 화면이 바뀔 때 브라우저가 만들어 보내는 가짜 mousemove(같은 자리)는 무시
  const first = !lastMouse;
  lastMouse = at;
  document.documentElement.classList.remove('projector-cursor-idle');
  if (first) return; // 화면을 연 직후 첫 이벤트는 자리만 기억
  projectorActivity = Math.max(projectorActivity, Date.now());
  showDock();
});
addEventListener('pointerdown', (e) => { if (isProjector() && e.pointerType !== 'mouse') { projectorActivity = Date.now(); showDock(); } });
addEventListener('keydown', () => { if (isProjector()) projectorActivity = Math.max(projectorActivity, Date.now()); });
document.addEventListener('fullscreenchange', () => isProjector() && updateProjectorControls());
setInterval(() => {
  if (!isProjector()) return;
  const idle = Date.now() - projectorActivity;
  if (projectorMode === 'host' && idle > DOCK_HIDE_MS && !dockBusy()) setProjectorMode('audience');
  document.documentElement.classList.toggle('projector-cursor-idle', projectorMode === 'audience' && idle > 3000);
}, 300);
document.addEventListener('keydown', (e) => {
  if (!isProjector() || !S.isHost || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.keyCode === 229) return;
  const key = e.key.toLowerCase();
  if (key === 'escape') { hideDock(); return; }
  if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  if (document.querySelector('.vote-pop,.features-backdrop,.gift-pop:not(.hidden)')) return;
  if (key === 'h') { if (projectorMode === 'host') hideDock(); else showDock(); }
  else if (key === 'n') { showDock(); openHostSay(); }
  else if (key === 'v') { showDock(); voteRemoteAction(voteDock()[1][1]); }
  else if (key === 'q') { showDock(); cycleQrLevel(); }
  else if (key === '?') { showDock(); openShortcutHelp(); }
  else return;
  e.preventDefault();
});

// 방장 기능 설정: 닫기·Esc·바깥 클릭. 서버 상태가 유일한 진실이다.
let featureSheet = null;
function closeFeatures() {
  if (!featureSheet) return;
  featureSheet.remove(); featureSheet = null;
  document.removeEventListener('keydown', featureKeys);
  q('[data-act=featuresOpen]')?.setAttribute('aria-expanded', 'false');
  q('[data-act=featuresOpen]')?.focus();
}
function featureKeys(e) { if (e.key === 'Escape') closeFeatures(); }
function openFeatures() {
  if (!S.isHost || featureSheet) return;
  const labels = [
    ['games', '레크리에이션 게임', '게임 고르기·봇·우승자 수·시작'],
    ['program', '진행 순서 안내', '오늘 순서·지금 순서'],
    ['plaza', '광장 걷기·동작', '폰 조이스틱·인사·춤'],
    ['looks', '캐릭터 꾸미기', '대기실에서 꾸미기'],
    ['questions', '질문 받기', '폰 더보기의 질문하기'],
  ];
  featureSheet = document.createElement('div');
  featureSheet.className = 'features-backdrop';
  featureSheet.innerHTML = `<section class="features-sheet" role="dialog" aria-modal="true" aria-labelledby="features-title"><header><h2 id="features-title">⚙ 기능</h2><button type="button" data-features-close aria-label="닫기">✕</button></header><h3>행사 기능(모두에게 적용)</h3>${labels.map(([key, label, desc]) => `<button type="button" class="feature-row" role="switch" data-feature="${key}" aria-checked="${!!S.st?.features?.[key]}"><span><b>${label}</b><small>${desc}</small></span><i aria-hidden="true"></i></button>`).join('')}<h3>이 화면 설정</h3><div class="screen-settings">${chatBtn()}${soundBtn()}${helpBtn()}</div>${isProjector() ? `<h3>진행 도구</h3><div class="screen-settings host-tools">${q('[data-ref=whoPop]') ? '<button type="button" class="btn tiny" data-tool="who">👥 참가자 보기 · 내보내기</button>' : ''}<button type="button" class="btn tiny" data-tool="questions">🙋 질문 모아 보기 <b class="q-count" data-ref="qCount"></b></button><button type="button" class="btn tiny" data-tool="voteSetup">🗳 투표 후보 고치기</button><button type="button" class="btn tiny" data-tool="banner">🖥 전자 현수막 고치기</button><button type="button" class="btn tiny" data-tool="copy">🔗 참가 링크 복사</button><button type="button" class="btn tiny" data-tool="qrFull">🔍 QR 화면 가득 띄우기</button></div>` : ''}<button type="button" class="btn pink feature-danger" data-features-end>완전 종료</button></section>`;
  document.body.append(featureSheet);
  q('[data-act=featuresOpen]')?.setAttribute('aria-expanded', 'true');
  featureSheet.addEventListener('click', e => {
    if (e.target === featureSheet || e.target.closest('[data-features-close]')) { closeFeatures(); return; }
    if (e.target.closest('[data-features-end]')) { closeFeatures(); actions.close(); return; }
    const tool = e.target.closest('[data-tool]')?.dataset.tool;
    if (tool === 'copy') { actions.copy(); return; }
    if (tool === 'qrFull') { closeFeatures(); openQrBig(); return; }
    if (tool === 'banner') { closeFeatures(); openBannerEditor(); return; }
    if (tool === 'questions') { closeFeatures(); openQuestions(); return; }
    if (tool) { closeFeatures(); if (tool === 'who') actions.who(); else voteRemoteAction('setup'); return; }
    const row = e.target.closest('[data-feature]');
    if (row && S.isHost) send({ t: 'features', set: { [row.dataset.feature]: !S.st.features[row.dataset.feature] } });
    const action = e.target.closest('.screen-settings [data-act]')?.dataset.act;
    if (action === 'chatToggle') { actions.chatToggle(); featureSheet?.querySelector('[data-ref=chatBtn]')?.replaceChildren(chatLabel()); }
    if (action === 'sound') { actions.sound(); featureSheet?.querySelector('[data-ref=soundBtn]')?.replaceChildren(soundLabel()); }
    if (action === 'help') { closeFeatures(); openHelp(); }
  });
  document.addEventListener('keydown', featureKeys);
  updateQuestions(); // 방금 만든 '질문 모아 보기' 단추에 안 답한 질문 수
  featureSheet.querySelector('[data-features-close]').focus();
}
// 상태 묶음 간격 동안 들어온 사람을 모아 한 번만 띄운다. 봇은 recent에 없다.
let joinPending = [], joinTimer = null;
function queueJoinToast(before = [], after = []) {
  const known = new Set((before || []).map(([id]) => id));
  const joined = (after || []).filter(([id]) => !known.has(id));
  if (!joined.length) return;
  joinPending.push(...joined);
  if (joinTimer) return;
  joinTimer = setTimeout(() => {
    joinTimer = null;
    const group = joinPending.splice(0);
    if (MODE !== 'host' || S.st?.phase !== 'lobby' || !group.length) return;
    const [lastId, lastName] = group.at(-1);
    // 큰 화면: 채팅이 켜져 있으면 채팅 흐름 속 한 줄로(여러 명은 한 줄로 묶는다), 꺼져 있으면 예전 알림으로
    if (isProjector() && chatOn() && q('[data-ref=chatBox]')) {
      S.chat.push({ id: lastId, name: lastName, text: group.length > 1 ? `님 외 ${group.length - 1}명이 들어왔어요` : '님이 들어왔어요', joined: true, at: Date.now() });
      updateChat();
      return;
    }
    const text = `👋 ${lastName}님${group.length > 1 ? ` 외 ${group.length - 1}명이` : '이'} 들어왔어요!`;
    const node = q('[data-ref=joinToast]');
    if (node) { node.textContent = text; node.classList.remove('feature-hidden'); clearTimeout(node._timer); node._timer = setTimeout(() => node.classList.add('feature-hidden'), 3500); }
  }, 1800);
}
