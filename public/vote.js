// 투표(예: 학회 우수 논문 1등 뽑기) — 게임 화면 위에 덮는 층(#voteLayer). 게임 화면 코드와 섞지 않는다.
//   흐름: 방장이 후보(논문 제목·발표자)를 넣는다 → 1번째 게임 뒤 '투표 시작' → 폰마다 한 표(마감 전까지 바꿀 수 있다)
//        → '투표 마감'(결과는 아직 비공개) → 2번째 게임 → '결과 공개'(큰 화면에서 꼴찌부터 차례로 1등 발표)
//   서버(server.js handleVoteMessage)가 표를 세고 파일에 적어 둔다. 득표수는 결과 공개 전까지 아무 화면에도 오지 않는다.

const MAX_ITEMS = 8;
const VID_KEY = 'nunchi:vid';

let V = null; // 앱이 넘겨준 도구 { mode, code, joinUrl, send, toast, play, confetti, esc, fmt, isHost, phase }
let layer = null;
let lastKey = '';
// 다시 그리게 할 때 넣는 값: 어떤 화면 열쇠와도 같지 않다. 예전에는 '' 를 넣었는데, 새 열쇠도 ''(띄울 것 없음)이면 '바뀐 것 없음'으로 보아
// 투표 준비 창의 '닫기'를 눌러도 창이 그대로 남았다(강당 무대 화면이 투표를 보여 주는 큰 화면에서는 늘 그랬다 · 2026-12-09 전체 회귀에서 찾음)
const REDRAW = '\u0000';
let st = null; // 서버가 보낸 투표 상황 { q, items, status, total, counts }
let myVote = null; // 이 폰이 낸 표(후보 번호) — 서버가 알려 준다
let picked = null; // 폰: 고르는 중인 후보
let mini = false; // 투표 중 화면을 작게(관리자: 대기실을 쓰려고 · 폰: 투표한 뒤 게임 화면을 보려고)
let shownSeen = ''; // 폰: 결과 화면을 닫은 결과(이 열쇠가 그대로면 다시 띄우지 않는다)
let revealTimers = [];
// 폰: 결과가 공개된 순간부터 무대 화면이 꼴찌부터 차례로 발표하는 동안(hallRevealMs)은 결과 시트를 띄우지 않는다 —
// 예전에는 폰에 1등까지 바로 떠서 큰 화면의 발표가 끝나기 전에 결과가 새어 나갔다(2026-12-09 폰 검토)
let holdUntil = 0;
let holdTimer = null;
let setupOpen = false;
let remoteResults = false;
// (2026-12-09 사장님 "투표 결과는 일단 나만 보는 걸로 — 현장 투표 점수는 나만 확인해서 서류 점수와 합산해 공개")
// 득표 보기(관리자만): 관리자 화면이 달라고 할 때만 서버가 그 화면에 득표수를 보낸다(tally) — 결과를 공개하지 않아도, 투표 중에도 볼 수 있다.
let tally = null; // { counts, total }
let tallyOpen = false;
let tallyTimer = null; // 투표 중에 열어 두면 2초마다 새 숫자(표를 바꾸면 모인 표 수는 그대로라 상황 알림만으로는 알 수 없다)
// 이번 투표 결과를 한 번 공개했다가 닫았는가(닫은 뒤에는 '결과를 기다려 주세요'를 다시 띄우지 않는다) — 새로 고쳐도 기억한다
const REVEALED_KEY = 'nunchi:voteRevealed';
const voteSig = () => `${st?.q}\u0002${(st?.items ?? []).map((it) => it.title).join('\u0001')}`;
function setRevealed(on) {
  try {
    if (on) localStorage.setItem(REVEALED_KEY, voteSig());
    else localStorage.removeItem(REVEALED_KEY);
  } catch {}
}
function wasRevealed() {
  if (st?.revealed) return true; // 서버가 알려 준다(다른 기기에서 공개했어도 · 늦게 들어온 폰도) — 아래는 예전 서버 대비
  try {
    return localStorage.getItem(REVEALED_KEY) === voteSig();
  } catch {
    return false;
  }
}
let draft = null; // 관리자 투표 준비 창에 적는 중인 { q, items: [{ title, by }] }

// 폰마다 한 번 만드는 무작위 열쇠(한 폰 한 표). 저장이 막힌 브라우저면 이 창에서만 쓴다
let vidMem = '';
export function voteId() {
  try {
    let v = localStorage.getItem(VID_KEY);
    if (!v || !/^[a-z0-9]{8,40}$/i.test(v)) {
      v = randomId();
      localStorage.setItem(VID_KEY, v);
    }
    return v;
  } catch {
    return (vidMem ||= randomId());
  }
}

function randomId() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function initVote(tools) {
  V = tools;
  layer = document.createElement('div');
  layer.id = 'voteLayer';
  document.body.appendChild(layer);
  layer.addEventListener('click', onClick);
  layer.addEventListener('input', onInput);
}

