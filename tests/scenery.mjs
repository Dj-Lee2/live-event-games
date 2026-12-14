// (2026-12-09 사장님 "게임의 디자인과 배경 등을 업그레이드") 먼 풍경(g3d-scenery.js)의 자리 — 장식이 들판(게임이 벌어지는 곳)을 침범하지 않는지
import assert from 'node:assert/strict';
import { SCENERY, sceneryLayout } from '../public/g3d-scenery.js';

for (const E of [30, 46, 90, 135, 240]) {
  const L = sceneryLayout(E, 3);
  const d = (o) => Math.hypot(o.x, o.z);
  // 언덕 · 산의 자락(가장 넓게 눌린 쪽 r·1.2)이 들판 끝보다 바깥
  for (const h of L.hills) assert.ok(d(h) - h.r * 1.2 >= E + 8, `들판 ${E}: 언덕 자락이 들판 밖(${(d(h) - h.r * 1.2).toFixed(1)})`);
  for (const p of L.peaks) assert.ok(d(p) - p.r * 1.2 >= E + 60, `들판 ${E}: 먼 산은 언덕보다 바깥`);
  assert.ok(Math.max(...L.hills.map((h) => h.h)) < Math.min(...L.peaks.map((p) => p.h)), '언덕은 먼 산보다 낮다');
  assert.ok(L.peaks.some((p) => p.snow) && L.peaks.some((p) => !p.snow), '눈 덮인 봉우리와 아닌 봉우리가 섞여 있다');
  // 하늘에 뜨는 것은 캐릭터 · 이름표 · 구조물 위(가장 높은 구조물은 동아줄 층 약 14m)
  for (const c of L.clouds) assert.ok(c.y >= 28 && Math.abs(c.z) >= E + 40 && Math.abs(c.x) <= SCENERY.WRAP, '구름 높이 · 범위(들판 바로 위는 비운다)');
  for (const b of L.balloons) assert.ok(d(b) >= E + 30 && b.y >= 12, '열기구는 들판 바깥 하늘');
  for (const b of L.birds) assert.ok(b.y >= 18 && b.r > 8, '새는 머리 위 높이');
  assert.equal(L.clouds.length, SCENERY.CLOUDS); assert.equal(L.balloons.length, SCENERY.BALLOONS); assert.equal(L.birds.length, SCENERY.BIRDS);
  assert.ok(L.sun.z < -E - 200 && L.sun.y > 60, '해는 먼 산 너머(카메라가 보는 쪽)');
  const sunA = Math.atan2(L.sun.z, L.sun.x);
  for (const p of L.peaks) assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(p.z, p.x) - sunA), Math.cos(Math.atan2(p.z, p.x) - sunA))) > 0.1, '해 앞은 골짜기(산이 가리지 않는다)');
  // 같은 씨앗이면 같은 풍경(큰 화면을 다시 열어도 산 모양이 그대로)
  assert.deepEqual(sceneryLayout(E, 3), L);
  // 폰(가벼운 풍경): 구름 절반, 열기구 · 새 없음
  const lite = sceneryLayout(E, 3, true);
  assert.equal(lite.clouds.length, SCENERY.CLOUDS_LITE); assert.equal(lite.balloons.length, 0); assert.equal(lite.birds.length, 0);
  assert.equal(lite.hills.length, L.hills.length);
}
assert.equal(sceneryLayout(5, 1).extent, 30, '아주 작은 들판도 최소 크기로');
console.log('먼 풍경 자리: 언덕 · 산 · 구름 · 열기구 · 새가 들판 밖 PASS');

