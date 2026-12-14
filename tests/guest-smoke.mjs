// (2026-12-08 사장님 "QR만 찍은 사람도 강당 안에서") 손님 자동 입장 · 들어온 뒤 이름 바꾸기
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.GUEST_BASE || 'ws://127.0.0.1:19290';
const clients = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, what = 'guest timeout') { for (let i = 0; i < 150; i++) { if (fn()) return; await sleep(30); } throw Error(what); }
async function connect(big = false) {
  const ws = new WebSocket(`${base}/ws/6787`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const c = { ws, errs: [], send(value) { ws.send(JSON.stringify(value)); } }; clients.push(c);
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'state') c.state = m; else if (m.t === 'me') c.me = m; else if (m.t === 'err') c.errs.push(m.code); });
  c.send({ t: 'hello', big, screen: true }); await until(() => c.state && c.me); return c;
}
try {
  const host = await connect(true);
  const a = await connect(), b = await connect(), c = await connect(), d = await connect();
  a.send({ t: 'join', guest: true, name: '' });
  await until(() => a.me.id > 0);
  assert.equal(a.me.name, '손님 1'); assert.equal(a.me.guest, true);
  b.send({ t: 'join', guest: true });
  await until(() => b.me.id > 0);
  assert.equal(b.me.name, '손님 2', '손님 번호는 겹치지 않는다');
  c.send({ t: 'join', guest: true, name: '흙살림' });
  await until(() => c.me.id > 0);
  assert.equal(c.me.name, '흙살림', '폰에 남은 이름이 쓸 수 있으면 그 이름으로'); assert.equal(c.me.guest, false);
  d.send({ t: 'join', guest: true, name: '흙살림' });
  await until(() => d.me.id > 0);
  assert.equal(d.me.name, '손님 3', '남은 이름이 이미 쓰이면 손님으로'); assert.equal(d.me.guest, true);
  await until(() => host.state.joined === 4);
  // 이름 바꾸기: 같은 사람 그대로(참가 수 그대로), 방금 들어온 사람 줄도 바뀐다
  const id = a.me.id;
  a.send({ t: 'join', name: '새싹' });
  await until(() => a.me.name === '새싹');
  assert.equal(a.me.id, id); assert.equal(a.me.guest, false);
  await until(() => host.state.recent.some(([rid, name]) => rid === id && name === '새싹'), '방금 들어온 사람 이름이 바뀌지 않았다');
  assert.equal(host.state.joined, 4);
  assert.ok(!host.state.recent.some(([, name]) => name === '손님 1'));
  b.send({ t: 'join', name: '새싹' });
  await until(() => b.errs.includes('dupname'));
  assert.equal(b.me.name, '손님 2', '겹치는 이름은 거절하고 손님 그대로');
  // 이름 없는 보통 참가는 예전처럼 거절
  const e = await connect();
  e.send({ t: 'join', name: '' });
  await until(() => e.errs.includes('empty'));
  assert.equal(e.me.id, 0);
  // 손님도 투표할 수 있다
  host.send({ t: 'voteSet', q: 'q', items: [{ title: '가', by: '' }, { title: '나', by: '' }] });
  host.send({ t: 'voteOpen' });
  await until(() => b.state.vote?.status === 'open');
  b.send({ t: 'vote', vid: 'guestvote0001', i: 1 });
  await until(() => host.state.vote.total === 1);
  console.log('guest: auto join, numbering, rename, vote PASS');
} finally { for (const c of clients) c.ws.close(); }
