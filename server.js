import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { BRAND } from './public/brand.js';
import { cleanBanner } from './public/banner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 8787;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

const rooms = new Map();

// ── 방장 비밀번호 ─────────────────────────────────────────
// config.json 의 hostPassword(또는 환경 변수 HOST_PASSWORD)가 있으면: 방장 화면은 비밀번호를 넣어야 방장이 되고, 방 만들기도 비밀번호가 있어야 한다.
// 비어 있으면 예전처럼 /host/코드 로 먼저 들어온 큰 화면이 방장이 된다.
function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')) ?? {};
  } catch {
    return {};
  }
}
const CONFIG = loadConfig();
const HOST_PASSWORD = String(process.env.HOST_PASSWORD || CONFIG.hostPassword || '').trim();

// ── 참가 주소(QR) ─────────────────────────────────────────
// 방장 노트북에서 localhost 로 열면 QR 도 localhost 가 되어 폰이 못 들어온다 — 그래서 같은 와이파이의 이 컴퓨터 주소(192.168… 등)를 알려 준다.
// config.json 의 publicHost(예: "game.example.com" · "game.example.com:8787")를 넣으면 늘 그 주소를 쓴다(인터넷 주소·터널을 쓸 때)
const PUBLIC_HOST = String(process.env.PUBLIC_HOST || CONFIG.publicHost || '').trim();
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || a.address.startsWith('169.254.')) continue;
      // 가상 어댑터(WSL · Hyper-V · VirtualBox · VMware · Docker)는 폰이 닿지 않는다 — 뒤로 미룬다
      const virtual = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|Docker|vmnet|Loopback/i.test(name);
      const rank = virtual ? 9 : a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : a.address.startsWith('172.') ? 2 : 3;
      out.push({ ip: a.address, rank, name });
    }
  }
  return out.sort((x, y) => x.rank - y.rank);
}
const isLoopback = (ip) => /^(127\.|::1$|::ffff:127\.)/.test(ip || '');
const pwHash = (v) => crypto.createHash('sha256').update(String(v ?? '')).digest();
const HOST_PW_HASH = HOST_PASSWORD ? pwHash(HOST_PASSWORD) : null;
function checkHostPassword(v) {
  if (!HOST_PW_HASH) return true;
  return crypto.timingSafeEqual(pwHash(v), HOST_PW_HASH);
}
// 틀린 비밀번호: 같은 곳(IP)에서 5번 틀리면 5분 동안 막는다
const PW_MAX_FAILS = 5;
const PW_LOCK_MS = 5 * 60 * 1000;
const pwFails = new Map(); // ip -> { n, until }
function pwLocked(ip) {
  const f = pwFails.get(ip);
  if (!f) return 0;
  if (f.until && Date.now() < f.until) return f.until - Date.now();
  if (f.until) pwFails.delete(ip);
  return 0;
}
function pwFail(ip) {
  const f = pwFails.get(ip) ?? { n: 0, until: 0 };
  f.n++;
  if (f.n >= PW_MAX_FAILS) {
    f.n = 0;
    f.until = Date.now() + PW_LOCK_MS;
  }
  pwFails.set(ip, f);
}
// 웹 서버(Caddy 등) 뒤에서 돌릴 때(TRUST_PROXY=1)는 프록시가 넘겨준 실제 접속 주소를 쓴다 — 아니면 모두 127.0.0.1로 보여 비밀번호 잠금이 모두에게 걸린다
const clientIp = (req) => {
  if (process.env.TRUST_PROXY) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim();
    if (fwd) return fwd;
  }
  return req.socket?.remoteAddress || '';
};

function randomToken() {
  return crypto.randomBytes(12).toString('hex');
}

function createRoomState(code, mode = '3d') {
  const room = {
    code,
    mode: mode === '2d' ? '2d' : '3d',
    hostToken: randomToken(),
    gameNo: 1,
    phase: 'lobby', // lobby | pick3 | ready | round | mugung | reveal | done
    game: 'nunchi', // nunchi | rock | marble | mugung
    kind: 'number', // number | rps | rock | marble | mugung
    round: 0,
    lastRound: 0,
    range: 2,
    ranges: null,
    twist: null,
    want: 1,
    need: 1,
    ranks: [1],
    speed: 1,
    gift: '',
    startAt: 0,
    startedWith: 0,
    rep: 0,
    pool: 0,
    after: 'round',
    endReason: null,
    deadline: 0,
    ms: { ready: 3200, round: 7000, pick3: 20000 },
    max: 2000,
    nextPlayerId: 1,
    players: new Map(), // id -> player
    tokens: new Map(), // token -> id
    recent: [], // [[id, name, at], ...] (사람만)
    features: loadFeatures(), // (2026-12-05 사장님 "숨기는 기능 — 열었다 닫았다")
    view: loadView(code),
    questions: loadQuestions(code), // 참가자 질문(관리자만 모아 본다)
    banner: loadBanner(code), // 전자 현수막(관리자가 정한 글·크기·색 — 없으면 null = 기본 모양)
    // (2026-12-05 사장님 "무대 로비 C안") 진행 순서는 안내용; 투표·게임을 자동으로 조작하지 않는다.
    program: { steps: [{ k: 'welcome', label: '입장·인사' }, { k: 'vote', label: '우수 논문 투표' }, { k: 'game', label: '레크리에이션 게임' }, { k: 'result', label: '결과 발표·경품' }], idx: 0 },
    subs: new Set(), // ids submitted in current round/pick3
    last: null,
    winners: [], // [[id, name, pick, wonRound], ...]
    yields: [], // [[botId, botName, humanId, humanName], ...]
    chat: [], // [[id, name, text], ...]
    clients: new Set(), // ws
    timers: new Set(),
    mg: null,
    mgLoop: null,
    worm: null,
    wormLoop: null,
    vote: loadVote(code),
  };
  rooms.set(code, room);
  return room;
}

// ── 투표 (예: 학회 우수 논문 1등 뽑기) ──────────────────────
// 게임과 따로 돈다: 새 게임(reset)을 열어도 남고, 파일(data/vote-코드.json)에 적어 두어 서버를 다시 켜도 남는다.
// status: off(준비) → open(투표 중) → closed(마감 · 결과는 아직 비공개) → shown(결과 공개)
// 표는 폰마다 하나(vid: 폰이 처음 만든 무작위 열쇠) — 마감 전까지는 바꿀 수 있다. 득표수는 공개 전까지 아무 화면에도 보내지 않는다.
const DATA_DIR = path.join(__dirname, 'data');
const FEATURE_DEFAULTS = Object.freeze({ games: false, program: false, plaza: true, looks: true, questions: true });
const featureFile = path.join(DATA_DIR, 'features.json');
function loadFeatures() {
  const features = { ...FEATURE_DEFAULTS };
  try {
    const raw = JSON.parse(fs.readFileSync(featureFile, 'utf8'));
    for (const key of Object.keys(features)) if (typeof raw?.[key] === 'boolean') features[key] = raw[key];
  } catch {} // 처음 기동하거나 저장 파일이 손상된 경우 행사 기본값
  return features;
}
function saveFeatures(features) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${featureFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(features));
    fs.renameSync(tmp, featureFile);
  } catch (err) { console.error('기능 설정을 저장하지 못했어요', err.message); }
}
// QR 판 크기는 방의 공유 설정이며, 재기동 뒤에도 그대로 유지한다.
const VIEW_QR = new Set(['big', 'normal', 'mini']);
// 전자 현수막(2026-12-08 사장님 "문구·글자 크기·줄 수·색을 직접"): 관리자가 정한 값을 방마다 파일에 둔다(다시 켜도 그대로). 검사는 public/banner.js cleanBanner 한 곳.
// (2026-12-09 폰 검토 — 질문하기) 참가자가 ⋯ 더보기에서 보낸 질문: 댓글 흐름에 '질문' 표시로 뜨고, 관리자가 따로 모아 본다(답했으면 표시 · 지우기).
// 재시작해도 남게 파일에 적는다(질의응답 시간에 다시 열어 볼 수 있게). 한 줄 QUESTION_MAX 자 · 최근 QUESTION_KEEP 개.
const QUESTION_MAX = 100;
const QUESTION_KEEP = 200;
function questionFile(code) { return path.join(DATA_DIR, `questions-${code}.json`); }
function loadQuestions(code) {
  try {
    const raw = JSON.parse(fs.readFileSync(questionFile(code), 'utf8'));
    return (Array.isArray(raw) ? raw : [])
      .filter((q) => Number.isInteger(q?.n) && typeof q.name === 'string' && typeof q.text === 'string' && q.text)
      .slice(-QUESTION_KEEP)
      .map((q) => ({ n: q.n, name: q.name.slice(0, 12), text: q.text.slice(0, QUESTION_MAX), at: Number(q.at) || 0, done: q.done === true }));
  } catch { return []; }
}
function saveQuestions(room) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!room.questions.length) return fs.rmSync(questionFile(room.code), { force: true });
    const tmp = `${questionFile(room.code)}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(room.questions));
    fs.renameSync(tmp, questionFile(room.code));
  } catch (err) { console.error('질문을 저장하지 못했어요', err.message); }
}
// 질문 목록은 관리자 화면에만 보낸다(ws 를 주면 그 화면에만)
function sendQuestions(room, ws = null) {
  const msg = { t: 'questions', list: room.questions };
  if (ws) return sendJson(ws, msg);
  for (const c of room.clients) if (c.isHost) sendJson(c, msg);
}
function bannerFile(code) { return path.join(DATA_DIR, `banner-${code}.json`); }
function loadBanner(code) {
  try { return cleanBanner(JSON.parse(fs.readFileSync(bannerFile(code), 'utf8'))); } catch { return null; } // 없거나 깨진 파일은 기본 모양
}
function saveBanner(code, banner) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!banner) return fs.rmSync(bannerFile(code), { force: true });
    const tmp = `${bannerFile(code)}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(banner));
    fs.renameSync(tmp, bannerFile(code));
  } catch (err) { console.error('현수막 설정을 저장하지 못했어요', err.message); }
}
function viewFile(code) { return path.join(DATA_DIR, `view-${code}.json`); }
function loadView(code) {
  try {
    const raw = JSON.parse(fs.readFileSync(viewFile(code), 'utf8'));
    if (VIEW_QR.has(raw?.qr)) return { qr: raw.qr };
  } catch {} // 없거나 깨진 파일은 기본 크기
  return { qr: 'normal' };
}
function saveView(code, view) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${viewFile(code)}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(view));
    fs.renameSync(tmp, viewFile(code));
  } catch (err) { console.error('화면 설정을 저장하지 못했어요', err.message); }
}
const VOTE_MAX_ITEMS = 8;
const VOTE_MAX_BALLOTS = 5000;
const DEFAULT_VOTE_Q = '우수 논문 1등을 뽑아 주세요';

function emptyVote() {
  // revealed: 이번 투표 결과를 한 번이라도 공개했나 — 마감 뒤 '결과를 기다려 주세요'를 공개한 뒤에는(늦게 들어온 폰에도) 띄우지 않게
  // publish: 결과를 모든 화면에 공개할 수 있나(2026-12-09 사장님 "투표 결과는 일단 나만 보는 걸로 — 현장 투표 점수는 나만 확인해서 서류 점수와 합산")
  //   false(기본) = 관리자만 본다: '결과 공개'가 막히고, 득표수는 관리자 화면이 달라고 할 때만 그 화면에 보낸다(voteTally)
  return { q: DEFAULT_VOTE_Q, items: [], status: 'off', ballots: new Map(), revealed: false, publish: false };
}

function voteFile(code) {
  return path.join(DATA_DIR, `vote-${code}.json`);
}

function loadVote(code) {
  const v = emptyVote();
  try {
    const raw = JSON.parse(fs.readFileSync(voteFile(code), 'utf8'));
    if (typeof raw.q === 'string') v.q = raw.q.slice(0, 60);
    if (Array.isArray(raw.items)) v.items = raw.items.slice(0, VOTE_MAX_ITEMS).map((it) => ({ title: String(it?.title ?? '').slice(0, 120), by: String(it?.by ?? '').slice(0, 60) }));
    if (['off', 'open', 'closed', 'shown'].includes(raw.status)) v.status = raw.status;
    v.revealed = raw.revealed === true || v.status === 'shown';
    v.publish = raw.publish === true || v.status === 'shown'; // 예전 파일에는 없다 → 관리자만 보기
    if (Array.isArray(raw.ballots)) {
      for (const [vid, i] of raw.ballots) if (typeof vid === 'string' && Number.isInteger(i) && i >= 0 && i < v.items.length) v.ballots.set(vid, i);
    }
  } catch {}
  return v;
}

// 파일 저장은 0.3초 동안 모아서 한 번(동시에 300표가 와도 쓰기 한 번 — 같은 임시 파일에 겹쳐 쓰지 않게)
function saveVote(room) {
  if (room.voteSaveTimer) return;
  room.voteSaveTimer = setTimeout(() => {
    room.voteSaveTimer = null;
    writeVoteFile(room);
  }, 300);
}

function writeVoteFile(room) {
  const v = room.vote;
  const data = JSON.stringify({ q: v.q, items: v.items, status: v.status, revealed: !!v.revealed, publish: !!v.publish, ballots: [...v.ballots], savedAt: new Date().toISOString() });
  fs.mkdir(DATA_DIR, { recursive: true }, (err) => {
    if (err) return console.error('투표 저장 폴더를 만들지 못했어요', err.message);
    const file = voteFile(room.code);
    fs.writeFile(`${file}.tmp`, data, (err2) => {
      if (err2) return console.error('투표를 저장하지 못했어요', err2.message);
      fs.rename(`${file}.tmp`, file, (err3) => err3 && console.error('투표를 저장하지 못했어요', err3.message));
    });
  });
}

function voteCounts(v) {
  const counts = new Array(v.items.length).fill(0);
  for (const i of v.ballots.values()) if (i < counts.length) counts[i]++;
  return counts;
}

// 모든 화면에 보내는 투표 상황 — 득표수(counts)는 결과 공개(shown) 때만
function votePublic(room) {
  const v = room.vote;
  return {
    q: v.q,
    items: v.items,
    status: v.status,
    total: v.ballots.size,
    revealed: !!v.revealed,
    publish: !!v.publish,
    counts: v.status === 'shown' ? voteCounts(v) : null,
  };
}