// 길가 구조물(g3d-farm.js): 달리는 길과 구멍 들판, 기다리는 줄을 막지 않는다
{
  const { FARM, farmLayout } = await import('../public/g3d-farm.js');
  // 작은 판(몇 명) · 보통 · 아주 큰 판(수천 명) · 다음 단계 들판을 미리 세운 판
  const worlds = [
    { hw: 3.6, hd: 2.6, cwHalf: 3.6, zS: 24.6, zBack: 28 },
    { hw: 8.4, hd: 5.2, cwHalf: 8.4, zS: 28, zBack: 40 },
    { hw: 30, hd: 26, cwHalf: 55, zS: 72, zBack: 130 },
    { hw: 6, hd: 3.9, cwHalf: 6, zS: 26, zBack: 31, pre: { hw: 9.6, hd: 5.2, dz: -15 } },
  ];
  for (const F of worlds) {
    const L = farmLayout(F);
    const half = F.cwHalf + 0.8;
    // 울타리 · 깃발: 길 바로 바깥, 구멍 들판 끝 ~ 출발선 사이
    for (const p of [...L.fence.posts, ...L.flags]) assert.ok(Math.abs(p.x) > half && Math.abs(p.x) < half + 0.6 && p.z > F.hd && p.z < F.zS, '울타리는 길 가장자리 바로 바깥');
    assert.ok(L.fence.posts.length >= 4 && L.flags.length >= 2 && L.flags.length % 2 === 0, '울타리 · 깃발이 양쪽에');
    // 출발 기둥: 길 밖 · 만국기 줄은 가장 늘어진 곳도 사람 · 이름표(약 3m) 위
    assert.ok(L.gate.x > half && L.gate.z === F.zS && L.gate.h - L.gate.sag >= 4.6, '출발 기둥 · 만국기 높이');
    // 길가 소품(허수아비 · 건초): 길 밖, 숲 첫 줄 안쪽
    for (const o of [...L.scarecrows, ...L.bales.slice(0, 5)]) assert.ok(Math.abs(o.x) > half + 0.6 && Math.abs(o.x) < half + 3.4, '길가 소품은 길 밖');
    // 큰 구조물(풍차 · 헛간 · 사일로 · 온실): 숲 세 줄(X ~ X+6.5) 뒤
    for (const o of [L.windmill, L.barn, L.silo, L.greenhouse]) assert.ok(Math.abs(o.x) - (o.w ?? o.r * 2 ?? 0) / 2 > L.X + 7.5, '큰 구조물은 숲 뒤');
    assert.ok(L.windmill.x < 0 && L.barn.x > 0, '풍차는 왼쪽 · 헛간은 오른쪽');
    assert.deepEqual(farmLayout(F), L, '같은 판이면 같은 자리');
  }
  assert.ok(FARM.GATE_H - FARM.GATE_SAG >= 4.6);
}
console.log('길가 구조물 자리: 울타리 · 출발 기둥 · 농장이 길과 들판 밖 PASS');

// 무궁화 들판 둘레 구조물(g3d-mugung-deco.js): 달리는 들판 · 우승자 자리를 막지 않는다
{
  const { MGD, mugungDecoLayout, skipTree } = await import('../public/g3d-mugung-deco.js');
  // g3d-mugung.js layout(n) 과 같은 모양: 2명 · 60명 · 3,000명
  const fields = [{ hw: 3.3, len: 38, depth: 1.15 }, { hw: 7.15, len: 40.8, depth: 5.75 }, { hw: 42.3, len: 84, depth: 32.3 }];
  for (const Y of fields) {
    const L = mugungDecoLayout(Y, -5);
    const edgeAt = (z) => (Y.hw + 1.6) * (1 - 0.3 * (1 - Math.min(1, Math.max(0, z / Y.len))) ** 2);
    assert.ok(Math.abs(edgeAt(Y.len) - (Y.hw + 1.6)) < 1e-9 && edgeAt(0) < edgeAt(Y.len), '가장자리 선은 결승선 쪽으로 좁아진다');
    for (const f of L.flags) assert.ok(Math.abs(f.x) > edgeAt(f.z) + 0.5 && f.z > 3 && f.z < Y.len, '깃발 장대는 가장자리 선 밖 · 결승선 깃대와 떨어져');
    for (const f of L.flowers) assert.ok(Math.abs(f.x) > edgeAt(f.z) + 1.2, '꽃밭은 가장자리 선 밖');
    for (const lz of L.labels) for (const o of [...L.flags, ...L.flowers]) assert.ok(Math.abs(o.z - lz) > 1, '땅 글자(50m · 얼음) 자리에는 깃발 · 꽃을 놓지 않는다');
    for (const st of L.stands) assert.ok(Math.abs(st.x) - 0.5 > edgeAt(st.z) + 3 && st.z - MGD.STAND_LEN / 2 > 2 && st.z + MGD.STAND_LEN / 2 < Y.len, '관중석은 들판 밖 · 결승선과 출발선 사이');
    assert.ok(L.stands.length === (Y.len > 56 ? 4 : 2) && L.crowd.length >= L.stands.length * 30, '관중석 양쪽 · 관중');
    for (const c of L.crowd) assert.ok(Math.abs(c.x) >= L.standX, '관중은 관중석 위');
    assert.ok(L.gate.x > Y.hw + 1.6 && L.gate.z > Y.len && L.gate.h - MGD.SAG >= 4.3, '출발 탑은 줄 선 사람 밖 · 만국기는 머리 위');
    assert.ok(L.finish.h - MGD.SAG >= 3.2, '결승선 만국기');
    for (const b of L.balloons) assert.ok(Math.abs(b.ax + b.dx) > 10.6 && b.y > 2.8, '풍선은 우승자 자리(±10.2) 바깥 · 머리 위');
    // 나무: 관중석 앞뒤에는 심지 않고, 나머지 자리는 그대로
    const st = L.stands[0];
    assert.equal(skipTree(L, st.x, st.z), true); assert.equal(skipTree(L, -st.x, st.z + MGD.STAND_LEN), false);
    assert.equal(skipTree(L, st.x, st.z + MGD.STAND_LEN / 2 + 2), false);
    assert.deepEqual(JSON.stringify(mugungDecoLayout(Y, -5)), JSON.stringify(L), '같은 판이면 같은 자리');
  }
}
console.log('무궁화 구조물 자리: 관중석 · 깃발 · 만국기 · 풍선 · 꽃밭이 들판 밖 PASS');