// 서버 메시지: state(투표 상황) · myvote(내 표)
export function voteOnMessage(msg) {
  if (msg.t === 'voteTally') {
    tally = { counts: Array.isArray(msg.counts) ? msg.counts : [], total: Number(msg.total) || 0 };
    return true;
  }
  if (msg.t === 'myvote') {
    const had = myVote != null;
    myVote = Number.isInteger(msg.i) ? msg.i : null;
    if (myVote != null) picked = myVote;
    else if (had) {
      // 관리자가 표를 지웠다(다시 투표 · 표 모두 지우기) — 골라 둔 것도 비우고, 투표 중이면 접어 둔 투표지를 다시 펼친다
      picked = null;
      if (st?.status === 'open') { mini = false; lastKey = REDRAW; }
    }
    return true;
  }
  if (msg.t === 'state' && msg.vote) {
    const prev = st?.status;
    st = msg.vote;
    // 득표 보기가 열려 있는 동안 상태가 바뀌면(마감 등) 마지막 숫자를 다시 받는다
    if (tallyOpen && V && canControl() && st.status !== prev) V.send({ t: 'voteTally' });
    if (st.status !== prev) {
      if (prev === 'shown' && st.status === 'closed') setRevealed(true);
      if (st.status === 'open' || st.status === 'off') setRevealed(false);
      if (st.status !== 'shown') remoteResults = false;
      mini = false;
      if (st.status === 'open' && prev !== 'open') {
        picked = myVote;
        // 폰: 댓글을 쓰던 중에 투표가 열리면 입력을 놓는다 — 키보드가 투표지를 가리지 않게(쓰던 글은 칸에 그대로 남는다)
        const a = document.activeElement;
        if (V && !isHostScreen() && a?.matches?.('input, textarea') && !layer?.contains(a)) a.blur();
      }
      // 강당 무대 화면이 결과를 발표할 때(2D 결과 창이 없을 때): 1등이 나오는 순간 팡파르·꽃가루
      if (V && isHostScreen() && !V.remote?.() && V.inWorld?.()) {
        clearReveal();
        if (st.status === 'shown' && prev && prev !== 'shown') revealTimers.push(setTimeout(() => { V.play('fanfare'); V.confetti(); }, hallRevealMs(st.items.length)));
      }
      if (V && !isHostScreen()) {
        clearTimeout(holdTimer);
        holdUntil = 0;
        // prev 가 없으면 결과가 떠 있는 중에 들어온 폰 — 발표는 이미 지났으니 바로 보여 준다
        if (st.status === 'shown' && prev && prev !== 'shown') {
          const ms = hallRevealMs(st.items.length);
          holdUntil = Date.now() + ms;
          holdTimer = setTimeout(() => { holdUntil = 0; updateVote(); V.refresh?.(); }, ms);
        }
      }
    }
  }
  return false;
}

const esc = (s) => V.esc(s);
const fmt = (n) => V.fmt(n);
const isHostScreen = () => V.mode === 'host';
const canControl = () => V.mode === 'host' && V.isHost();
const freePhase = () => ['lobby', 'done'].includes(V.phase());
// 확인 창: 브라우저 기본 confirm 은 전체 화면을 풀어 버린다 — 앱이 준 사이트 안 창을 쓴다
const ask = (text, ok, danger) => (V.ask ? V.ask(text, ok, danger) : Promise.resolve(confirm(text)));
export const voteIsMini = () => mini;
// 폰: 무대 화면이 결과를 차례로 발표하는 중인가(그동안 결과 시트를 미루고, 폰 카메라가 무대 화면을 비춘다)
export const voteRevealing = () => Date.now() < holdUntil;
// 폰: 결과 시트가 떠 있나(그동안 이름 시트 같은 다른 아래 시트는 겹쳐 띄우지 않는다)
export const voteResultOpen = () => !!st && !!V && !isHostScreen() && viewKey().startsWith('p-shown|');
export const voteWasRevealed = () => !!st && wasRevealed();
// 강당 무대 화면(lobby-stage.js)의 결과 발표가 끝나는 때 — 그쪽 REVEAL_STEP 1.3초 · 쉼 1.0초와 맞춘다
const hallRevealMs = (n) => (n * 1.3 + 1.4) * 1000;

// 득표 순위: 같은 표면 같은 등수(mine = 관리자만 보는 득표수로)
function ranking(mine = false) {
  const counts = (mine ? tally?.counts : st.counts) ?? [];
  const total = counts.reduce((a, b) => a + b, 0);
  const rows = st.items.map((it, i) => ({ ...it, i, n: counts[i] ?? 0 }));
  for (const r of rows) r.rank = 1 + rows.filter((o) => o.n > r.n).length;
  rows.sort((a, b) => a.rank - b.rank || a.i - b.i);
  return { rows, total, max: Math.max(1, ...rows.map((r) => r.n)) };
}

