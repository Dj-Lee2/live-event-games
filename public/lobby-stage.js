// (2026-12-05 사장님 "무대 로비 C안") 대기실 전용 무대. 기존 캐릭터·게임 지형은 바꾸지 않는다.
import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from './vendor/three.min.js';
import { BANNER_W, BANNER_H, drawBanner } from './banner.js';

// (2026-12-08 사장님 "QR이 똑같은 게 2개 · 투표를 저렇게 띄우면 가상 공간에 들어가는 이유가 없다 — 새로 설계") 강당 무대 화면 한 장이
// 입장 QR · 참가 수 → 투표 후보 칸 → 마감 → 결과(꼴찌부터 막대가 차오르고 마지막에 1등)를 차례로 보여 준다.
// 오른쪽 QR 판과 2D 투표 창은 없다. QR 은 이 화면 하나뿐이고, 크기는 카메라가 무대로 다가가는 거리로 바꾼다(app.js syncStage).
export const HALL_W = 1300, HALL_H = 600;
const hallFont = (n, w = 700) => `${w} ${n}px AppFont, "Malgun Gothic", sans-serif`;
// (2026-12-10 사장님 "투표판을 좀 더 키워봐 — 제목이 기니까 잘리는데 글자가 화면에 맞게 자동 축소되게") 글을 칸에 맞춘다.
// 낱말 단위로 줄을 바꾼다(한 낱말이 칸보다 길 때만 그 낱말을 글자 단위로 나눈다).
function wrapWords(g, text, maxW) {
  const lines = [];
  let cur = '';
  for (const word of String(text ?? '').trim().split(/\s+/)) {
    if (!word) continue;
    const joined = cur ? `${cur} ${word}` : word;
    if (g.measureText(joined).width <= maxW) { cur = joined; continue; }
    if (cur) lines.push(cur);
    cur = '';
    for (const ch of word) {
      if (cur && g.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
// 여러 글(후보 제목들)이 모두 w×h 칸에 들어가는 가장 큰 글자 크기를 고른다 — 후보마다 크기가 달라 보이지 않게 한 크기로.
// 가장 작은 크기(min)로도 넘치는 글만 마지막 줄을 '…'로 줄인다. 돌려주는 값: { size, lines: [줄들, …], lh }
let fitMemo = { key: '', val: null }; // 발표 움직임은 1초에 20번 다시 그린다 — 같은 글·같은 칸이면 다시 재지 않는다
export function fitTexts(g, texts, w, h, { max = 56, min = 20, weight = 800, lhK = 1.2 } = {}) {
  g.font = hallFont(40, weight);
  // 글꼴이 늦게 도착하면 글자 폭이 달라진다 → 폭 지문을 열쇠에 넣어 다시 재게 한다
  const key = JSON.stringify([texts, Math.round(w), Math.round(h), max, min, weight, lhK, Math.round(g.measureText('가나다라 ABC abc 123').width)]);
  if (fitMemo.key === key) return fitMemo.val;
  let val = null;
  for (let size = Math.floor(max); size >= min && !val; size--) {
    g.font = hallFont(size, weight);
    const lines = texts.map((t) => wrapWords(g, t, w));
    if (lines.every((l) => l.length * size * lhK <= h)) val = { size, lines, lh: size * lhK };
  }
  if (!val) {
    g.font = hallFont(min, weight);
    const keep = Math.max(1, Math.floor(h / (min * lhK)));
    const lines = texts.map((t) => {
      const all = wrapWords(g, t, w);
      if (all.length <= keep) return all;
      let last = all[keep - 1];
      while (last.length > 1 && g.measureText(`${last}…`).width > w) last = last.slice(0, -1);
      return [...all.slice(0, keep - 1), `${last.trimEnd()}…`];
    });
    val = { size: min, lines, lh: min * lhK };
  }
  fitMemo = { key, val };
  return val;
}
// 한 줄 글: 폭에 맞게 글자 크기를 줄이고(찌그러뜨리지 않는다), 가장 작은 크기로도 넘치면 '…'
function fitLine(g, text, maxW, max, min, weight = 700) {
  let t = String(text ?? ''), size = max;
  for (; size > min; size--) { g.font = hallFont(size, weight); if (g.measureText(t).width <= maxW) break; }
  g.font = hallFont(size, weight);
  if (g.measureText(t).width > maxW) { while (t.length > 1 && g.measureText(`${t}…`).width > maxW) t = t.slice(0, -1); t = `${t.trimEnd()}…`; }
  return t;
}
let qrMemo = null; // { url, n, dark } — 참가 수가 바뀔 때마다 QR 을 다시 계산하지 않는다
function qrCells(url) {
  if (qrMemo?.url === url) return qrMemo;
  if (typeof globalThis.qrcode !== 'function' || !url) return null;
  const qr = globalThis.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const dark = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dark.push(qr.isDark(r, c));
  return (qrMemo = { url, n, dark });
}
function drawQr(g, url, x, y, size) {
  const qr = qrCells(url);
  if (!qr) return false;
  const quiet = 2, cell = Math.floor(size / (qr.n + quiet * 2)), full = cell * (qr.n + quiet * 2);
  const ox = Math.round(x + (size - full) / 2), oy = Math.round(y + (size - full) / 2);
  g.fillStyle = '#fff'; g.fillRect(ox, oy, full, full);
  g.fillStyle = '#000';
  for (let r = 0; r < qr.n; r++) for (let c = 0; c < qr.n; c++) if (qr.dark[r * qr.n + c]) g.fillRect(ox + (c + quiet) * cell, oy + (r + quiet) * cell, cell, cell);
  return true;
}
// 둥근 칸(옛 브라우저에는 roundRect 가 없다 — 그때는 네모로)
const roundFill = (g, x, y, w, h, r) => { if (!g.roundRect) return g.fillRect(x, y, w, h); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
// (2026-12-09 사장님 "투표 중일 때 qr 코드는 전자 현수막 좌측 여백에 생기게 해줘") 투표 중에는 무대 화면이 후보 칸으로 바뀌어
// 입장 QR 이 사라진다 — 늦게 온 사람도 찍고 들어와 투표하게 그동안은 전자 현수막 왼쪽 여백에 QR 을 세운다.
// QR 은 전광판 알갱이(어두운 줄) 위에 그려 또렷하게, 현수막 글은 가운데 그대로(QR 자리에 닿는 긴 줄만 조금 줄어든다).
export const BANNER_QR = { x: 40, y: 26, size: 460, side: 540 }; // 현수막 캔버스(2496×512) 안의 자리 · side = 글이 비켜 주는 양옆 폭
export const bannerQrOn = (d) => d?.vote?.status === 'open' && (d.vote.items?.length ?? 0) >= 2 && !!d.joinUrl;
export function drawHallBanner(g, d) {
  const on = bannerQrOn(d);
  drawBanner(g, d.banner, BANNER_W, BANNER_H, on ? BANNER_QR.side : undefined);
  if (on) drawQr(g, d.joinUrl, BANNER_QR.x, BANNER_QR.y, BANNER_QR.size);
  return on;
}
// 결과 발표: 꼴찌부터 한 칸씩 막대가 차오른다(칸마다 REVEAL_STEP 초, 1등 앞에서 한 박자 쉰다)
const REVEAL_STEP = 1.3, REVEAL_PAUSE = 1.0;
export const hallRevealSeconds = (n) => n * REVEAL_STEP + REVEAL_PAUSE + 0.4;
// t: 결과 공개 뒤 지난 초(Infinity = 다 보여 준 모습)
export function drawHallScreen(g, d, t = Infinity) {
  const W = HALL_W, H = HALL_H;
  const v = d.vote ?? { status: 'off', items: [], total: 0 };
  const items = v.items ?? [], n = items.length;
  g.textBaseline = 'middle';
  const shown = v.status === 'shown' && Array.isArray(v.counts), open = v.status === 'open';
  const closed = v.status === 'closed' && v.total > 0 && !d.voteRevealed;
  if (n < 2 || !(open || shown || closed)) {
    // 입장: 왼쪽 큰 QR · 오른쪽 안내와 참가 수
    const hasQr = drawQr(g, d.joinUrl, 14, 14, 572);
    const x = hasQr ? 640 : 120;
    g.textAlign = 'left';
    g.fillStyle = '#c9dcf7'; g.font = hallFont(58); g.fillText('휴대폰 카메라로 찍고', x, 110);
    g.fillStyle = '#fff'; g.font = hallFont(84, 800); g.fillText('강당에 들어오세요', x, 210, 630);
    g.fillStyle = '#8fc1ff'; g.font = hallFont(40); g.fillText(d.joinHost ?? '', x, 315, 620);
    g.fillStyle = '#1f6fe8'; roundFill(g, x, 390, 620, 170, 28);
    g.fillStyle = '#fff'; g.font = hallFont(46); g.fillText('지금', x + 40, 478);
    g.fillStyle = '#fff'; g.font = hallFont(120, 800); g.textAlign = 'right'; g.fillText(String(d.joined ?? 0), x + 400, 480);
    g.fillStyle = '#fff'; g.font = hallFont(46); g.textAlign = 'left'; g.fillText('명 참가', x + 420, 484);
    return;
  }
  // 머리 띠: 상태 · 질문 · 투표한 사람 수
  const HEAD = 92;
  g.fillStyle = shown ? '#1b64da' : closed ? '#4e5968' : '#1f6fe8'; g.fillRect(0, 0, W, HEAD);
  const label = shown ? '투표 결과' : closed ? (v.publish ? '투표 마감 · 곧 결과를 발표합니다' : '투표 마감 · 결과는 따로 발표합니다') : '투표 중';
  const totalText = `${v.total ?? 0}명 투표`;
  g.textAlign = 'right'; g.font = hallFont(48, 800); g.fillStyle = '#fff'; g.fillText(totalText, W - 30, 48);
  const totalW = g.measureText(totalText).width;
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = hallFont(52, 800); g.fillText(label, 30, 48);
  if (!closed) {
    const qx = 30 + g.measureText(label).width + 34, qw = W - 30 - totalW - 34 - qx;
    g.fillStyle = '#e8f3ff';
    if (qw > 120) g.fillText(fitLine(g, v.q ?? '', qw, 40, 26), qx, 50);
  }
  // 후보 칸: 한 줄에 한 후보(번호 · 제목 · 소속) — 긴 논문 제목이 옆으로 길게 읽히게. 5개부터는 두 줄로 나눈다.
  // 제목은 칸에 맞게 글자가 줄어든다(fitTexts — 모든 후보 같은 크기). 결과는 같은 칸에 막대가 왼쪽부터 차오르고 오른쪽에 등수 · 득표.
  const cols = n > 4 ? 2 : 1, rowsN = Math.ceil(n / cols), gap = 10, side = 16;
  const top = HEAD + 12, bot = H - (open ? 54 : 12);
  const cw = (W - side * 2 - gap * (cols - 1)) / cols, ch = (bot - top - gap * (rowsN - 1)) / rowsN;
  const counts = shown ? v.counts : [], max = Math.max(1, ...counts);
  const rank = (i) => 1 + counts.filter((c) => c > (counts[i] ?? 0)).length;
  // 발표 순서: 꼴찌부터(같은 등수는 번호 뒤쪽부터), 1등은 한 박자 쉬고
  const order = items.map((_, i) => i).sort((p, q) => rank(q) - rank(p) || q - p);
  const startOf = (i) => order.indexOf(i) * REVEAL_STEP + (rank(i) === 1 ? REVEAL_PAUSE : 0);
  const r = Math.min(40, ch * 0.3), pad = Math.min(22, ch * 0.17), vpad = Math.min(10, ch * 0.08);
  const k1 = Math.min(1, ch / 130); // 낮은 칸(후보가 많을 때)은 등수 · 득표 글자도 작게
  const tallyW = shown ? Math.round((cols > 1 ? 150 : 200) * Math.max(0.8, k1)) : 0;
  const tx = pad + 2 * r + pad, tw = cw - tx - pad - tallyW;
  const bySize = Math.round(Math.max(20, Math.min(30, ch * 0.19))), byH = items.some((it) => it.by) ? bySize * 1.25 : 0;
  const fit = fitTexts(g, items.map((it) => it.title), tw, ch - vpad * 2 - byH, { max: Math.min(64, ch * 0.46), min: 20 });
  items.forEach((it, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x0 = side + (cw + gap) * col, y0 = top + (ch + gap) * row;
    const k = shown ? Math.max(0, Math.min(1, (t - startOf(i)) / (REVEAL_STEP - 0.3))) : 0; // 이 칸 막대가 찬 정도
    const done = shown && k >= 1, win = done && rank(i) === 1;
    g.fillStyle = win ? '#fff4d6' : '#ffffff'; roundFill(g, x0, y0, cw, ch, 20);
    if (shown) {
      const bw = Math.round(cw * ((counts[i] ?? 0) / max) * (1 - (1 - k) ** 3));
      if (bw > 0) { g.fillStyle = win ? '#ffd45e' : '#cfe2fb'; roundFill(g, x0, y0, bw, ch, 20); }
    }
    g.fillStyle = win ? '#b07d00' : '#1f6fe8';
    g.beginPath(); g.arc(x0 + pad + r, y0 + ch / 2, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = hallFont(Math.round(r * 1.3), 800); g.textAlign = 'center'; g.fillText(String(i + 1), x0 + pad + r, y0 + ch / 2 + r * 0.06);
    const lines = fit.lines[i] ?? [], block = lines.length * fit.lh + (it.by ? byH : 0);
    let y = y0 + (ch - block) / 2 + fit.lh / 2;
    g.textAlign = 'left'; g.fillStyle = '#191f28'; g.font = hallFont(fit.size, 800);
    for (const line of lines) { g.fillText(line, x0 + tx, y); y += fit.lh; }
    if (it.by) { g.fillStyle = win ? '#5c4a12' : '#5c6877'; g.fillText(fitLine(g, it.by, tw, bySize, 18), x0 + tx, y - fit.lh / 2 + byH / 2 + 2); }
    if (done) {
      g.textAlign = 'right';
      g.fillStyle = win ? '#8a5a00' : '#4e5968'; g.font = hallFont(Math.round((win ? 44 : 34) * k1), 800); g.fillText(`${rank(i)}등`, x0 + cw - pad, y0 + ch * 0.3);
      g.fillStyle = '#191f28'; g.font = hallFont(Math.round(50 * k1), 800); g.fillText(`${counts[i] ?? 0}표`, x0 + cw - pad, y0 + ch * 0.68);
    }
  });
  if (open) { g.textAlign = 'center'; g.fillStyle = '#c9dcf7'; g.font = hallFont(36); g.fillText('휴대폰 화면에서 번호를 눌러 투표해 주세요', W / 2, H - 26); }
}

// 무대 치수(강당 크기에 따라 커진다 — 아래 createLobbyStage 와 game3d.js 가 같이 쓴다)
export const hallStageDims = (cwHalf) => {
  const width = Math.max(22, Math.min(54, cwHalf * 1.8 + 12)), scale = Math.max(1, Math.min(1.8, width / 25));
  return { width, scale, screen: { w: 13 * scale, h: 6 * scale, y: 1.0 + 3 * scale, dz: -0.9 }, banner: { w: 19.5 * scale, h: 4 * scale, y: 9.9 * scale, dz: 0.7 } };
};
export const HALL_FOV = 52;
// (2026-12-10 사장님 "투표판을 좀 더 키워봐") 투표판이 떠 있는 동안의 큰 화면 구도를 무대 치수로 계산한다 —
// 강당 크기(참가 수 30명 ~ 1000명)와 화면 비율(16:9 · 16:10 · 4:3)이 달라도 같은 모양으로, 다가갈 수 있는 데까지 다가간다.
// (정해 둔 배율 lobbyFit 로는 큰 강당에서 카메라가 객석 뒤에 머물러 투표판이 작게 보였다.)
//   vote(투표 중 · 마감): 전자 현수막 왼쪽 입장 QR 이 채팅(left px) 옆으로 다 보이고, 현수막 위끝 ~ 무대 화면 아래끝이 한 화면에
//   result(결과 발표): 무대 화면(투표판)이 채팅 옆으로 꽉 차게 — 현수막 양옆 빈 곳은 화면 밖으로 나가도 된다(높이는 다 보인다)
// W · H = 화면 크기(px), leftInset · rightInset = 왼쪽 채팅 · 오른쪽 칸(구경 화면의 참가 판) 때문에 장면을 민 폭(game3d — 그 차이의 절반만큼 밀린다),
// left · right = 비워 둘 왼쪽 · 오른쪽(px — 오른쪽 칸이 있으면 그 폭까지)
// 돌려주는 값: 카메라 자리(camY · camZ)와 볼 곳(lookY · z — 현수막 판 위), dist = 판까지 거리
export function hallVoteShot({ kind, W, H, leftInset = 0, rightInset = 0, left = 0, right = 0, cwHalf, zBack }) {
  const { screen, banner } = hallStageDims(cwHalf);
  const K = 2 * Math.tan((HALL_FOV / 2) * Math.PI / 180); // 거리 1 에서 화면 높이에 담기는 길이
  const cx = (W + leftInset - rightInset) / 2; // 무대 가운데가 놓이는 화면 x
  const roomL = Math.max(60, cx - left), roomR = Math.max(60, W - right - cx);
  const near = banner.dz - screen.dz; // 무대 화면은 현수막보다 이만큼 앞(카메라 쪽)에 있다 — 그만큼 크게 보인다
  const top = banner.y + banner.h / 2 + 0.35, bottom = screen.y - screen.h / 2 - 0.2; // 현수막 틀 위끝 · 무대 화면 틀 아래끝
  const qrLeft = banner.w / 2 - (BANNER_QR.x / BANNER_W) * banner.w; // 가운데에서 QR 왼끝까지
  // 가로(현수막 판까지 거리로): 투표 중 = 왼쪽은 QR 왼끝 · 오른쪽은 현수막 틀까지, 결과 = 무대 화면 양끝
  const wide = kind === 'result'
    ? near + ((screen.w / 2 + 0.45) * H) / (K * Math.min(roomL, roomR))
    : Math.max(((qrLeft + 0.15) * H) / (K * roomL), ((banner.w / 2 + 0.35) * H) / (K * roomR));
  // 세로: 현수막 위끝이 화면 위 3% 아래, 무대 화면 아래끝이 화면 아래 13% 위(진행 줄 — 마우스를 움직이면 뜬다 — 이 투표판을 덮지 않게)
  const UP = 0.5 - 0.03, DOWN = 0.5 - 0.13;
  const tall = (top - bottom + DOWN * K * near) / ((UP + DOWN) * K);
  const dist = Math.max(wide, tall);
  const lookY = ((top - UP * K * dist) + (bottom + DOWN * K * (dist - near))) / 2; // 두 한계의 가운데(여유가 있으면 위아래로 고르게 남는다)
  const z = zBack + 4.5 + banner.dz; // 현수막 판의 z
  return { camY: lookY, camZ: z - dist, lookY, z, dist }; // 정면에서 본다(눈높이 = 볼 곳 높이)
}

// slow: 폰(내 캐릭터 따라가기) — 참가 수만 바뀐 무대 화면은 천천히 다시 그린다(큰 그림을 그래픽 카드에 올릴 때마다 장면이 한 번씩 멈칫한다)
export function createLobbyStage(scene, world, { slow = false } = {}) {
  const meshes = [], textures = [];
  const { width, scale } = hallStageDims(world.cwHalf);
  const z = world.zBack + 4.5;
  const add = (geo, material, x, y, dz, angle = 0) => {
    const m = new Mesh(geo, material);
    m.position.set(x, y, z + dz);
    m.rotation.y = angle;
    scene.add(m); meshes.push(m);
    return m;
  };
  const wood = new MeshLambertMaterial({ color: 0xc7955b });
  const trim = new MeshLambertMaterial({ color: 0x8d643d });
  const bezel = new MeshLambertMaterial({ color: 0x141414 });
  add(new BoxGeometry(width, 0.65, 5.5 * scale), wood, 0, 0.35, 0);
  add(new BoxGeometry(width, 0.3, 0.35), trim, 0, 0.8, -2.8 * scale);
  for (const x of [-width / 2 + 0.3, width / 2 - 0.3]) add(new BoxGeometry(0.5, 6.7 * scale, 0.5), trim, x, 3.8 * scale, 1.4);
  const screens = [], avoid = [];
  const screen = (w, h, x, y, dz, ry = Math.PI) => {
    avoid.push({ x, y, z: z + dz, w, h });
    const canvas = document.createElement('canvas'); const banner = screens.length === 1;
    // 전자 현수막은 검은 전광판 틀, 무대 화면은 나무 틀
    if (banner) add(new BoxGeometry(w + 0.7, h + 0.7, 0.3), bezel, x, y, dz + 0.05, ry);
    else add(new BoxGeometry(w + 0.32, h + 0.32, 0.22), trim, x, y, dz, ry);
    canvas.width = banner ? BANNER_W : HALL_W; canvas.height = banner ? BANNER_H : HALL_H;
    const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
    textures.push(texture);
    const m = add(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: texture, side: 2, depthTest: false, depthWrite: false }), x, y, dz - 0.14, ry);
    // 인원이 많아도 이름표·아바타가 안내 화면 앞에 겹치지 않게 마지막에 그린다.
    m.renderOrder = 100;
    screens.push({ canvas, texture, mesh: m });
  };
  // (2026-12-06 사장님 "행사장 느낌 · 무대 단상") 화면을 단상 위로 올려 가리지 않는다.
  // (2026-12-08 "진짜 전자 현수막처럼") 위에는 전자 현수막을 무대 폭 가까이 길게(글·크기·색은 관리자가 정한다 — banner.js).
  // (2026-12-08 "새로 설계") 그 아래 무대 화면은 단상 바로 위부터 현수막 밑까지 크게 — 입장 QR·투표·결과가 모두 여기 뜬다.
  screen(13 * scale, 6 * scale, 0, 1.0 + 3 * scale, -0.9);
  screen(19.5 * scale, 4 * scale, 0, 9.9 * scale, 0.7);
  let last = '', lastCore = '', lastBanner, at = -Infinity, pending = null, lastStatus, reveal = null, lastData = null;
  const stopReveal = () => { if (reveal) clearInterval(reveal.timer); reveal = null; };
  function paint(s, draw) {
    const g = s.canvas.getContext('2d');
    g.fillStyle = '#191f28'; g.fillRect(0, 0, s.canvas.width, s.canvas.height);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    draw(g); s.texture.needsUpdate = true;
  }
  function update(d) {
    if (!d.joinHost) return;
    // 현수막은 글·색이 바뀔 때만 다시 그린다(사람이 들어올 때마다 큰 현수막 그림을 다시 올리지 않는다)
    // 투표 중에는 왼쪽 여백에 입장 QR(drawHallBanner)
    const bannerKey = JSON.stringify([d.banner ?? null, bannerQrOn(d) ? d.joinUrl : '']);
    if (bannerKey !== lastBanner) { lastBanner = bannerKey; paint(screens[1], g => drawHallBanner(g, d)); }
    const core = JSON.stringify([d.joinHost, d.joinUrl, d.vote, d.voteRevealed]);
    const key = `${core}|${d.joined}`;
    if (key === last) return;
    // 투표 상태가 바뀌면 0.5초 안에, 참가 수만 바뀌었으면 폰에서는 3초에 한 번만
    const gap = slow && core === lastCore ? 3000 : 500;
    if (performance.now() - at < gap) {
      clearTimeout(pending);
      pending = setTimeout(() => { pending = null; update(d); }, gap - (performance.now() - at));
      return;
    }
    last = key; lastCore = core; at = performance.now();
    lastData = d;
    // 결과 공개를 이 화면이 지켜보던 중에 받았을 때만 발표 움직임(새로 들어온 화면은 다 보여 준 모습부터)
    const status = d.vote?.status;
    if (status !== 'shown') stopReveal();
    else if (lastStatus !== undefined && lastStatus !== 'shown' && !reveal) {
      const from = performance.now(), total = hallRevealSeconds(d.vote.items.length);
      reveal = { from, timer: setInterval(() => {
        const t = (performance.now() - from) / 1000;
        paint(screens[0], g => drawHallScreen(g, lastData, t));
        if (t > total) stopReveal();
      }, 50) };
    }
    lastStatus = status;
    paint(screens[0], g => drawHallScreen(g, d, reveal ? (performance.now() - reveal.from) / 1000 : Infinity));
  }
  return { update, avoid, dispose() {
    clearTimeout(pending); stopReveal();
    for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    for (const t of textures) t.dispose();
  } };
}