const validVid = (vid) => typeof vid === 'string' && /^[a-z0-9]{8,40}$/i.test(vid);

function sendMyVote(room, ws) {
  if (!validVid(ws.vid)) return;
  const i = room.vote.ballots.get(ws.vid);
  sendJson(ws, { t: 'myvote', i: i ?? null });
}

// 투표 메시지(방장: voteSet · voteOpen · voteClose · voteShow · voteHide · voteReset · voteAgain / 누구나: vote) — 처리했으면 true
function handleVoteMessage(room, ws, msg) {
  const v = room.vote;
  const changed = (soon = false) => {
    saveVote(room);
    if (soon) broadcastStateSoon(room);
    else broadcastState(room);
  };
  switch (msg.t) {
    case 'voteSet': {
      if (!ws.isHost || v.status === 'open' || v.status === 'shown') return true;
      const items = (Array.isArray(msg.items) ? msg.items : [])
        .map((it) => ({ title: String(it?.title ?? '').trim().slice(0, 120), by: String(it?.by ?? '').trim().slice(0, 60) }))
        .filter((it) => it.title)
        .slice(0, VOTE_MAX_ITEMS);
      const same = items.length === v.items.length && items.every((it, i) => it.title === v.items[i].title && it.by === v.items[i].by);
      v.q = String(msg.q ?? '').trim().slice(0, 60) || DEFAULT_VOTE_Q;
      if (!same) {
        // 후보가 바뀌면 지난 표는 다른 후보를 가리킬 수 있으니 비운다
        v.items = items;
        v.ballots.clear();
        v.status = 'off';
        v.revealed = false;
        for (const c of room.clients) sendMyVote(room, c);
      }
      changed();
      return true;
    }
    case 'voteOpen': {
      if (!ws.isHost || v.items.length < 2) return true;
      if (room.phase !== 'lobby' && room.phase !== 'done') {
        sendJson(ws, { t: 'err', code: 'voteBusy', msg: '게임이 끝난 뒤나 대기실에서 투표를 열 수 있어요' });
        return true;
      }
      v.status = 'open';
      v.revealed = false;
      changed();
      return true;
    }
    case 'voteClose': {
      if (!ws.isHost || v.status !== 'open') return true;
      v.status = 'closed';
      changed();
      return true;
    }
    case 'votePublish': {
      // 관리자만: 결과 공개 방식(on = 모든 화면에 공개할 수 있다 · off = 관리자만 본다). 공개 중에 끄면 결과를 곧바로 내린다
      if (!ws.isHost || typeof msg.on !== 'boolean' || v.publish === msg.on) return true;
      v.publish = msg.on;
      if (!v.publish && v.status === 'shown') v.status = 'closed';
      changed();
      return true;
    }
    case 'voteTally': {
      // 관리자만: 지금까지의 득표수를 달라고 한 그 화면에만 보낸다(공개 여부와 상관없이 — 다른 화면에는 가지 않는다)
      if (!ws.isHost) return true;
      sendJson(ws, { t: 'voteTally', counts: voteCounts(v), total: v.ballots.size, status: v.status });
      return true;
    }
    case 'voteDone': {
      // 관리자만: 결과를 공개하지 않는 투표의 '마감 안내'를 화면에서 내린다(revealed = 더는 기다려 달라고 하지 않는다)
      if (!ws.isHost || v.status !== 'closed' || v.revealed) return true;
      v.revealed = true;
      changed();
      return true;
    }
    case 'voteShow': {
      if (!ws.isHost || (v.status !== 'closed' && v.status !== 'open')) return true;
      if (!v.publish) {
        sendJson(ws, { t: 'err', code: 'voteprivate', msg: "결과가 '관리자만 보기'로 되어 있어요. 투표 준비에서 '모든 화면에 공개'로 바꾼 뒤 공개할 수 있어요" });
        return true;
      }
      v.status = 'shown';
      v.revealed = true;
      changed();
      return true;
    }
    case 'voteHide': {
      if (!ws.isHost || v.status !== 'shown') return true;
      v.status = 'closed';
      changed();
      return true;
    }
    case 'voteAgain': {
      // (2026-12-10 사장님 "투표가 끝나고 나서 다시 투표하는 기능 — 연습으로 했다가 다시 하려니 복잡하다")
      // 관리자만: 같은 후보 · 같은 공개 방식으로 처음부터 다시 — 모인 표를 지우고 곧바로 다시 연다(마감 · 결과 공개 중 · 투표 중 어디서든)
      if (!ws.isHost || v.items.length < 2) return true;
      if (room.phase !== 'lobby' && room.phase !== 'done') {
        sendJson(ws, { t: 'err', code: 'voteBusy', msg: '게임이 끝난 뒤나 대기실에서 투표를 열 수 있어요' });
        return true;
      }
      v.ballots.clear();
      v.status = 'open';
      v.revealed = false;
      for (const c of room.clients) sendMyVote(room, c); // 폰마다 '내 표 없음' — 낸 표 표시가 지워지고 다시 고를 수 있다
      changed();
      return true;
    }
    case 'voteReset': {
      if (!ws.isHost) return true;
      v.ballots.clear();
      v.status = 'off';
      v.revealed = false;
      for (const c of room.clients) sendMyVote(room, c);
      changed();
      return true;
    }
    case 'vote': {
      if (!validVid(msg.vid)) return true;
      ws.vid = msg.vid;
      const i = Number(msg.i);
      if (v.status !== 'open') {
        sendJson(ws, { t: 'err', code: 'voteClosed', msg: '지금은 투표할 수 없어요' });
        return true;
      }
      if (!Number.isInteger(i) || i < 0 || i >= v.items.length) return true;
      if (!v.ballots.has(msg.vid) && v.ballots.size >= VOTE_MAX_BALLOTS) return true;
      v.ballots.set(msg.vid, i);
      // 같은 폰의 다른 창(탭)에도 내 표를 알린다
      for (const c of room.clients) if (c.vid === msg.vid) sendJson(c, { t: 'myvote', i });
      changed(true);
      return true;
    }
  }
  return false;
}

// 기본 6787 방을 미리 생성해 두어 /6787 이나 /host/6787 로 바로 접속해도 동작하게 함
createRoomState('6787', '3d');

function clearRoomTimers(room) {
  for (const t of room.timers) {
    clearTimeout(t);
    clearInterval(t);
  }
  room.timers.clear();
  if (room.mgLoop) {
    clearInterval(room.mgLoop);
    room.mgLoop = null;
  }
  if (room.wormLoop) {
    clearInterval(room.wormLoop);
    room.wormLoop = null;
  }
}

function scheduleTimer(room, fn, ms) {
  const t = setTimeout(() => {
    room.timers.delete(t);
    fn();
  }, ms);
  room.timers.add(t);
  return t;
}

function alivePlayers(room) {
  return [...room.players.values()].filter((p) => p.alive && !p.won && p.elimReason !== 'mgSinger');
}

function botCount(room) {
  let n = 0;
  for (const p of room.players.values()) if (p.bot) n++;
  return n;
}

function buildStateMsg(room, full = false) {
  const joined = room.players.size;
  const alive = room.phase === 'lobby' ? joined : alivePlayers(room).length;
  const msg = {
    t: 'state',
    now: Date.now(),
    gameNo: room.gameNo,
    mode: room.mode,
    game: room.game,
    phase: room.phase,
    kind: room.kind,
    round: room.round,
    lastRound: room.lastRound,
    range: room.range,
    ranges: room.ranges,
    twist: room.twist,
    want: room.want,
    need: room.need,
    speed: room.speed,
    gift: room.gift,
    startAt: room.startAt,
    startedWith: room.startedWith,
    rep: room.rep,
    pool: room.pool,
    after: room.after,
    endReason: room.endReason,
    deadline: room.deadline,
    ms: room.ms,
    max: room.max,
    online: room.clients.size,
    joined,
    bots: botCount(room),
    alive,
    submitted: room.subs.size,
    recent: room.recent.slice(-16),
    features: room.features,
    view: room.view,
    program: room.program,
    // 결과 명단(_castList)은 cast 알림으로 따로 간다 — 상황 알림에는 빼서 크기를 줄인다(300명이면 알림마다 수 KB)
    last: room.last ? { ...room.last, _castList: undefined } : null,
    winners: room.winners,
    winnerCount: room.winners.length,
    yields: room.yields,
    mg: room.mg ? { ...room.mg, players: undefined } : null,
    worm: room.worm ? { goal: WORM.GOAL, end: room.worm.end, arrived: room.worm.arrived } : null,
    vote: votePublic(room),
    hostLock: !!HOST_PASSWORD,
  };
  if (full) {
    msg.full = true;
    msg.crowd = [...room.players.values()].slice(0, 80).map((p) => [p.id, p.name]);
    msg.subs = [...room.subs];
  }
  return msg;
}

function buildMeMsg(room, ws) {
  const p = ws.playerId ? room.players.get(ws.playerId) : null;
  if (!p) {
    return { t: 'me', id: 0, host: !!ws.isHost };
  }
  return {
    t: 'me',
    id: p.id,
    name: p.name,
    guest: !!p.guest,
    token: p.token,
    host: !!ws.isHost,
    alive: p.alive,
    won: p.won || 0,
    elimRound: p.elimRound || 0,
    elimReason: p.elimReason || null,
    pick: p.pick,
    pickRound: p.pickRound || 0,
    picks: p.picks || null,
    auto: !!p.auto,
    rev: p.rev || 0,
    mgd: p.mgCm ?? 0,
    mgRun: !!p.mgRun,
    mgRank: p.mgRank || 0,
    mgRankN: room.startedWith || room.players.size,
    wormDepth: p.wormDepth ?? 0,
    wormRank: p.wormRank ?? 0,
  };
}

function sendJson(ws, obj) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(obj));
  }
}

function broadcastState(room, full = false) {
  // 지금 보내면 모아 두던 알림(broadcastStateSoon)은 필요 없다 — 이 알림에 최신 상황이 다 들어 있다
  if (room.stateSoon) {
    clearTimeout(room.stateSoon);
    room.stateSoon = null;
  }
  const msg = buildStateMsg(room, full);
  const str = JSON.stringify(msg);
  for (const ws of room.clients) {
    if (ws.readyState === 1) ws.send(str);
  }
  armRevealFallback(room);
}

// 자주 생기는 일(참가 · 숫자 내기 · 투표 · 접속/끊김)은 0.15초 동안 모았다가 한 번에 알린다.
// 전에는 한 사람이 움직일 때마다 모두에게 보내서, 300명이 한꺼번에 투표하면 폰들이 받는 양이 450MB 까지 늘었다(300 × 300 번)
const STATE_SOON_MS = 150;
function broadcastStateSoon(room) {
  if (room.stateSoon) return;
  room.stateSoon = setTimeout(() => {
    room.stateSoon = null;
    if (rooms.get(room.code) === room) broadcastState(room);
  }, STATE_SOON_MS);
}

// 새로 참가한 사람 이름(무대 캐릭터용 cast add)도 0.15초 동안 모아서 한 번에 — 참가가 몰릴 때 화면마다 한 명씩 받지 않게
function castAddSoon(room, entry) {
  (room.castAddBuf ??= []).push(entry);
  if (room.castAddTimer) return;
  room.castAddTimer = setTimeout(() => {
    room.castAddTimer = null;
    const add = (room.castAddBuf ?? []).filter(([id]) => room.players.has(id)); // 그사이 나간 사람은 빼고
    room.castAddBuf = [];
    if (add.length && rooms.get(room.code) === room) broadcastCast(room, { t: 'cast', gameNo: room.gameNo, phase: 'lobby', round: 0, add });
  }, STATE_SOON_MS);
}

// 한 화면에만 지금 상황 전체를 보낸다(새로 붙은 화면) — 다른 화면에는 접속 수만 바뀌니 모아서 알린다
function sendStateTo(room, ws) {
  sendJson(ws, buildStateMsg(room, true));
  broadcastStateSoon(room);
}

function broadcastMe(room) {
  for (const ws of room.clients) {
    sendJson(ws, buildMeMsg(room, ws));
  }
}

function buildCastList(room) {
  if (room.phase === 'lobby' || room.phase === 'pick3') {
    return [...room.players.values()].map((p) => [p.id, p.name]);
  }
  if (room.phase === 'ready' || room.phase === 'round' || room.phase === 'mugung' || room.phase === 'worm') {
    return [...room.players.values()]
      .filter((p) => p.elimReason !== 'mgSinger' && (p.alive || p.elimRound === room.round || room.phase === 'mugung'))
      .map((p) => [p.id, p.name]);
  }
  if (room.phase === 'reveal' && room.last) {
    return room.last._castList || [...room.players.values()].map((p) => [p.id, p.name, p.pick, p.alive ? 0 : 1]);
  }
  // 지렁이 땅굴 끝: 결과 때와 같은 [id, 이름, 깊이, 우승, 순위] — 새로 열린 방송 화면도 깊이 순위를 그린다
  if (room.phase === 'done' && room.last?.kind === 'worm' && room.last._castList) return room.last._castList;
  if (room.phase === 'done') {
    return [...room.players.values()].map((p) => [p.id, p.name, p.elimRound || 0, p.won || 0, p.raceRank ?? null]);
  }
  return [...room.players.values()].map((p) => [p.id, p.name]);
}