// ── 그리기(앱이 render 마다 부른다 — 열쇠가 바뀔 때만 통째로 다시) ──
// (2026-12-05 사장님 "무대 로비 C안") 축소한 폰 투표지를 로비 단추에서 다시 연다.
export function openPhoneBallot() {
  if (!V || V.mode === 'host' || st?.status !== 'open') return;
  mini = false;
  lastKey = REDRAW;
  updateVote();
}

export function updateVote() {
  if (!layer || !V) return;
  const key = viewKey();
  if (key !== lastKey) {
    lastKey = key;
    clearReveal();
    layer.innerHTML = viewHtml();
    layer.className = key ? 'vote-layer' : '';
    afterMount();
  }
  const total = st ? fmt(st.total) : '0';
  for (const el of layer.querySelectorAll('[data-vref=total]')) if (el.textContent !== total) el.textContent = total;
}

function viewKey() {
  if (!st || V.closed?.()) return ''; // 방이 닫힌 뒤(행사 끝)에는 투표지를 띄우지 않는다 — 끝난 화면 위에 투표지가 남아 있었다
  const items = st.items.map((it) => `${it.title}\u0001${it.by}`).join('\u0002');
  const base = `${st.status}|${items}|${st.q}`;
  if (isHostScreen()) {
    const ctl = canControl();
    if (tallyOpen && ctl) return `tally|${base}|${(tally?.counts ?? []).join(',')}|${st.total}`;
    if (V.remote?.()) {
      if (setupOpen && ctl) return `setup|${base}|${st.publish}`;
      if (remoteResults && st.status === 'shown') return `h-shown|${base}|${(st.counts ?? []).join(',')}|${ctl}`;
      return '';
    }
    if (setupOpen && ctl) return `setup|${base}|${st.publish}`;
    // (2026-12-08 사장님 "새로 설계") 3D 강당이 떠 있으면 투표·마감·결과는 강당 무대 화면이 보여 준다 — 2D 창은 3D 를 못 켜는 화면·게임 끝 화면의 대비책
    if (V.inWorld?.()) return '';
    if (st.status === 'open') return `h-open|${base}|${mini}|${ctl}`;
    if (st.status === 'shown') return `h-shown|${base}|${(st.counts ?? []).join(',')}|${ctl}`;
    // 마감하고 결과를 아직 공개하지 않은 동안: 관객에게 한 줄(표가 하나도 없으면 예전 시험 흔적이라 띄우지 않는다)
    if (st.status === 'closed' && st.total > 0 && !wasRevealed() && freePhase()) return `h-closed|${base}`;
    return '';
  }
  // 참가(이름)하지 않은 폰도 투표지를 그대로 본다 — 투표만 하러 온 사람을 이름 칸으로 막지 않는다(한 폰 한 표는 voteId 로 지킨다)
  if (st.status === 'open') return `p-open|${base}|${myVote}|${picked}|${mini}`;
  if (st.status === 'shown') {
    if (Date.now() < holdUntil) return `p-reveal|${base}`;
    const k = `p-shown|${base}|${(st.counts ?? []).join(',')}|${myVote}`;
    return shownSeen === k ? '' : k;
  }
  // 마감하고 결과를 아직 공개하지 않은 동안: 폰에도 한 줄(예전에는 '투표 완료' 띠까지 사라져 기다리는 중인지 알 수 없었다)
  if (st.status === 'closed' && st.total > 0 && !wasRevealed()) return `p-closed|${base}|${myVote}|${st.publish}`;
  return '';
}

function viewHtml() {
  const k = lastKey;
  if (!k) return '';
  if (k.startsWith('tally|')) return tallyHtml();
  if (k.startsWith('setup|')) return setupHtml();
  if (k.startsWith('h-open|')) return mini ? hostMiniHtml() : hostOpenHtml();
  if (k.startsWith('h-shown|')) return V.remote?.() ? remoteResultHtml() : resultHtml(true);
  if (k.startsWith('h-closed|')) return hostClosedHtml();
  if (k.startsWith('p-open|')) return mini ? phoneMiniHtml() : phoneOpenHtml();
  if (k.startsWith('p-reveal|')) return '<div class="vote-mini phone vote-reveal" role="status">🏆 결과 발표 중 — 무대 화면을 봐 주세요</div>';
  if (k.startsWith('p-closed|')) return `<div class="vote-mini phone vote-closed" role="status">🗳 투표 마감${myVote != null ? ` · 내 표 ${myVote + 1}번` : ''} · ${st.publish ? '결과를 기다려 주세요' : '결과는 따로 발표해요'}</div>`;
  if (k.startsWith('p-shown|')) return resultHtml(false);
  return '';
}

