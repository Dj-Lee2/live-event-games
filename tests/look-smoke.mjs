// 참가자 외양: 검증·속도 제한·늦게 온 화면·새 게임까지 WebSocket 계약.
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.LOOK_BASE || 'ws://127.0.0.1:18830';
const clients = [];
const sleep = (n) => new Promise((r) => setTimeout(r, n));
async function client(big = false) {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws/6787`);
  await new Promise((ok, bad) => { ws.once('open', ok); ws.once('error', bad); });
  const c = { ws, messages: [], me: null, state: null, send(m) { ws.send(JSON.stringify(m)); } };
  ws.on('message', (raw) => { const m = JSON.parse(raw); c.messages.push(m); if (m.t === 'me') c.me = m; if (m.t === 'state') c.state = m; });
  c.send({ t: 'hello', screen: true, big }); clients.push(c); return c;
}
async function until(fn) { for (let i = 0; i < 150; i++) { const v = fn(); if (v) return v; await sleep(40); } throw Error('look timeout'); }
const listed = (c, id) => c.messages.filter((m) => m.t === 'looks').flatMap((m) => m.list || []).filter((e) => e[0] === id).at(-1)?.[1];
try {
  const host = await client(true); await until(() => host.me?.host);
  host.send({ t: 'features', set: { games: true } }); await until(() => host.state?.features?.games);
  const a = await client();
  const spec = { hair: 3, style: 1, skin: 2, outfit: 8, glasses: 0, hat: 6, held: 3, boots: 1, injected: 'drop' };
  a.send({ t: 'join', name: '꾸미기', look: spec });
  await until(() => a.me?.id);
  const id = a.me.id;
  assert.deepEqual(await until(() => listed(host, id)), { hair: 3, style: 1, skin: 2, outfit: 8, glasses: 0, hat: 6, held: 3, boots: 1 });
  const count = host.messages.filter((m) => m.t === 'looks').length;
  await sleep(550);
  for (const bad of [{ ...spec, hair: 7 }, { ...spec, skin: -1 }, { ...spec, glasses: '1' }, { ...spec, held: 6 }, { ...spec, boots: 2 }, { ...spec, outfit: 12 }, { ...spec, hat: 7 }, { hair: 1 }]) a.send({ t: 'look', look: bad });
  await sleep(200);
  assert.equal(host.messages.filter((m) => m.t === 'looks').length, count, '잘못된 값 거절');
  a.send({ t: 'look', look: { ...spec, hair: 2 } });
  a.send({ t: 'look', look: { ...spec, hair: 4 } });
  await until(() => listed(host, id)?.hair === 2);
  await sleep(200);
  assert.equal(listed(host, id).hair, 2, '연타 거절');
  await sleep(550);
  a.send({ t: 'look', look: { ...spec, hair: 6, extra: 123 } });
  await until(() => listed(host, id)?.hair === 6);
  assert.equal(listed(host, id).extra, undefined);
  const late = await client();
  assert.deepEqual(await until(() => listed(late, id)), { hair: 6, style: 1, skin: 2, outfit: 8, glasses: 0, hat: 6, held: 3, boots: 1 });
  // 이전 휴대폰은 새 칸을 보내지 않아도 서버에서 0으로 보완한다.
  const legacy = await client(); legacy.send({ t: 'join', name: '이전폰', look: { hair: 1, style: 0, skin: 0, outfit: 2, glasses: 0, hat: 0 } });
  await until(() => legacy.me?.id);
  assert.deepEqual(await until(() => listed(host, legacy.me.id)), { hair: 1, style: 0, skin: 0, outfit: 2, glasses: 0, hat: 0, held: 0, boots: 0 });
  late.send({ t: 'look', id, look: { ...spec, hair: 5 } }); // 참가하지 않은 화면은 다른 사람의 외양을 못 바꾼다.
  const badJoin = await client();
  badJoin.send({ t: 'join', name: '잘못된외양', look: { ...spec, outfit: 12 } });
  await until(() => badJoin.me?.id);
  await sleep(300);
  assert.equal(listed(host, badJoin.me.id), undefined, '잘못된 참가 외양은 기본 외양');
  assert.equal(listed(host, id).hair, 6, '다른 참가자 외양 변경 불가');
  host.send({ t: 'bots', n: 1 }); await until(() => host.state?.bots === 1);
  host.send({ t: 'start', winners: 1 }); await until(() => host.state?.phase !== 'lobby');
  host.send({ t: 'reset' }); await until(() => host.state?.phase === 'lobby');
  const next = await client(); assert.deepEqual(await until(() => listed(next, id)), listed(host, id));
  console.log(JSON.stringify({ join: id, invalid: 'rejected', rate: 'rejected', late: 'received', reset: 'retained' }));
} finally { for (const c of clients) c.ws.close(); }
