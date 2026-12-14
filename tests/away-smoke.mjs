// (2026-12-09 폰 검토) 소리 없이 끊긴 폰은 잠시 뒤 강당에서 빠진다 · 그 전에 다시 붙으면 그대로 · 봇과 붙어 있는 사람은 그대로
// 서버를 AWAY_MS=1500 으로 켜고 돌린다(run-features.sh)
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.AWAY_BASE || 'ws://127.0.0.1:19290';
const clients = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, what = 'away timeout') { for (let i = 0; i < 200; i++) { if (fn()) return; await sleep(30); } throw Error(what); }
async function connect({ big = false, token } = {}) {
  const ws = new WebSocket(`${base}/ws/6787`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const c = { ws, send(value) { ws.send(JSON.stringify(value)); } }; clients.push(c);
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'state') c.state = m; else if (m.t === 'me') c.me = m; });
  c.send({ t: 'hello', big, screen: true, token }); await until(() => c.state && c.me); return c;
}
try {
  const host = await connect({ big: true });
  const stay = await connect(), gone = await connect(), back = await connect();
  stay.send({ t: 'join', name: '남는이' }); gone.send({ t: 'join', name: '떠난이' }); back.send({ t: 'join', name: '돌아온이' });
  await until(() => stay.me.id && gone.me.id && back.me.id && host.state.joined === 3);
  const backToken = back.me.token, backId = back.me.id;
  gone.ws.terminate(); back.ws.terminate();
  await sleep(600);
  assert.equal(host.state.joined, 3, '끊기자마자 빼지는 않는다(새로 고침 · 잠깐 끊김)');
  const again = await connect({ token: backToken });
  assert.equal(again.me.id, backId, '기다리는 동안 다시 붙으면 같은 사람');
  await until(() => host.state.joined === 2, '끊긴 채 시간이 지난 사람이 빠지지 않았다');
  await sleep(1500);
  assert.equal(host.state.joined, 2, '다시 붙은 사람 · 계속 붙어 있던 사람은 그대로');
  // 빠진 뒤에 돌아오면 서버는 모르는 사람 — 폰이 같은 이름으로 다시 들어온다(손님 자동 입장과 같은 길)
  const late = await connect({ token: 'x'.repeat(24) });
  assert.equal(late.me.id, 0);
  late.send({ t: 'join', guest: true, name: '떠난이' });
  await until(() => late.me.id > 0);
  assert.equal(late.me.name, '떠난이'); assert.equal(late.me.guest, false);
  console.log('away: grace, reconnect keeps, silent drop removed, rejoin same name PASS');
} finally { for (const c of clients) c.ws.close(); }