const itemHtml = (it, i, extra = '') =>
  `<span class="vote-no">${i + 1}</span><span class="vote-txt"><b>${esc(it.title)}</b>${it.by ? `<small>${esc(it.by)}</small>` : ''}</span>${extra}`;

// 큰 화면: 마감 뒤 결과 공개 전(진행 단추는 화면 아래 진행 줄에 있다 — 큰 화면의 투표 창에는 단추를 두지 않는다)
function hostClosedHtml() {
  return `<div class="vote-mini vote-closed">🗳 투표 마감 · <b data-vref="total">${fmt(st.total)}</b>표 · ${st.publish ? '결과 발표를 기다려 주세요' : '결과는 따로 발표합니다'}</div>`;
}

// 방장: 투표 준비 창(후보 넣기 · 시작 · 결과 공개 · 지우기)
function setupHtml() {
  if (!draft) draft = { q: st.q, items: st.items.length ? st.items.map((it) => ({ ...it })) : [{ title: '', by: '' }, { title: '', by: '' }, { title: '', by: '' }] };
  const rows = draft.items
    .map(
      (it, i) => `<li class="vote-row">
        <span class="vote-no">${i + 1}</span>
        <div class="vote-fields">
          <strong class="vote-candidate-label">${i + 1}번 논문</strong>
          <label class="label small" for="voteTitle${i}">${i + 1}번 논문 제목</label>
          <textarea class="field" id="voteTitle${i}" data-vin="title" data-i="${i}" maxlength="120" placeholder="논문 제목" rows="2">${esc(it.title)}</textarea>
          <label class="label small" for="voteBy${i}">${i + 1}번 발표자·소속</label>
          <input class="field" id="voteBy${i}" data-vin="by" data-i="${i}" maxlength="60" placeholder="발표자 · 소속 (선택)" value="${esc(it.by)}" />
        </div>
        <button class="btn tiny" type="button" data-vact="del" data-i="${i}" aria-label="${i + 1}번 후보 빼기" ${draft.items.length <= 2 ? 'disabled' : ''}>✕</button>
      </li>`,
    )
    .join('');
  const status = { off: '준비 중', open: '투표 중', closed: st.publish ? '마감 · 아직 공개 전' : '마감 · 결과는 관리자만', shown: '결과 공개 중' }[st.status];
  const canEdit = st.status === 'off' || st.status === 'closed';
  return `<div class="vote-pop" role="dialog" aria-label="투표 준비">
    <section class="card stack vote-setup">
      <div class="vote-setup-body">
      <h3>🗳 투표 준비</h3>
      <p class="muted small">지금: <b>${status}</b> · 모인 표 <b data-vref="total">${fmt(st.total)}</b>표 — 폰 한 대에 한 표, 마감 전까지 바꿀 수 있어요. ${st.publish ? "득표수는 '결과 공개'를 누를 때까지 참가자 화면에 나오지 않아요." : '득표수는 참가자 화면에 나오지 않아요.'}</p>
      <fieldset class="vote-publish"><legend>결과 공개 방식</legend>
        <button type="button" class="btn tiny" data-vact="publishOff" aria-pressed="${!st.publish}">🔒 관리자만 보기</button>
        <button type="button" class="btn tiny" data-vact="publishOn" aria-pressed="${!!st.publish}">📣 모든 화면에 공개</button>
        <p class="muted small">${st.publish ? "마감 뒤 '🏆 결과 공개'를 누르면 큰 화면과 모든 폰에 득표수가 나와요." : "결과 공개 단추가 없어요. 득표수는 '📊 득표 보기'에서 관리자만 보고, 파일로 저장할 수 있어요."}</p>
      </fieldset>
      <label class="label small" for="voteQ">질문</label>
      <input class="field" id="voteQ" data-vin="q" maxlength="60" value="${esc(draft.q)}" ${canEdit ? '' : 'disabled'} />
      <ol class="vote-rows">${rows}</ol>
      ${draft.items.length < MAX_ITEMS ? '<button class="btn tiny" type="button" data-vact="add">+ 후보 더하기</button>' : ''}
      </div>
      <div class="vote-pop-btns">
        <button class="btn" type="button" data-vact="save" ${canEdit ? '' : 'disabled'}>저장</button>
        <button class="btn primary" type="button" data-vact="open" ${canEdit ? '' : 'disabled'}>${st.status === 'closed' ? '이어서 투표 (표 그대로)' : '저장하고 투표 시작'}</button>
        ${st.status === 'closed' && st.publish ? '<button class="btn pink" type="button" data-vact="show">🏆 결과 공개</button>' : ''}
        ${st.total ? '<button class="btn" type="button" data-vact="tally">📊 득표 보기</button>' : ''}
      </div>
      <div class="vote-pop-btns">
        ${st.status !== 'off' && st.items.length >= 2 ? '<button class="btn tiny" type="button" data-vact="again">🔄 처음부터 다시 투표</button>' : ''}
        <button class="btn tiny" type="button" data-vact="wipe" ${st.total ? '' : 'disabled'}>표 모두 지우기</button>
        <button class="btn tiny" type="button" data-vact="close">닫기</button>
      </div>
    </section>
  </div>`;
}

