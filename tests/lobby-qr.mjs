// (2026-12-08 사장님 "새로 설계") 강당 무대 화면 한 장이 입장 QR·참가 수 → 투표 후보 → 마감 → 결과를 보여 준다.
import assert from 'node:assert/strict';
import { BANNER_QR, HALL_FOV, HALL_H, HALL_W, bannerQrOn, drawHallBanner, drawHallScreen, fitTexts, hallRevealSeconds, hallStageDims, hallVoteShot } from '../public/lobby-stage.js';
import { BANNER_W, BANNER_H, cleanBanner, defaultBanner, drawBanner } from '../public/banner.js';
import { BRAND } from '../public/brand.js';
const fake = () => {
  const texts = [];
  const g = new Proxy({ fillText(text) { texts.push(String(text)); }, measureText: (t) => ({ width: String(t).length * 30 }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true });
  return { g, texts };
};
const base = { joinHost: 'game.orfa.shop/6787', joinUrl: 'https://game.orfa.shop/6787', joined: 6 };
const items = [{ title: '가 논문', by: '예시 발표자 가' }, { title: '나 논문', by: '예시 발표자 각' }, { title: '다 논문', by: '' }];
{
  const { g, texts } = fake();
  drawHallScreen(g, { ...base, vote: { status: 'off', items, total: 0 } });
  assert.deepEqual(texts, ['휴대폰 카메라로 찍고', '강당에 들어오세요', 'game.orfa.shop/6787', '지금', '6', '명 참가']);
}
{
  const { g, texts } = fake();
  drawHallScreen(g, { ...base, vote: { status: 'open', q: '1등을 뽑아 주세요', items, total: 4, counts: null } });
  for (const want of ['투표 중', '1등을 뽑아 주세요', '4명 투표', '가 논문', '나 논문', '다 논문', '예시 발표자 가', '휴대폰 화면에서 번호를 눌러 투표해 주세요']) assert.ok(texts.includes(want), want);
  assert.ok(!texts.some((t) => /표$/.test(t) && t !== '4명 투표'), '투표 중에는 득표수가 없다');
}
{
  const { g, texts } = fake();
  drawHallScreen(g, { ...base, vote: { status: 'closed', items, total: 4, publish: true } });
  assert.ok(texts.includes('투표 마감 · 곧 결과를 발표합니다'));
  // 결과를 공개하지 않는 투표(관리자만 보기 — 처음 값): 곧 발표한다고 하지 않는다
  const priv = fake();
  drawHallScreen(priv.g, { ...base, vote: { status: 'closed', items, total: 4 } });
  assert.ok(priv.texts.includes('투표 마감 · 결과는 따로 발표합니다')); assert.ok(!priv.texts.some((t) => /표$/.test(t) && t !== '4명 투표'), '득표수는 없다');
  const again = fake();
  drawHallScreen(again.g, { ...base, voteRevealed: true, vote: { status: 'closed', items, total: 4 } });
  assert.ok(again.texts.includes('강당에 들어오세요'), '결과를 공개했다 닫은 뒤에는 입장 화면');
  const empty = fake();
  drawHallScreen(empty.g, { ...base, vote: { status: 'closed', items, total: 0 } });
  assert.ok(empty.texts.includes('강당에 들어오세요'), '표가 없는 마감(시험 흔적)은 입장 화면');
}
{
  const vote = { status: 'shown', q: 'q', items, total: 6, counts: [1, 3, 2] };
  const end = fake();
  drawHallScreen(end.g, { ...base, vote });
  for (const want of ['투표 결과', '1등', '2등', '3등', '3표', '2표', '1표']) assert.ok(end.texts.includes(want), want);
  const start = fake();
  drawHallScreen(start.g, { ...base, vote }, 0.2);
  assert.ok(!start.texts.some((t) => /등$/.test(t) || /^\d+표$/.test(t)), '발표 처음에는 등수·득표수가 아직 없다');
  const mid = fake();
  drawHallScreen(mid.g, { ...base, vote }, 1.2);
  assert.ok(mid.texts.includes('3등') && !mid.texts.includes('1등'), '꼴찌부터 발표');
  assert.ok(hallRevealSeconds(3) > 4);
}
console.log('무대 화면 입장 QR·투표·마감·결과 PASS');

// (2026-12-10 사장님 "투표판을 좀 더 키워봐 — 제목이 기니까 잘리는데 글자가 화면에 맞게 자동 축소되게")
// 긴 논문 제목도 '…' 없이 다 보인다(낱말 단위 줄바꿈 · 모든 후보 같은 글자 크기) · 아주 긴 제목만 가장 작은 크기에서 줄인다 ·
// 투표판 구도(hallVoteShot): 강당 크기 · 화면 비율이 달라도 현수막 QR 이 채팅 옆으로 보이고 투표판이 진행 줄에 가리지 않는다.
{
  // 글자 크기에 따라 폭이 달라지는 가짜 그리기 판(한 글자 = 크기의 0.95배)
  const sized = () => {
    const drawn = []; let font = '';
    const px = () => Number(/(\d+)px/.exec(font)?.[1] ?? 10);
    const g = new Proxy({ fillText(text, x, y) { drawn.push({ text: String(text), size: px(), x, y }); }, measureText: (t) => ({ width: String(t).length * px() * 0.95 }) }, {
      get: (o, k) => (k === 'font' ? font : k in o ? o[k] : () => {}),
      set: (o, k, v) => { if (k === 'font') font = v; return true; },
    });
    return { g, drawn };
  };
  const long = [
    { title: '공공데이터 연계를 통한 시설재배지 생물다양성과 내외부 환경요인의 관계 분석', by: '예시 발표자 갂' },
    { title: '공공데이터를 활용한 친환경 인증 이탈 시점과 유지 특성 구명', by: '예시 발표자 갃' },
    { title: '심토 질산은 염류로, 생물 기능은 pH로: 농업환경 실태조사 결합 분석으로 검증한 친환경 시설토양 2축 처방 규칙', by: '예시 발표자 간' },
  ];
  const titleLines = (drawn, it) => drawn.filter((d) => d.text !== it.by && d.text.length > 1 && it.title.includes(d.text));
  for (const vote of [{ status: 'open', q: '우수 논문 1등을 뽑아 주세요', items: long, total: 30 }, { status: 'closed', items: long, total: 30 }, { status: 'shown', q: 'q', items: long, total: 30, counts: [4, 9, 17], publish: true }]) {
    const { g, drawn } = sized();
    drawHallScreen(g, { ...base, vote });
    assert.ok(!drawn.some((d) => d.text.includes('…')), `${vote.status}: 긴 제목도 줄이지 않는다`);
    const sizes = new Set();
    for (const it of long) {
      const lines = titleLines(drawn, it);
      assert.equal(lines.map((l) => l.text).join(' '), it.title, `${vote.status}: 제목이 낱말 단위로 다 그려진다`);
      for (const l of lines) { sizes.add(l.size); assert.ok(l.text.length * l.size * 0.95 <= HALL_W - 100, '줄이 화면 폭 안'); assert.ok(l.y > 92 && l.y < HALL_H, '줄이 머리 띠 아래 · 화면 안'); }
    }
    assert.equal(sizes.size, 1, `${vote.status}: 모든 후보 제목이 같은 글자 크기`);
    assert.ok([...sizes][0] >= 26, `${vote.status}: 실제 논문 제목 세 편은 26px 넘게 보인다(지금 ${[...sizes][0]})`);
  }
  // 짧은 제목은 크게, 후보가 많고 아주 긴 제목은 가장 작은 크기(20)에서만 '…'
  const short = sized();
  drawHallScreen(short.g, { ...base, vote: { status: 'open', q: 'q', items, total: 1 } });
  assert.ok(short.drawn.find((d) => d.text === '가 논문').size >= 48, '짧은 제목은 크게');
  const many = Array.from({ length: 8 }, (_, i) => ({ title: `${i + 1}번 ${'아주 긴 논문 제목 낱말 '.repeat(14)}`.trim(), by: '예시 발표자 '.repeat(20).trim() }));
  const crowded = sized();
  drawHallScreen(crowded.g, { ...base, vote: { status: 'open', q: '질문 '.repeat(20), items: many, total: 1 } });
  assert.ok(crowded.drawn.some((d) => d.text.endsWith('…')), '칸에 다 못 넣는 제목은 줄인다');
  assert.ok(Math.min(...crowded.drawn.map((d) => d.size)) >= 18, '가장 작은 글자도 18px 아래로 내려가지 않는다');
  for (const d of crowded.drawn) assert.ok(d.text.length * d.size * 0.95 <= HALL_W, `화면 폭을 넘는 줄이 없다: ${d.text.slice(0, 12)}`);
  // fitTexts: 칸이 좁아지면 글자가 작아지고, 줄 수 × 줄 높이가 칸 높이 안
  const f = sized();
  const wide = fitTexts(f.g, ['가나다 라마바 사아자'], 1000, 100, { max: 50, min: 20 });
  const tight = fitTexts(f.g, ['가나다 라마바 사아자'], 200, 100, { max: 50, min: 20 });
  assert.equal(wide.size, 50); assert.deepEqual(wide.lines, [['가나다 라마바 사아자']]);
  assert.ok(tight.size < wide.size && tight.lines[0].length * tight.lh <= 100 && tight.lines[0].join(' ') === '가나다 라마바 사아자');
  console.log('무대 화면 투표판: 긴 제목 자동 축소 · 낱말 줄바꿈 · 같은 크기 PASS');
}
{
  // 구도: 바늘구멍 카메라로 판의 귀퉁이를 화면에 옮겨 본다(game3d 의 카메라와 같은 식 — fov 52, 정면, 장면을 leftInset 의 절반만큼 오른쪽으로).
  // 무대 화면은 현수막보다 앞에 있다(near) — 같은 크기라도 더 크게 보인다.
  const K = 2 * Math.tan((HALL_FOV / 2) * Math.PI / 180);
  const project = (shot, W, H, inset, x, y, near = 0) => {
    const depth = shot.z - shot.camZ - near;
    return [(W + inset) / 2 + (x / depth) * (H / K), H / 2 - ((y - shot.camY) / depth) * (H / K)];
  };
  for (const [W, H] of [[1920, 1080], [1366, 768], [1280, 720], [1280, 800], [1024, 768], [2560, 1080]]) {
    for (const [cwHalf, rightInset] of [[6, 0], [12, 0], [18, 0], [30, 0], [8.4, Math.round(Math.min(274, W * 0.2))]]) { // 강당 크기(참가 수 묶음에 따라 커진다) · 마지막은 구경 화면(오른쪽에 참가 판)
      const leftInset = Math.round(W * 0.15), left = Math.min(400, W * 0.21) + 14 + 22, right = 16 + rightInset, zBack = 10;
      const { screen, banner } = hallStageDims(cwHalf);
      for (const kind of ['vote', 'result']) {
        const shot = hallVoteShot({ kind, W, H, leftInset, rightInset, left, right, cwHalf, zBack });
        const near = banner.dz - screen.dz;
        const at = (x, y, n = 0) => project(shot, W, H, leftInset - rightInset, x, y, n);
        const what = `${kind} ${W}×${H} 강당 ${cwHalf}${rightInset ? ' 구경 화면' : ''}`;
        const [bx0, by1] = at(-screen.w / 2, screen.y - screen.h / 2, near), [bx1, by0] = at(screen.w / 2, screen.y + screen.h / 2, near);
        const [, bannerTop] = at(0, banner.y + banner.h / 2);
        assert.ok(bx0 >= left - 1 && bx1 <= W - right + 1, `${what}: 투표판이 채팅 옆 화면 안(${Math.round(bx0)}~${Math.round(bx1)})`);
        assert.ok(by1 <= H * 0.87 + 1, `${what}: 투표판 아래끝이 진행 줄 위(${Math.round(by1)}/${H})`);
        assert.ok(bannerTop >= H * 0.03 - 1 && by0 > bannerTop, `${what}: 현수막 위끝이 화면 안(${Math.round(bannerTop)})`);
        assert.ok((bx1 - bx0) / W >= (rightInset ? 0.26 : 0.36), `${what}: 투표판이 화면 폭의 36%(구경 화면 26%) 넘게(${Math.round(((bx1 - bx0) / W) * 100)}%)`);
        if (kind === 'vote') {
          const qrL = -banner.w / 2 + (BANNER_QR.x / BANNER_W) * banner.w;
          assert.ok(at(qrL, banner.y)[0] >= left - 1, `${what}: 현수막 QR 왼끝이 채팅 오른쪽(${Math.round(at(qrL, banner.y)[0])} ≥ ${Math.round(left)})`);
          assert.ok(at(banner.w / 2, banner.y)[0] <= W - rightInset + 1, `${what}: 현수막 오른끝이 화면 안(오른쪽 칸 왼쪽)`);
        } else {
          const vote = hallVoteShot({ kind: 'vote', W, H, leftInset, rightInset, left, right, cwHalf, zBack });
          assert.ok(shot.dist <= vote.dist + 1e-9, `${what}: 결과 발표는 투표 중보다 멀지 않다`);
        }
      }
    }
  }
  console.log('무대 화면 투표판 구도: 화면 비율 6 × 강당 크기 4 — QR · 투표판 · 현수막이 화면 안 PASS');
}

// (2026-12-08 사장님 "문구·글자 크기·줄 수·색을 직접 — 진짜 전자 현수막처럼") 기본 모양은 brand.js BANNER 네 줄, 관리자가 정하면 그 줄들만.
{
  const { g, texts } = fake();
  drawBanner(g, null);
  assert.deepEqual(texts, [BRAND.BANNER.TOP, BRAND.BANNER.TITLE, BRAND.BANNER.INFO, BRAND.BANNER.HOST]);
  assert.equal(defaultBanner().name, BRAND.BANNER.TITLE);
  const mine = cleanBanner({ name: ' 봄 학술대회 ', bg: '#070B09', led: false, lines: [{ text: '  환영합니다  ', size: 5, color: '#FFE08A' }, { text: '', size: 3, color: '#ffffff' }, { text: '둘째 줄', size: 2, color: '#86ccff' }] });
  assert.deepEqual(mine, { name: '봄 학술대회', bg: '#070b09', led: false, lines: [{ text: '환영합니다', size: 5, color: '#ffe08a' }, { text: '둘째 줄', size: 2, color: '#86ccff' }] });
  const custom = fake();
  drawBanner(custom.g, mine);
  assert.deepEqual(custom.texts, ['환영합니다', '둘째 줄'], '빈 줄은 그리지 않는다');
  for (const bad of [null, [], { name: '', bg: '#000000', lines: [{ text: 'a', size: 3, color: '#ffffff' }] }, { name: 'a', bg: 'red', lines: [{ text: 'a', size: 3, color: '#ffffff' }] }, { name: 'a', bg: '#000000', lines: [] }, { name: 'a', bg: '#000000', lines: [{ text: 'a', size: 9, color: '#ffffff' }] }, { name: 'a', bg: '#000000', lines: [{ text: 'a', size: 3, color: 'javascript:1' }] }, { name: 'a', bg: '#000000', lines: [{ text: '   ', size: 3, color: '#ffffff' }] }]) assert.equal(cleanBanner(bad), null);
  assert.equal(cleanBanner({ name: 'a', bg: '#000000', lines: Array.from({ length: 9 }, (_, i) => ({ text: `줄${i}`, size: 3, color: '#ffffff' })) }).lines.length, 5, '다섯 줄까지');
}
console.log('전자 현수막 기본 네 줄·직접 쓴 줄·값 검사 PASS');

// (2026-12-09 사장님 "투표 중일 때 qr 코드는 전자 현수막 좌측 여백에") 투표 중에만 현수막 왼쪽 여백에 입장 QR — 글은 가운데 그대로, QR 자리에 닿는 긴 줄만 줄어든다
{
  assert.equal(bannerQrOn({ ...base, vote: { status: 'open', items } }), true);
  for (const status of ['off', 'closed', 'shown']) assert.equal(bannerQrOn({ ...base, vote: { status, items } }), false, `${status}: 무대 화면이 QR 을 맡는다`);
  assert.equal(bannerQrOn({ ...base, vote: { status: 'open', items: items.slice(0, 1) } }), false, '후보가 둘보다 적으면 투표 화면이 아니다');
  assert.equal(bannerQrOn({ joinHost: 'x', vote: { status: 'open', items } }), false, '주소를 모르면 그리지 않는다');
  assert.equal(bannerQrOn(base), false);
  assert.ok(BANNER_QR.x >= 0 && BANNER_QR.y >= 0 && BANNER_QR.y + BANNER_QR.size <= BANNER_H, 'QR 이 현수막 높이 안');
  assert.ok(BANNER_QR.x + BANNER_QR.size < BANNER_QR.side && BANNER_QR.side * 2 < BANNER_W * 0.6, '글이 비켜 주는 폭이 QR 보다 넓고, 글 자리가 현수막의 4할 넘게 남는다');
  // 글자 폭 = 글자 수 × 크기로 치는 가짜 캔버스: 그릴 때의 글꼴 크기를 적는다
  const rec = () => {
    let font = ''; const drawn = [];
    const px = () => parseFloat(font.split(' ')[1]);
    const g = new Proxy({ fillText(t) { drawn.push([String(t), px()]); }, measureText: (t) => ({ width: String(t).length * px() }) }, { get: (o, k) => (k === 'font' ? font : k in o ? o[k] : () => {}), set: (o, k, v) => { if (k === 'font') font = v; return true; } });
    return { g, drawn };
  };
  const cfg = { name: '행사', bg: '#0e4520', led: true, lines: [{ text: '열두 글자짜리 큰 제목 한 줄', size: 5, color: '#ffffff' }, { text: '짧은 줄', size: 2, color: '#ffe08a' }] };
  const plain = rec(); drawBanner(plain.g, cfg);
  const voting = rec(); assert.equal(drawHallBanner(voting.g, { ...base, banner: cfg, vote: { status: 'open', items } }), true);
  const idle = rec(); assert.equal(drawHallBanner(idle.g, { ...base, banner: cfg, vote: { status: 'closed', items } }), false);
  assert.deepEqual(idle.drawn, plain.drawn, '투표 중이 아니면 현수막은 그대로');
  assert.equal(voting.drawn[1][1], plain.drawn[1][1], '짧은 줄은 크기가 그대로');
  assert.ok(voting.drawn[0][1] < plain.drawn[0][1], '긴 줄은 줄어든다');
  assert.ok(voting.drawn[0][0].length * voting.drawn[0][1] <= BANNER_W - BANNER_QR.side * 2 + 0.01, '줄어든 줄은 QR 자리에 닿지 않는다');
}
console.log('전자 현수막 투표 중 왼쪽 QR·글 비켜 주기 PASS');

// (2026-12-09 사장님 "캐릭터가 이동할 수 있는 범위가 너무 적어") 걸어 다닐 수 있는 강당 바닥: 통로는 뚫려 있고 객석·계단·연단은 막혀 있다
{
  const { hallFloor } = await import('../public/lobby-hall.js');
  for (const world of [{ cwHalf: 3, zS: 0, zBack: 3 }, { cwHalf: 8.4, zS: 27.8, zBack: 32.9 }, { cwHalf: 28, zS: 0, zBack: 40 }]) {
    const B = hallFloor(world);
    const blocked = (x, z) => B.blocks.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    assert.ok(B.x1 - B.x0 >= 28.9 && B.z1 - B.z0 >= 30, '강당 바닥 전체');
    assert.equal(B.lanes.length, 4, '통로 네 개(가운데 둘 · 벽 쪽 둘)');
    const seatFront = world.zS - 4, midZ = seatFront - 10;
    for (const lx of B.lanes) for (let z = B.z0 + 0.1; z < seatFront + 3; z += 0.5) assert.ok(!blocked(lx, z) && lx > B.x0 && lx < B.x1, `통로 ${lx.toFixed(1)} 는 끝까지 걸을 수 있다`);
    for (const x of [0, 4, -4, 7, 12.7, -7, -12.7]) assert.ok(blocked(x, midZ), `객석 ${x} 는 막혀 있다`);
    for (let x = B.x0 + 0.1; x < B.x1; x += 0.5) { assert.ok(!blocked(x, seatFront + 2), '객석 앞 바닥은 벽에서 벽까지'); assert.ok(!blocked(x, B.z0 + 0.3), '맨 뒷줄 뒤로 건너갈 수 있다'); }
    for (let x = -6; x <= 6; x += 0.5) assert.ok(!blocked(x, B.z1 - 0.05), '무대 바로 앞까지');
  }
}
console.log('강당 바닥 통로·객석·무대 앞 PASS');

// (2026-12-09 폰 검토 — 객석에 앉기) 누른 곳에서 가장 가까운 의자: 앉는 점은 객석(막힌 곳) 안, 드나드는 통로는 그 구역 옆 통로, 줄 앞 발 놓는 길은 다음 줄 등받이 앞
{
  const { hallFloor, hallSeat, hallSeatAt, hallSeatZone } = await import('../public/lobby-hall.js');
  const world = { cwHalf: 8.4, zS: 27.8, zBack: 32.9 };
  const B = hallFloor(world), Z = hallSeatZone(world);
  const inSeats = (x, z) => B.blocks.slice(0, 3).some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const s = hallSeat(world, 1.7, 22.4);
  assert.deepEqual([s.row, s.col], [1, 5]); assert.ok(inSeats(s.x, s.z), '앉는 점은 객석 안');
  assert.equal(s.lane, B.lanes[0], '가운데 구역 오른쪽 자리는 오른쪽 가운데 통로로'); assert.equal(hallSeat(world, -1.7, 22.4).lane, B.lanes[1]);
  assert.ok(s.cz > s.z + 0.5 && s.cz < s.z + 0.9, '발 놓는 길은 의자 바로 앞'); assert.ok(s.y > 0.2 && s.y < 0.3, '둘째 줄 방석 높이');
  const wall = hallSeat(world, 12.9, 10); assert.equal(wall.lane, B.lanes[2], '벽 쪽 끝자리는 벽 쪽 통로로'); assert.equal(hallSeat(world, 7, 10).lane, B.lanes[0]);
  assert.equal(hallSeat(world, 0, 999).row, 0); assert.equal(hallSeat(world, 0, -999).row, Z.rows - 1); assert.equal(hallSeatAt(world, 0, 20), null); assert.equal(hallSeatAt(world, 20, 0), null);
  for (let row = 0; row < Z.rows; row++) for (let col = 0; col < Z.cols; col++) { const q = hallSeatAt(world, row, col); assert.ok(inSeats(q.x, q.z) && inSeats(q.x, q.cz), `${row}/${col}`); const again = hallSeat(world, q.x, q.z); assert.deepEqual([again.row, again.col], [row, col], '앉은 자리에서 다시 찾아도 같은 의자'); }
  assert.ok(Z.frontZ > Z.front && Z.backZ < Z.back && Z.backZ > B.z0, '통로를 바꿀 때 도는 길은 객석 밖 바닥');
}
console.log('객석 의자 찾기·통로·앉는 점 PASS');