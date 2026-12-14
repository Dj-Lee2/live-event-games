// 대기실 광장: 동기화·속도 제한·동작·초기화·큰 인원 방송을 실제 WebSocket으로 확인한다.
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.PLAZA_BASE || 'ws://127.0.0.1:18820';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clients = [];
async function client(big = false) {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws/6787`);
  await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
  const c = { ws, messages: [], state: null, me: null, send(o) { ws.send(JSON.stringify(o)); } };
  ws.on('message', (raw) => { const m = JSON.parse(raw); m._recv = Date.now(); c.messages.push(m); if (m.t === 'state') c.state = m; if (m.t === 'me') c.me = m; });
  c.send({ t: 'hello', big, screen: true }); clients.push(c); return c;
}
async function until(fn, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(30); } throw Error('광장 알림 대기 시간 초과'); }
const updates = (c, id) => c.messages.filter((m) => m.t === 'plaza').flatMap((m) => m.list || []).filter((e) => e[0] === id);
try {
  const host = await client(true); await until(() => host.me?.host);
  host.send({ t: 'features', set: { games: true } }); await until(() => host.state?.features?.games);
  const a = await client(), b = await client();
  a.send({ t: 'join', name: '광장하나' }); b.send({ t: 'join', name: '광장둘' });
  await until(() => a.me?.id && b.me?.id);
  a.send({ t: 'pos', u: 0.5, v: 0.5, r: 0 });
  await until(() => updates(host, a.me.id).length && updates(b, a.me.id).length);
  const first = updates(host, a.me.id).at(-1);
  assert.equal(first[1], 0.5);
  a.send({ t: 'chat', text: '광장 인사' });
  await until(() => host.messages.some((m) => m.t === 'chat' && m.list?.some((e) => e[0] === a.me.id && e[2] === '광장 인사')));
  await until(() => b.messages.some((m) => m.t === 'chat' && m.list?.some((e) => e[0] === a.me.id)));
  // 댓글은 60자까지(더 길면 잘라서) · 10초에 한 번
  b.send({ t: 'chat', text: '가'.repeat(80) });
  await until(() => host.messages.some((m) => m.t === 'chat' && m.list?.some((e) => e[0] === b.me.id)));
  assert.equal(host.messages.find((m) => m.t === 'chat' && m.list?.some((e) => e[0] === b.me.id)).list.find((e) => e[0] === b.me.id)[2].length, 60);
  b.send({ t: 'chat', text: '바로 또' });
  await until(() => b.messages.some((m) => m.t === 'err' && m.code === 'chatslow'));
  const late = await client();
  await until(() => updates(late, a.me.id).length);
  a.send({ t: 'pos', u: 1, v: 1, r: 1 });
  await sleep(250);
  const jump = updates(host, a.me.id).at(-1);
  assert.ok(jump[1] < 0.8 && jump[2] < 0.8, `순간 이동 제한: ${jump}`);
  a.send({ t: 'emo', k: 'dance' }); a.send({ t: 'emo', k: 'dance' }); a.send({ t: 'emo', k: 'bad' });
  await until(() => host.messages.some((m) => m.t === 'plaza' && m.emo?.some((e) => e[0] === a.me.id)));
  assert.equal(host.messages.filter((m) => m.t === 'plaza').flatMap((m) => m.emo || []).filter((e) => e[0] === a.me.id).length, 1);
  await until(() => b.messages.some((m) => m.t === 'plaza' && m.emo?.some((e) => e[0] === a.me.id)));
  // 객석에 앉았다(s: 1)는 자리와 함께 전해지고, 늦게 붙은 화면도 받는다 · 일어나면(다음 자리에 s 없음) 사라진다
  await sleep(200); a.send({ t: 'pos', u: 0.5, v: 0.5, r: 0, s: 1 });
  await until(() => updates(host, a.me.id).some((e) => e[4] === 1) && updates(b, a.me.id).some((e) => e[4] === 1));
  const lateSit = await client();
  await until(() => updates(lateSit, a.me.id).some((e) => e[4] === 1));
  await sleep(200); a.send({ t: 'pos', u: 0.5, v: 0.52, r: 0 });
  await until(() => updates(host, a.me.id).at(-1).length === 4);
  // 박수(발표가 끝날 때 다 같이)
  await sleep(1100); a.send({ t: 'emo', k: 'clap' });
  await until(() => b.messages.some((m) => m.t === 'plaza' && m.emo?.some((e) => e[0] === a.me.id && e[1] === 'clap')));
  const firstJump = await client(); firstJump.send({ t: 'join', name: '첫위치검사' }); await until(() => firstJump.me?.id);
  // 첫 자리는 폰에 서 있던 자리 그대로 받고, 그다음부터 속도 제한
  firstJump.send({ t: 'pos', u: 1, v: 1, r: 0 });
  const startAt = await until(() => updates(host, firstJump.me.id).at(-1));
  assert.ok(startAt[1] === 1 && startAt[2] === 1, `첫 자리 그대로: ${startAt}`);
  await sleep(200);
  firstJump.send({ t: 'pos', u: 0, v: 0, r: 0 });
  await sleep(300);
  const limited = updates(host, firstJump.me.id).at(-1);
  assert.ok(limited[1] > 0.8 && limited[2] > 0.8, `두 번째부터 순간 이동 제한: ${limited}`);
  const before = updates(host, a.me.id).length;
  for (let i = 0; i < 100; i++) a.send({ t: 'pos', u: i % 2, v: i % 2, r: i });
  await sleep(500);
  assert.ok(updates(host, a.me.id).length - before <= 4, '입력 연타 제한');
  // 300 봇 + 300 가짜 폰 조종자: 봇은 배경에 남고 실제 이동은 각 연결에서 보낸다.
  host.send({ t: 'bots', n: 300 }); await until(() => host.state?.bots >= 300);
  const movers = await Promise.all(Array.from({ length: 300 }, async (_, i) => { const c = await client(); c.send({ t: 'join', name: `움직임${i}` }); await until(() => c.me?.id); return c; }));
  const crowdAt = Date.now();
  for (const c of movers) c.send({ t: 'pos', u: 0.5, v: 0.5, r: 0 });
  await sleep(1000);
  const phoneHz = b.messages.filter((m) => m.t === 'plaza' && m._recv >= crowdAt && m._recv < crowdAt + 1000).length;
  assert.ok(phoneHz <= 4, `폰 초당 방송 ${phoneHz}회`);
  const phoneBatches = b.messages.filter((m) => m.t === 'plaza');
  assert.ok(phoneBatches.every((m) => (m.list?.length || 0) + (m.emo?.length || 0) <= 60), '폰 묶음 상한 60');
  assert.ok(host.messages.some((m) => m.t === 'plaza' && m.list?.length >= 60), '방송 묶음에 전원');
  const lateCrowd = await client();
  await until(() => new Set(lateCrowd.messages.filter((m) => m.t === 'plaza').flatMap((m) => m.list ?? []).map((e) => e[0])).size >= 300);
  assert.ok(lateCrowd.messages.filter((m) => m.t === 'plaza').every((m) => (m.list?.length || 0) + (m.emo?.length || 0) <= 60), '새 폰 자리 명단도 60명씩');
  const counts = {};
  for (const game of ['nunchi', 'rock', 'marble', 'mugung', 'worm']) {
    host.send({ t: 'game', game }); await until(() => host.state?.game === game);
    host.send({ t: 'start', winners: 1 });
    await until(() => host.state?.phase !== 'lobby');
    counts[game] = host.state.phase;
    const newcomer = await client();
    await until(() => newcomer.state?.phase !== 'lobby');
    assert.equal(updates(newcomer, a.me.id).length, 0, '시작 후 광장 자리 없음');
    const oldCount = updates(host, a.me.id).length;
    a.send({ t: 'pos', u: 0.9, v: 0.9, r: 0 }); await sleep(250);
    assert.equal(updates(host, a.me.id).length, oldCount, '게임 중 광장 자리 알림 차단');
    host.send({ t: 'reset' }); await until(() => host.state?.phase === 'lobby');
    a.send({ t: 'pos', u: 0.5, v: 0.5, r: 0 }); await until(() => updates(host, a.me.id).at(-1)?.[1] === 0.5);
  }
  console.log(JSON.stringify({ first, jump, emotes: 1, spamAccepted: updates(host, a.me.id).length - before, bots: host.state.bots, movers: movers.length, maxPhoneBatch: Math.max(...phoneBatches.map((m) => m.list?.length || 0)), phoneHz, maxHostBatch: Math.max(...host.messages.filter((m) => m.t === 'plaza').map((m) => m.list?.length || 0)), phases: counts }));
} finally { for (const c of clients) c.ws.close(); }
process.exit(0);
