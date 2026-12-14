// (2026-12-05 사장님 "무대 로비 C안") 실제 소켓에서 순서 권한·범위·독립 투표를 확인한다.
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.PROGRAM_BASE || 'ws://127.0.0.1:18880';
const clients = [];
const wait = async (fn) => { for (let i = 0; i < 200; i++) { const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 25)); } throw Error('program timeout'); };
async function connect(big = false) {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws/6787`);
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  const c = { ws, state: null, me: null, messages: [], errs: [], send(m) { ws.send(JSON.stringify(m)); } };
  clients.push(c);
  ws.on('message', raw => { const m = JSON.parse(raw); c.messages.push(m); if (m.t === 'state') c.state = m; if (m.t === 'me') c.me = m; if (m.t === 'err') c.errs.push(m.code); });
  c.send({ t: 'hello', screen: true, big });
  await wait(() => c.state && c.me);
  return c;
}
try {
  const host = await connect(true), phone = await connect();
  host.send({ t: 'features', set: { games: true } }); await wait(() => host.state?.features?.games);
  assert.equal(host.me.host, true);
  assert.deepEqual(host.state.program, { steps: [
    { k: 'welcome', label: '입장·인사' }, { k: 'vote', label: '우수 논문 투표' },
    { k: 'game', label: '레크리에이션 게임' }, { k: 'result', label: '결과 발표·경품' },
  ], idx: 0 });
  phone.send({ t: 'step', idx: 1 });
  await new Promise(r => setTimeout(r, 220));
  assert.equal(host.state.program.idx, 0, '참가자는 순서 변경 불가');
  for (const idx of [-1, 4, 1.5, '1', null]) host.send({ t: 'step', idx });
  await new Promise(r => setTimeout(r, 220));
  assert.equal(host.state.program.idx, 0, '정수 범위만 허용');
  host.send({ t: 'step', idx: 1 });
  await wait(() => phone.state?.program?.idx === 1);
  assert.equal(phone.state.vote.status, 'off', '순서 변경만으로 투표가 열리지 않음');
  host.send({ t: 'voteSet', q: '우수 논문', items: [{ title: '논문 하나' }, { title: '논문 둘' }] });
  await wait(() => host.state.vote?.items?.length === 2);
  host.send({ t: 'voteOpen' });
  await wait(() => phone.state.vote?.status === 'open');
  assert.equal(phone.state.program.idx, 1);
  host.send({ t: 'step', idx: 2 }); await wait(() => phone.state.program.idx === 2);
  assert.equal(phone.state.vote.status, 'open', '순서를 넘겨도 투표는 독립적으로 계속 열림');
  host.send({ t: 'step', idx: 1 }); await wait(() => phone.state.program.idx === 1);
  host.send({ t: 'voteClose' }); await wait(() => phone.state.vote?.status === 'closed');
  assert.equal(phone.state.vote.revealed, false, '마감만 했으면 아직 공개 전 — 폰에 결과를 기다려 달라고 한다');
  // 결과 공개 방식: 처음 값은 '관리자만 보기' — 결과 공개가 막히고, 득표수는 관리자가 달라고 한 화면에만 간다
  assert.equal(phone.state.vote.publish, false);
  const got = (c, t) => c.messages?.filter((m) => m.t === t) ?? [];
  host.send({ t: 'voteShow' }); await wait(() => host.errs?.includes('voteprivate'));
  assert.equal(phone.state.vote.status, 'closed', '관리자만 보기에서는 공개되지 않는다'); assert.equal(phone.state.vote.counts, null);
  phone.send({ t: 'voteTally' }); phone.send({ t: 'votePublish', on: true }); phone.send({ t: 'voteDone' }); host.send({ t: 'voteTally' });
  await wait(() => got(host, 'voteTally').length === 1);
  assert.deepEqual(got(host, 'voteTally')[0].counts, [0, 0]); assert.equal(got(phone, 'voteTally').length, 0, '득표수는 참가자 화면에 가지 않는다');
  assert.equal(phone.state.vote.publish, false, '참가자는 공개 방식을 바꿀 수 없다'); assert.equal(phone.state.vote.revealed, false);
  host.send({ t: 'voteDone' }); await wait(() => phone.state.vote.revealed === true); assert.equal(phone.state.vote.status, 'closed', '마감 안내만 내린다');
  host.send({ t: 'voteOpen' }); await wait(() => phone.state.vote?.status === 'open'); host.send({ t: 'voteClose' }); await wait(() => phone.state.vote?.status === 'closed');
  host.send({ t: 'votePublish', on: true }); await wait(() => phone.state.vote.publish === true);
  host.send({ t: 'voteShow' }); await wait(() => phone.state.vote?.status === 'shown');
  assert.equal(phone.state.vote.revealed, true);
  // 공개 중에 '관리자만 보기'로 바꾸면 결과가 곧바로 내려간다
  host.send({ t: 'votePublish', on: false }); await wait(() => phone.state.vote?.status === 'closed' && phone.state.vote.publish === false); assert.equal(phone.state.vote.counts, null);
  host.send({ t: 'votePublish', on: true }); await wait(() => phone.state.vote.publish === true);
  host.send({ t: 'voteShow' }); await wait(() => phone.state.vote?.status === 'shown');
  host.send({ t: 'voteHide' }); await wait(() => phone.state.vote?.status === 'closed');
  assert.equal(phone.state.vote.revealed, true, '공개했다 닫은 뒤에는 다시 기다려 달라고 하지 않는다(늦게 온 폰도)');
  host.send({ t: 'voteOpen' }); await wait(() => phone.state.vote?.status === 'open');
  assert.equal(phone.state.vote.revealed, false, '다시 열면 새 투표');
  host.send({ t: 'voteClose' }); await wait(() => phone.state.vote?.status === 'closed');
  // (2026-12-10 "투표가 끝나고 나서 다시 투표하는 기능") 다시 투표: 같은 후보 · 같은 공개 방식으로 표를 지우고 바로 다시 연다 — 관리자만
  host.send({ t: 'voteOpen' }); await wait(() => phone.state.vote?.status === 'open');
  phone.send({ t: 'vote', vid: 'phonevoter01', i: 1 }); await wait(() => phone.state.vote.total === 1 && got(phone, 'myvote').some((m) => m.i === 1));
  host.send({ t: 'voteClose' }); await wait(() => phone.state.vote?.status === 'closed'); assert.equal(phone.state.vote.total, 1, '마감해도 표는 남는다');
  phone.send({ t: 'voteAgain' }); await new Promise(r => setTimeout(r, 200));
  assert.equal(phone.state.vote.status, 'closed', '참가자는 다시 투표를 열 수 없다'); assert.equal(phone.state.vote.total, 1);
  host.send({ t: 'voteAgain' }); await wait(() => phone.state.vote?.status === 'open' && phone.state.vote.total === 0);
  assert.equal(got(phone, 'myvote').at(-1).i, null, '다시 투표하면 폰의 내 표가 비워진다');
  assert.deepEqual(phone.state.vote.items.map((it) => it.title), ['논문 하나', '논문 둘'], '후보는 그대로'); assert.equal(phone.state.vote.publish, true, '공개 방식도 그대로'); assert.equal(phone.state.vote.revealed, false);
  phone.send({ t: 'vote', vid: 'phonevoter01', i: 0 }); await wait(() => phone.state.vote.total === 1);
  host.send({ t: 'voteClose' }); await wait(() => phone.state.vote?.status === 'closed'); host.send({ t: 'voteShow' }); await wait(() => phone.state.vote?.status === 'shown');
  assert.deepEqual(phone.state.vote.counts, [1, 0], '다시 받은 표만 센다');
  host.send({ t: 'voteAgain' }); await wait(() => phone.state.vote?.status === 'open' && phone.state.vote.total === 0); assert.equal(phone.state.vote.counts, null, '결과 공개 중에도 다시 투표할 수 있다');
  host.send({ t: 'voteClose' }); await wait(() => phone.state.vote?.status === 'closed');
  host.send({ t: 'reset' }); await wait(() => host.state.gameNo > 1);
  assert.equal(host.state.program.idx, 1, '새 게임은 순서를 유지');
  host.send({ t: 'step', idx: 3 }); await wait(() => phone.state.program.idx === 3);
  console.log('program: host-only, bounds, state, reset, vote open→close→show→hide, private results, vote again PASS');
} finally { for (const c of clients) c.ws.close(); }