// 대기실 3D 광장 (2026-12-05 사장님 "메타버스 같은 느낌"): 좌표는 마당 크기와 무관한 0~1.
const PLAZA_MS = 180;
const PLAZA_PHONE_MS = 360;
const PLAZA_SPEED = 0.38; // 정규화 좌표/초; 1회 폭주도 시간에 맞춰 자른다
function plazaSnapshot(room, ws) {
  if (room.phase !== 'lobby' || !(ws.isHost || ws.isBig || ws.isScreen)) return;
  const list = [...room.players.values()].filter((p) => p.plaza).map((p) => (p.plaza.s ? [p.id, p.plaza.u, p.plaza.v, p.plaza.r, 1] : [p.id, p.plaza.u, p.plaza.v, p.plaza.r]));
  for (let i = 0; i < list.length; i += 60) sendJson(ws, { t: 'plaza', list: list.slice(i, i + 60) });
}
function plazaFlush(room) {
  room.plazaTimer = null;
  if (room.phase !== 'lobby' || rooms.get(room.code) !== room) return;
  const list = [...room.plazaHost.values()];
  const emo = room.plazaEmo.splice(0);
  room.plazaHost.clear();
  if (list.length || emo.length) {
    const str = JSON.stringify({ t: 'plaza', list, emo });
    for (const c of room.clients) if (c.readyState === 1 && (c.isHost || c.isBig)) c.send(str);
  }
  if (Date.now() - (room.plazaPhoneAt || 0) >= PLAZA_PHONE_MS && (room.plazaPhone.size || room.plazaPhoneEmo.length)) {
    room.plazaPhoneAt = Date.now();
    // 최신 이동 60명씩; 남은 사람은 다음 방송에 보낸다(버리지 않는다).
    // 자리와 동작을 합쳐 최대 60건(동작이 있으면 12칸을 먼저 비워 둔다).
    const emo = room.plazaPhoneEmo.splice(0, 12);
    const entries = [...room.plazaPhone.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, 60 - emo.length);
    for (const [id] of entries) room.plazaPhone.delete(id);
    const phone = JSON.stringify({ t: 'plaza', list: entries.map(([, v]) => v.pos), emo });
    for (const c of room.clients) if (c.readyState === 1 && c.isScreen && !c.isHost && !c.isBig) c.send(phone);
  }
  if (room.plazaHost.size || room.plazaPhone.size || room.plazaPhoneEmo.length) room.plazaTimer = setTimeout(() => plazaFlush(room), PLAZA_MS);
}
function plazaQueue(room, id, pos = null, emo = null) {
  room.plazaHost ??= new Map(); room.plazaPhone ??= new Map();
  room.plazaEmo ??= []; room.plazaPhoneEmo ??= [];
  if (pos) { room.plazaHost.set(id, pos); room.plazaPhone.set(id, { pos, at: Date.now() }); }
  if (emo) { room.plazaEmo.push(emo); room.plazaPhoneEmo.push(emo); }
  if (!room.plazaTimer) room.plazaTimer = setTimeout(() => plazaFlush(room), PLAZA_MS);
}
function clearPlaza(room) {
  clearTimeout(room.plazaTimer); room.plazaTimer = null;
  room.plazaHost?.clear(); room.plazaPhone?.clear();
  room.plazaEmo = []; room.plazaPhoneEmo = [];
  for (const p of room.players.values()) { delete p.plaza; delete p.plazaPosAt; delete p.plazaEmoAt; }
}

function broadcastCast(room, extra = null) {
  const msg = extra || {
    t: 'cast',
    gameNo: room.gameNo,
    phase: room.phase,
    round: room.phase === 'reveal' ? room.lastRound : room.round,
    list: buildCastList(room),
  };
  const str = JSON.stringify(msg);
  for (const ws of room.clients) {
    if (ws.readyState === 1 && (ws.isScreen || ws.isHost)) {
      ws.send(str);
    }
  }
}

// 봇이 우승한 경우 탈락한 인간 참가자에게 양보 처리
function applyBotYields(room) {
  room.yields = [];
  const humanLosers = [...room.players.values()].filter(
    (p) => !p.bot && !p.won && p.elimReason !== 'mgSinger'
  );
  if (!humanLosers.length) return;
  // 나중에 탈락한 사람 우선
  humanLosers.sort((a, b) => (b.elimRound || 0) - (a.elimRound || 0) || Math.random() - 0.5);
  let idx = 0;
  room.winners = room.winners.map((w) => {
    const [id, name, pick, wonRound] = w;
    const p = room.players.get(id);
    if (p?.bot && idx < humanLosers.length) {
      const human = humanLosers[idx++];
      p.won = 0;
      p.alive = false;
      human.won = wonRound || room.round || 1;
      human.alive = true;
      room.yields.push([p.id, p.name, human.id, human.name]);
      return [human.id, human.name, pick, human.won];
    }
    return w;
  });
}