// 참가 주소 QR(투표 화면 — 늦게 온 사람도 큰 화면을 찍고 바로 투표)
function qrHtml() {
  if (typeof window.qrcode !== 'function') return '';
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(V.joinUrl);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch {
    return '';
  }
}

// 큰 화면: 투표 중
function hostOpenHtml() {
  const qr = qrHtml();
  return `<div class="vote-full">
    <section class="vote-board">
      <p class="vote-kicker">🗳 투표 중</p>
      <h2 class="vote-q outlined">${esc(st.q)}</h2>
      <div class="vote-open-grid${qr ? '' : ' no-qr'}">
        <ol class="vote-list big">${st.items.map((it, i) => `<li class="vote-item">${itemHtml(it, i)}</li>`).join('')}</ol>
        ${qr ? `<figure class="vote-qr"><div class="vote-qr-img">${qr}</div><figcaption>폰 카메라로 찍고<br />번호를 눌러 투표</figcaption></figure>` : ''}
      </div>
      <p class="vote-how">📱 폰 화면에서 번호를 눌러 투표해 주세요 · 참가 주소 <b>${esc(V.joinUrl.replace(/^https?:\/\//, ''))}</b></p>
      <p class="vote-count">지금까지 <b data-vref="total">${fmt(st.total)}</b>명 투표</p>
    </section>
  </div>`;
}

function hostMiniHtml() {
  return `<div class="vote-mini">🗳 투표 중 · <b data-vref="total">${fmt(st.total)}</b>표</div>`;
}

// 폰: 투표하기
function phoneOpenHtml() {
  const list = st.items
    .map((it, i) => {
      const on = picked === i;
      const mine = myVote === i;
      return `<li><button class="vote-choice${on ? ' on' : ''}" type="button" data-vact="pick" data-i="${i}" aria-pressed="${on}">${itemHtml(it, i, mine ? '<span class="vote-mine">✓ 내 표</span>' : '')}</button></li>`;
    })
    .join('');
  const changed = picked != null && picked !== myVote;
  return `<div class="vote-full phone live-vote-sheet" role="presentation">
    <section class="card stack vote-phone" role="dialog" aria-label="투표하기" aria-modal="false">
      <button class="vote-handle" type="button" data-vact="mini" aria-label="투표 시트 접기"><span></span>작게 보기</button>
      <h2 class="vote-q-phone">${esc(st.q)}</h2>
      <ol class="vote-list">${list}</ol>
      <div class="vote-actions">${
        myVote != null && !changed
          ? `<p class="vote-done">✓ ${myVote + 1}번에 투표했어요<br /><small>마감 전까지 다른 번호를 눌러 바꿀 수 있어요</small></p>
             <button class="btn big" type="button" data-vact="mini">행사장 보기</button>`
          : `<button class="btn primary big" type="button" data-vact="cast" ${picked == null ? 'disabled' : ''}>${picked == null ? '번호를 골라 주세요' : `${picked + 1}번에 ${myVote != null ? '다시 ' : ''}투표하기`}</button>`
      }</div>
    </section>
  </div>`;
}

function phoneMiniHtml() {
  return `<button class="vote-mini phone" type="button" data-vact="big" aria-label="${myVote == null ? '투표지를 다시 열기' : '투표한 번호 바꾸기'}">${myVote == null ? '🗳 투표 중 — 눌러서 투표' : `🗳 투표 완료 · ${myVote + 1}번 <b>바꾸기</b>`}</button>`;
}

