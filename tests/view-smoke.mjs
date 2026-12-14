import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.VIEW_BASE || 'ws://127.0.0.1:19290';
const clients = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn) { for (let i = 0; i < 120; i++) { if (fn()) return; await sleep(30); } throw Error('view timeout'); }
async function connect(big = false) {
  const ws = new WebSocket(`${base}/ws/6787`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const c = {ws, states: [], send(value) { ws.send(JSON.stringify(value)); }}; clients.push(c);
  ws.on('message', raw => { const m = JSON.parse(raw); if (m.t === 'state') { c.state = m; c.states.push(m); } });
  c.send({t:'hello', big, screen:true}); await until(() => c.state); return c;
}
try {
  const host = await connect(true), phone = await connect();
  const mode = process.env.FEATURES_RESTART;
  assert.equal(host.state.view.qr, mode === 'restart' ? 'mini' : 'normal');
  if (mode !== 'restart') {
    phone.send({t:'view',set:{qr:'big'}}); await sleep(220);
    assert.equal(host.state.view.qr, 'normal', '참가자는 변경할 수 없다');
    const before = host.states.length;
    for (const set of [{qr:'wide'}, {qr:4}, {qr:null}, {qr:'BIG'}, {qr:'__proto__'}]) host.send({t:'view',set});
    await sleep(120);
    assert.equal(host.state.view.qr,'normal','잘못된 값은 무시');
    assert.equal(host.states.length,before,'잘못된 값은 방송하지 않는다');
    host.send({t:'view',set:{qr:'big'}});
    await until(() => phone.state.view.qr === 'big');
    assert.equal(host.state.view.qr,'big');
    host.send({t:'view',set:{qr:'mini'}});
    await until(() => phone.state.view.qr === 'mini');
    assert.equal(host.state.view.qr,'mini');
    console.log('view: host-only validation broadcast PASS');
  } else console.log('view: restart persistence PASS');
} finally { for (const c of clients) c.ws.close(); }