function finishGame(room) {
  clearRoomTimers(room);
  applyBotYields(room);
  room.phase = 'done';
  room.deadline = 0;
  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

// ── 1. 돌 굴리기 (rock) ──────────────────────────────────
function startRockGame(room) {
  room.phase = 'reveal';
  room.kind = 'rock';
  room.round = 1;
  room.lastRound = 1;
  const entrants = [...room.players.values()];
  const N = entrants.length;
  const want = Math.min(room.want, Math.max(1, N - 1));
  const shuffled = [...entrants].sort(() => Math.random() - 0.5);
  const winners = shuffled.slice(0, want);
  const losers = shuffled.slice(want);

  const counts = [0, 0, 0, 0, 0, 0, 0];
  const castList = [];
  const survivors = [];

  for (const p of winners) {
    p.alive = true;
    p.won = 1;
    p.elimRound = 0;
    p.elimReason = null;
    survivors.push([p.id, p.name, null]);
    castList.push([p.id, p.name, 0, 0]);
  }

  losers.forEach((p, idx) => {
    const stop = (idx % 7) + 1; // 1..7 장애물
    counts[stop - 1]++;
    p.alive = false;
    p.won = 0;
    p.elimRound = 1;
    p.elimReason = `rock${stop}`;
    castList.push([p.id, p.name, stop, 1]);
  });

  room.winners = winners.map((p) => [p.id, p.name, null, 1]);
  room.need = 0;
  room.after = 'end';
  room.last = {
    kind: 'rock',
    round: 1,
    entrants: N,
    survivorCount: winners.length,
    counts,
    survivors,
    clinched: winners.length,
    after: 'end',
    _castList: castList,
  };

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

// ── 2. 구슬 레이스 (marble) ──────────────────────────────
function startMarbleGame(room, ranksInput) {
  room.phase = 'reveal';
  room.kind = 'marble';
  room.round = 1;
  room.lastRound = 1;
  const entrants = [...room.players.values()];
  const N = entrants.length;
  let validRanks = (Array.isArray(ranksInput) ? ranksInput : room.ranks || [1])
    .map(Number)
    .filter((r) => r >= 1 && r <= N)
    .sort((a, b) => a - b);
  if (!validRanks.length) validRanks = [1];
  room.ranks = validRanks;
  const winRankSet = new Set(validRanks);

  const shuffled = [...entrants].sort(() => Math.random() - 0.5);
  const castList = [];
  const survivors = [];
  const winners = [];

  shuffled.forEach((p, i) => {
    const rank = i + 1;
    const isWin = winRankSet.has(rank);
    p.pick = rank;
    p.pickRound = 1;
    if (isWin) {
      p.alive = true;
      p.won = 1;
      p.elimRound = 0;
      p.elimReason = null;
      survivors.push([p.id, p.name, rank]);
      winners.push([p.id, p.name, rank, 1]);
      castList.push([p.id, p.name, 0, 0, rank]);
    } else {
      p.alive = false;
      p.won = 0;
      p.elimRound = 1;
      p.elimReason = `marbleL${rank}`;
      castList.push([p.id, p.name, 0, 1, rank]);
    }
  });

  room.winners = winners;
  room.want = winners.length;
  room.need = 0;
  room.after = 'end';
  room.last = {
    kind: 'marble',
    round: 1,
    entrants: N,
    survivorCount: winners.length,
    ranks: validRanks,
    survivors,
    clinched: winners.length,
    after: 'end',
    _castList: castList,
  };

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

// ── 3. 무궁화 꽃이 피었습니다 (mugung) ──────────────────
const MG_CFG = {
  DIST: 20000, // cm (200m)
  SPEED_CM_PER_S: 1000, // 10m/s = 1000cm/s
  SLOW_MS: 600,
  FAST_MS: 90,
  SONGS: 12,
};

function startMugungGame(room) {
  clearRoomTimers(room);
  room.kind = 'mugung';
  room.phase = 'ready';
  room.round = 1;
  room.ms.ready = 5000;
  room.deadline = Date.now() + 5000;

  // 방장이 참가 중이면 방장은 무대 위 로아(노래 부르는 역할)로 설정 가능하지만,
  // 혼자 테스트할 때도 달릴 수 있도록 참가자가 2명 이상일 때만 방장을 가수로 전환하지 않고 모두 달리게 함
  const runners = [...room.players.values()];
  for (const p of runners) {
    p.alive = true;
    p.won = 0;
    p.elimRound = 0;
    p.elimReason = null;
    p.mgCm = 0;
    p.mgRun = false;
    p.mgSince = -1;
    p.mgDoneAt = 0;
    p.mgRank = 0;
  }

  room.mg = {
    k: 0,
    n: MG_CFG.SONGS,
    wait: true,
    earliest: Date.now() + 5800,
    g0: null,
    segs: null,
    syl: [0, 350, 700, 1050, 1400, 1720, 2020, 2280, 2520, 2740],
    turn: null,
    end: null,
    fin: 0,
    out: 0,
    lead: 0,
    lead10: null,
    cut: null,
  };

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);

  scheduleTimer(room, () => beginMugungPlay(room), 5000);
}

function sendMgSnap(room) {
  const t0 = Date.now();
  room.mgT0 = t0;
  const snap = [...room.players.values()].map((p) => {
    const st = p.won ? 3 : !p.alive ? 2 : 0;
    return [p.id, st, Math.round(p.mgCm || 0), p.mgRun ? 0 : -1];
  });
  const str = JSON.stringify({ t: 'mg', t0, snap, ev: [] });
  for (const ws of room.clients) {
    if (ws.readyState === 1 && (ws.isScreen || ws.isHost)) ws.send(str);
  }
}

function sendMgEvents(room, ev) {
  if (!ev.length) return;
  const str = JSON.stringify({ t: 'mg', ev });
  for (const ws of room.clients) {
    if (ws.readyState === 1 && (ws.isScreen || ws.isHost)) ws.send(str);
  }
}

function beginMugungPlay(room) {
  if (room.phase !== 'ready' || room.kind !== 'mugung') return;
  room.phase = 'mugung';
  room.mg.k = 0;
  room.mg.wait = true;
  room.mg.earliest = Date.now() + 900;
  sendMgSnap(room);
  broadcastCast(room);
  broadcastState(room, true);

  let lastTick = Date.now();
  room.mgLoop = setInterval(() => {
    const now = Date.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;
    stepMugung(room, now, dt);
  }, 150);
}

function startMugungCycle(room, now, byHost = false) {
  const mg = room.mg;
  mg.wait = false;
  mg.g0 = now;
  if (byHost) {
    mg.segs = [[0, 1]];
    mg.turn = null;
    mg.end = Infinity;
  } else {
    // 자동 노래(방장이 2.5초 동안 안 누르면 로아가 스스로 부름)
    const speedFactor = 0.75 + Math.random() * 0.45;
    const syl = [0];
    for (let i = 1; i < 10; i++) {
      const step = (i < 6 ? 340 : 210) * speedFactor;
      syl.push(Math.round(syl[i - 1] + step));
    }
    mg.segs = null;
    mg.syl = syl;
    mg.turn = now + syl[9] + Math.round(220 * speedFactor);
    mg.end = mg.turn + 1800;
  }

  // 봇들이 노래 시작 후 달리기 시작
  const ev = [];
  for (const p of room.players.values()) {
    if (!p.bot || !p.alive || p.won) continue;
    p.mgRun = true;
    // 18%는 늦게 멈춰 걸린다: 로아가 돌아본 뒤 350ms 부터 잡으니 그보다 늦게(500~800ms) 멈춰야 한다(전에는 +250ms 라 봇이 한 번도 안 걸렸다)
    p.mgStopAt = (mg.turn || now + 3200) - (Math.random() < 0.18 ? -(500 + Math.random() * 300) : 120 + Math.random() * 450);
    ev.push([p.id, 1, now - room.mgT0, Math.round(p.mgCm), 0]);
  }
  sendMgEvents(room, ev);
  broadcastState(room);
}

function mugungSongPosServer(mg, t) {
  let p = 0;
  const segs = mg.segs ?? [];
  for (let i = 0; i < segs.length; i++) {
    const a = mg.g0 + segs[i][0];
    if (t <= a) break;
    const b = i + 1 < segs.length ? Math.min(t, mg.g0 + segs[i + 1][0]) : t;
    p += (b - a) / (segs[i][1] ? MG_CFG.SLOW_MS : MG_CFG.FAST_MS);
  }
  return p;
}

function mugungSongAtServer(mg, pos) {
  let p = 0;
  const segs = mg.segs ?? [];
  for (let i = 0; i < segs.length; i++) {
    const a = mg.g0 + segs[i][0];
    const ms = segs[i][1] ? MG_CFG.SLOW_MS : MG_CFG.FAST_MS;
    const b = i + 1 < segs.length ? mg.g0 + segs[i + 1][0] : Infinity;
    const q = p + (b - a) / ms;
    if (q >= pos) return a + (pos - p) * ms;
    p = q;
  }
  return Infinity;
}

function stepMugung(room, now, dt) {
  const mg = room.mg;
  if (!mg || room.phase !== 'mugung') return;

  // 대기 중인데 방장이 2.5초 이상 안 누르면 자동으로 노래 시작
  if (mg.wait) {
    if (mg.hostHold && now >= mg.earliest) {
      mg.hostHold = false;
      startMugungCycle(room, now, true);
      return;
    }
    if (now >= mg.earliest + 2500) {
      startMugungCycle(room, now, false);
    }
    return;
  }

  // 방장 수동 노래일 때 10글자에 도달하면 turn 확정
  if (mg.segs && mg.turn == null) {
    const tTurn = mugungSongAtServer(mg, 10);
    if (now >= tTurn) {
      mg.turn = Math.round(tTurn);
      mg.end = mg.turn + 1800;
      broadcastState(room);
    }
  }

  const isRed = mg.turn != null && now >= mg.turn;
  const ev = [];

  for (const p of room.players.values()) {
    if (!p.alive || p.won) continue;

    // 봇 정지 시점 처리
    if (p.bot && p.mgRun && now >= (p.mgStopAt || 0)) {
      p.mgRun = false;
      ev.push([p.id, 0, now - room.mgT0, Math.round(p.mgCm), 0]);
    }

    if (p.mgRun) {
      if (!isRed) {
        p.mgCm = Math.min(MG_CFG.DIST, p.mgCm + dt * MG_CFG.SPEED_CM_PER_S);
      } else if (now >= mg.turn + 350) {
        // 돌아본 뒤에도 달리고 있으면 탈락!
        p.mgRun = false;
        p.alive = false;
        p.elimRound = 1;
        const cm = Math.round(p.mgCm);
        p.elimReason = `mgOut${cm}`;
        mg.out++;
        ev.push([p.id, 2, now - room.mgT0, cm, 0]);
        sendMeToPlayer(room, p.id);
      }
    }

    // 결승선(200m) 도착 판정
    if (p.alive && p.mgCm >= MG_CFG.DIST) {
      p.mgCm = MG_CFG.DIST;
      p.mgRun = false;
      p.won = 1;
      mg.fin++;
      p.mgRank = mg.fin;
      p.elimReason = `mgFin${mg.fin}`;
      room.winners.push([p.id, p.name, mg.fin, 1]);
      ev.push([p.id, 3, now - room.mgT0, MG_CFG.DIST, 0]);
      sendMeToPlayer(room, p.id);
    }
  }

  if (ev.length) sendMgEvents(room, ev);

  // 선두 거리 계산
  let maxCm = 0;
  for (const p of room.players.values()) {
    if (p.alive && !p.won && p.mgCm > maxCm) maxCm = p.mgCm;
  }
  mg.lead = Math.round(maxCm);

  // 우승 인원이 다 찼거나 생존자가 없으면 즉시 종료
  const stillRunning = [...room.players.values()].filter((p) => p.alive && !p.won);
  if (mg.fin >= room.want || stillRunning.length === 0) {
    endMugungGame(room, mg.fin >= room.want ? 'full' : 'last');
    return;
  }

  // 한 노래 사이클 종료 시점
  if (mg.end && now >= mg.end) {
    // 각 참가자 폰에 내 거리 + 내 앞뒤에서 가장 가까운 16명(mgd), 구경하는 폰에는 선두 16명(mgw)
    // 거리순으로 한 번만 줄 세우고, 사람마다 그 줄에서 내 앞뒤만 잘라 보낸다(2,000명이어도 노래마다 정렬 한 번)
    const ranked = [...room.players.values()].sort((a, b) => (b.mgCm || 0) - (a.mgCm || 0));
    const pos = new Map(ranked.map((p, i) => [p.id, i]));
    const row = (x) => [x.id, Math.round(x.mgCm || 0), x.won ? 3 : !x.alive ? 2 : 0, 0];
    const NEAR = 16;
    let watchStr = null;
    for (const ws of room.clients) {
      const me = ws.playerId ? room.players.get(ws.playerId) : null;
      if (me && me.alive && !me.won) {
        const i = pos.get(me.id) ?? 0;
        const from = Math.max(0, Math.min(i - NEAR / 2, ranked.length - 1 - NEAR));
        const near = ranked
          .slice(from, from + NEAR + 1)
          .filter((x) => x.id !== me.id)
          .slice(0, NEAR)
          .map(row);
        sendJson(ws, { t: 'mgd', k: mg.k + 1, d: Math.round(me.mgCm), near });
      } else if (!ws.isBig && ws.readyState === 1) {
        // 구경하는 폰(참가 안 함 · 이미 걸림 · 이미 닿음): 폰 위쪽 작은 3D 무대에 앞선 사람들을 그린다(전에는 이 알림이 없어 무대가 비어 있었다)
        watchStr ??= JSON.stringify({ t: 'mgw', k: mg.k + 1, top: ranked.slice(0, NEAR).map(row) });
        ws.send(watchStr);
      }
    }

    if (mg.k + 1 >= mg.n) {
      endMugungGame(room, 'time');
      return;
    }

    mg.k++;
    mg.wait = true;
    mg.g0 = null;
    mg.segs = null;
    mg.turn = null;
    mg.end = null;
    mg.earliest = now + 900;
    broadcastState(room);
  }
}

function endMugungGame(room, why) {
  if (room.mgLoop) {
    clearInterval(room.mgLoop);
    room.mgLoop = null;
  }
  const mg = room.mg;
  const remainNeed = Math.max(0, room.want - room.winners.length);
  let fill = 0;

  const rest = [...room.players.values()]
    .filter((p) => !p.won)
    .sort((a, b) => (b.alive - a.alive) || (b.mgCm - a.mgCm));

  rest.forEach((p, idx) => {
    const rank = room.winners.length + idx + 1;
    p.mgRank = rank;
    const cm = Math.round(p.mgCm);
    if (idx < remainNeed) {
      fill++;
      const wasAlive = p.alive; // 걸렸던 사람도 가까이 갔으면 우승 자리를 채운다(mgSave) — 살려 놓기 전에 본다
      p.won = 1;
      p.alive = true;
      p.elimReason = wasAlive ? `mgNear${cm}` : `mgSave${cm}`;
      room.winners.push([p.id, p.name, rank, 1]);
    } else {
      if (p.alive) {
        p.alive = false;
        p.elimRound = 1;
        p.elimReason = `mgStop${cm}`;
      }
    }
  });

  const castList = [...room.players.values()].map((p) => [
    p.id,
    p.name,
    p.won ? 3 : 2,
    Math.round(p.mgCm),
    p.won ? 1 : 0,
    p.mgRank || 999,
  ]);

  room.phase = 'reveal';
  room.lastRound = 1;
  room.after = 'end';
  room.last = {
    kind: 'mugung',
    round: 1,
    why,
    songs: (mg?.k ?? 0) + 1,
    entrants: room.startedWith,
    arrived: mg?.fin ?? 0,
    caught: mg?.out ?? 0,
    fill,
    survivorCount: room.winners.length,
    survivors: room.winners.map(([id, name, pick]) => [id, name, pick]),
    clinched: room.winners.length,
    after: 'end',
    _castList: castList,
  };

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

// ── 5. 지렁이 땅굴 (2026-12-04 사장님 "연타 레이스") ──────────
const WORM = { GOAL: 150, LIMIT_MS: 45000, TICK_MS: 180, SNAP_MS: 360, RATE: 13 };

function startWormGame(room) {
  clearRoomTimers(room);
  room.kind = 'worm';
  room.phase = 'ready';
  room.round = 1;
  room.ms.ready = 5000;
  room.deadline = Date.now() + room.ms.ready;
  room.worm = { end: room.deadline + WORM.LIMIT_MS, arrived: 0, lastSnap: 0 };
  for (const p of room.players.values()) {
    p.alive = true;
    p.won = 0;
    p.elimRound = 0;
    p.elimReason = null;
    p.wormDepth = 0;
    p.wormRank = 0;
    p.wormCredit = WORM.RATE;
    p.wormAt = room.deadline;
    p.wormPart = 0;
    p.wormRate = 4 + Math.random() * 5;
  }
  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
  scheduleTimer(room, () => {
    if (room.phase !== 'ready' || room.kind !== 'worm') return;
    room.phase = 'worm';
    room.deadline = room.worm.end;
    broadcastState(room, true);
    room.wormLoop = setInterval(() => stepWorm(room), WORM.TICK_MS);
  }, room.ms.ready);
}

function wormArrive(room, p) {
  p.wormDepth = WORM.GOAL;
  p.won = 1;
  p.wormRank = ++room.worm.arrived;
  p.elimReason = `wormFin${p.wormRank}`;
  room.winners.push([p.id, p.name, p.wormRank, 1]);
  sendMeToPlayer(room, p.id);
}

function stepWorm(room) {
  if (room.phase !== 'worm') return;
  const now = Date.now();
  const w = room.worm;
  const dt = Math.min(0.5, (now - (w.tickAt ?? now - WORM.TICK_MS)) / 1000);
  w.tickAt = now;
  for (const p of room.players.values()) {
    if (!p.bot || p.won || !p.alive) continue;
    p.wormPart += dt * Math.max(3, Math.min(10, p.wormRate + (Math.random() - 0.5) * 2));
    const n = Math.floor(p.wormPart);
    p.wormPart -= n;
    p.wormDepth += n;
    if (p.wormDepth >= WORM.GOAL) wormArrive(room, p);
    if (room.winners.length >= room.want) break;
  }
  if (now - w.lastSnap >= WORM.SNAP_MS) {
    w.lastSnap = now;
    // 한 번만 줄 세워 순위를 만들고, 방송에는 짧은 숫자 배열 · 폰에는 자기 값만 보낸다.
    const ranked = [...room.players.values()].sort((a, b) => (b.wormDepth - a.wormDepth) || (a.wormRank || Infinity) - (b.wormRank || Infinity) || a.id - b.id);
    ranked.forEach((p, i) => { if (!p.won) p.wormRank = i + 1; });
    const snap = ranked.map((p) => [p.id, p.wormDepth, p.won ? 1 : 0]);
    const screen = JSON.stringify({ t: 'wg', goal: WORM.GOAL, end: w.end, snap });
    // 전체 명단은 방송 화면(방장·큰 화면)에만 — 3D 방 폰도 isScreen 이라 그걸로 가르면 2,000대 폰이 전체 명단을 받고 내 깊이는 못 받는다
    for (const ws of room.clients) {
      if (ws.readyState !== 1) continue;
      if (ws.isHost || ws.isBig) ws.send(screen);
      else if (ws.playerId) {
        const p = room.players.get(ws.playerId);
        if (p) sendJson(ws, { t: 'wd', d: p.wormDepth, rank: p.wormRank, total: room.startedWith });
      }
    }
  }
  if (room.winners.length >= room.want || now >= w.end) endWormGame(room, room.winners.length >= room.want ? 'full' : 'time');
}

function endWormGame(room, why) {
  clearInterval(room.wormLoop);
  room.wormLoop = null;
  const w = room.worm;
  const rest = [...room.players.values()].filter((p) => !p.won).sort((a, b) => b.wormDepth - a.wormDepth || a.id - b.id);
  let fill = 0;
  rest.forEach((p, i) => {
    p.wormRank = w.arrived + i + 1;
    if (room.winners.length < room.want) {
      fill++;
      p.won = 1;
      p.elimReason = `wormNear${p.wormDepth}`;
      room.winners.push([p.id, p.name, p.wormRank, 1]);
    } else {
      p.alive = false;
      p.elimRound = 1;
      p.elimReason = `wormStop${p.wormDepth}`;
    }
  });
  room.phase = 'reveal';
  room.lastRound = 1;
  room.after = 'end';
  room.last = {
    kind: 'worm', round: 1, why, entrants: room.startedWith,
    arrived: w.arrived, fill, survivorCount: room.winners.length,
    survivors: room.winners.map(([id, name, rank]) => [id, name, rank]),
    clinched: room.winners.length, after: 'end',
    _castList: [...room.players.values()].map((p) => [p.id, p.name, p.wormDepth, p.won ? 1 : 0, p.wormRank]),
  };
  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

function sendMeToPlayer(room, playerId) {
  for (const ws of room.clients) {
    if (ws.playerId === playerId) sendJson(ws, buildMeMsg(room, ws));
  }
}

// ── 4. 3D 3단계 눈치 레이스 (nunchi 3D) & 2D 클래식 ──────────────
function startNunchi3dPick3(room) {
  const N = room.players.size;
  const r1 = Math.max(2, N);
  const r2 = Math.max(2, Math.round(N * 0.4));
  const r3 = Math.max(2, Math.round(N * 0.16));
  room.ranges = [r1, r2, r3];
  room.range = r1;
  room.round = 1;
  room.phase = 'pick3';
  room.kind = 'number';
  const twistStage = Math.random() < 0.5 ? 1 : 2;
  const twistKind = Math.random() < 0.5 ? 'pair' : 'gold';
  room.twist = {
    stage: twistStage,
    kind: twistKind,
    n: 1 + Math.floor(Math.random() * room.ranges[twistStage - 1]),
  };
  room.subs = new Set();
  room.pick3Closing = false;
  room.ms.pick3 = 20000;
  room.deadline = Date.now() + room.ms.pick3;

  // 봇들은 1~5초 사이에 자동으로 숫자 3개를 냄
  for (const p of room.players.values()) {
    if (!p.bot) continue;
    const delay = 600 + Math.floor(Math.random() * 4200);
    scheduleTimer(room, () => {
      if (room.phase !== 'pick3') return;
      p.picks = room.ranges.map((r) => 1 + Math.floor(Math.random() * r));
      p.pickAt = Date.now();
      room.subs.add(p.id);
      checkAllPicked3(room);
    }, delay);
  }

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);

  scheduleTimer(room, () => finishPick3(room), room.ms.pick3);
}

function checkAllPicked3(room) {
  if (room.phase !== 'pick3') return;
  broadcastStateSoon(room);
  // 모두 낸 뒤 1.5초 마감이 이미 잡혀 있으면 그대로 둔다 — 누가 숫자를 고칠 때마다 다시 잡으면 끝없이 미뤄진다
  if (room.subs.size >= room.players.size && !room.pick3Closing) {
    room.pick3Closing = true;
    clearRoomTimers(room);
    room.deadline = Math.min(room.deadline, Date.now() + 1500);
    broadcastState(room);
    scheduleTimer(room, () => finishPick3(room), 1500);
  }
}

function finishPick3(room) {
  if (room.phase !== 'pick3') return;
  clearRoomTimers(room);
  // 시간 안에 못 고른 사람은 무작위로 채움
  for (const p of room.players.values()) {
    if (!p.picks || p.picks.length < 3) {
      p.picks = room.ranges.map((r) => 1 + Math.floor(Math.random() * r));
      p.auto = true;
      p.pickAt = Date.now() + Math.random() * 10;
    }
  }
  broadcastMe(room);
  evaluate3dStage(room, 1);
}

function evaluate3dStage(room, stageNo) {
  clearRoomTimers(room);
  room.round = stageNo;
  room.lastRound = stageNo;
  room.phase = 'reveal';
  room.kind = 'number';
  const range = room.ranges[stageNo - 1];
  room.range = range;

  const entrants = [...room.players.values()].filter((p) => p.alive && !p.won);
  const N = entrants.length;
  const counts = new Array(range).fill(0);
  const byNum = new Map();

  for (const p of entrants) {
    const pick = clampNum(p.picks?.[stageNo - 1] ?? 1, 1, range);
    p.pick = pick;
    p.pickRound = stageNo;
    counts[pick - 1]++;
    if (!byNum.has(pick)) byNum.set(pick, []);
    byNum.get(pick).push(p);
  }

  const tw = room.twist?.stage === stageNo ? room.twist : null;
  const isSavedByTwist = (num, cnt) =>
    cnt >= 2 && ((tw?.kind === 'pair' && cnt === 2) || (tw?.kind === 'gold' && tw.n === num));

  let soloPlayers = [];
  let clashPlayers = [];
  const crowds = [];

  for (const [num, list] of byNum.entries()) {
    if (list.length === 1 || isSavedByTwist(num, list.length)) {
      soloPlayers.push(...list);
    } else {
      clashPlayers.push(...list);
    }
    if (list.length >= 2) {
      crowds.push([num, list.length, list.slice(0, 60).map((p) => [p.id, p.name])]);
    }
  }

  let voided = false;
  let slowest = null;
  const villain = [];
  const savior = [];

  // 모두 겹친 경우 무효판(3D 미리 고르기에서는 모두 다음 단계로 통과)
  if (soloPlayers.length === 0 && clashPlayers.length > 0) {
    voided = true;
    soloPlayers = [...entrants];
    clashPlayers = [];
  } else if (clashPlayers.length === 0 && soloPlayers.length >= 2) {
    // 아무도 안 겹치면 가장 늦게 낸 1명 탈락
    soloPlayers.sort((a, b) => (b.pickAt || 0) - (a.pickAt || 0));
    const slowP = soloPlayers.shift();
    slowest = { id: slowP.id, name: slowP.name, pick: slowP.pick };
    slowP.alive = false;
    slowP.elimRound = stageNo;
    slowP.elimReason = 'slow';
  }

  for (const p of clashPlayers) {
    p.alive = false;
    p.elimRound = stageNo;
    p.elimReason = 'dup';
  }

  // 빌런 심술쟁이 (생존자가 40% 이상이고 3명 이상일 때 1~2명 저격)
  if (!voided && stageNo < 3 && soloPlayers.length >= Math.max(3, Math.ceil(N * 0.45))) {
    const snipeCount = Math.min(2, soloPlayers.length - Math.max(2, room.want));
    for (let i = 0; i < snipeCount; i++) {
      const victim = soloPlayers.pop();
      victim.alive = false;
      victim.elimRound = stageNo;
      victim.elimReason = 'villain';
      villain.push([victim.id, victim.name, victim.pick]);
    }
  }

  // 부활 수호천사 (생존자가 너무 적을 때 부활)
  const minNeed = stageNo === 3 ? Math.max(room.want + 1, 2) : Math.max(2, Math.ceil(N * 0.3));
  const saviorRace = stageNo === 3 && soloPlayers.length < minNeed;
  if (!voided && soloPlayers.length < minNeed && clashPlayers.length > 0) {
    const reviveCount = Math.min(clashPlayers.length, minNeed - soloPlayers.length);
    for (let i = 0; i < reviveCount; i++) {
      const revP = clashPlayers[i];
      revP.alive = true;
      revP.elimRound = 0;
      revP.elimReason = null;
      soloPlayers.push(revP);
      savior.push([revP.id, revP.name, revP.pick, 'dup', 0]);
    }
  }

  // 3단계(구명보트)인데도 인원이 모자라면 앞 단계(1·2단계) 탈락자 중에서도 부활
  if (stageNo === 3 && soloPlayers.length < room.want) {
    const prevDrop = [...room.players.values()].filter(
      (p) => !p.alive && p.elimRound > 0 && p.elimRound < 3
    );
    const needMore = Math.min(prevDrop.length, room.want - soloPlayers.length + 1);
    for (let i = 0; i < needMore; i++) {
      const revP = prevDrop[i];
      revP.alive = true;
      revP.elimRound = 0;
      revP.elimReason = null;
      soloPlayers.push(revP);
      savior.push([revP.id, revP.name, null, 'dup', 1]);
    }
  }

  let race = null;
  const rankMap = new Map();
  let clinched = 0;

  if (stageNo === 3) {
    // 3단계 구명보트: 로아 섬 선착순 달리기!
    const runners = [...soloPlayers].sort(() => Math.random() - 0.5);
    const arrive = Math.min(runners.length, room.want);
    const late = Math.max(0, runners.length - arrive);
    const lateList = [];

    runners.forEach((p, idx) => {
      const r = idx + 1;
      rankMap.set(p.id, r);
      p.raceRank = r;
      if (idx < arrive) {
        p.alive = true;
        p.won = 3;
        room.winners.push([p.id, p.name, p.pick, 3]);
      } else {
        p.alive = false;
        p.won = 0;
        p.elimRound = 3;
        p.elimReason = 'gate';
        lateList.push([p.id, p.name, p.pick]);
      }
    });

    soloPlayers = runners.slice(0, arrive);
    clinched = soloPlayers.length;
    room.need = 0;
    room.after = 'end';
    race = {
      runners: runners.length,
      arrive,
      late,
      lateList,
      duel: null,
    };
  } else {
    room.after = 'round';
  }

  const survivors = soloPlayers.map((p) => [p.id, p.name, p.pick]);
  const castList = entrants.map((p) => [
    p.id,
    p.name,
    p.pick,
    p.alive ? 0 : 1,
    rankMap.get(p.id) ?? null,
  ]);
  // 앞 단계에서 부활한 사람도 castList에 추가
  for (const s of savior) {
    if (s[4] === 1 && !castList.some((c) => c[0] === s[0])) {
      castList.push([s[0], s[1], null, rankMap.get(s[0]) <= (race?.arrive ?? 0) ? 0 : 1, rankMap.get(s[0]) ?? null]);
    }
  }

  room.last = {
    kind: 'number',
    pre: true,
    round: stageNo,
    range,
    entrants: N,
    survivorCount: soloPlayers.length,
    dup: clashPlayers.length,
    timeout: 0,
    voided,
    idle: false,
    slowest,
    counts,
    crowds,
    survivors,
    villain,
    savior,
    saviorRace,
    twist: tw,
    race,
    clinched,
    need: room.need,
    after: room.after,
    _castList: castList,
  };

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

// ── 2D 클래식 모드 / 가위바위보 라운드 진행 ─────────────────────
function startClassicReady(room, nextRound, kind = 'number') {
  clearRoomTimers(room);
  room.round = nextRound;
  room.kind = kind;
  room.phase = 'ready';
  const alive = alivePlayers(room);
  room.range = kind === 'rps' ? 3 : Math.max(2, alive.length);
  room.subs = new Set();
  room.ms.ready = 3200;
  room.ms.round = Math.max(4000, 7000 - (nextRound - 1) * 500);
  room.deadline = Date.now() + room.ms.ready;

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);

  scheduleTimer(room, () => startClassicRound(room), room.ms.ready);
}

function startClassicRound(room) {
  if (room.phase !== 'ready') return;
  room.phase = 'round';
  room.subs = new Set();
  room.deadline = Date.now() + room.ms.round;

  // 살아있는 봇 자동 제출
  for (const p of alivePlayers(room)) {
    if (!p.bot) continue;
    const delay = 400 + Math.floor(Math.random() * (room.ms.round * 0.7));
    scheduleTimer(room, () => {
      if (room.phase !== 'round') return;
      p.pick = 1 + Math.floor(Math.random() * room.range);
      p.pickRound = room.round;
      p.pickAt = Date.now();
      room.subs.add(p.id);
      checkClassicAllPicked(room);
    }, delay);
  }

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);

  scheduleTimer(room, () => evaluateClassicRound(room), room.ms.round);
}

function checkClassicAllPicked(room) {
  if (room.phase !== 'round') return;
  broadcastStateSoon(room);
  const alive = alivePlayers(room);
  if (room.subs.size >= alive.length) {
    clearRoomTimers(room);
    evaluateClassicRound(room);
  }
}

function evaluateClassicRound(room) {
  if (room.phase !== 'round') return;
  clearRoomTimers(room);
  room.phase = 'reveal';
  room.lastRound = room.round;
  const entrants = alivePlayers(room);
  const N = entrants.length;

  if (room.kind === 'rps') {
    const submitted = entrants.filter((p) => p.pickRound === room.round && p.pick != null);
    const timeouts = entrants.filter((p) => p.pickRound !== room.round || p.pick == null);
    let draw = false;
    let idle = submitted.length === 0;
    let loserId = null;

    if (submitted.length === 2) {
      const [a, b] = submitted;
      if (a.pick === b.pick) {
        draw = true;
      } else if ((a.pick === 1 && b.pick === 3) || (a.pick === 2 && b.pick === 1) || (a.pick === 3 && b.pick === 2)) {
        b.alive = false;
        b.elimRound = room.round;
        b.elimReason = 'rps';
        a.won = room.round;
        room.winners.push([a.id, a.name, a.pick, room.round]);
        loserId = b.id;
      } else {
        a.alive = false;
        a.elimRound = room.round;
        a.elimReason = 'rps';
        b.won = room.round;
        room.winners.push([b.id, b.name, b.pick, room.round]);
        loserId = a.id;
      }
    } else if (submitted.length === 1) {
      const winP = submitted[0];
      winP.won = room.round;
      room.winners.push([winP.id, winP.name, winP.pick, room.round]);
      for (const t of timeouts) {
        t.alive = false;
        t.elimRound = room.round;
        t.elimReason = 'timeout';
      }
    }

    room.need = Math.max(0, room.want - room.winners.length);
    room.after = room.need === 0 ? 'end' : 'round';
    room.last = {
      kind: 'rps',
      round: room.round,
      entrants: N,
      idle,
      draw,
      loserId,
      picks: entrants.map((p) => [p.id, p.name, p.pickRound === room.round ? p.pick : null]),
      timeouts: timeouts.map((p) => [p.id, p.name]),
      survivorCount: alivePlayers(room).length,
      survivors: alivePlayers(room).map((p) => [p.id, p.name, p.pick]),
      clinched: room.need === 0 ? room.winners.length : 0,
      after: room.after,
    };
    broadcastCast(room);
    broadcastMe(room);
    broadcastState(room, true);
    return;
  }

  // 일반 2D 숫자 라운드
  const range = room.range;
  const counts = new Array(range).fill(0);
  const byNum = new Map();
  const timeouts = [];

  for (const p of entrants) {
    if (p.pickRound !== room.round || p.pick == null) {
      timeouts.push(p);
      continue;
    }
    counts[p.pick - 1]++;
    if (!byNum.has(p.pick)) byNum.set(p.pick, []);
    byNum.get(p.pick).push(p);
  }

  let solo = [];
  let clash = [];
  const crowds = [];

  for (const [num, list] of byNum.entries()) {
    if (list.length === 1) solo.push(list[0]);
    else {
      clash.push(...list);
      crowds.push([num, list.length, list.slice(0, 60).map((p) => [p.id, p.name])]);
    }
  }

  const idle = solo.length === 0 && clash.length === 0;
  const voided = !idle && solo.length === 0 && clash.length > 0;
  let slowest = null;

  if (!idle && !voided) {
    if (clash.length === 0 && timeouts.length === 0 && solo.length >= 2) {
      solo.sort((a, b) => (b.pickAt || 0) - (a.pickAt || 0));
      const slowP = solo.shift();
      slowest = { id: slowP.id, name: slowP.name, pick: slowP.pick };
      slowP.alive = false;
      slowP.elimRound = room.round;
      slowP.elimReason = 'slow';
    }
    for (const p of clash) {
      p.alive = false;
      p.elimRound = room.round;
      p.elimReason = 'dup';
    }
    for (const p of timeouts) {
      p.alive = false;
      p.elimRound = room.round;
      p.elimReason = 'timeout';
    }
  }

  let clinched = 0;
  if (!idle && !voided) {
    if (solo.length <= room.need) {
      for (const p of solo) {
        p.won = room.round;
        room.winners.push([p.id, p.name, p.pick, room.round]);
        clinched++;
      }
      room.need = Math.max(0, room.want - room.winners.length);
    }
  }

  if (room.need === 0) {
    room.after = 'end';
  } else if (alivePlayers(room).length === 0) {
    // 우승 자리가 남았는데 이어 갈 사람이 없다(혼자 고른 사람은 모두 우승 · 나머지는 겹쳐서 탈락):
    // 이번 판에 떨어진 사람으로 패자부활전 — 떨어진 사람도 없으면 여기서 끝(그대로 두면 빈 판이 끝없이 돈다)
    const dropped = entrants.filter((p) => !p.won);
    if (dropped.length) {
      room.after = 'repechage';
      room.pool = dropped.length;
    } else {
      room.after = 'end';
    }
  } else {
    room.after = 'round';
  }

  room.last = {
    kind: 'number',
    round: room.round,
    range,
    entrants: N,
    survivorCount: voided || idle ? N : solo.length,
    dup: clash.length,
    timeout: timeouts.length,
    voided,
    idle,
    slowest,
    counts,
    crowds,
    survivors: (voided || idle ? entrants : solo).map((p) => [p.id, p.name, p.pick]),
    timeouts: timeouts.map((p) => [p.id, p.name]),
    clinched,
    need: room.need,
    pool: room.pool,
    after: room.after,
    _castList: entrants.map((p) => [p.id, p.name, p.pickRound === room.round ? p.pick : null, p.alive ? 0 : 1]),
  };

  broadcastCast(room);
  broadcastMe(room);
  broadcastState(room, true);
}

// 대기실에서 참가자 한 명을 뺀다(나가기 · 창 닫기) — 그 참가자로 붙은 화면은 다시 참가 칸으로
// (2026-12-09 폰 검토) 소리 없이 끊긴 폰(화면을 끄고 자리를 떴다 · 통신이 끊겼다 · 창을 그냥 닫았다)의 캐릭터가 행사 내내 강당에 남아
// '지금 N명 참가'가 누적 숫자가 되던 것: 그 참가자의 화면이 하나도 붙어 있지 않은 채 AWAY_MS 가 지나면 대기실에서 뺀다.
// 그 전에 다시 붙으면(같은 열쇠) 아무 일도 없고, 그 뒤에 돌아오면 폰이 같은 이름으로 다시 들어온다(app.js maybeRejoin). 게임 중에는 빼지 않는다.
const AWAY_MS = Math.max(1000, Number(process.env.AWAY_MS) || 180000);
function awaySoon(room, id) {
  const p = id ? room.players.get(id) : null;
  if (!p || p.bot) return;
  const here = () => [...room.clients].some((c) => c.readyState === 1 && c.playerId === id);
  if (here()) return;
  room.away ??= new Map();
  clearTimeout(room.away.get(id));
  room.away.set(id, setTimeout(() => {
    room.away.delete(id);
    if (rooms.get(room.code) !== room || room.players.get(id) !== p || room.phase !== 'lobby' || here()) return;
    removeLobbyPlayer(room, id);
  }, AWAY_MS));
}

function removeLobbyPlayer(room, id) {
  const p = room.players.get(id);
  if (!p) return;
  room.players.delete(id);
  room.tokens.delete(p.token);
  room.recent = room.recent.filter(([rid]) => rid !== id);
  for (const c of room.clients) {
    if (c.playerId === id) {
      c.playerId = 0;
      sendJson(c, buildMeMsg(room, c));
    }
  }
  broadcastCast(room, { t: 'cast', gameNo: room.gameNo, phase: 'lobby', round: 0, del: [id] });
  broadcastState(room);
}

function clampNum(v, a, b) {
  return Math.max(a, Math.min(b, Math.floor(Number(v) || a)));
}

// ── 클라이언트 메시지 처리 ─────────────────────────────────
// 결과 장면이 끝난 뒤 다음으로(다음 단계 · 다음 판 · 우승 발표). 방장의 '다음'과 서버 자동 넘김이 같이 쓴다.
function advanceReveal(room) {
  if (room.phase !== 'reveal') return;
  if (room.after === 'end') {
    finishGame(room);
  } else if (room.mode === '3d' && room.game === 'nunchi' && room.round < 3) {
    evaluate3dStage(room, room.round + 1);
  } else if (room.after === 'repechage') {
    room.rep = (room.rep || 0) + 1;
    for (const p of room.players.values()) {
      if (!p.won && p.elimRound === room.lastRound) {
        p.alive = true;
        p.elimRound = 0;
        p.elimReason = null;
        p.rev = room.rep;
      }
    }
    const alive = alivePlayers(room);
    startClassicReady(room, room.round + 1, alive.length === 2 && room.need === 1 ? 'rps' : 'number');
  } else {
    const alive = alivePlayers(room);
    startClassicReady(room, room.round + 1, alive.length === 2 && room.need === 1 ? 'rps' : 'number');
  }
}

// 그사이 방장이 넘겼거나 새 게임이 열렸으면 그대로 둔다
function advanceRevealIf(room, key) {
  if (rooms.get(room.code) !== room || room.phase !== 'reveal' || `${room.gameNo}:${room.lastRound}` !== key) return;
  advanceReveal(room);
}

// 3D 방은 방장 화면이 결과 장면을 다 보면 다음으로 넘긴다. 방장 화면이 없어도 게임이 멈추지 않게:
//   참가자 폰이 장면을 다 봤다고 알리면(sceneEnd) 방장이 보고 있으면 12초, 아니면 3초 뒤 서버가 넘긴다.
//   아무 화면도 알리지 않으면 장면 길이(넉넉히 — 방장 화면 app.js RACE_MS 보다 조금 길게) 뒤 넘긴다.
const SCENE_END_GRACE = { host: 12000, none: 3000 };
const REVEAL_MAX_MS = { number: 90000, race: 105000, rps: 15000, rock: 140000, marble: 140000, mugung: 26000, worm: 22000 };
function armRevealFallback(room) {
  if (room.mode !== '3d' || room.phase !== 'reveal') return;
  const key = `${room.gameNo}:${room.lastRound}`;
  if (room.revealKey === key) return;
  room.revealKey = key;
  const kind = room.last?.kind;
  const ms = REVEAL_MAX_MS[kind === 'number' ? (room.last?.race ? 'race' : 'number') : kind] ?? REVEAL_MAX_MS.number;
  setTimeout(() => advanceRevealIf(room, key), ms);
}

// ── 채팅 · 이름 욕설 거르기 ──────────────────────────────
// 글자 사이에 띄어쓰기·기호·숫자를 넣어도(시 발, 시.발, 시1발) 걸리게, 글자만 이어 붙인 글에서 찾고 원래 글의 그 자리를 *로 가린다.
// 보통 말과 겹치는 낱말(보지 마 · 자지 마 · 시바견 · 시발점 · 미친 듯이)은 넣지 않거나 예외로 둔다.
const BAD_WORDS = [
  '씨발', '시발', '씨바', '씨빨', '씨팔', '시팔', '쓰발', '쓰바', '씌발', '씹새', '씹년', '씹할', '씹창', '씹팔', '십새', '십쌔', '십색',
  '개새', '개색', '개쌔', '개쉐', '개섀', '새끼', '쌔끼', '새퀴', '섀끼',
  '병신', '븅신', '빙신', '병쉰', '등신', '좆', '존나', '졸라', '존니', '지랄', '염병', '엠창', '느금', '니미', '니애미', '니에미', '느그애미',
  '애미뒤', '애비뒤', '미친놈', '미친년', '미친새', '미친색', '썅', '쌍년', '쌍놈', '창녀', '걸레년', '닥쳐', '엿먹',
  'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㅈㄴ', 'ㄱㅅㄲ', 'ㅅㄲ', 'ㅁㅊ', 'ㅗ',
  'fuck', 'fuk', 'shit', 'bitch', 'asshole', 'motherfucker', 'cunt', 'dick', 'pussy',
];
const BAD_OK = { 시발: ['시발점', '시발역'], 새끼: ['새끼손가락', '새끼발가락'], 등신: ['등신대'] }; // 그 낱말로 시작하는 보통 말
function cleanText(text) {
  const chars = [...String(text ?? '')];
  const at = []; // 글자만 이어 붙인 글의 n 번째 글자가 원래 글 어디에 있었나
  let norm = '';
  chars.forEach((ch, i) => {
    if (/\p{L}/u.test(ch)) {
      at.push(i);
      norm += ch.toLowerCase();
    }
  });
  const hide = new Array(chars.length).fill(false);
  for (const w of BAD_WORDS) {
    let k = norm.indexOf(w);
    while (k >= 0) {
      if (!(BAD_OK[w] ?? []).some((ok) => norm.startsWith(ok, k))) {
        for (let j = at[k]; j <= at[k + w.length - 1]; j++) hide[j] = true;
      }
      k = norm.indexOf(w, k + 1);
    }
  }
  return chars.map((ch, i) => (hide[i] && /\S/.test(ch) ? '*' : ch)).join('');
}

// 채팅 간격: 한 사람당 10초에 한 번(방장 말하기는 빼고) — 폰 화면(app.js CHAT_GAP_MS)과 같은 값. 폰을 고쳐 보내도 서버가 막는다
const CHAT_GAP_MS = 10000;
const CHAT_MAX = 60; // 한 줄 글자 수(app.js CHAT_MAX 와 같게) — 30자는 질문 한 줄도 쓰기 어려웠다(2026-12-09 폰 검토)

// 2026-12-05 사장님 "내 캐릭터 꾸미기": 숫자 외에는 받지 않고, 모르는 칸은 버린다.
const LOOK_RANGES = { hair: 7, style: 4, skin: 3, outfit: 12, glasses: 2, hat: 7, held: 6, boots: 2 };
function validLook(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const look = {};
  for (const [key, max] of Object.entries(LOOK_RANGES)) {
    const v = (key === 'held' || key === 'boots') && input[key] == null ? 0 : input[key];
    if (!Number.isInteger(v) || v < 0 || v >= max) return null;
    look[key] = v;
  }
  return look;
}
function sendLooks(ws, entries) {
  for (let i = 0; i < entries.length; i += 50) sendJson(ws, { t: 'looks', list: entries.slice(i, i + 50) });
}
function lookSnapshot(room, ws) {
  sendLooks(ws, [...room.players.values()].filter((p) => p.look && !p.bot).map((p) => [p.id, p.look]));
}
function queueLook(room, p) {
  (room.lookQueue ??= new Map()).set(p.id, p.look);
  if (room.lookTimer) return;
  room.lookTimer = setTimeout(() => {
    room.lookTimer = null;
    const entries = [...room.lookQueue].filter(([id]) => room.players.has(id));
    room.lookQueue.clear();
    for (const ws of room.clients) if (ws.readyState === 1 && (ws.isScreen || ws.isHost || ws.playerId)) sendLooks(ws, entries);
  }, 150);
}
function updateLook(room, p, input) {
  if (!room.features.looks || !p || p.bot || room.phase !== 'lobby' || Date.now() - (p.lookAt || 0) < 500) return;
  const look = validLook(input);
  if (!look) return;
  p.look = look;
  p.lookAt = Date.now();
  queueLook(room, p);
}

function handleClientMessage(room, ws, msg) {
  if (!msg || typeof msg !== 'object') return;
  if (handleVoteMessage(room, ws, msg)) return;
  if (room.phase === 'lobby' && !room.features.games && ['game', 'start', 'bots', 'botsOut', 'gift', 'startAt'].includes(msg.t)) {
    if (ws.isHost) sendJson(ws, { t: 'err', code: 'gamesoff', msg: '지금은 게임을 꺼 두었어요 — 관리자 ⚙ 기능에서 켜요' });
    return;
  }
  switch (msg.t) {
    case 'banner': {
      // 관리자만: set = 새 현수막(검사에 걸리면 거절) · set: null = 기본 모양으로
      if (!ws.isHost || !('set' in msg)) return;
      const next = msg.set === null ? null : cleanBanner(msg.set);
      if (msg.set !== null && !next) return sendJson(ws, { t: 'err', code: 'banner', msg: '현수막에 쓸 수 없는 값이 있어요. 글과 색을 다시 확인해 주세요' });
      if (JSON.stringify(next) === JSON.stringify(room.banner)) return;
      room.banner = next;
      saveBanner(room.code, next);
      for (const c of room.clients) sendJson(c, { t: 'banner', banner: next });
      break;
    }
    case 'view': {
      if (!ws.isHost || !msg.set || typeof msg.set !== 'object' || Array.isArray(msg.set)) return;
      const qr = msg.set.qr;
      if (VIEW_QR.has(qr) && qr !== room.view.qr) {
        room.view.qr = qr; saveView(room.code, room.view); broadcastState(room);
      }
      break;
    }
    case 'features': {
      if (!ws.isHost || !msg.set || typeof msg.set !== 'object' || Array.isArray(msg.set)) return;
      let changed = false;
      for (const [key, value] of Object.entries(msg.set)) {
        if (!Object.hasOwn(FEATURE_DEFAULTS, key) || typeof value !== 'boolean' || room.features[key] === value) continue;
        room.features[key] = value; changed = true;
        if (key === 'plaza' && !value) clearPlaza(room);
      }
      if (changed) { saveFeatures(room.features); broadcastState(room); }
      break;
    }
    case 'step': {
      if (!ws.isHost || !Number.isInteger(msg.idx) || msg.idx < 0 || msg.idx >= room.program.steps.length) return;
      if (room.program.idx !== msg.idx) {
        room.program.idx = msg.idx;
        broadcastState(room);
      }
      break;
    }
    case 'hello': {
      ws.isScreen = !!msg.screen;
      ws.isBig = !!msg.big;
      ws.hidden = !!msg.hidden;
      if (validVid(msg.vid)) {
        ws.vid = msg.vid;
        sendMyVote(room, ws);
      }
      if (msg.host && msg.host === room.hostToken) {
        ws.isHost = true;
      } else if (!HOST_PASSWORD && ws.isBig && ![...room.clients].some((c) => c.isHost)) {
        // 비밀번호를 정하지 않았을 때만: /host/:code 로 직접 들어온 첫 브라우저에게 방장 권한 부여 (편의성)
        ws.isHost = true;
      }
      if (msg.token && room.tokens.has(msg.token)) {
        const pid = room.tokens.get(msg.token);
        if (room.players.has(pid)) ws.playerId = pid;
      }
      sendJson(ws, buildMeMsg(room, ws));
      if (room.banner) sendJson(ws, { t: 'banner', banner: room.banner }); // 행사 이름이 첫 화면부터 맞게 state 보다 먼저
      if (ws.isScreen || ws.isHost) {
        sendJson(ws, {
          t: 'cast',
          gameNo: room.gameNo,
          phase: room.phase,
          round: room.phase === 'reveal' ? room.lastRound : room.round,
          list: buildCastList(room),
        });
      }
      if (room.chat.length) {
        sendJson(ws, { t: 'chat', full: true, list: room.chat.slice(-20) });
      }
      if (ws.isHost) sendQuestions(room, ws);
      sendStateTo(room, ws);
      lookSnapshot(room, ws);
      plazaSnapshot(room, ws);
      break;
    }

    case 'hostLogin': {
      // 방장 화면에서 비밀번호를 넣었다: 맞으면 방장이 되고, 이 방의 방장 열쇠를 받아 새로 고쳐도 다시 묻지 않는다
      if (!HOST_PASSWORD) return;
      const wait = pwLocked(ws.ip);
      if (wait) {
        return sendJson(ws, { t: 'err', code: 'pwlock', msg: `비밀번호를 너무 많이 틀렸어요. ${Math.ceil(wait / 60000)}분 뒤 다시 해 주세요` });
      }
      if (!checkHostPassword(msg.pw)) {
        pwFail(ws.ip);
        return sendJson(ws, { t: 'err', code: 'badpw', msg: '비밀번호가 맞지 않아요' });
      }
      pwFails.delete(ws.ip);
      ws.isHost = true;
      sendJson(ws, { t: 'hostok', token: room.hostToken });
      sendJson(ws, buildMeMsg(room, ws));
      sendQuestions(room, ws);
      if (!ws.isScreen) ws.isScreen = true;
      sendJson(ws, { t: 'cast', gameNo: room.gameNo, phase: room.phase, round: room.phase === 'reveal' ? room.lastRound : room.round, list: buildCastList(room) });
      sendStateTo(room, ws);
      lookSnapshot(room, ws);
      plazaSnapshot(room, ws);
      break;
    }

    case 'join': {
      if (room.phase !== 'lobby') {
        return sendJson(ws, { t: 'err', code: 'started', msg: '이미 시작된 게임이에요' });
      }
      let name = String(msg.name ?? '').trim().slice(0, 12);
      // (2026-12-08 사장님 "QR만 찍은 사람도 강당 안에서 — 추천대로") 손님 자동 입장: 이름 없이 들어온 폰은 '손님 N'으로 바로 강당에 선다.
      // 폰에 남아 있던 예전 이름이 쓸 수 있으면 그 이름으로. 이름은 들어온 뒤 같은 join 으로 바꾼다.
      let autoName = false;
      if (msg.guest === true && !ws.playerId) {
        const taken = (n) => [...room.players.values()].some((q) => q.name.toLowerCase() === n.toLowerCase());
        if (!name || cleanText(name) !== name || taken(name)) {
          do { room.guestSeq = (room.guestSeq || 0) + 1; name = `손님 ${room.guestSeq}`; } while (taken(name));
          autoName = true;
        }
      }
      if (!name) {
        return sendJson(ws, { t: 'err', code: 'empty', msg: '닉네임을 적어 주세요' });
      }
      if (cleanText(name) !== name) {
        return sendJson(ws, { t: 'err', code: 'badname', msg: '쓸 수 없는 말이 들어 있어요. 다른 닉네임을 적어 주세요' });
      }
      for (const p of room.players.values()) {
        if (p.id !== ws.playerId && p.name.toLowerCase() === name.toLowerCase()) {
          return sendJson(ws, { t: 'err', code: 'dupname', msg: '이미 같은 닉네임이 있어요. 다르게 적어 주세요' });
        }
      }
      let p = ws.playerId ? room.players.get(ws.playerId) : null;
      if (!p) {
        const id = room.nextPlayerId++;
        const token = randomToken();
        p = { id, name, token, bot: false, alive: true, won: 0, guest: autoName };
        room.players.set(id, p);
        room.tokens.set(token, id);
        ws.playerId = id;
        room.recent.push([id, name, Date.now()]);
        if (room.recent.length > 30) room.recent.shift();
        castAddSoon(room, [id, name]);
      } else if (p.name !== name) {
        // 이름 바꾸기(손님 → 내 이름): 방금 들어온 사람 줄과 큰 화면 이름표도 따라 바뀐다
        p.name = name;
        p.guest = false;
        const row = room.recent.find(([rid]) => rid === p.id);
        if (row) row[1] = name;
        castAddSoon(room, [p.id, name]);
      } else p.guest = false;
      if (msg.look !== undefined) updateLook(room, p, msg.look);
      sendJson(ws, buildMeMsg(room, ws));
      broadcastStateSoon(room);
      break;
    }

    case 'look': {
      if (!ws.playerId) return;
      updateLook(room, room.players.get(ws.playerId), msg.look);
      break;
    }

    case 'leave': {
      // '나가기' 단추: 바로 뺀다
      if (room.phase !== 'lobby' || !ws.playerId) return;
      removeLobbyPlayer(room, ws.playerId);
      break;
    }

    case 'bye': {
      // 창을 닫거나 새로 고칠 때 폰이 보낸다: 새로 고침이면 곧 같은 열쇠로 다시 붙으니 5초 기다렸다가,
      // 그때까지 아무 화면도 그 참가자로 붙어 있지 않을 때만 뺀다(전에는 바로 빼서 새로 고치면 쫓겨났다)
      if (room.phase !== 'lobby' || !ws.playerId) return;
      const id = ws.playerId;
      const gameNo = room.gameNo;
      setTimeout(() => {
        if (rooms.get(room.code) !== room || room.phase !== 'lobby' || room.gameNo !== gameNo) return;
        const back = [...room.clients].some((c) => c.readyState === 1 && c.playerId === id);
        if (!back) removeLobbyPlayer(room, id);
      }, 5000);
      break;
    }

    case 'kick': {
      if (!ws.isHost || room.phase !== 'lobby') return;
      const id = Number(msg.id);
      const p = room.players.get(id);
      if (!p) return;
      room.players.delete(id);
      if (p.token) room.tokens.delete(p.token);
      room.recent = room.recent.filter(([rid]) => rid !== id);
      for (const c of room.clients) {
        if (c.playerId === id) {
          c.playerId = 0;
          sendJson(c, { t: 'kicked', gameNo: room.gameNo });
          sendJson(c, buildMeMsg(room, c));
        }
      }
      broadcastCast(room, { t: 'cast', gameNo: room.gameNo, phase: 'lobby', round: 0, del: [id] });
      broadcastState(room);
      break;
    }

    case 'bots': {
      if (!ws.isHost || room.phase !== 'lobby') return;
      const n = clampNum(msg.n, 1, 500);
      const added = [];
      let botIdx = botCount(room) + 1;
      for (let i = 0; i < n && room.players.size < room.max; i++) {
        const id = room.nextPlayerId++;
        while ([...room.players.values()].some((p) => p.name === `봇${botIdx}`)) botIdx++;
        const name = `봇${botIdx++}`;
        room.players.set(id, { id, name, bot: true, alive: true, won: 0 });
        added.push([id, name]);
      }
      if (added.length) {
        // 방금 들어온 사람은 실제 참가자만. 봇은 입장 알림에도 넣지 않는다.
        broadcastCast(room, { t: 'cast', gameNo: room.gameNo, phase: 'lobby', round: 0, add: added });
        broadcastState(room);
      }
      break;
    }

    case 'botsOut': {
      if (!ws.isHost || room.phase !== 'lobby') return;
      const n = clampNum(msg.n, 1, 500);
      const bots = [...room.players.values()].filter((p) => p.bot).reverse().slice(0, n);
      const delIds = bots.map((b) => b.id);
      for (const id of delIds) room.players.delete(id);
      const delSet = new Set(delIds);
      room.recent = room.recent.filter(([id]) => !delSet.has(id));
      if (delIds.length) {
        broadcastCast(room, { t: 'cast', gameNo: room.gameNo, phase: 'lobby', round: 0, del: delIds });
        broadcastState(room);
      }
      break;
    }

    case 'game': {
      if (!ws.isHost || room.phase !== 'lobby') return;
      if (['nunchi', 'rock', 'marble', 'mugung', 'worm'].includes(msg.game)) {
        room.game = msg.game;
        broadcastState(room);
      }
      break;
    }

    case 'gift': {
      if (!ws.isHost) return;
      room.gift = String(msg.text ?? '').trim().slice(0, 40);
      broadcastState(room);
      break;
    }

    case 'speed': {
      if (!ws.isHost) return;
      if ([1, 1.5, 2].includes(Number(msg.speed))) {
        room.speed = Number(msg.speed);
        broadcastState(room);
      }
      break;
    }

    case 'startAt': {
      if (!ws.isHost || room.phase !== 'lobby') return;
      const min = Number(msg.min) || 0;
      room.startAt = min > 0 ? Date.now() + Math.round(min * 60000) : 0;
      broadcastState(room);
      break;
    }

    case 'pos': {
      const p = ws.playerId && room.players.get(ws.playerId);
      if (room.phase !== 'lobby' || !room.features.plaza || !p || p.bot || ![msg.u, msg.v, msg.r].every(Number.isFinite)) return;
      const now = Date.now();
      if (now - (p.plazaPosAt || 0) < 120) return; // 최대 초당 8회
      const u = Math.max(0, Math.min(1, msg.u));
      const v = Math.max(0, Math.min(1, msg.v));
      // 첫 자리는 그대로 받는다(폰마다 캐릭터가 마당 아무 데나 서 있다가 움직이기 시작한다) — 그 뒤로는 속도 제한
      const old = p.plaza ?? { u, v, at: now };
      const max = PLAZA_SPEED * Math.min(1, (now - old.at) / 1000);
      const dist = Math.hypot(u - old.u, v - old.v);
      const f = dist > max ? max / dist : 1;
      const next = { u: old.u + (u - old.u) * f, v: old.v + (v - old.v) * f,
        r: ((msg.r % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), at: now };
      if (msg.s === 1) next.s = 1; // 객석에 앉았다(다섯째 값 1) — 늦게 붙은 화면에도 앉은 모습으로 보이게 자리와 함께 기억한다
      p.plaza = next; p.plazaPosAt = now;
      plazaQueue(room, p.id, next.s ? [p.id, next.u, next.v, next.r, 1] : [p.id, next.u, next.v, next.r]);
      break;
    }

    case 'emo': {
      const p = ws.playerId && room.players.get(ws.playerId);
      if (room.phase !== 'lobby' || !room.features.plaza || !p || p.bot || !['wave', 'dance', 'jump', 'heart', 'clap'].includes(msg.k)) return;
      const now = Date.now();
      if (now - (p.plazaEmoAt || 0) < 1000) return;
      p.plazaEmoAt = now;
      plazaQueue(room, p.id, null, [p.id, msg.k]);
      break;
    }

    case 'chat': {
      // 방장 화면의 '말하기'(host: true)는 '방장' 이름으로(id -1 — 참가자 id 와 겹치지 않는다) · 그 밖에는 참가한 사람만
      const asHost = !!msg.host && ws.isHost;
      const p = ws.playerId ? room.players.get(ws.playerId) : null;
      if (!asHost && !p) return;
      const raw = String(msg.text ?? '').trim().slice(0, CHAT_MAX);
      if (!raw) return;
      if (!asHost) {
        const now = Date.now();
        const wait = (p.chatAt ?? 0) + CHAT_GAP_MS - now;
        if (wait > 0) return sendJson(ws, { t: 'err', code: 'chatslow', msg: `${Math.ceil(wait / 1000)}초 뒤에 다시 보낼 수 있어요` });
        p.chatAt = now;
      }
      const text = cleanText(raw);
      const entry = asHost ? [-1, '관리자', text] : [p.id, p.name, text];
      room.chat.push(entry);
      if (room.chat.length > 60) room.chat.shift();
      sendJson(ws, { t: 'chatok', text });
      const str = JSON.stringify({ t: 'chat', list: [entry] });
      for (const c of room.clients) {
        if (c.readyState === 1) c.send(str);
      }
      break;
    }

    case 'ask': {
      // 질문하기: 참가한 사람만 · 댓글과 같은 간격(10초에 한 번) · 댓글 흐름에 '질문' 표시(넷째 값 'q')로도 뜬다
      const p = ws.playerId ? room.players.get(ws.playerId) : null;
      if (!p || !room.features.questions) return;
      const raw = String(msg.text ?? '').trim().slice(0, QUESTION_MAX);
      if (!raw) return;
      const now = Date.now();
      const wait = (p.chatAt ?? 0) + CHAT_GAP_MS - now;
      if (wait > 0) return sendJson(ws, { t: 'err', code: 'chatslow', msg: `${Math.ceil(wait / 1000)}초 뒤에 다시 보낼 수 있어요` });
      p.chatAt = now;
      const text = cleanText(raw);
      room.questions.push({ n: (room.questions.at(-1)?.n ?? 0) + 1, name: p.name, text, at: now, done: false });
      if (room.questions.length > QUESTION_KEEP) room.questions.shift();
      saveQuestions(room);
      const entry = [p.id, p.name, text, 'q'];
      room.chat.push(entry);
      if (room.chat.length > 60) room.chat.shift();
      sendJson(ws, { t: 'chatok', text, q: true });
      const str = JSON.stringify({ t: 'chat', list: [entry] });
      for (const c of room.clients) if (c.readyState === 1) c.send(str);
      sendQuestions(room);
      break;
    }

    case 'questions': {
      // 관리자만: 답한 질문 표시(done) · 모두 지우기(clear)
      if (!ws.isHost) return;
      if (msg.clear === true) room.questions = [];
      else {
        const q = room.questions.find((x) => x.n === msg.n);
        if (!q || typeof msg.done !== 'boolean' || q.done === msg.done) return;
        q.done = msg.done;
      }
      saveQuestions(room);
      sendQuestions(room);
      break;
    }

    case 'start': {
      if (!ws.isHost || room.phase !== 'lobby') return;
      if (room.players.size < 2) {
        return sendJson(ws, { t: 'err', code: 'few', msg: '2명 이상 모여야 시작할 수 있어요' });
      }
      room.startedWith = room.players.size;
      clearPlaza(room);
      room.want = clampNum(msg.winners ?? 1, 1, room.players.size - 1);
      room.need = room.want;
      room.winners = [];
      room.yields = [];
      room.startAt = 0;
      if ([1, 1.5, 2].includes(Number(msg.speed))) room.speed = Number(msg.speed);
      // 게임이 시작되면 열려 있던 투표는 마감한다(폰이 투표 화면에 묶여 게임을 못 하지 않게)
      if (room.vote.status === 'open' || room.vote.status === 'shown') {
        room.vote.status = 'closed';
        saveVote(room);
      }

      for (const p of room.players.values()) {
        p.alive = true;
        p.won = 0;
        p.elimRound = 0;
        p.elimReason = null;
        p.pick = null;
        p.pickRound = 0;
        p.picks = null;
        p.auto = false;
        p.raceRank = null;
      }

      if (room.mode === '2d') {
        startClassicReady(room, 1, 'number');
      } else if (room.game === 'rock') {
        startRockGame(room);
      } else if (room.game === 'marble') {
        startMarbleGame(room, msg.ranks);
      } else if (room.game === 'mugung') {
        startMugungGame(room);
      } else if (room.game === 'worm') {
        startWormGame(room);
      } else {
        startNunchi3dPick3(room);
      }
      break;
    }

    case 'picks': {
      if (room.phase !== 'pick3' || !ws.playerId) return;
      const p = room.players.get(ws.playerId);
      if (!p || !p.alive) return;
      const arr = Array.isArray(msg.n) ? msg.n : [];
      if (arr.length !== (room.ranges?.length ?? 3)) return;
      p.picks = arr.map((v, i) => clampNum(v, 1, room.ranges[i]));
      p.pickAt = Date.now();
      room.subs.add(p.id);
      sendJson(ws, buildMeMsg(room, ws));
      checkAllPicked3(room);
      break;
    }

    case 'pick': {
      if (room.phase !== 'round' || !ws.playerId) return;
      const p = room.players.get(ws.playerId);
      if (!p || !p.alive || p.won || p.pickRound === room.round) return;
      const n = clampNum(msg.n, 1, room.range);
      p.pick = n;
      p.pickRound = room.round;
      p.pickAt = Date.now();
      room.subs.add(p.id);
      sendJson(ws, buildMeMsg(room, ws));
      checkClassicAllPicked(room);
      break;
    }

    case 'sing': {
      if (!ws.isHost || room.phase !== 'mugung' || !room.mg) return;
      const mg = room.mg;
      const now = Date.now();
      const on = msg.on ? 1 : 0;
      if (mg.wait) {
        if (on === 1 && now >= mg.earliest) {
          startMugungCycle(room, now, true);
        } else {
          // 노래를 시작할 수 있는 때(earliest) 전에 눌렀다: 버리지 않고 기억했다가 그때 바로 시작한다
          // (폰은 한 번 보낸 '누름'을 다시 보내지 않아서, 버리면 2.5초 뒤 자동 노래가 대신 나왔다)
          mg.hostHold = on === 1;
        }
      } else if (mg.segs && mg.turn == null) {
        const last = mg.segs[mg.segs.length - 1];
        if (last[1] !== on) {
          mg.segs.push([Math.max(0, now - mg.g0), on]);
          broadcastState(room);
        }
      }
      break;
    }

    case 'run': {
      if (room.phase !== 'mugung' || !room.mg || !ws.playerId) return;
      const p = room.players.get(ws.playerId);
      if (!p || !p.alive || p.won) return;
      const on = !!msg.on;
      if (p.mgRun === on) return;
      p.mgRun = on;
      const now = Date.now();
      sendMgEvents(room, [[p.id, on ? 1 : 0, now - (room.mgT0 || now), Math.round(p.mgCm || 0), 0]]);
      break;
    }

    case 'dig': {
      if (room.phase !== 'worm' || !ws.playerId || !room.worm || room.winners.length >= room.want) return;
      const p = room.players.get(ws.playerId);
      if (!p || p.bot || !p.alive || p.won || !Number.isSafeInteger(msg.n) || msg.n < 1) return;
      const now = Date.now();
      if (now >= room.worm.end) return;
      // 토큰 바구니: 한 번에 13번까지, 이후 초당 13번만 인정. 큰 묶음도 공짜 깊이를 만들 수 없다.
      p.wormCredit = Math.min(WORM.RATE, p.wormCredit + Math.max(0, now - p.wormAt) * WORM.RATE / 1000);
      p.wormAt = now;
      const accepted = Math.min(msg.n, Math.floor(p.wormCredit), WORM.GOAL - p.wormDepth);
      if (!accepted) return;
      p.wormCredit -= accepted;
      p.wormDepth += accepted;
      if (p.wormDepth >= WORM.GOAL) wormArrive(room, p);
      break;
    }

    case 'next': {
      if (!ws.isHost || room.phase !== 'reveal') return;
      // 같은 결과 화면에서 '다음'이 두 번 오면(방장 단추 + 자동 넘김 · 방장 화면 두 개) 3D 눈치게임은 결과→결과로 넘어가서
      // 한 단계를 건너뛴다 — 지금 보이는 결과(판 번호)에 대한 '다음'만 받는다
      if (msg.round != null && Number(msg.round) !== room.lastRound) return;
      advanceReveal(room);
      break;
    }

    case 'sceneEnd': {
      // 3D 를 그리는 참가자 폰이 결과 장면을 다 봤다 — 방장 화면이 다음으로 넘기지 못할 때(탭을 내려 둠 · 꺼짐 · 3D 없음)를 대비해
      // 조금 기다렸다가 서버가 넘긴다. 방장 화면이 보고 있으면 방장 몫이니 넉넉히 기다린다.
      if (!ws.playerId || room.mode !== '3d' || room.phase !== 'reveal') return;
      if (msg.round != null && Number(msg.round) !== room.lastRound) return;
      const key = `${room.gameNo}:${room.lastRound}`;
      if (room.sceneEndKey === key) return;
      room.sceneEndKey = key;
      const hostWatching = [...room.clients].some((c) => c.isHost && c.readyState === 1 && !c.hidden);
      setTimeout(() => advanceRevealIf(room, key), hostWatching ? SCENE_END_GRACE.host : SCENE_END_GRACE.none);
      break;
    }

    case 'vis': {
      // 방장 화면이 탭을 내렸다/다시 열었다(내려 두면 3D 장면이 멈춰 다음으로 못 넘긴다)
      ws.hidden = !!msg.hidden;
      break;
    }

    case 'reset': {
      if (!ws.isHost) return;
      clearRoomTimers(room);
      clearPlaza(room);
      room.gameNo++;
      room.phase = 'lobby';
      room.round = 0;
      room.lastRound = 0;
      room.last = null;
      room.winners = [];
      room.yields = [];
      room.subs = new Set();
      room.recent = [];
      room.mg = null;
      room.worm = null;
      // 지금 접속해 있는 참가자와 봇은 그대로 다음 게임 대기실에 넣는다(온라인으로 여러 판 할 때 매번 다시 참가하지 않게).
      // 화면을 닫고 나간 사람만 빠진다. 빠지고 싶으면 대기실의 '나가기'.
      const online = new Set([...room.clients].filter((c) => c.readyState === 1 && c.playerId).map((c) => c.playerId));
      const keep = [...room.players.values()].filter((p) => p.bot || online.has(p.id));
      room.players.clear();
      room.tokens.clear();
      for (const old of keep) {
        const p = { id: old.id, name: old.name, bot: !!old.bot, alive: true, won: 0, look: old.look, lookAt: old.lookAt };
        if (old.token) {
          p.token = old.token;
          room.tokens.set(old.token, old.id);
        }
        room.players.set(p.id, p);
      }
      room.recent = room.recent.filter(([id]) => room.players.has(id)).slice(-30);
      for (const c of room.clients) if (c.playerId && !room.players.has(c.playerId)) c.playerId = 0;
      broadcastCast(room);
      broadcastMe(room);
      broadcastState(room, true);
      break;
    }

    case 'close': {
      if (!ws.isHost) return;
      clearRoomTimers(room);
      for (const c of room.clients) {
        sendJson(c, { t: 'closed' });
        c.close(4010, 'closed');
      }
      rooms.delete(room.code);
      break;
    }
  }
}

// ── HTTP & WebSocket 서버 ─────────────────────────────────
const server = http.createServer((req, res) => {
  // 모든 응답(정적 파일·API·오류)에 색인 차단을 붙인다.
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  // 잘못된 주소(깨진 %글자 · 이상한 Host)가 와도 서버가 꺼지지 않게
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (req.method === 'GET' && pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('User-agent: *\nDisallow: /\n');
    return;
  }

  if (req.method === 'POST' && pathname === '/api/rooms') {
    // 비밀번호를 정했으면 방 만들기에도 필요하다(첫 화면의 '방장 키' 칸 — x-host-key)
    if (HOST_PASSWORD) {
      const ip = clientIp(req);
      const wait = pwLocked(ip);
      const ok = !wait && checkHostPassword(req.headers['x-host-key']);
      if (!ok) {
        if (!wait) pwFail(ip);
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: wait ? 'locked' : 'badkey' }));
        return;
      }
      pwFails.delete(ip);
    }
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      let mode = '3d';
      try {
        const parsed = JSON.parse(body || '{}');
        if (parsed.mode === '2d') mode = '2d';
      } catch {}
      let code = '6787';
      // 누가 접속해 있는 방(투표 중인 방 포함)은 덮어쓰지 않는다 — 덮으면 그 화면들이 주인 없는 방에 남는다
      const busy = (c) => rooms.has(c) && (rooms.get(c).players.size > 0 || rooms.get(c).clients.size > 0);
      if (busy(code)) {
        do {
          code = String(1000 + Math.floor(Math.random() * 9000));
        } while (rooms.has(code));
      }
      const room = createRoomState(code, mode);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ code: room.code, hostToken: room.hostToken }));
    });
    return;
  }

  // (2026-12-05 사장님 "검토 추천대로") 첫 화면은 공개 기능 스위치만 읽는다.
  if (req.method === 'GET' && pathname === '/api/features') {
    const features = rooms.get('6787')?.features ?? loadFeatures();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(features));
    return;
  }

  // 큰 화면이 QR·참가 주소에 쓸 주소: 정해 둔 주소 > (localhost 로 열었으면) 같은 와이파이의 이 컴퓨터 주소 > 그대로
  if (pathname === '/api/joinhost') {
    let host = PUBLIC_HOST || null;
    if (!host && isLoopback(clientIp(req))) {
      const lan = lanAddresses()[0];
      if (lan) host = `${lan.ip}:${PORT}`;
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ host }));
    return;
  }

  // SPA 라우트: /, /1234, /host/1234
  if (pathname === '/' || /^\/(\d{4})\/?$/.test(pathname) || /^\/host\/(\d{4})\/?$/.test(pathname)) {
    const codeMatch = pathname.match(/(\d{4})/);
    if (codeMatch && !rooms.has(codeMatch[1])) {
      createRoomState(codeMatch[1], '3d');
    }
    const indexFile = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexFile).on('error', () => res.end()).pipe(res);
    return;
  }

  // 정적 파일 서빙
  const safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  // (2026-12-09 폰 검토) 예전에는 표식(ETag)이 없어 폰이 새로 고칠 때마다 2.4MB 를 전부 다시 받았다.
  // 파일마다 크기+고친 때로 표식을 붙이고, 폰이 가진 것과 같으면 내용 없이 304 로 답한다. 화면 코드는 매번 물어보게(no-cache — 배포가 바로 보인다),
  // 글꼴·라이브러리(/fonts · /vendor)는 하루 동안 묻지도 않고 쓴다(행사 날 하루는 다시 받지 않는다).
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const tag = `${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}`;
  const headers = {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': /^\/(fonts|vendor)\//.test(pathname) ? 'public, max-age=86400' : 'no-cache',
    ETag: `W/"${tag}"`,
  };
  // 앞단(Caddy 압축)이 표식 끝에 -gzip 같은 꼬리를 붙여 돌려줘도 같은 것으로 본다
  const have = String(req.headers['if-none-match'] ?? '').split(',').map((t) => t.trim().replace(/^W\//, '').replace(/^"|"$/g, '').replace(/-(gzip|zstd|br)$/, ''));
  if (have.includes(tag)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }
  res.writeHead(200, headers);
  fs.createReadStream(filePath).on('error', () => res.end()).pipe(res);
});