// 결과: 큰 화면은 꼴찌부터 하나씩 막대가 차오르고 마지막에 1등 · 폰은 바로
function resultHtml(big) {
  const { rows, total, max } = ranking();
  const firsts = rows.filter((r) => r.rank === 1).length;
  const step = 1.4;
  const order = [...rows].reverse(); // 꼴찌부터 발표
  const delayOf = (r) => (big ? order.indexOf(r) * step + (r.rank === 1 ? 1.2 : 0) + 0.6 : 0);
  const list = rows
    .map((r) => {
      const pct = total ? Math.round((r.n / total) * 100) : 0;
      const w = Math.round((r.n / max) * 100);
      const medal = r.rank === 1 ? (firsts > 1 ? '공동 1등' : '1등') : `${r.rank}등`;
      return `<li class="vote-res${r.rank === 1 ? ' win' : ''}${!big && myVote === r.i ? ' mine' : ''}" style="--d:${delayOf(r).toFixed(2)}s;--w:${w}%">
        <span class="vote-rank">${r.rank === 1 ? '🏆 ' : ''}${medal}</span>
        <span class="vote-txt"><b>${esc(r.title)}</b>${r.by ? `<small>${esc(r.by)}</small>` : ''}</span>
        <span class="vote-bar"><i></i></span>
        <span class="vote-n"><b>${fmt(r.n)}</b>표 <small>${pct}%</small></span>
      </li>`;
    })
    .join('');
  return `<div class="vote-full${big ? '' : ' phone'}">
    <section class="${big ? 'vote-board result' : 'card stack vote-phone result'}">
      ${big ? '<p class="vote-kicker">🏆 투표 결과</p>' : '<button class="vote-handle" type="button" data-vact="seen" aria-label="결과 시트 닫기"><span></span>닫기</button>'}
      <h2 class="${big ? 'vote-q outlined' : 'vote-q-phone'}">${esc(st.q)}</h2>
      ${big ? '' : mineLineHtml(rows, firsts)}
      <ol class="vote-list${big ? ' big' : ''}">${list}</ol>
      <p class="vote-count">모두 <b>${fmt(total)}</b>표</p>
    </section>
  </div>`;
}

// 폰 결과 시트 맨 위 한 줄: 내가 뽑은 논문이 몇 등인가(투표하지 않은 폰에는 없다)
function mineLineHtml(rows, firsts) {
  const mine = myVote != null ? rows.find((r) => r.i === myVote) : null;
  if (!mine) return '';
  return mine.rank === 1
    ? `<p class="vote-mine-line win">🎉 내가 뽑은 ${mine.i + 1}번 논문이 ${firsts > 1 ? '공동 ' : ''}1등이에요!</p>`
    : `<p class="vote-mine-line">내가 뽑은 ${mine.i + 1}번 논문은 ${mine.rank}등이에요</p>`;
}

// 득표 보기 — 관리자만 보는 창(결과를 공개하지 않아도 · 투표 중에도). 득표순으로, 표 수와 비율. 파일로 저장할 수 있다.
function tallyHtml() {
  const { rows, total } = ranking(true);
  const list = tally
    ? rows.map((r) => `<li><span class="tally-rank">${r.rank}등</span><span class="vote-txt"><b>${r.i + 1}번 · ${esc(r.title)}</b>${r.by ? `<small>${esc(r.by)}</small>` : ''}</span><span class="tally-n"><b>${fmt(r.n)}</b>표 <small>${total ? Math.round((r.n / total) * 1000) / 10 : 0}%</small></span></li>`).join('')
    : '<li class="tally-wait">득표수를 받는 중…</li>';
  const state = { off: '준비 중', open: '투표 중 — 숫자가 계속 바뀌어요', closed: '마감', shown: '결과 공개 중' }[st.status];
  return `<div class="vote-pop tally-pop" role="dialog" aria-label="득표 보기">
    <section class="card tally-card">
      <h2>📊 득표 보기 <span class="tally-only">🔒 관리자만 보는 창</span></h2>
      <p class="muted small">${esc(st.q)} · ${state} · 모두 <b>${fmt(tally?.total ?? st.total)}</b>표${st.publish ? '' : ' · 참가자 화면에는 나오지 않아요'}</p>
      <ol class="tally-list">${list}</ol>
      <div class="vote-pop-btns"><button class="btn" type="button" data-vact="csv" ${tally ? '' : 'disabled'}>📄 파일로 저장</button><button class="btn primary" type="button" data-vact="tallyClose">닫기</button></div>
    </section>
  </div>`;
}

// 리모컨에서만 보는 결과: 무대 발표 애니메이션 대신 전 후보를 스크롤 목록으로.
function remoteResultHtml() {
  const { rows, total } = ranking();
  return `<div class="vote-pop remote-result-pop" role="dialog" aria-label="투표 결과">
    <section class="card remote-result">
      <h2>🏆 투표 결과</h2>
      <p>${esc(st.q)} · 모두 ${fmt(total)}표</p>
      <ol>${rows.map((r) => `<li><b>${r.rank}등 · ${esc(r.title)}</b><span>${r.by ? `${esc(r.by)} · ` : ''}${fmt(r.n)}표</span></li>`).join('')}</ol>
      <div class="vote-pop-btns"><button class="btn" type="button" data-vact="csv">📄 결과 파일 저장</button><button class="btn primary" type="button" data-vact="hideResults">닫기</button></div>
    </section>
  </div>`;
}

