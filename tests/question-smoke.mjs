// (2026-12-09 폰 검토 — 질문하기) 참가자 질문은 댓글에 '질문' 표시로 뜨고 관리자만 모아 본다 · 답함 표시 · 지우기 · 재시작해도 남는다 · 기능을 끄면 받지 않는다
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
const base = process.env.QUESTION_BASE || 'ws://127.0.0.1:19290';
const clients = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, what = 'question timeout') { for (let i = 0; i < 150; i++) { if (fn()) return; await sleep(30); } throw Error(what); }
async function connect(big = false) {
  const ws = new WebSocket(`${base}/ws/6787`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const c = { ws, errs: [], chats: [], qs: null, qn: 0, send(value) { ws.send(JSON.stringify(value)); } }; clients.push(c);
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'state') c.state = m; else if (m.t === 'me') c.me = m; else if (m.t === 'err') c.errs.push(m.code); else if (m.t === 'chat') c.chats.push(...m.list); else if (m.t === 'questions') { c.qs = m.list; c.qn++; } });
  c.send({ t: 'hello', big, screen: true }); await until(() => c.state && c.me); return c;
}
try {
  const host = await connect(true);
  if (process.env.FEATURES_RESTART === 'restart') {
    await until(() => host.qs, '다시 켠 뒤 질문 목록이 오지 않았다');
    assert.deepEqual(host.qs.map((q) => [q.n, q.name, q.text, q.done]), [[1, '묻는이', '표본은 몇 반복인가요?', true]]);
    host.send({ t: 'questions', clear: true });
    await until(() => host.qs.length === 0);
    console.log('question: restart persistence, clear PASS');
  } else {
    const a = await connect(), b = await connect(), watcher = await connect();
    await until(() => host.qs); assert.deepEqual(host.qs, []);
    watcher.send({ t: 'ask', text: '참가하지 않은 폰' }); await sleep(200);
    assert.equal(host.qs.length, 0, '참가한 사람만 물을 수 있다');
    a.send({ t: 'join', name: '묻는이' }); b.send({ t: 'join', name: '다른이' });
    await until(() => a.me.id && b.me.id);
    a.send({ t: 'ask', text: '  표본은 몇 반복인가요?  ' });
    await until(() => host.qs.length === 1);
    assert.deepEqual([host.qs[0].n, host.qs[0].name, host.qs[0].text, host.qs[0].done], [1, '묻는이', '표본은 몇 반복인가요?', false]);
    await until(() => b.chats.some((e) => e[0] === a.me.id && e[3] === 'q'), '댓글 흐름에 질문 표시로 뜨지 않았다');
    assert.equal(b.qs, null, '질문 목록은 관리자 화면에만');
    a.send({ t: 'ask', text: '바로 또' });
    await until(() => a.errs.includes('chatslow'));
    b.send({ t: 'ask', text: '가'.repeat(150) });
    await until(() => host.qs.length === 2); assert.equal(host.qs[1].text.length, 100);
    b.send({ t: 'questions', clear: true }); a.send({ t: 'questions', n: 1, done: true }); await sleep(200);
    assert.equal(host.qs.length, 2, '참가자는 지우거나 표시할 수 없다'); assert.equal(host.qs[0].done, false);
    host.send({ t: 'questions', n: 1, done: true });
    await until(() => host.qs[0].done === true);
    // 기능을 끄면 받지 않는다
    host.send({ t: 'features', set: { questions: false } }); await until(() => b.state.features.questions === false);
    const c = await connect(); c.send({ t: 'join', name: '셋째' }); await until(() => c.me.id);
    c.send({ t: 'ask', text: '꺼진 뒤 질문' }); await sleep(250); assert.equal(host.qs.length, 2);
    host.send({ t: 'features', set: { questions: true } }); await until(() => b.state.features.questions === true);
    // 재시작 시험에 한 개만 남긴다: 둘째는 지울 수 없으니(개별 삭제 없음) 모두 지우고 다시
    host.send({ t: 'questions', clear: true }); await until(() => host.qs.length === 0);
    c.send({ t: 'join', name: '묻는이2' }); await sleep(100);
    const d = await connect(); d.send({ t: 'join', name: '묻는이' }); await sleep(200);
    assert.equal(d.me.id, 0, '같은 이름은 못 쓴다(묻는이는 a)');
    await sleep(10200 - 0); // a 의 댓글 간격(10초)이 지나길 기다린다
    a.send({ t: 'ask', text: '표본은 몇 반복인가요?' }); await until(() => host.qs.length === 1);
    host.send({ t: 'questions', n: host.qs[0].n, done: true }); await until(() => host.qs[0].done);
    assert.equal(host.qs[0].n, 1);
    await sleep(100);
    console.log('question: participants only, flag in chat, host-only list, cooldown, cap, done, feature off PASS');
  }
} finally { for (const c of clients) c.ws.close(); }