const wss = new WebSocketServer({ noServer: true });

// 끊긴 연결 정리: 30초마다 모든 연결에 확인 신호(ping)를 보내고, 다음 확인 때까지 대답(pong)이 없으면 끊는다.
// 와이파이가 끊기거나 폰이 잠든 연결이 '접속 n명'에 계속 남지 않게 한다(브라우저는 ping 에 저절로 대답한다)
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {}
  }
}, 30000);
heartbeat.unref?.();

server.on('upgrade', (req, socket, head) => {
  let m = null;
  try {
    m = new URL(req.url, 'http://localhost').pathname.match(/^\/ws\/(\d{4})$/);
  } catch {}
  if (!m) {
    socket.destroy();
    return;
  }
  const code = m[1];
  let room = rooms.get(code);
  if (!room) {
    room = createRoomState(code, '3d');
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.ip = clientIp(req);
    ws.isAlive = true;
    ws.on('pong', () => (ws.isAlive = true));
    room.clients.add(ws);
    ws.on('message', (data) => {
      const text = data.toString();
      if (text === 'ping') {
        ws.send('pong');
        return;
      }
      let msg;
      try {
        msg = JSON.parse(text);
      } catch {
        return;
      }
      // 메시지 하나를 처리하다 오류가 나도 서버 전체가 꺼지지 않게(그 메시지만 버린다)
      try {
        handleClientMessage(room, ws, msg);
      } catch (e) {
        console.error('메시지 처리 중 오류', msg?.t, e);
      }
    });
    ws.on('error', (e) => console.error('연결 오류', e.message));
    ws.on('close', () => {
      room.clients.delete(ws);
      awaySoon(room, ws.playerId);
      broadcastStateSoon(room);
    });
  });
});