function afterMount() {
  if (lastKey.startsWith('setup|')) {
    for (const el of layer.querySelectorAll('textarea[data-vin=title]')) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + 2}px`;
    }
  }
  if (lastKey.startsWith('h-shown|') && !V.remote?.()) {
    const { rows } = ranking();
    const last = Math.max(0, ...[...layer.querySelectorAll('.vote-res.win')].map((el) => parseFloat(el.style.getPropertyValue('--d')) || 0));
    if (rows.length) {
      revealTimers.push(
        setTimeout(() => {
          V.play('fanfare');
          V.confetti();
        }, (last + 0.9) * 1000),
      );
    }
  } else if (lastKey.startsWith('p-shown|')) {
    const { rows } = ranking();
    if (myVote != null && rows.some((r) => r.rank === 1 && r.i === myVote)) V.confetti();
  }
}

function clearReveal() {
  for (const t of revealTimers) clearTimeout(t);
  revealTimers = [];
}

// (2026-12-06 사장님 "폰 관리자 화면 — 추천대로") 같은 투표 동작을 리모컨에서도 쓴다.
export async function voteRemoteAction(action) {
  if (!canControl() || !action) return;
  if (action === 'openReady') {
    if (!freePhase()) return V.toast('게임이 끝난 뒤 투표를 열 수 있어요', true);
    if (!(await ask(`투표를 시작할까요?\n모든 폰에 투표지가 바로 떠요.`, '투표 시작'))) return;
    V.send({ t: 'voteOpen' });
  } else if (action === 'tally') {
    actions.tally();
  } else if (action === 'results') {
    remoteResults = true; lastKey = REDRAW; updateVote();
  } else actions[action]?.();
}

// ── 누르기 ──
function readDraft() {
  if (!draft) return;
  for (const el of layer.querySelectorAll('[data-vin]')) {
    const f = el.dataset.vin;
    if (f === 'q') draft.q = el.value;
    else if (draft.items[Number(el.dataset.i)]) draft.items[Number(el.dataset.i)][f] = el.value;
  }
}

function redrawSetup() {
  lastKey = REDRAW;
  updateVote();
}

function draftItems() {
  return draft.items.map((it) => ({ title: it.title.trim(), by: it.by.trim() })).filter((it) => it.title);
}

function sameAsServer(items) {
  return items.length === st.items.length && items.every((it, i) => it.title === st.items[i].title && it.by === st.items[i].by);
}

async function saveDraft() {
  readDraft();
  const items = draftItems();
  if (items.length < 2) {
    V.toast('후보를 2개 이상 넣어 주세요(제목은 꼭)', true);
    return false;
  }
  if (!sameAsServer(items) && st.total > 0 && !(await ask(`후보를 바꾸면 지금까지 모인 ${st.total}표가 지워져요.\n바꿀까요?`, '바꾸기', true))) return false;
  if (!V.send({ t: 'voteSet', q: draft.q, items })) {
    V.toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
    return false;
  }
  return true;
}

// 결과를 엑셀에서 열 수 있는 CSV 로 내려받는다(시상 기록용) — 공개된 득표수만 쓴다
function downloadCsv() {
  // 공개된 결과가 없으면 관리자가 받아 둔 득표수(득표 보기)로
  const mine = !st?.counts && !!tally && canControl();
  if (!st?.counts && !mine) return V.toast("'📊 득표 보기'를 연 뒤에 저장할 수 있어요", true);
  const { rows, total } = ranking(mine);
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const lines = [
    [cell('질문'), cell(st.q)].join(','),
    [cell('저장한 때'), cell(stamp)].join(','),
    [cell('모든 표'), total].join(','),
    '',
    ['순위', '후보 번호', '제목', '발표자 · 소속', '득표', '비율(%)'].map(cell).join(','),
    ...rows.map((r) => [r.rank, r.i + 1, cell(r.title), cell(r.by), r.n, total ? Math.round((r.n / total) * 1000) / 10 : 0].join(',')),
  ];
  // 앞의 BOM: 엑셀이 한글을 깨지지 않게 바로 읽는다
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `투표결과_${stamp.replace(/[: ]/g, '-')}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  V.toast('결과 파일을 저장했어요');
}

