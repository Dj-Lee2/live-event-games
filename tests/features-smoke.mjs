// (2026-12-05 사장님 "숨기는 기능 — 열었다 닫았다") 기능 권한·서버 저장·대기실 차단.
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.FEATURES_BASE || 'ws://127.0.0.1:18900';
const clients = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn) { for (let i = 0; i < 150; i++) { const v = fn(); if (v) return v; await sleep(30); } throw Error('features timeout'); }
async function connect(big = false) {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws/6787`);
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  const c = { ws, messages: [], send(o) { ws.send(JSON.stringify(o)); } }; clients.push(c);
  ws.on('message', raw => { const m = JSON.parse(raw); c.messages.push(m); if (m.t === 'state') c.state = m; if (m.t === 'me') c.me = m; });
  c.send({ t: 'hello', big, screen: true }); await until(() => c.state && c.me); return c;
}
try {
  if (process.env.FEATURES_RESTART === '1') {
    const host = await connect(true);
    assert.deepEqual(host.state.features, { games: true, program: false, plaza: false, looks: false, questions: true });
    console.log('features: restart persistence PASS');
  } else {
  const host = await connect(true), phone = await connect();
  assert.deepEqual(host.state.features, { games: false, program: false, plaza: true, looks: true, questions: true });
  phone.send({ t: 'features', set: { games: true } }); await sleep(220);
  assert.equal(host.state.features.games, false, '참가자 변경 금지');
  host.send({ t: 'features', set: { bad: true, games: 'true', plaza: 1 } }); await sleep(220);
  assert.equal(host.state.features.games, false); assert.equal(host.state.features.plaza, true);
  for (const msg of [{ t: 'bots', n: 3 }, { t: 'game', game: 'worm' }, { t: 'start', winners: 1 }]) host.send(msg);
  await until(() => host.messages.filter(m => m.t === 'err' && m.code === 'gamesoff').length >= 3);
  assert.equal(host.state.bots, 0); assert.equal(host.state.game, 'nunchi'); assert.equal(host.state.phase, 'lobby');
  phone.send({ t: 'join', name: '참가자' }); await until(() => phone.me?.id);
  assert.ok(host.state.recent.every(e => e.length >= 3));
  phone.send({ t: 'pos', u: .5, v: .5, r: 0 });
  await until(() => host.messages.some(m => m.t === 'plaza' && m.list?.some(e => e[0] === phone.me.id)));
  host.send({ t: 'features', set: { plaza: false, looks: false } }); await until(() => !phone.state.features.plaza && !phone.state.features.looks);
  const late = await connect();
  assert.equal(late.messages.filter(m => m.t === 'plaza').length, 0, '끄면 기존 광장 자리도 비움');
  const before = host.messages.filter(m => m.t === 'plaza').length;
  phone.send({ t: 'pos', u: .5, v: .5, r: 0 }); phone.send({ t: 'emo', k: 'dance' }); phone.send({ t: 'look', look: { hair: 2, style: 1, skin: 2, outfit: 8, glasses: 0, hat: 6, held: 3, boots: 1 } });
  await sleep(350); assert.equal(host.messages.filter(m => m.t === 'plaza').length, before);
  assert.equal(host.messages.filter(m => m.t === 'looks').length, 0);
  host.send({ t: 'step', idx: 1 }); await until(() => phone.state.program.idx === 1);
  host.send({ t: 'features', set: { games: true } }); await until(() => phone.state.features.games);
  host.send({ t: 'bots', n: 2 }); await until(() => host.state.bots === 2);
  host.send({ t: 'game', game: 'worm' }); await until(() => host.state.game === 'worm');
  host.send({ t: 'start', winners: 1 }); await until(() => host.state.phase !== 'lobby');
  assert.equal(phone.state.features.games, true);
  console.log('features: defaults, host-only, validation, blockers, step, game PASS');
  }
} finally { for (const c of clients) c.ws.close(); }
