// (2026-12-08 사장님 "전자 현수막 문구를 직접") 관리자만 고치고, 모든 화면에 가고, 다시 켜도 남는다
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.BANNER_BASE || 'ws://127.0.0.1:19290';
const clients = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, what = 'banner timeout') { for (let i = 0; i < 150; i++) { if (fn()) return; await sleep(30); } throw Error(what); }
async function connect(big = false) {
  const ws = new WebSocket(`${base}/ws/6787`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const c = { ws, errs: [], banners: 0, send(value) { ws.send(JSON.stringify(value)); } }; clients.push(c);
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'state') c.state = m; else if (m.t === 'banner') { c.banner = m.banner; c.banners++; } else if (m.t === 'err') c.errs.push(m.code); });
  c.send({ t: 'hello', big, screen: true }); await until(() => c.state); return c;
}
const mine = { name: '봄 학술대회', bg: '#070b09', led: true, lines: [{ text: '환영합니다', size: 5, color: '#ffe08a' }, { text: '3월 2일 대강당', size: 2, color: '#86ccff' }] };
try {
  const host = await connect(true), phone = await connect();
  if (process.env.FEATURES_RESTART === 'restart') {
    await until(() => phone.banner, '다시 켠 뒤 현수막이 오지 않았다');
    assert.deepEqual(phone.banner, mine);
    host.send({ t: 'banner', set: null });
    await until(() => phone.banners >= 2 && phone.banner === null, '처음 모양으로 돌아가지 않았다');
    console.log('banner: restart persistence, reset PASS');
  } else {
    assert.equal(phone.banner, undefined, '정하지 않았으면 보내지 않는다(기본 모양)');
    phone.send({ t: 'banner', set: mine }); await sleep(200);
    assert.equal(host.banners, 0, '참가자는 고칠 수 없다');
    for (const set of [{ ...mine, bg: 'red' }, { ...mine, lines: [] }, { ...mine, name: '' }, 'x', 3]) host.send({ t: 'banner', set });
    await until(() => host.errs.filter((e) => e === 'banner').length === 5, '잘못된 값을 거절하지 않았다');
    assert.equal(host.banners, 0);
    host.send({ t: 'banner', set: { ...mine, name: '  봄 학술대회  ', extra: 'x' } });
    await until(() => phone.banner && host.banner);
    assert.deepEqual(phone.banner, mine, '다듬은 값이 모든 화면에');
    const late = await connect();
    await until(() => late.banner, '새로 붙은 화면에 현수막이 오지 않았다');
    assert.deepEqual(late.banner, mine);
    console.log('banner: host-only, validation, broadcast PASS');
  }
} finally { for (const c of clients) c.ws.close(); }
