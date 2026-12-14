// 3D 게임(레이스)의 스테이지 — 2D 게임과는 별개(2026-10-17 사장님 "2D 는 2D 대로, 3D 는 3D 대로").
// 판마다 다음 스테이지로 넘어간다: 1단계 두더지굴 → 2단계 운명의 동아줄 → 3단계 구명보트 → 다시 두더지굴 …
// 그림은 game3d.js(공통)와 stage3d-mole.js · stage3d-rope.js · stage3d-boat.js 가 그린다. 여기에는 소개 카드·결과 문구·음악 분위기만 둔다.

export const MOLE = {
  id: 'mole',
  title: '두더지굴',
  desc: '고른 번호 구멍으로 15초 안에 달려가 쏙! 혼자면 안전, 같이 들어가면 엉덩이가 끼여 커다란 뿅망치가 쿵!',
  mood: 'arcade',
  words: { meSafe: '쏙! 살았다', meOut: '쿵! 날아감' },
};

export const ROPE = {
  id: 'rope',
  title: '운명의 동아줄',
  desc: '고른 번호 줄로 15초 안에 달려가 매달려요! 혼자 잡으면 다음 층으로 슝, 같이 잡으면 줄이 투둑 끊어져 추락',
  mood: 'thriller',
  words: { meSafe: '슝! 다음 층으로', meOut: '투둑! 추락' },
};

export const BOAT = {
  id: 'boat',
  title: '로아에게 가는 구명보트',
  // 2026-10-17 사장님 "구명보트에서 살아남은 사람은 같이 달리기 게임에 참가" — 섬에 닿으면 로아에게 달리기(무작위로 남은 자리만큼 — 같은 날 밤 "로아 앞에 가는 건 무작위")
  desc: '고른 번호 배로 15초 안에 달려가 올라타요! 혼자 탄 배만 로아 섬으로 날아가고, 섬에 내리자마자 로아에게 달리기 — 남은 자리만큼만 로아 앞에!',
  mood: 'comic',
  words: { meSafe: '로아 섬 도착!', meRace: '로아 앞 도착!', meOut: '풍덩! 바다로', meGate: '성문 마감! 아깝다' },
};

// 돌 굴리기(2026-10-19 사장님 — 고르는 것 없이 무작위 우승 · 장애물 1 → 7 을 멈추지 않고 굴러간다 · 마지막은 보물 신전):
// 장애물 이름(1번부터) — 무대(g3d-rock.js)의 큰 글씨와 참가자 폰 탈락 화면('흔들 통나무 다리에서 떨어졌어요')이 같이 쓴다
export const ROCK = {
  id: 'rock',
  title: '돌 굴리기',
  mood: 'thriller',
  stops: ['출발 덜컹', '흔들 통나무 다리', '가시 덤불', '점프대', '풍차 망치', '낮은 동굴', '개울'],
};

// 구슬 레이스(2026-10-19 사장님 — 고르는 것 없이 결승선 순서 · 집 안 한 바퀴: 거실 → 부엌 → 욕실 → 침실 · 같은 날 밤 탈락 없이 모두 들어오고
// 방장이 정한 등수로 들어온 사람이 우승 · 마지막은 회오리 점프대). 구간 이름(현황판 '다음 구간' · 구간 글씨)
export const MARBLE = {
  id: 'marble',
  title: '구슬 레이스',
  mood: 'arcade',
  stops: ['책장 쏟아지기', '소파 쿠션 갈림길', '로봇청소기와 고양이', '토스터 발사', '세면대 소용돌이', '샤워기 물줄기', '고리와 점프', '침대 핀볼', '회오리 점프대'],
};

export const STAGES3D = [MOLE, ROPE, BOAT];
export const stage3dById = Object.fromEntries(STAGES3D.map((t) => [t.id, t]));
export const stage3dFor = (round) => STAGES3D[(Math.max(1, round | 0) - 1) % STAGES3D.length];
