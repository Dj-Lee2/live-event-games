// 방장 비밀번호 창 — 서버에 비밀번호가 정해져 있고(state.hostLock) 이 큰 화면이 아직 방장이 아닐 때 뜬다.
// 맞게 넣으면 서버가 방장 열쇠(hostok)를 주고, 이 브라우저가 기억해서 새로 고쳐도 다시 묻지 않는다.
// '구경 화면으로 쓰기'를 누르면 창을 닫고(두 번째 큰 화면 등) 구석에 작은 '방장 로그인' 단추만 남긴다.

let T = null; // 앱이 넘겨준 도구 { send, toast, saveToken, isHost, locked }
let layer = null;
let lastKey = '';
let dismissed = false;
let busy = false;

export function initHostLock(tools) {
  T = tools;
  layer = document.createElement('div');
  layer.id = 'hostLockLayer';
  document.body.appendChild(layer);
  layer.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hact]');
    if (!b || b.disabled) return;
    actions[b.dataset.hact]?.();
  });
  layer.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-href=pw]')) actions.login();
  });
}

// 서버 메시지: hostok(비밀번호 맞음 — 열쇠 기억) · err(badpw · pwlock — 알림은 앱이 띄운다)
export function hostLockOnMessage(msg) {
  if (msg.t === 'hostok') {
    if (msg.token) T.saveToken(msg.token);
    busy = false;
    dismissed = false;
    T.toast('관리자로 들어왔어요');
    return true;
  }
  if (msg.t === 'err' && (msg.code === 'badpw' || msg.code === 'pwlock')) {
    busy = false;
    const el = layer?.querySelector('[data-href=pw]');
    if (el) {
      el.value = '';
      el.focus();
    }
    lastKey = ''; // 단추를 다시 살린다
  }
  return false;
}

export function updateHostLock() {
  if (!layer || !T) return;
  const show = T.locked() && !T.isHost();
  const key = !show ? '' : dismissed ? 'mini' : `pop|${busy}`;
  if (key === lastKey) return;
  const hadFocus = layer.contains(document.activeElement);
  lastKey = key;
  layer.innerHTML = !key ? '' : dismissed ? miniHtml() : popHtml();
  if (key.startsWith('pop') && !hadFocus) layer.querySelector('[data-href=pw]')?.focus();
}

function popHtml() {
  return `<div class="vote-pop hostlock-pop" role="dialog" aria-label="관리자 비밀번호">
    <section class="card stack hostlock-card">
      <h3>🔒 관리자 비밀번호</h3>
      <p class="muted">진행하려면 관리자 비밀번호를 넣어 주세요. 이 컴퓨터는 기억해 두어서 새로 고쳐도 다시 묻지 않아요.</p>
      <input class="field" type="password" autocomplete="current-password" placeholder="비밀번호" data-href="pw" aria-label="관리자 비밀번호" />
      <button class="btn primary big" type="button" data-hact="login" ${busy ? 'disabled' : ''}>${busy ? '확인 중…' : '관리자로 들어가기'}</button>
      <button class="btn tiny hostlock-watch" type="button" data-hact="watch">구경 화면으로 쓰기 (진행은 안 해요)</button>
    </section>
  </div>`;
}

function miniHtml() {
  return '<button class="btn tiny hostlock-mini" type="button" data-hact="open">🔒 관리자 로그인</button>';
}

const actions = {
  login() {
    const pw = layer.querySelector('[data-href=pw]')?.value ?? '';
    if (!pw) return T.toast('비밀번호를 넣어 주세요', true);
    if (!T.send({ t: 'hostLogin', pw })) return;
    busy = true;
    lastKey = '';
    updateHostLock();
  },
  watch() {
    dismissed = true;
    updateHostLock();
  },
  open() {
    dismissed = false;
    updateHostLock();
  },
};