// 마지막 안전망: 타이머 안에서 예상 못 한 오류가 나도 행사 중에 서버가 통째로 꺼지지 않게 기록만 남긴다
process.on('uncaughtException', (e) => console.error('예상 못 한 오류(서버는 계속 돌아요)', e));

// 서버를 두 번 켰을 때(포트가 이미 쓰이는 중): 알아보기 쉽게 알려 주고 끝낸다
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n[!] ${PORT}번 포트를 이미 쓰고 있어요 — 게임 서버가 벌써 켜져 있을 수 있어요.`);
    console.error(`    열려 있는 서버 창을 쓰거나, 그 창을 닫은 뒤 다시 켜 주세요. (관리자 화면: http://localhost:${PORT}/host/6787)\n`);
    process.exit(1);
  }
  console.error('서버를 켜지 못했어요', e);
  process.exit(1);
});

server.listen(PORT, process.env.HOST || undefined, () => {
  console.log(`====================================================`);
  console.log(`🎮 ${[BRAND.ORG, BRAND.TITLE].filter(Boolean).join(' ')} 게임 서버가 실행되었습니다!`);
  console.log(`- 첫 화면 (방 만들기) : http://localhost:${PORT}/`);
  console.log(`- 관리자(방송) 큰 화면  : http://localhost:${PORT}/host/6787`);
  console.log(`- 참가자(폰) 화면     : http://localhost:${PORT}/6787`);
  const lan = lanAddresses().filter((a) => a.rank < 9);
  if (PUBLIC_HOST) console.log(`- 폰 참가 주소(QR)    : http://${PUBLIC_HOST}/6787  (config.json publicHost)`);
  else if (lan.length) {
    console.log(`- 폰 참가 주소(QR)    : http://${lan[0].ip}:${PORT}/6787  ← 폰은 이 컴퓨터와 같은 와이파이에 있어야 해요`);
    for (const a of lan.slice(1)) console.log(`  (다른 주소          : http://${a.ip}:${PORT}/6787 · ${a.name})`);
  } else console.log('- 폰 참가 주소(QR)    : 와이파이·랜에 연결되어 있지 않아요 — 폰이 들어올 수 없어요');
  console.log(HOST_PASSWORD ? '- 관리자 비밀번호      : 켜짐 (config.json)' : '- 관리자 비밀번호      : 꺼짐 — config.json 의 hostPassword 에 넣으면 켜져요');
  console.log(`====================================================`);
});