const actions = {
  csv: downloadCsv,
  setup() {
    draft = null;
    setupOpen = true;
    redrawSetup();
    if (!V.remote?.()) layer.querySelector('[data-vin=title]')?.focus();
  },
  // 득표 보기(관리자만): 큰 화면에서는 한 번 묻는다 — 이 화면이 스크린에 비치고 있으면 참가자도 보게 된다
  async tally() {
    if (!canControl()) return;
    if (!V.remote?.() && !(await ask('득표수가 이 화면에 그대로 나와요.\n이 화면이 스크린(프로젝터)에 비치고 있으면 참가자도 보게 돼요.\n\n폰 리모컨에서 보면 나만 볼 수 있어요. 그래도 여기서 볼까요?', '여기서 보기', true))) return;
    tally = null;
    tallyOpen = true;
    setupOpen = false;
    V.send({ t: 'voteTally' });
    clearInterval(tallyTimer);
    tallyTimer = setInterval(() => { if (tallyOpen && st?.status === 'open' && canControl()) V.send({ t: 'voteTally' }); }, 2000);
    lastKey = REDRAW;
    updateVote();
  },
  tallyClose() {
    tallyOpen = false;
    clearInterval(tallyTimer);
    tally = null; // 닫으면 받아 둔 숫자도 버린다
    lastKey = REDRAW;
    updateVote();
  },
  publishOn() { readDraft(); V.send({ t: 'votePublish', on: true }); },
  async publishOff() {
    readDraft();
    if (st.status === 'shown' && !(await ask('지금 공개 중인 결과가 모든 화면에서 바로 내려가요.\n관리자만 보기로 바꿀까요?', '바꾸기'))) return;
    V.send({ t: 'votePublish', on: false });
  },
  // 결과를 공개하지 않는 투표: '투표 마감' 안내를 화면에서 내린다
  done() { V.send({ t: 'voteDone' }); },
  close() {
    if (remoteResults) remoteResults = false;
    setupOpen = false;
    draft = null;
    redrawSetup();
  },
  add() {
    readDraft();
    if (draft.items.length < MAX_ITEMS) draft.items.push({ title: '', by: '' });
    redrawSetup();
  },
  del(i) {
    readDraft();
    if (draft.items.length > 2) draft.items.splice(i, 1);
    redrawSetup();
  },
  async save() {
    if (await saveDraft()) V.toast('투표 후보를 저장했어요');
  },
  async open() {
    if (!freePhase()) return V.toast('게임이 끝난 뒤나 대기실에서 투표를 열 수 있어요', true);
    if (!(await saveDraft())) return;
    V.send({ t: 'voteOpen' });
    setupOpen = false;
    draft = null;
  },
  async show() {
    if (!(await ask('결과를 공개할까요?\n모든 화면에 득표수가 나와요.', '🏆 결과 공개'))) return;
    V.send({ t: 'voteShow' });
    setupOpen = false;
    draft = null;
  },
  // (2026-12-10 사장님 "투표가 끝나고 나서 다시 투표하는 기능") 같은 후보 · 같은 공개 방식으로 처음부터 다시: 모인 표를 지우고 바로 연다
  async again() {
    if (!canControl() || !st || st.items.length < 2) return;
    if (!freePhase()) return V.toast('게임이 끝난 뒤나 대기실에서 투표를 열 수 있어요', true);
    const n = st.total ?? 0;
    const text = n
      ? `처음부터 다시 투표할까요?\n지금까지 모인 ${fmt(n)}표를 지우고, 같은 후보로 투표를 바로 다시 열어요. 지운 표는 되돌릴 수 없어요.`
      : '투표를 다시 열까요?\n같은 후보로 모든 폰에 투표지가 바로 떠요.';
    if (!(await ask(text, '🔄 다시 투표', n > 0))) return;
    V.send({ t: 'voteAgain' });
    setupOpen = false;
    draft = null;
    remoteResults = false;
    if (tallyOpen) actions.tallyClose();
    lastKey = REDRAW;
    updateVote();
  },
  async wipe() {
    if (!(await ask(`모인 ${st.total}표를 모두 지울까요?\n되돌릴 수 없어요.`, '모두 지우기', true))) return;
    V.send({ t: 'voteReset' });
  },
  async closeVote() {
    if (!(await ask(`투표를 마감할까요? (지금 ${st.total}표)\n결과는 '결과 공개'를 누를 때까지 보이지 않아요.`, '투표 마감'))) return;
    V.send({ t: 'voteClose' });
  },
  hideResults() { remoteResults = false; lastKey = REDRAW; updateVote(); },
  hide: () => { remoteResults = false; V.send({ t: 'voteHide' }); },
  mini() {
    mini = true;
    lastKey = REDRAW;
    updateVote();
  },
  big() {
    mini = false;
    lastKey = REDRAW;
    updateVote();
  },
  pick(i) {
    picked = i;
    V.play('click');
    updateVote();
  },
  cast() {
    if (picked == null) return;
    if (!V.send({ t: 'vote', vid: voteId(), i: picked })) return V.toast('서버와 연결이 끊겨 있어요. 잠시 뒤 다시 눌러 주세요', true);
    myVote = picked; // 서버 확인(myvote)이 곧 온다 — 그 사이에도 화면이 바로 바뀌게
    mini = true;
    V.toast(`${picked + 1}번에 투표했어요`);
    updateVote();
  },
  seen() {
    shownSeen = lastKey;
    updateVote();
    V.refresh?.();
  },
};

function onClick(e) {
  const b = e.target.closest('[data-vact]');
  if (!b || b.disabled) return;
  const i = b.dataset.i != null ? Number(b.dataset.i) : undefined;
  actions[b.dataset.vact]?.(i);
}

function onInput(e) {
  readDraft();
  if (e.target.matches('textarea[data-vin=title]')) {
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight + 2}px`;
  }
}
