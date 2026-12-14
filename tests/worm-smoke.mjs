// 임시 서버에 접속해 지렁이 땅굴의 선착순·속도 제한·봇 양보를 확인한다.
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';

const base = process.env.WORM_BASE || 'ws://127.0.0.1:18817';
const code = process.env.WORM_CODE || '6787';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function client(big = false, screen = big) {
  const ws = new WebSocket(`${base}/ws/${code}`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const c = { ws, state: null, me: null, messages: [], send: (o) => ws.send(JSON.stringify(o)) };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    c.messages.push(m);
    if (m.t === 'state') c.state = m;
    if (m.t === 'me') c.me = m;
  });
  c.send({ t: 'hello', big, screen });
  return c;
}
async function until(fn, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(40); }
  throw new Error('기다리던 상태가 오지 않음');
}
const clients = [];
try {
  const host = await client(true); clients.push(host);
  await until(() => host.me?.host);
  host.send({ t: 'features', set: { games: true } });
  await until(() => host.state?.features?.games);
  host.send({ t: 'game', game: 'worm' });
  await until(() => host.state?.game === 'worm');
  console.log('게임 선택:', host.state.game);
  host.send({ t: 'bots', n: Number(process.env.WORM_BOTS || 50) });
  await until(() => host.state?.bots >= Number(process.env.WORM_BOTS || 50));
  const a = await client(false, true), b = await client(); // a: 3D 방 폰처럼 screen 으로 붙는다 clients.push(a, b);
  a.send({ t: 'join', name: '정직한사람' }); b.send({ t: 'join', name: '빠른사람' });
  await until(() => a.me?.id && b.me?.id && host.state?.joined >= 52);
  host.send({ t: 'start', winners: 3 });
  await until(() => host.state?.phase === 'ready');
  await until(() => host.state?.phase === 'worm', 9000);
  let honest = 0;
  const start = Date.now();
  const normal = setInterval(() => { a.send({ t: 'dig', n: 1 }); honest++; }, 125);
  const cheat = setInterval(() => b.send({ t: 'dig', n: 1000 }), 10);
  await sleep(2200);
  const pa = a.messages.filter((m) => m.t === 'wd').at(-1);
  const pb = b.messages.filter((m) => m.t === 'wd').at(-1);
  assert.ok(pa && pb, '각자 진행 알림');
  assert.ok(pb.d <= 45, `속도 제한: ${pb.d}탭/2.2초`);
  assert.ok(pa.d <= honest + 2, '정직한 입력 과대 집계 금지');
  await until(() => host.state?.phase === 'reveal', 53000);
  clearInterval(normal); clearInterval(cheat);
  const result = host.state;
  assert.equal(result.winnerCount, 3);
  assert.equal(result.last.kind, 'worm');
  assert.ok(host.messages.some((m) => m.t === 'wg' && m.snap?.length >= 52), '방송 전용 스냅샷');
  assert.ok(!a.messages.some((m) => m.t === 'wg'), '폰에는 전체 명단을 보내지 않음');
  host.send({ t: 'next', round: 1 });
  await until(() => host.state?.phase === 'done', 3000);
  console.log(JSON.stringify({ bots: result.bots, entrants: result.startedWith, elapsedMs: Date.now() - start, honestSent: honest, honestAt2s: pa.d, cheatAt2s: pb.d, winners: result.winnerCount, arrived: result.last.arrived, fill: result.last.fill, yields: host.state.yields.length, snaps: host.messages.filter((m) => m.t === 'wg').length, done: host.state.phase }));
} finally { for (const c of clients) c.ws.close(); }
process.exit(0);
