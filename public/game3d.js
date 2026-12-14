// 3D 게임 무대 — 2D 게임과 별개인 '3D 레이스'. 방송에 나가는 큰 화면(방장 화면)에서만 그린다. (2026-10-17 사장님)
// 사장님 설명: "randomrace.net 같은 그래픽. 숫자를 고르면 3·2·1 하고 10초 동안 각자 고른 곳으로 달려간다.
//   달리는 동안 카메라가 사람들을 따라간다." 마무리 연출은 스테이지마다 다르다
//   (두더지굴 stage3d-mole.js · 동아줄 stage3d-rope.js · 구명보트 stage3d-boat.js). 구명보트 판은 섬에 내린 사람이 로아에게 달리고
//   (g3d-finale.js — 정해진 수만 선착순으로 로아 앞에), 우승 장면은 로아(로아)가 선물상자를 준다.
//
// 장면(data.scene): pre 대기실 · round 판 소개(ready)·숫자 고르기 · reveal 레이스 · rps/rpsReveal 결승 가위바위보 · done 우승
// 이 파일: 그리기 바탕(빛·땅·숲·출발선), 캐릭터, 카메라(따라가기·크게 비추기), 글씨(이름표·큰 글씨·현황판),
//   대기실·판·결승·우승 장면, 레이스의 공통 부분(누가 어느 칸으로 언제 도착하나).
// 서버는 앞 150명만 이름·고른 숫자를 준다. 나머지는 이름 없는 캐릭터로 채워 칸마다 들어간 수(last.counts)에 맞춘다
// — 칸마다의 결과(혼자·겹침·빈 칸)는 늘 서버와 같다.
// 쓰는 법은 2D 무대(stage.js)와 같다: new Game3D(), mount(자리), sync(data), onSound, onMoment.

import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DynamicDrawUsage,
  Euler,
  Fog,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from './vendor/three.min.js';
import { lookFor, lookFromSpec, rpsIcon } from './sprites.js';
import { HALL_FOV, createLobbyStage, hallVoteShot } from './lobby-stage.js';
import { createLobbyHall, hallFloor, hallSeat, hallSeatAt, hallSeatZone } from './lobby-hall.js';
import { createScenery } from './g3d-scenery.js';
import { buildFarm } from './g3d-farm.js';
import { CD, CW, GO, HIT, MID, OUT_TAG, SD, SPARK, SW, T, ZERO, back, box, clamp, ease, easeIn, fmt, hash, lerp, lum, merge, poly, polyAt, rng, short, smooth, turn } from './g3d-util.js';
import { MOLE3D } from './stage3d-mole.js';
import { ROPE3D, UP as ROPE_UP } from './stage3d-rope.js';
import { BOAT3D } from './stage3d-boat.js';
import { GIFT_COLORS, giftGeos } from './g3d-castle.js';
import { FINAL } from './g3d-finale.js';
import { ROCK3D, rockRadius } from './g3d-rock.js';
import { MARBLE3D } from './g3d-marble.js';
import { MUGUNG3D } from './g3d-mugung.js';
import { FLAT, STAMP, stampedPose } from './g3d-stamp.js';
import { ACTORS, ENTRANCES, actorPose, buildGear, entrance, line, placeGear } from './g3d-villain.js';

// 참가자 폰 대기실 카메라(내 캐릭터 뒤): back 뒤로 · up 높이 · 보는 곳 ahead 앞 · lookUp 높이 · fov 시야각
const PX_STEPS = [1.25, 1, 0.75, 0.6]; // 폰 3D 화질 단계(화면 배율) — 버벅이면 한 단계씩 낮춘다
const PLAZA_WALK = 4.4; // 조이스틱으로 걷는 빠르기(초당 칸) — 0~1 좌표로는 0.15/초쯤이라 서버 속도 제한(PLAZA_SPEED 0.38) 안쪽
const LOBBY_FOLLOW = { back: 9, up: 5.4, ahead: 4, lookUp: 1.5, fov: 60 };
const LOBBY_FOLLOW_TALL = { back: 18, up: 8.5, ahead: 6, lookUp: 3.4, fov: 60 };

// 스테이지(판 연출): stages3d.js 의 id 와 같다
const CONCEPTS = { mole: MOLE3D, rope: ROPE3D, boat: BOAT3D };

// ── 맵 잇기(2026-10-18 사장님 "스테이지가 끝나면 나오는 상황판 화면을 없애 줘. 바로 두더지판이 끝나면 바로 달려서 줄다리기판으로 가서
//    줄을 잡고 줄다리기가 끝나면 바로 배를 타는 거야" · "줄다리기판에서 하늘로 올라가는데 하늘에 배를 놓아 줘" · "맵을 이어서 해 달라는 말이야") ──
// 미리 고른 3D 게임은 맵 하나로 이어진다: 출발선 → 1단계 두더지굴 → (달리기 길) → 2단계 동아줄 → (줄을 타고 하늘 위 다음 층으로)
// → 3단계 구명보트(다음 층 앞 구름 바다 위 선착장) → 로아 섬. 판마다 무대를 새로 짓되 앞 장면에 이어 붙인다:
//   1단계 맵에는 두더지굴 앞쪽(−z)에 동아줄 들판을 미리 세워 두고(움직이지 않는 모습),
//   2단계는 1단계 맵(땅·숲·두더지굴 구멍)을 그대로 뒤쪽(+z)으로 옮겨 쓰고, 미리 세운 자리에 진짜 동아줄 들판을 짓는다,
//   2단계 맵에는 하늘 위 다음 층 앞쪽에 3단계 하늘 맵(다리 · 구름 바다 위 선착장과 구명보트 · 로아 섬)을 미리 세워 두고(다음 층이 보일 때부터),
//   3단계는 하늘 위 맵 — 동아줄 다음 층 발판을 땅 높이로 내려 뒤쪽에 두고, 그 앞에 다리와 구름 바다 위 선착장(구명보트)을 짓는다.
// 살아남은 사람은 앞 장면에서 서 있던 자리에서, 카메라는 보던 자리에서(LINK_HOLD 초 동안 그대로) 다음 레이스를 시작한다.
// 이어 붙인 순간 달라지는 게 없게: 하던 말(말풍선)은 남은 시간 동안 그대로, 먼 데 안개는 앞 맵 원점 기준(fogRef)으로 잰다.
// 두더지굴 들판 앞 끝 ~ 동아줄 들판 뒤 끝(달리기 길) — 2026-10-18 사장님 "줄타기장과 두더지굴이 너무 가까워서 다음 맵이 보이는 게 별로"로
// 12 → 30m(보통 판 출발선 ~ 들판 22~46m 와 비슷하게 달린다). 미리 세운 동아줄(줄·번호표·지렛대)도 1단계가 끝날 때부터 보인다(preShow).
const LINK_GAP = 30;
const SKY_GAP = 12; // 다음 층 앞 끝 ~ 선착장(다리) — 다음 층에서 배까지 달리는 거리가 보통 판(출발선 ~ 들판)과 비슷하게
const LINK_HOLD = 1.2; // 이어 붙인 장면 처음에 앞 장면 카메라를 그대로 잡고 있는 시간
const SKY_SEA = '#f3efff'; // 하늘 맵 구름 바다
const SKY_FIELD = ['#ebe4ff', '#e3daff']; // 하늘 맵 선착장 바닥
const SKY_BRIDGE = '#efe6ff'; // 다음 층 발판과 같은 색 다리

// 칸 n 개 들판의 칸 자리 — 1번은 출발선에서 봐서 왼쪽 맨 앞(buildWorld 와 미리 세우는 다음 들판이 같이 쓴다)
function fieldHoles(n) {
  const cols = n ? clamp(Math.ceil(Math.sqrt(n * 1.6)), 1, n) : 0;
  const rows = n ? Math.ceil(n / cols) : 0;
  const hw = (cols * CW) / 2;
  const hd = (rows * CD) / 2;
  const list = [null];
  const grid = new Int32Array(Math.max(1, cols * rows));
  for (let k = 1; k <= n; k++) {
    const r = Math.floor((k - 1) / cols);
    const c = (k - 1) % cols;
    const inRow = r === rows - 1 ? n - r * cols : cols;
    list.push({ k, r, c, x: (c - (inRow - 1) / 2) * CW, z: hd - CD / 2 - r * CD, kind: 'empty' });
    grid[r * cols + c] = k;
  }
  const maxR = Math.max(1, Math.hypot(hw, hd));
  for (let k = 1; k <= n; k++) list[k].ripple = Math.hypot(list[k].x, list[k].z) / maxR;
  return { n, cols, rows, hw, hd, holes: list, grid };
}
const TOP = 0.68; // 넓은 화면에서 위쪽은 큰 글씨·남은 시간 자리로 비운다

const MIDM = new Matrix4().makeTranslation(0, -MID, 0);
const _m = new Matrix4();
const _l = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, 'YXZ');
const _le = new Euler(0, 0, 0, 'XYZ');
const _p = new Vector3();
const _s = new Vector3();
const _v = new Vector3();
const _one = new Vector3(1, 1, 1);
const _c = new Color();

// 대기실 무대 크기: 사람이 늘면 몇 번만 다시 짓는다
const lobbyBucket = (n) => (n <= 30 ? 30 : n <= 100 ? 100 : n <= 300 ? 300 : 1000);

// 같은 번호를 고른 사람끼리 한마디(2026-10-17 밤 사장님 "중복된 번호를 선택한 사람들 중에 랜덤으로 자신과 중복된 사람의 이름을 말하면서
// 짧은 대사를 하게 — 예: 봇1, 봇2가 3번을 선택했다면 봇2가 '야 봇1 나가!'") — 상대 이름은 [조교] 같은 꼬리표를 빼고 부른다
const CLASH_LINES = [(n) => `야 ${n} 나가!`, (n) => `${n}! 내 자리야!`, (n) => `아 ${n} 비켜!`, (n) => `${n} 너 왜 따라 해?!`, (n) => `${n} 저리 가!`, (n) => `${n}?! 너도 여기야?`, (n) => `${n} 때문에 망했어!`, (n) => `${n} 빠져!`];
const CLASH_MAX = 6; // 판마다 한마디 하는 칸 수(말풍선이 너무 많지 않게)
// 명장면 다시 보기(2026-10-18 밤 사장님 "명장면 다시 보기: 판이 끝나면 가장 극적인 순간을 한 번 더 보여 줍니다 — 이거 두 개만 만들면 될 거 같아"):
// 큰 화면이 장면마다 가장 극적인 순간 하나를 점수와 함께 적어 두었다가(noteReel), 우승 장면이 끝나고 WAIT 초 뒤 가장 높은 순간을 한 번 다시 보여 준다.
// 그 장면을 같은 결과·같은 연출 주사위로 다시 지어 그 순간 앞까지 소리 없이 빨리 감고(FF 초씩 · 어두운 화면에 제목) 그 순간만 보통 빠르기로.
const REEL = { WAIT: 3, FF: 0.05, FF_STEPS: 30, CARD: 1.6 }; // CARD: 제목 화면을 적어도 이만큼(초) — 앞부분 순간은 빨리 감기가 금방 끝난다
const callName = (s) => String(s ?? '').replace(/^\[[^\]]*\]\s*/, '');

// 채팅 말풍선(2026-10-18 밤 사장님 "채팅을 입력하면 캐릭터 위로 채팅이 뜨게" · "어차피 캐릭터들이 자동으로 말하는 것도 있잖아"):
// 보낸 사람 캐릭터 머리 위에 자동 한마디와 같은 흰 말풍선. 서버는 지금처럼 방송 화면에만 채팅을 보낸다(폰은 내가 보낸 말만 내 캐릭터 위에).
// 장면 주사위·장면 시각(tau)은 쓰지 않는다 — 방송과 폰의 연출이 갈라지지 않게. 한꺼번에 MAX 개까지(몰리면 새 말풍선은 건너뛴다 — 채팅창에는 다 뜬다)
const CHAT_SAY = { LIFE: 5, MAX: 10 };

// 캐릭터 부품(발밑 = 원점, 얼굴 = +z). 몸에 붙은 부품은 자세 행렬 하나로, 팔다리는 관절에서 돌린다.
// 생김새(머리 모양·색·옷·선글라스)는 2D 캐릭터(sprites.js)와 같은 규칙으로 id 마다 정해진다.
function charGeos() {
  const top = () => box(0.64, 0.17, 0.6, 0, 1.3, -0.01);
  const nape = (h) => box(0.64, h, 0.14, 0, 1.32 - h / 2, -0.24);
  const spike = (rz, x) => new BoxGeometry(0.15, 0.22, 0.15).rotateZ(rz).translate(x, 1.47, 0.02);
  const eye = (x) => box(0.08, 0.13, 0.02, x, 1.04, 0.275);
  const mouth = () => box(0.12, 0.035, 0.02, 0, 0.88, 0.275);
  // 반달 눈: 두 획이 위에서 만나는 ^ · 웃는 입 아래 테두리 모서리(아래 가운데 → 윗입술 끝으로 비스듬히)
  const happy = (x) => merge([new BoxGeometry(0.085, 0.032, 0.02).rotateZ(0.62).translate(x - 0.03, 1.035, 0.276), new BoxGeometry(0.085, 0.032, 0.02).rotateZ(-0.62).translate(x + 0.03, 1.035, 0.276)]);
  const corner = (k) => new BoxGeometry(0.082, 0.022, 0.02).rotateZ(k * 0.785).translate(k * 0.0725, 0.88, 0.276);
  const prong = (x, z) => box(0.09, 0.15, 0.09, x, 1.6, z);
  return {
    body: box(0.46, 0.42, 0.3, 0, 0.55, 0),
    head: box(0.6, 0.54, 0.54, 0, 1.02, 0),
    hairShort: merge([top(), nape(0.3)]),
    hairLong: merge([top(), box(0.66, 0.66, 0.16, 0, 0.98, -0.25)]),
    hairBun: merge([top(), nape(0.3), box(0.26, 0.22, 0.26, 0, 1.47, -0.12)]),
    hairSpiky: merge([top(), nape(0.28), spike(0.45, -0.18), spike(0, 0), spike(-0.45, 0.18)]),
    face: merge([eye(-0.13), eye(0.13), mouth()]),
    shades: merge([box(0.54, 0.13, 0.03, 0, 1.05, 0.28), mouth()]),
    // 활짝 웃는 얼굴(로아 — 2026-10-17 사장님 "로아의 얼굴은 밝게 웃는 얼굴로, 선글라스 없애고"):
    // 반달 눈(^ ^) · 크게 벌린 웃는 입(진한 테두리 + 빨간 입속) · 분홍 볼
    smile: merge([happy(-0.13), happy(0.13), box(0.2, 0.022, 0.02, 0, 0.918, 0.276), box(0.09, 0.022, 0.02, 0, 0.852, 0.276), corner(-1), corner(1)]),
    smileIn: merge([box(0.16, 0.024, 0.012, 0, 0.895, 0.271), box(0.1, 0.024, 0.012, 0, 0.872, 0.271)]),
    blush: merge([box(0.085, 0.04, 0.012, -0.205, 0.93, 0.272), box(0.085, 0.04, 0.012, 0.205, 0.93, 0.272)]),
    bib: box(0.2, 0.3, 0.02, 0, 0.6, 0.152),
    tie: box(0.07, 0.24, 0.02, 0, 0.6, 0.166),
    skirt: box(0.56, 0.2, 0.38, 0, 0.36, 0),
    crown: merge([box(0.5, 0.13, 0.5, 0, 1.47, 0), prong(-0.19, 0.19), prong(0.19, 0.19), prong(-0.19, -0.19), prong(0.19, -0.19)]),
    hatStraw: merge([box(0.92, 0.055, 0.86, 0, 1.42, 0), box(0.53, 0.23, 0.51, 0, 1.55, 0)]),
    hatCap: merge([box(0.63, 0.19, 0.59, 0, 1.45, 0), box(0.52, 0.045, 0.32, 0, 1.39, 0.3)]),
    hatScarf: merge([box(0.68, 0.17, 0.66, 0, 1.44, 0), box(0.18, 0.35, 0.12, 0.27, 1.25, -0.23)]),
    hatWide: merge([box(1.18, 0.07, 1.06, 0, 1.43, 0), box(0.53, 0.21, 0.51, 0, 1.55, 0)]),
    hatCarrot: merge([box(0.58, 0.32, 0.56, 0, 1.52, 0), box(0.12, 0.17, 0.12, 0, 1.76, 0)]),
    heldHoe: merge([box(0.055, 0.46, 0.06, 0.07, -0.42, 0.12), box(0.31, 0.055, 0.07, -0.07, -0.64, 0.12)]),
    heldSpade: merge([box(0.05, 0.39, 0.05, 0.07, -0.39, 0.12), box(0.18, 0.21, 0.07, 0.07, -0.65, 0.12)]),
    heldCan: merge([box(0.31, 0.27, 0.23, 0.08, -0.42, 0.2), box(0.22, 0.07, 0.1, -0.19, -0.37, 0.2), box(0.08, 0.23, 0.08, 0.24, -0.31, 0.2)]),
    heldBasket: merge([box(0.37, 0.24, 0.25, 0.1, -0.49, 0.21), box(0.3, 0.08, 0.1, 0.1, -0.28, 0.21)]),
    heldFlower: merge([box(0.06, 0.48, 0.06, 0.08, -0.42, 0.2), box(0.28, 0.28, 0.08, 0.08, -0.7, 0.2)]),
    vestStripe: merge([box(0.06, 0.36, 0.02, -0.16, 0.58, 0.16), box(0.06, 0.36, 0.02, 0.16, 0.58, 0.16)]),
    plaidStripe: merge([box(0.05, 0.4, 0.02, -0.13, 0.55, 0.16), box(0.05, 0.4, 0.02, 0.13, 0.55, 0.16), box(0.4, 0.05, 0.02, 0, 0.55, 0.17)]),
    hatSprout: merge([box(0.69, 0.04, 0.64, 0, 1.4, 0), box(0.07, 0.22, 0.07, 0, 1.54, 0), box(0.2, 0.08, 0.12, -0.11, 1.64, 0), box(0.2, 0.08, 0.12, 0.11, 1.64, 0)]),
    arm: box(0.13, 0.38, 0.14, 0, -0.16, 0),
    leg: box(0.17, 0.34, 0.18, 0, -0.17, 0),
    shoe: box(0.19, 0.09, 0.24, 0, -0.32, 0.03),
    shadow: new CircleGeometry(0.36, 14).rotateX(-Math.PI / 2),
  };
}
const ARM_L = [-0.3, 0.72, 0];
const ARM_R = [0.3, 0.72, 0];
const LEG_L = [-0.11, 0.34, 0];
const LEG_R = [0.11, 0.34, 0];

// 뿅망치: 손잡이 끝 = 원점, 손잡이는 +y, 머리는 손잡이 끝(높이 2)에 z 방향으로 눕는다
function hammerGeos() {
  const cap = (z) => new CylinderGeometry(0.47, 0.47, 0.14, 16).rotateX(Math.PI / 2).translate(0, 2, z);
  const ring = (z) => new TorusGeometry(0.425, 0.045, 6, 20).translate(0, 2, z);
  return {
    red: new CylinderGeometry(0.42, 0.42, 1, 16).rotateX(Math.PI / 2).translate(0, 2, 0),
    yellow: merge([cap(0.53), cap(-0.53), new CylinderGeometry(0.09, 0.11, 2, 8).translate(0, 1, 0)]),
    white: merge([ring(0.2), ring(-0.2)]),
  };
}

function decorGeos() {
  return {
    trunk: new CylinderGeometry(0.13, 0.19, 1, 6).translate(0, 0.5, 0),
    crown: new IcosahedronGeometry(0.85, 0).translate(0, 1.6, 0),
    pine: new ConeGeometry(0.8, 2, 7).translate(0, 1.8, 0),
    rock: new DodecahedronGeometry(0.38, 0).scale(1, 0.7, 1).translate(0, 0.16, 0),
    bush: new IcosahedronGeometry(0.5, 0).scale(1, 0.72, 1).translate(0, 0.28, 0),
    flower: new SphereGeometry(0.09, 6, 5).translate(0, 0.12, 0),
  };
}

// 결과 장면(레이스·가위바위보·우승)의 연출 주사위 씨앗: 장면 열쇠 + 결과 자료(숫자별 인원·생존·저격·부활·우승자).
// 방송 화면과 참가자 폰(내 캐릭터 따라가기)이 같은 연출 — 카메라 순서·심술쟁이 등장 방식, 그래서 같은 때 같은 일 — 을 그리게 한다.
// 게임마다 결과가 달라 연출은 매번 바뀐다. 결과 장면이 아니면 null(그때는 화면마다 그냥 무작위).
function sceneSeed(d) {
  const L = d.last;
  if (!L || (d.scene !== 'reveal' && d.scene !== 'rpsReveal' && d.scene !== 'done' && d.scene !== 'rock' && d.scene !== 'marble')) return null;
  const ids = (a) => (a ?? []).map((v) => v[0]).join(',');
  const s = `${d.key}|${L.round}|${L.entrants ?? ''}|${L.survivorCount ?? ''}|${(L.counts ?? []).join(',')}|${ids(L.villain)}|${ids(L.savior)}|${ids(d.winners)}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0 || 1;
}

// ── 무대 ────────────────────────────────────────────────────

export class Game3D {
  constructor({ big = true, follow = false, gameFont = true } = {}) {
    this.big = big;
    // 참가자 폰(2026-10-18 사장님 피드백 "참가자가 QR 을 찍어 참가하면 그 핸드폰에서는 그 참가자를 쫓아가게 · 탈락하면 화면이 어두워지면서
    // 겹친 사람을 보여 줘"): 내 캐릭터를 따라가는 카메라(followShot) · 내 캐릭터가 떨어지는/되살아나는 순간 알림(meTick → meOut · meRevive) · 가벼운 화질
    this.follow = follow;
    this.meKey = '';
    this.meState = '';
    this.meOutAt = null;
    this.meGone = false;
    this.el = document.createElement('div');
    this.el.className = `stage stage3d${big ? ' big' : ''}`;
    this.gl = document.createElement('canvas');
    this.gl.className = 'stage-gl';
    this.tx = document.createElement('canvas');
    this.tx.className = 'stage-tx';
    this.el.append(this.gl, this.tx);
    this.t = this.tx.getContext('2d');
    this.data = null;
    this.key = '';
    this.meId = 0;
    this.onSound = null; // (이름) => 소리 내기
    // 앱에 알리는 순간 — 명장면 다시 보기·빨리 감기 동안에는 알리지 않는다(레이스 음악 · 다음 단계 · 결과 명단이 다시 돌지 않게).
    // 우승 장면이 끝나면(end) 큰 화면은 명장면 다시 보기를 건다
    this.momentGate = (m) => {
      if (this.replay || this.ff) return;
      if (m?.kind === 'end' && this.mode === 'final' && this.big && !this.follow && !this.reel.played && this.reel.list.length) this.reelAt = this.clock + REEL.WAIT;
      this.momentFn?.(m);
    };
    this.onMoment = null; // go(출발 — 레이스 음악) · me(내 결과) · end(결과 도장)
    this.reel = { game: '', list: [], played: false, n: 0 }; // 명장면 후보(큰 화면 — 이번 게임 장면마다 하나)
    this.reelAt = null; // 저절로 다시 보기를 시작할 때(장면 시계)
    this.replay = null; // 다시 보는 중 { best, back: 원래 장면 자료, backKey, t1 }
    this.ff = null; // 소리·알림 없이 빨리 감는 중 { to, card }
    this.replayBuilding = false;
    this.topInset = 0; // 화면 위에 덮인 안내 띠 높이(px) — 큰 글씨를 그 아래에 그린다
    this.rightInset = 0; // 화면 오른쪽에 덮인 칸 너비(px, 대기실 QR · 생존자 명단) — 장면 가운데를 그 왼쪽으로 민다
    this.offX = 0; // 지금 민 정도(px) — 칸이 나타나면 부드럽게 따라간다
    this.offApplied = 0;
    this.lobbyFrame = null; // 투표판 구도(app.js 가 정한다 — lobby-stage.js hallVoteShot)
    this.leftInset = 0; // 화면 왼쪽에 덮인 칸 너비(px, 큰 화면 대기실 채팅) — 장면을 그만큼(절반) 오른쪽으로 민다(확대는 그대로)
    this.offL = 0;
    this.lastSound = new Map();
    this.chars = [];
    this.byId = new Map();
    this.anonNext = 1;
    this.world = null;
    this.concept = MOLE3D;
    this.mode = '';
    this.rv = null; // 레이스 계획
    this.duel = null; // 결승 계획
    this.fx = []; // 화면 글자 효과(뿅! · 끼었다! · 반짝)
    this.chatSay = new Map(); // 채팅 말풍선(id → { text, at }) — 장면과 따로, 실제 시각으로 흐른다
    this.fxPrev = null; // 맵 잇기: 앞 장면 끝의 글자 효과(이어 붙는 장면이면 말풍선을 이어 간다)
    this.fogRef = new Vector3(); // 안개 거리 기준점(맵 잇기 — 앞 맵 원점이 옮겨 간 자리: 이어 붙인 순간 먼 데 안개가 바뀌지 않게)
    this.fogPrev = new Vector3();
    this.tau = 0; // 장면 시각(초) — 크게 비춘 순간에는 느리게 흐른다
    this.speed = 1; // 게임 배속(관리자가 시작할 때 고른다 — 대기실 밖 장면이 이 빠르기로 흐른다)
    this.rosterOn = false; // 관리자 화면 오른쪽에 참가자 목록이 떠 있나(떠 있으면 무대 안 실시간 순위판은 그리지 않는다 — 목록이 순위를 보인다)
    this.rosterSeen = new Map(); // 참가자 목록: 장면에 드러난 결과(id → 'out' 탈락 · 'in' 되살아남) — 결과가 장면보다 먼저 새지 않게
    this.rosterGame = '';
    this.clock = 0;
    this.W = 0;
    this.H = 0;
    this.dpr = 1;
    this.fs = 14;
    this.failed = false;
    this.loop = this.loop.bind(this);
    this.raf = 0;
    try {
      this.init();
    } catch (e) {
      this.failed = true;
      console.warn('3D 무대를 켜지 못했어요', e);
    }
    new ResizeObserver(() => this.resize()).observe(this.el);
    document.fonts?.load('bold 20px AppFont').catch(() => {});
    if (gameFont) this.wantGameFont();
  }

  // 성 앞 블록 간판은 늘 도트 글꼴(갈무리 167KB) — 게임을 쓰는 행사에서만 받는다(게임을 꺼 둔 행사의 폰은 받지 않는다 · 2026-12-09)
  wantGameFont() {
    if (this.gameFontAsked) return;
    this.gameFontAsked = true;
    document.fonts?.load('bold 12px Galmuri11').catch(() => {});
  }

  init() {
    const r = new WebGLRenderer({ canvas: this.gl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.setClearColor(0x000000, 0);
    this.renderer = r;
    this.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    const scene = (this.scene = new Scene());
    scene.fog = new Fog(0xd6f0ff, 80, 260);
    this.camera = new PerspectiveCamera(42, 16 / 9, 0.3, 1500);
    scene.add(new HemisphereLight(0xfffaf0, 0x5f9a4c, 1.6));
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(-0.45, 1, 0.55);
    scene.add(sun);
    this.mat = new MeshLambertMaterial({ color: 0xffffff });
    this.matFlat = new MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    this.matDark = new MeshBasicMaterial({ color: 0x1d1520 });
    this.matShadow = new MeshBasicMaterial({ color: 0x173012, transparent: true, opacity: 0.2, depthWrite: false });
    this.matGlow = new MeshBasicMaterial({ color: 0xffffff });
    this.matHam = {
      red: new MeshLambertMaterial({ color: 0xff3b47 }),
      yellow: new MeshLambertMaterial({ color: 0xffd23f }),
      white: new MeshLambertMaterial({ color: 0xffffff }),
    };
    const grass = new Mesh(new PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0x8bd36a }));
    grass.position.y = -0.03;
    scene.add(grass);
    this.grass = grass;
    this.G = { ch: charGeos(), ham: hammerGeos(), deco: decorGeos() };
    this.P = null; // 캐릭터 부품
    this.cap = 0;
    this.HM = null; // 뿅망치 부품
    this.hamCap = 0;
    this.decor = [];
    this.props = [];
    this.ground = null;
    this.pt = this.makeParticles(2400); // 먼지·흙·별·물보라(풍덩 물기둥이 많아서 넉넉히)
    this.camPos = new Vector3(0, 30, 40);
    this.camTgt = new Vector3();
    this.camFov = 42;
    this.shotId = '';
    this._sp = new Vector3();
    this._st = new Vector3();
    this._fp = new Vector3(); // 참가자 폰: 내 캐릭터를 따라가는 카메라 자리·보는 곳(잠깐 안 보이면 여기 머문다)
    this._ft = new Vector3();
    this._fpOk = false;
    this.ensureChars(64);
    this.ensureHammers(16);
  }

  // 같은 모양 여럿을 한 번에 그리는 묶음(빈 자리는 크기 0)
  inst(geo, mat, cap, colored = true) {
    const m = new InstancedMesh(geo, mat, cap);
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
    for (let i = 0; i < cap; i++) m.setMatrixAt(i, ZERO);
    if (colored) {
      _c.set(0xffffff);
      for (let i = 0; i < cap; i++) m.setColorAt(i, _c);
      m.instanceColor.setUsage(DynamicDrawUsage);
    }
    this.scene.add(m);
    return m;
  }

  drop(m) {
    if (!m) return;
    this.scene.remove(m);
    m.dispose?.();
  }

  // ── 붙이기 · 크기 ──────────────────────────────────────────

  // 멈추기(방장이 게임을 완전히 끝내 방이 닫혔을 때 — app.js): 그리기를 멈추고 소리를 끈다
  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.onSound = null;
  }

  mount(slot) {
    if (!slot) return;
    if (this.el.parentNode !== slot) slot.appendChild(this.el);
    this.resize();
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  resize() {
    const W = this.el.clientWidth;
    const H = this.el.clientHeight;
    if (!W || !H || (W === this.W && H === this.H)) return;
    this.W = W;
    this.H = H;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!this.failed) {
      this.renderer.setPixelRatio(Math.min(this.dpr, this.follow ? PX_STEPS[this.pxStep ?? 0] : 1.5)); // 폰은 가볍게 · 버벅이면 더 낮게(watchSlow)
      this.renderer.setSize(W, H, false);
    }
    for (const c of [this.gl, this.tx]) {
      c.style.width = `${W}px`;
      c.style.height = `${H}px`;
    }
    this.tx.width = Math.round(W * this.dpr);
    this.tx.height = Math.round(H * this.dpr);
    this.fs = clamp(Math.round(H / 48), 11, 18);
    for (const c of this.chars) c.tagW = 0;
    if (!this.failed && this.world) this.fitShots();
  }

  get onMoment() {
    return this.momentGate;
  }

  set onMoment(f) {
    this.momentFn = f;
  }

  sfx(name, gap = 90) {
    if (this.ff) return; // 빨리 감는 동안은 소리 없이
    const now = performance.now();
    if (now - (this.lastSound.get(name) ?? -1e9) < gap) return;
    this.lastSound.set(name, now);
    this.onSound?.(name);
  }

  // ── 연출 주사위 ────────────────────────────────────────────

  roll() {
    return (this.dice ?? Math.random)();
  }

  pick(list) {
    return list[Math.floor(this.roll() * list.length)];
  }

  // −1 또는 +1
  coin() {
    return this.roll() < 0.5 ? -1 : 1;
  }

  // 심술쟁이가 이번 판에 설 쪽(+1 들판 오른쪽 · −1 왼쪽) — 판마다 무작위(같은 판을 다시 그려도 같은 쪽)
  villainSide(round) {
    if (this.vLot?.round !== round || this.vLot?.game !== this.gameKey()) this.vLot = { round, game: this.gameKey(), side: this.coin() };
    return this.vLot.side;
  }

  gameKey() {
    return String(this.key ?? '').split(':')[0];
  }

  // 심술쟁이 등장 효과(g3d-villain.js entrance 의 fx 이름) — 소리·알갱이
  villainFx(name, x, z, y = 0) {
    const r = Math.random;
    if (name === 'thud') {
      this.sfx('thud', 0);
      this.shockwave(x, z, 1.2, 18);
      this.dust(x, z, y + 0.15);
    } else if (name === 'soft') {
      this.sfx('bump', 0);
      this.dust(x, z, y + 0.15);
    } else if (name === 'whoosh') this.sfx('whoosh', 0);
    else if (name === 'rocket') {
      this.sfx('boost', 0);
      this.sfx('launch', 0);
    } else if (name === 'boom') {
      this.sfx('boom', 0);
      this.shockwave(x, z, 1.4, 24);
      this.dust(x, z, y + 0.15);
    } else if (name === 'dig') this.sfx('rumble', 0);
    else if (name === 'burst') {
      this.sfx('lidpop', 0);
      this.sfx('spring', 0);
      this.dirt(x, z, 14, 5, y + 0.2);
    } else if (name === 'dash') this.sfx('rush', 0);
    else if (name === 'skid') {
      this.sfx('slip', 0);
      for (let i = 0; i < 6; i++) this.dust(x + (r() - 0.5) * 1.6, z + (r() - 0.5) * 1.2, y + 0.15);
    } else if (name === 'poof') {
      this.sfx('zap', 0);
      this.sfx('pop', 0);
      for (let i = 0; i < 28; i++) {
        const a = r() * Math.PI * 2;
        const v = 1 + r() * 1.6;
        this.emit(x + Math.cos(a) * 0.4, y + 0.6 + r() * 1.6, z + Math.sin(a) * 0.4, Math.cos(a) * v, 0.6 + r() * 1.2, Math.sin(a) * v, 0.22 + r() * 0.16, r() < 0.5 ? 0xa78bfa : 0xd8d0ea, 0.9, -0.2);
      }
      this.stars(x, y + 2.4, z, 12);
    }
  }

  // 심술쟁이 등장 대본(장면 주사위로 방식을 고른다): tLand 에 spot 에 ry 를 보며 선다 → { steps, fx, hold, kind }
  // kinds: 고를 수 있는 방식(높은 곳에서는 땅속·달리기를 뺀다)
  villainEntrance(tLand, spot, ry, side, kinds = ENTRANCES) {
    const kind = this.pick(kinds);
    return { kind, ...entrance(kind, tLand, spot, ry, side) };
  }

  // ── 상황 받기 ──────────────────────────────────────────────

  sync(d) {
    // 명장면 다시 보는 동안: 원래 장면(우승 장면) 알림은 맡아 두기만 — 다른 장면이 오면(새 게임 등) 다시 보기를 그만두고 그 장면으로
    if (this.replay && !this.replayBuilding) {
      if (d.key === this.replay.backKey) {
        this.replay.back = d;
        return;
      }
      this.replay = null;
      this.ff = null;
      this.key = '';
    }
    if (d.key !== this.key && !this.replayBuilding) this.reelAt = null;
    this.meId = d.meId || 0;
    this.speed = clamp(Number(d.speed) || 1, 1, 3);
    const fresh = d.key !== this.key;
    this.data = d;
    if (this.failed) return;
    if (fresh) {
      this.prevKey = this.key; // 맵 잇기: 바로 앞 장면이 무엇이었나(linkFrom)
      this.key = d.key;
      // 연출 주사위: 장면마다 새로 굴린다(카메라 각도·순서, 심술쟁이 등장·자리·몸짓 — 2026-10-17 사장님 "카메라를 랜덤으로 … 매번 같은 자리만" · "심술쟁이도 너무 똑같다").
      // 결과 장면은 결과 자료로 씨앗을 정해(sceneSeed) 방송 화면과 참가자 폰이 같은 연출을 그린다
      this.dice = rng(sceneSeed(d) ?? (Math.random() * 4294967296) >>> 0);
      STAMP.reset(this);
      // 맵 잇기: 앞 장면 끝 말풍선·안개 기준점을 넘겨 둔다(이어 붙는 장면이면 startRace 가 이어 간다)
      this.fxPrev = { fx: this.fx, tau: this.tau };
      this.fogPrev.copy(this.fogRef);
      this.fogRef.set(0, 0, 0);
      this.tau = 0;
      this.fx = [];
      this.rv = null;
      this.duel = null;
      this.shotId = '';
      this.meKey = ''; // 참가자 폰: 새 장면이면 내 캐릭터 상태(떨어짐·따라가기 멈춤)를 처음부터
      if (d.scene === 'pre') this.startLobby(d);
      else if (d.scene === 'round') this.startRound(d);
      else if (d.scene === 'reveal' && d.last) this.startRace(d);
      else if (d.scene === 'rps') this.startDuel(d, false);
      else if (d.scene === 'rpsReveal' && d.last) this.startDuel(d, true);
      else if (d.scene === 'rock' && d.last) this.startRock(d, false);
      else if (d.scene === 'done' && d.last?.kind === 'rock') this.startRock(d, true);
      else if (d.scene === 'marble' && d.last) this.startMarble(d, false);
      else if (d.scene === 'done' && d.last?.kind === 'marble') this.startMarble(d, true);
      else if (d.scene === 'mugung') this.startMugung(d, false);
      else if (d.scene === 'done' && d.last?.kind === 'mugung') this.startMugung(d, true);
      else if (d.scene === 'done') this.startPodium(d);
    } else if (d.scene === 'pre') this.syncLobby(d);
    else if (d.scene === 'round') this.updateSubs();
    else if (d.scene === 'mugung') MUGUNG3D.update(this, d); // 판 소개 → 노래 → 결과(같은 장면) · 명단이 늦게 옴
  }

  // ── 세상 만들기 ────────────────────────────────────────────
  // 앞(+z)에 출발선과 기다리는 줄, 그 앞(−z)으로 달리는 길, 끝에 번호 칸 들판(스테이지마다 구멍·줄). 1번은 출발선에서 봐서 왼쪽 맨 앞.
  // plaza: 'final'(우승 — 로아 섬의 긴 길, g3d-finale.js) · 'duel'(결승 디딤판 둘 — 들판 없이 둥근 광장).

  // course: 미리 고른 게임의 단계 범위 [1단계, 2단계, 3단계] — 1단계 두더지굴 맵이면 앞쪽에 2단계 동아줄 들판을 미리 세운다(맵 잇기)
  // link: 앞 장면에 이어 붙이기(linkFrom) — { prev: 앞 무대, dz, dy, keep: 앞 맵을 옮겨 쓰나, sky: 하늘 맵, prevHw, prevHd }
  buildWorld({ holes = 0, crowd = 0, concept = this.concept, plaza = null, course = null, link = null } = {}) {
    this.lobbyStage?.dispose(); this.lobbyStage = null;
    this.lobbyHall?.dispose(); this.lobbyHall = null;
    // (2026-12-06 사장님 "행사장 느낌 · 무대 단상") 대기실만 실내, 게임은 원래 잔디·하늘 그대로.
    const hall = this.mode === 'lobby';
    this.scene.fog.color.set(hall ? 0xd5cbb8 : 0xd6f0ff);
    this.grass.material.color.set(hall ? 0x62615e : 0x8bd36a);
    for (const c of Object.values(CONCEPTS)) if (c !== link?.prev) c.hide(this);
    FINAL.hide(this);
    ROCK3D.hide(this);
    MARBLE3D.hide(this);
    MUGUNG3D.hide(this);
    this.hideGifts();
    this.concept = concept;
    const prevW = this.world;
    // 앞 맵에 미리 세워 둔 3단계 하늘 맵 바닥(다리·선착장 그림)은 치운다 — 하늘 맵은 이번에 새로 짓는다
    const oldSky = prevW?.preSky?.ground;
    if (oldSky) {
      this.scene.remove(oldSky);
      oldSky.geometry.dispose();
      oldSky.material.map?.dispose();
      oldSky.material.dispose();
      prevW.preSky.ground = null;
    }
    const { n, cols, rows, hw, hd, holes: list, grid } = fieldHoles(Math.max(0, holes | 0));
    const N = Math.max(1, crowd | 0);
    let cwHalf = Math.max(hw, 3, Math.min(55, Math.sqrt(N) * 0.9));
    const perRow = Math.max(3, Math.floor((cwHalf * 2) / SW));
    const crowdRows = Math.ceil(N / perRow);
    let zS = n ? hd + 22 + clamp(n / 40, 0, 24) : 0; // 출발선 — 달리는 길을 길게(15초 동안 달린다)
    let zBack = zS + 1.2 + crowdRows * SD;
    // 1단계 두더지굴 맵: 앞쪽(−z)에 2단계 동아줄 들판을 미리 세운다(같은 칸 자리 — 2단계가 되면 그 자리가 그대로 무대가 된다)
    let pre = null;
    if (!link && !plaza && concept === MOLE3D && n && course?.[1] >= 1) {
      const P = fieldHoles(Math.max(1, course[1] | 0));
      pre = { ...P, concept: ROPE3D, dz: -(hd + LINK_GAP + P.hd) };
    }
    // 2단계 동아줄 맵: 하늘 위 다음 층 앞쪽(−z)에 3단계 하늘 맵(다리 · 구름 바다 위 선착장과 구명보트 · 로아 섬)을 미리 세운다 — 다음 층이 보일 때부터 보인다.
    // 3단계가 되면 그 자리가 그대로 무대가 된다(옮기는 거리·높이는 linkFrom 의 하늘 맵과 같다 — 하늘 맵에서 다음 층 발판은 0.02 들려 있다)
    let preSky = null;
    if (!plaza && concept === ROPE3D && n && course?.[2] >= 1) {
      const P = fieldHoles(Math.max(1, course[2] | 0));
      const dz = P.hd + SKY_GAP + hd + 3.6;
      preSky = { ...P, dz: -dz, dy: ROPE_UP - 0.02, link: { dz, dy: -ROPE_UP, sky: true, prevHw: hw, prevHd: hd } };
    }
    if (link?.keep) {
      // 2단계: 1단계 맵(출발선·기다리는 줄 포함)을 그대로 뒤로 — 출발선 자리도 같이 옮긴다
      zS = prevW.zS + link.dz;
      zBack = prevW.zBack + link.dz;
      cwHalf = prevW.cwHalf;
    } else if (link?.sky) {
      // 3단계 하늘 맵: 출발선·기다리는 줄 없이 다음 층 발판 뒤 끝 너머(쓰이지 않는 자리)
      zS = link.dz + link.prevHd + 3.6 + 1;
      zBack = zS + 2;
    }
    this.world = { n, cols, rows, hw, hd, holes: list, grid, zS, zBack, cwHalf, perRow, crowdRows, crowdN: N, plaza, pre, preSky, sky: !!link?.sky, link };
    this.rowOrder = new Map();
    if (link?.keep) {
      // 앞 맵의 땅 그림·숲·꽃을 그대로 뒤로 옮겨 쓴다(이 들판까지 이미 그려 두었다)
      for (const m of [this.ground, ...this.decor, ...this.props]) if (m) m.position.z += link.dz;
    } else {
      this.paintGround();
      this.placeProps();
      this.placeDecor();
      if (hall) this.lobbyHall = createLobbyHall(this.scene, this.world);
    }
    if (n) concept.build(this);
    if (hall) concept.hide(this); // 강당 대기실: 객석 뒤쪽 바닥에 게임 들판(구멍)이 보이지 않게 — 통로로 강당 뒤까지 걸어갈 수 있다. 게임이 시작되면 buildWorld 가 다시 짓는다
    link?.prev?.scenery?.(this, link); // 앞 단계 들판을 뒤쪽 자리로(두더지굴 구멍 · 동아줄 다음 층 발판)
    if (pre) this.buildPreview(pre);
    if (preSky) this.buildSkyPreview(preSky);
    if (plaza === 'final') FINAL.build(this); // 우승 장면: 로아 섬의 긴 길(g3d-finale.js)
    if (plaza === 'rock') ROCK3D.build(this); // 돌 굴리기: 정글 유적 길과 보물 신전(g3d-rock.js)
    if (plaza === 'marble') MARBLE3D.build(this); // 구슬 레이스: 집 안 한 바퀴 레일(g3d-marble.js)
    if (plaza === 'mugung') MUGUNG3D.build(this); // 무궁화 꽃이 피었습니다: 출발선 → 로아 들판(g3d-mugung.js — 사람 수를 알아야 지으니 장면 시작 때)
    this.fitScenery();
    this.fitShots();
  }

  // 먼 풍경(g3d-scenery.js — 언덕 · 산 · 해 · 구름 · 열기구 · 새): 바깥 게임 장면에만 세운다.
  // 대기실(강당) · 하늘 맵(구름 바다) · 저마다 하늘과 빛을 바꾸는 장면(돌 굴리기 정글 · 구슬 레이스 집 안 · 로아 섬)에서는 숨긴다.
  fitScenery() {
    const F = this.world;
    const kind = this.mode === 'lobby' || F.sky ? '' : F.plaza === 'mugung' ? 'mugung' : !F.plaza || F.plaza === 'duel' ? 'field' : '';
    if (!kind) {
      this.scenery?.setVisible(false);
      this.sceneryOn = false;
      return;
    }
    // 들판(숲 포함) 끝까지의 거리 — placeDecor 가 숲을 세우는 범위와 같은 식
    let extent = 46, center = [0, 0];
    if (kind === 'mugung') {
      center = [0, 100]; // 무궁화 들판: 결승선 z 0 ~ 출발선 z 200
      extent = 135;
    } else if (!F.plaza) {
      const X = Math.max(F.hw, F.cwHalf, F.pre?.hw ?? 0) + 2.6;
      const zF = F.pre ? F.pre.dz - F.pre.hd - 2 : F.n ? -F.hd - 2 : -3;
      extent = Math.max(X * 2.2 + 25, Math.abs(zF - 25), F.zBack + 8);
    }
    if (!this.scenery || this.sceneryKind !== kind) {
      this.scenery?.dispose();
      this.scenery = createScenery(this.scene, { extent, center, seed: 3, lite: !this.big });
      this.sceneryKind = kind;
    } else this.scenery.fit(extent);
    this.scenery.setVisible(true);
    this.sceneryOn = true;
  }

  // 1단계 맵에 2단계 들판을 미리 세운다: 그 무대를 잠깐 그 들판 기준으로 지은 뒤(움직이지 않는 처음 모습) 앞쪽으로 옮긴다
  buildPreview(pre) {
    const keep = this.world;
    this.world = { n: pre.n, cols: pre.cols, rows: pre.rows, hw: pre.hw, hd: pre.hd, holes: pre.holes, grid: pre.grid, zS: 0, zBack: 0, cwHalf: pre.hw, plaza: null };
    try {
      pre.concept.build(this);
    } finally {
      this.world = keep;
    }
    pre.concept.scenery?.(this, { dz: pre.dz, dy: 0, preview: true });
    this.preOn = null;
    this.preShow(false);
  }

  // 1단계 맵에 미리 세운 동아줄 들판의 줄·번호표·지렛대: 1단계가 끝나 생존자들이 그쪽으로 돌아설 때(끝 카메라)부터 보인다 — 바닥 그림만 미리 깔려 있다
  preShow(on) {
    const pre = this.world?.pre;
    if (!pre || this.preOn === on) return;
    this.preOn = on;
    pre.concept.show?.(this, on);
  }

  // 2단계 맵에 3단계 하늘 맵을 미리 세운다: 바닥(다리·선착장 그림)과 구명보트 무대(배·번호표·뭉게구름·로아 섬)를 잠깐 하늘 맵 기준으로 지은 뒤
  // (움직이지 않는 처음 모습) 다음 층 앞쪽 하늘로 옮긴다. 다음 층 장면 전에는 숨겨 둔다(skyPreShow — stage3d-rope.js render).
  buildSkyPreview(sp) {
    const keep = [this.world, this.ground, this.concept];
    const L = sp.link;
    const zS = L.dz + L.prevHd + 3.6 + 1; // buildWorld 하늘 맵의 출발선 자리와 같다(쓰이지 않는 자리)
    this.world = { n: sp.n, cols: sp.cols, rows: sp.rows, hw: sp.hw, hd: sp.hd, holes: sp.holes, grid: sp.grid, zS, zBack: zS + 2, cwHalf: sp.hw, plaza: null, pre: null, sky: true, link: L };
    this.concept = BOAT3D;
    this.ground = null;
    try {
      this.paintGround();
      sp.ground = this.ground;
      BOAT3D.build(this);
    } finally {
      [this.world, this.ground, this.concept] = keep;
    }
    sp.ground.position.y += sp.dy;
    sp.ground.position.z += sp.dz;
    BOAT3D.scenery(this, { dy: sp.dy, dz: sp.dz, preview: true });
    this.grass.visible = true; // 구명보트 무대는 풀밭을 숨긴다 — 2단계 맵은 풀밭이 있어야 한다
    this.skyPreOn = null;
    this.skyPreShow(false);
  }

  // 미리 세운 3단계 하늘 맵 보이기/숨기기(2단계 다음 층 장면부터 보인다)
  skyPreShow(on) {
    const sp = this.world?.preSky;
    if (!sp || this.skyPreOn === on) return;
    this.skyPreOn = on;
    if (sp.ground) sp.ground.visible = on;
    BOAT3D.show(this, on);
  }

  // 앞 장면(같은 게임 바로 앞 단계 레이스)에 이어 붙일 수 있나 — 이을 수 있으면 { prev, dz, dy, keep, sky, carry: 살아남은 사람 자리, cam }
  linkFrom(d, concept, n) {
    const L = d.last;
    const F = this.world;
    if (!L?.pre || this.mode !== 'race' || !F?.n) return null;
    const a = /^g(\d+):v(\d+)$/.exec(this.prevKey ?? '');
    const b = /^g(\d+):v(\d+)$/.exec(d.key ?? '');
    if (!a || !b || a[1] !== b[1] || +b[2] !== +a[2] + 1) return null;
    const prev = this.concept;
    let link = null;
    if (prev === MOLE3D && concept === ROPE3D && F.pre && F.pre.n === n) {
      // 두더지굴 → 동아줄: 1단계 맵(앞쪽에 동아줄 들판을 미리 세워 둔)을 그대로 뒤로 옮긴다
      link = { prev, dz: -F.pre.dz, dy: 0, keep: true };
    } else if (prev === ROPE3D && concept === BOAT3D && this.chars.some((c) => c.vis && !c.npc && c.id > 0 && c.ground > ROPE_UP - 1)) {
      // 동아줄 → 구명보트: 하늘 위 다음 층 발판을 땅 높이로 내려 뒤쪽에, 그 앞에 다리와 구름 바다 위 선착장
      link = { prev, dz: fieldHoles(n).hd + SKY_GAP + F.hd + 3.6, dy: -ROPE_UP, keep: false, sky: true, prevHw: F.hw, prevHd: F.hd };
    }
    if (!link) return null;
    link.carry = new Map();
    for (const c of this.chars) if (c.id > 0 && c.vis && !c.npc) link.carry.set(c.id, [c.x, c.y + link.dy, c.z + link.dz, c.ry]);
    link.cam = { pos: [this.camPos.x, this.camPos.y + link.dy, this.camPos.z + link.dz], tgt: [this.camTgt.x, this.camTgt.y + link.dy, this.camTgt.z + link.dz], fov: this.camFov };
    link.hold = LINK_HOLD; // 카메라를 그대로 잡고 있는 동안은 앞 장면 모습 그대로(이름표 · 새로 나오는 로아는 그 뒤에)
    return link;
  }

  // 바닥 그림: 기다리는 자리 · 출발선(체크무늬) · 모래 달리기 길 · 깎은 잔디 들판 · 칸마다 스테이지 그림(구멍 둘레·바닥 문)
  paintGround() {
    const F = this.world;
    if (this.ground) {
      this.scene.remove(this.ground);
      this.ground.geometry.dispose();
      this.ground.material.map?.dispose();
      this.ground.material.dispose();
      this.ground = null;
    }
    if (F.plaza === 'final' || F.plaza === 'rock' || F.plaza === 'marble' || F.plaza === 'mugung') return; // 로아 섬 땅은 g3d-finale.js, 돌 굴리기 땅은 g3d-rock.js, 집 안은 g3d-marble.js, 무궁화 들판은 g3d-mugung.js 가 그린다
    if (this.mode === 'lobby') {
      // (2026-12-06 사장님 "행사장 느낌 · 무대 단상") 잔디·출발선 대신 줄무늬 카펫과 중앙 통로.
      const X = Math.max(F.cwHalf + 5, Math.max(22, Math.min(54, F.cwHalf * 1.8 + 12)) / 2 + 3);
      const za = F.zS - 38, zb = F.zBack + 10;
      const ppm = Math.min(48, Math.floor(2048 / Math.max(2 * X, zb - za)));
      const cv = document.createElement('canvas');
      cv.width = Math.round(2 * X * ppm); cv.height = Math.round((zb - za) * ppm);
      const g = cv.getContext('2d');
      g.fillStyle = '#62615e'; g.fillRect(0, 0, cv.width, cv.height);
      const tile = Math.max(1, Math.round(2.3 * ppm));
      for (let y = 0; y < cv.height; y += tile) for (let x = 0; x < cv.width; x += tile) {
        g.fillStyle = ((x / tile + y / tile) % 2 < 1) ? '#62615e' : '#6a6965';
        g.fillRect(x + 2, y + 2, tile - 3, tile - 3);
        g.fillStyle = '#8b8a86'; for (let d = 4; d < tile - 4; d += 7) g.fillRect(x + d, y + 3, 1, tile - 6);
      }
      const aisle = F.cwHalf * 2 + 1.6;
      g.fillStyle = '#62615e'; g.fillRect((X - aisle / 2) * ppm, 0, aisle * ppm, cv.height);
      g.fillStyle = '#878781';
      for (let y = 0; y < cv.height; y += tile * 2) g.fillRect((X - aisle / 2) * ppm, y, aisle * ppm, 3);
      g.fillStyle = '#a6875d';
      for (const side of [-1, 1]) g.fillRect((X + side * aisle / 2) * ppm - 2, 0, 4, cv.height);
      const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = this.aniso;
      this.ground = new Mesh(new PlaneGeometry(2 * X, zb - za).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: tex }));
      this.ground.position.set(0, 0, (za + zb) / 2); this.scene.add(this.ground);
      return;
    }
    const pre = F.pre; // 1단계 맵: 앞쪽에 미리 세운 2단계 들판
    const LK = F.link;
    const sky = F.sky; // 3단계 하늘 맵: 구름 바다 · 다리 · 선착장(다음 층 발판 아래는 그리지 않는다 — 겹쳐 깜빡이지 않게)
    const X = F.plaza ? 14 : sky ? Math.max(F.hw, LK.prevHw + 2.6) + 7 : Math.max(F.hw, F.cwHalf, pre?.hw ?? 0) + 7;
    const z0 = F.plaza ? -14 : pre ? pre.dz - pre.hd - 4 : F.n ? -F.hd - 4 : -6;
    const z1 = F.plaza ? 14 : sky ? LK.dz - LK.prevHd - 3.6 + 0.4 : F.zBack + 6;
    const Wm = X * 2;
    const Dm = z1 - z0;
    const ppm = clamp(Math.floor(4096 / Math.max(Wm, Dm)), 12, 110);
    const cv = document.createElement('canvas');
    cv.width = Math.round(Wm * ppm);
    cv.height = Math.round(Dm * ppm);
    const g = cv.getContext('2d');
    const Xp = (x) => (x + X) * ppm;
    const Zp = (z) => (z - z0) * ppm;
    g.fillStyle = sky ? SKY_SEA : '#8bd36a';
    g.fillRect(0, 0, cv.width, cv.height);
    if (sky) {
      // 다음 층 발판에서 선착장까지 보라 다리(발판과 같은 너비·색, 가장자리 금색 줄)
      const bw = LK.prevHw + 2.6;
      g.fillStyle = SKY_BRIDGE;
      g.fillRect(Xp(-bw), Zp(F.hd + 0.3), 2 * bw * ppm, Zp(z1) - Zp(F.hd + 0.3));
      g.fillStyle = '#ffd23f';
      for (const s of [-1, 1]) g.fillRect(Xp(s * bw) - (s > 0 ? 0.3 * ppm : 0), Zp(F.hd + 0.3), 0.3 * ppm, Zp(z1) - Zp(F.hd + 0.3));
    } else if (F.plaza) {
      g.fillStyle = '#e6d39c';
      g.beginPath();
      g.arc(Xp(0), Zp(0), 6 * ppm, 0, Math.PI * 2);
      g.fill();
    } else {
      const tx0 = Xp(-F.cwHalf - 0.8);
      const tx1 = Xp(F.cwHalf + 0.8);
      // (2026-12-09 "새로운 길") 길 가장자리 흙 테두리 + 달리는 쪽(−z)을 가리키는 화살 무늬 — 민무늬 모래 길이 '경주로'로 보이게
      const trackMarks = (za, zb) => {
        const e = 0.26 * ppm;
        g.fillStyle = '#c4a165';
        g.fillRect(tx0, Zp(za), e, Zp(zb) - Zp(za));
        g.fillRect(tx1 - e, Zp(za), e, Zp(zb) - Zp(za));
        g.strokeStyle = '#cfb274';
        g.lineWidth = 0.24 * ppm;
        g.lineJoin = 'miter';
        const lanes = Math.max(1, Math.round((F.cwHalf * 2) / 7));
        for (let z = za + 4; z < zb - 2; z += 6) {
          for (let k = 0; k < lanes; k++) {
            const x = ((k + 0.5) / lanes - 0.5) * F.cwHalf * 2;
            g.beginPath();
            g.moveTo(Xp(x - 1.1), Zp(z + 0.8));
            g.lineTo(Xp(x), Zp(z));
            g.lineTo(Xp(x + 1.1), Zp(z + 0.8));
            g.stroke();
          }
        }
      };
      if (F.n) {
        // 모래 달리기 길(3m 마다 줄무늬)
        g.fillStyle = '#e6d39c';
        g.fillRect(tx0, Zp(F.hd + 0.4), tx1 - tx0, Zp(F.zS) - Zp(F.hd + 0.4));
        g.fillStyle = '#dcc68a';
        for (let z = F.hd + 0.4, i = 0; z < F.zS; z += 3, i++) if (i % 2) g.fillRect(tx0, Zp(z), tx1 - tx0, Math.min(3, F.zS - z) * ppm);
        trackMarks(F.hd + 0.4, F.zS);
      }
      if (pre) {
        // 맵 잇기: 두더지굴 들판 앞 끝에서 미리 세운 동아줄 들판까지 이어지는 달리기 길
        const za = pre.dz + pre.hd + 0.4;
        const zb = -F.hd - 0.4;
        g.fillStyle = '#e6d39c';
        g.fillRect(tx0, Zp(za), tx1 - tx0, Zp(zb) - Zp(za));
        g.fillStyle = '#dcc68a';
        for (let z = za, i = 0; z < zb; z += 3, i++) if (i % 2) g.fillRect(tx0, Zp(z), tx1 - tx0, Math.min(3, zb - z) * ppm);
        trackMarks(za, zb);
      }
      // 기다리는 자리
      g.fillStyle = '#99da78';
      g.fillRect(tx0, Zp(F.zS + 0.6), tx1 - tx0, Zp(F.zBack + 0.6) - Zp(F.zS + 0.6));
      // 출발선: 흰 줄 + 체크무늬 두 줄
      const sq = 0.3 * ppm;
      g.fillStyle = '#ffffff';
      g.fillRect(tx0, Zp(F.zS) - sq / 2, tx1 - tx0, sq);
      for (let x = tx0, i = 0; x < tx1; x += sq, i++) {
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? '#2a1b3d' : '#ffffff';
          g.fillRect(x, Zp(F.zS) + sq / 2 + j * sq, sq, sq);
        }
      }
    }
    // 들판: 잔디 줄무늬 + 칸마다 스테이지 그림. dz: 미리 세우는 다음 들판은 앞쪽(−z)으로 옮겨 그린다
    const field = (concept, D, dz = 0) => {
      const colors = sky ? SKY_FIELD : concept.fieldColor;
      const fx = Xp(-D.hw - 0.9);
      const fz = Zp(dz - D.hd - 0.6);
      const fw = (D.hw * 2 + 1.8) * ppm;
      const fd = (D.hd * 2 + 1.0) * ppm;
      g.save();
      g.beginPath();
      g.roundRect(fx, fz, fw, fd, 0.9 * ppm);
      g.fillStyle = colors?.[0] ?? '#9fe07b';
      g.fill();
      g.clip();
      for (let r = 0; r < D.rows; r++) {
        if (r % 2) continue;
        g.fillStyle = colors?.[1] ?? '#93d672';
        g.fillRect(fx, Zp(dz + D.hd - (r + 1) * CD), fw, CD * ppm);
      }
      g.restore();
      g.lineWidth = 0.12 * ppm;
      g.strokeStyle = sky ? '#cbbcf5' : '#78bf58';
      g.beginPath();
      g.roundRect(fx, fz, fw, fd, 0.9 * ppm);
      g.stroke();
      for (let k = 1; k <= D.n; k++) {
        const h = D.holes[k];
        concept.paintCell(this, g, h, ppm, Xp(h.x), Zp(h.z + dz));
      }
    };
    if (F.n) {
      field(this.concept, F);
      if (!sky) this.concept.paintMore?.(this, g, Xp, Zp, X, z0);
    }
    if (pre) field(pre.concept, pre, pre.dz);
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = this.aniso;
    this.ground = new Mesh(new PlaneGeometry(Wm, Dm).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: tex }));
    this.ground.position.set(0, 0, (z0 + z1) / 2);
    this.scene.add(this.ground);
  }

  // 글씨 띠(현수막) 그림
  textTexture(text, bg, ink) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 72;
    const g = cv.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = ink;
    g.font = 'bold 46px AppFont, "Malgun Gothic", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, cv.width / 2, cv.height / 2 + 2);
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = RepeatWrapping;
    return tex;
  }

  // 결승 가위바위보 디딤판. 출발 문(기둥·'출발! START' 현수막)은 없다 — 2026-10-18 사장님 "위에 출발이라 써진 건 없어도 될 것 같아.
  // 아래에 표시선이 있으니까"(출발선 체크무늬로 충분하다 — 현수막만 빼면 빈 문틀이 남아 문째 뺐다)
  placeProps() {
    for (const m of this.props) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
      m.dispose?.(); // 여러 개를 한 번에 그리는 것(깃발)
    }
    this.props = [];
    this.farm = null;
    const F = this.world;
    if (F.sky) return; // 하늘 맵(3단계)에는 놓을 것이 없다
    // 들판 게임(구멍 들판 + 달리는 길): 길가 울타리 · 깃발 · 출발문 · 숲 뒤 농장(g3d-farm.js). 다음 단계가 이 맵을 이어 쓰면(link.keep) 같이 옮겨진다
    if (!F.plaza && F.n && this.mode !== 'lobby') {
      this.farm = buildFarm(F, { lite: !this.big });
      for (const m of this.farm.meshes) {
        this.scene.add(m);
        this.props.push(m);
      }
    }
    const add = (geo, mat, x, y, z, ry = 0) => {
      const m = new Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      this.scene.add(m);
      this.props.push(m);
      return m;
    };
    if (F.plaza === 'duel') {
      for (const s of [-1, 1]) {
        add(new CylinderGeometry(0.62, 0.68, 0.36, 22).translate(0, 0.18, 0), new MeshLambertMaterial({ color: 0xdc9d55 }), s * 1.3, 0, 0);
        add(new TorusGeometry(0.66, 0.06, 6, 26).rotateX(Math.PI / 2).translate(0, 0.37, 0), new MeshBasicMaterial({ color: s < 0 ? 0x4dabf7 : 0xff5a6e }), s * 1.3, 0, 0);
      }
    }
  }

  // 둘레 장식: 길 양옆·들판 뒤는 숲, 기다리는 줄 뒤(카메라 쪽)는 꽃·덤불만
  placeDecor() {
    for (const m of this.decor) this.drop(m);
    this.decor = [];
    const F = this.world;
    const rnd = rng(hash(F.n * 977 + F.crowdN * 13 + (F.plaza ? 7 : 0)));
    const trees = [];
    const pines = [];
    const rocks = [];
    const bushes = [];
    const flowers = [];
    const tree = (x, z, s) => (rnd() < 0.38 ? pines : trees).push([x, z, s, rnd()]);
    if (F.plaza === 'final' || F.plaza === 'rock' || F.plaza === 'marble' || F.plaza === 'mugung') return; // 로아 섬은 g3d-finale.js, 정글은 g3d-rock.js, 집 안은 g3d-marble.js, 무궁화 들판은 g3d-mugung.js 가 꾸민다
    if (F.sky) return; // 하늘 맵(3단계): 숲 대신 구름(구명보트 무대가 띄운다)
    if (this.mode === 'lobby') return; // 행사장에서는 숲·덤불·꽃 대신 별도 lobby-hall.js
    if (F.plaza) {
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2 + rnd() * 0.1;
        const r = 12 + rnd() * 9;
        tree(Math.cos(a) * r, Math.sin(a) * r, 0.9 + rnd() * 0.8);
      }
      for (let i = 0; i < 70; i++) {
        const a = rnd() * Math.PI * 2;
        const r = 6.5 + rnd() * 4;
        flowers.push([Math.cos(a) * r, Math.sin(a) * r, 1, rnd()]);
      }
    } else {
      // 1단계 맵(맵 잇기): 숲은 앞쪽에 미리 세운 동아줄 들판 너머까지 — 두더지굴과 동아줄 사이 길은 비워 둔다
      const pre = F.pre;
      const X = Math.max(F.hw, F.cwHalf, pre?.hw ?? 0) + 2.6;
      const zF = pre ? pre.dz - pre.hd - 2 : F.n ? -F.hd - 2 : -3;
      const zB = F.zBack + 1;
      const sea = !!this.concept.harbor && F.n > 0; // 구명보트 판: 들판 뒤는 바다, 땅은 출발선 쪽만
      for (const side of [-1, 1]) {
        for (let row = 0; row < (sea ? 2 : 3); row++) {
          for (let z = sea ? F.hd + 1.5 : zF - 2; z <= zB; z += 2.4 + rnd() * 1.8) tree(side * (X + 0.6 + row * 2.4 + rnd()), z + rnd(), 0.85 + rnd() * 0.6);
        }
      }
      if (!sea) {
        for (let row = 0; row < 3; row++) {
          for (let x = -X - 7; x <= X + 7; x += 2.3 + rnd() * 1.7) tree(x + rnd(), zF - 0.6 - row * 2.5 - rnd() * 1.2, 0.85 + rnd() * 0.6 + row * 0.12);
        }
        for (let x = -X * 2.2 - 25; x <= X * 2.2 + 25; x += 4 + rnd() * 5) tree(x, zF - 9 - rnd() * 16, 1.5 + rnd() * 1.4);
      }
      if (pre) {
        // 두더지굴 ~ 동아줄 사이 길 양옆 꽃·덤불
        for (const side of [-1, 1]) {
          for (let z = pre.dz + pre.hd + 1; z < -F.hd - 1; z += 1.1 + rnd() * 1.5) {
            const x = side * (F.cwHalf + 1.3 + rnd() * 1.1);
            if (rnd() < 0.6) for (let f = 0; f < 3; f++) flowers.push([x + (rnd() - 0.5) * 0.6, z + (rnd() - 0.5) * 0.6, 1, rnd()]);
            else bushes.push([x, z, 0.6 + rnd() * 0.4, rnd()]);
          }
        }
      }
      if (F.n) {
        for (const side of [-1, 1]) {
          for (let z = F.hd + 1; z < F.zS - 1; z += 1.1 + rnd() * 1.5) {
            const x = side * (F.cwHalf + 1.3 + rnd() * 1.1);
            if (rnd() < 0.6) for (let f = 0; f < 3; f++) flowers.push([x + (rnd() - 0.5) * 0.6, z + (rnd() - 0.5) * 0.6, 1, rnd()]);
            else bushes.push([x, z, 0.6 + rnd() * 0.4, rnd()]);
          }
        }
      }
      for (let x = -X; x <= X; x += 1 + rnd() * 1.5) {
        const z = zB + 0.6 + rnd() * 4;
        const r = rnd();
        if (r < 0.55) for (let f = 0; f < 3; f++) flowers.push([x + (rnd() - 0.5) * 0.7, z + (rnd() - 0.5) * 0.6, 1, rnd()]);
        else if (r < 0.85) bushes.push([x, z, 0.7 + rnd() * 0.5, rnd()]);
        else rocks.push([x, z, 0.6 + rnd() * 0.6, rnd()]);
      }
    }
    const D = this.G.deco;
    const mk = (geo, mat, list, colors) => {
      if (!list.length) return;
      const m = this.inst(geo, mat, list.length);
      list.forEach(([x, z, s, r], i) => {
        _m.makeRotationY(r * 6.283).scale(_s.set(s, s, s)).setPosition(x, 0, z);
        m.setMatrixAt(i, _m);
        _c.set(colors[Math.floor(r * 997) % colors.length]);
        m.setColorAt(i, _c);
      });
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
      this.decor.push(m);
    };
    mk(D.trunk, this.matFlat, [...trees, ...pines], [0x8a5a33, 0x7a4e2c]);
    mk(D.crown, this.matFlat, trees, [0x4fb648, 0x5ec44f, 0x3f9e41, 0x7bd04f, 0x48a85a]);
    mk(D.pine, this.matFlat, pines, [0x2f8f4e, 0x3a9d5d, 0x2b7f47]);
    mk(D.rock, this.matFlat, rocks, [0x9aa3ad, 0xb3bac2, 0x8a939d]);
    mk(D.bush, this.matFlat, bushes, [0x56b04a, 0x4aa03f, 0x66bf55]);
    mk(D.flower, this.mat, flowers, [0xffffff, 0xffd23f, 0xff6fa8, 0xff5a4e, 0xb48cff]);
  }

  // 넓게 보는 자리: 출발선 뒤 높이서(줄 선 사람 + 들판), 레이스 끝(들판만 — 스테이지가 다르게 정할 수 있다)
  fitShots() {
    const F = this.world;
    if (!F || !this.W || !this.H) return;
    this.camera.clearViewOffset();
    this.offApplied = 0;
    this.camera.aspect = this.W / this.H;
    this.camera.updateProjectionMatrix();
    if (!F.n) return;
    const cw = Math.max(F.hw, F.cwHalf) + 0.5;
    this.wide = this.fitView(
      [
        [-F.hw, 0, -F.hd],
        [F.hw, 0, -F.hd],
        [-F.hw, 1.5, -F.hd],
        [F.hw, 1.5, -F.hd],
        [-cw, 1.5, F.zBack],
        [cw, 1.5, F.zBack],
      ],
      0.62,
      40,
    );
    this.wideEnd = this.fitView(
      [
        [-F.hw - 0.5, 0, -F.hd - 0.3],
        [F.hw + 0.5, 0, -F.hd - 0.3],
        [-F.hw - 0.5, 0, F.hd + 1.4],
        [F.hw + 0.5, 0, F.hd + 1.4],
        [-F.hw, 1.6, -F.hd],
        [F.hw, 1.6, -F.hd],
      ],
      0.95,
      38,
    );
    this.endView = this.concept.endView?.(this) ?? this.wideEnd;
    // 기다리는 사람들(대기실 · 세 숫자 고르기 · 1단계 소개): 출발선 뒤 마당만 뒤쪽 높은 데서 내려다본다 — 앞쪽 들판(맵 전체)은 화면 밖
    // (2026-10-18 사장님 "게임 시작 전에는 사람들이 대기하고 있는 걸 보여 주고 맵 전체 보여 주는 걸 안 했으면 좋겠어")
    const ww = Math.max(3, F.cwHalf) + 1;
    this.waitView = this.fitView(
      [
        [-ww, 0, F.zS - 0.6],
        [ww, 0, F.zS - 0.6],
        [-ww, 1.6, F.zS],
        [ww, 1.6, F.zS],
        [-ww, 1.6, F.zBack + 0.4],
        [ww, 1.6, F.zBack + 0.4],
      ],
      0.9,
      44,
    );
  }

  // 점들이 화면 안(위쪽 띠는 비움)에 다 들어오는 카메라 거리와 바라보는 점
  fitView(pts, elev, fov, lookY = 0) {
    const cam = this.camera;
    const keep = cam.fov;
    cam.fov = fov;
    cam.updateProjectionMatrix();
    const place = (R, tz) => {
      cam.position.set(0, lookY + R * Math.sin(elev), tz + R * Math.cos(elev));
      cam.lookAt(0, lookY, tz);
      cam.updateMatrixWorld();
    };
    let tz = pts.reduce((a, p) => a + p[2], 0) / pts.length;
    let R = 30;
    for (let pass = 0; pass < 5; pass++) {
      let lo = 1;
      let hi = 1500;
      for (let it = 0; it < 26; it++) {
        const mid = (lo + hi) / 2;
        place(mid, tz);
        let ok = true;
        for (const [x, y, z] of pts) {
          _v.set(x, y, z).project(cam);
          if (Math.abs(_v.x) > 0.95 || _v.y > TOP || _v.y < -0.95 || _v.z > 1) {
            ok = false;
            break;
          }
        }
        if (ok) hi = mid;
        else lo = mid;
      }
      R = hi;
      if (pass === 4) break;
      place(R, tz);
      let y0 = Infinity;
      let y1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (const [x, y, z] of pts) {
        _v.set(x, y, z).project(cam);
        y0 = Math.min(y0, _v.y);
        y1 = Math.max(y1, _v.y);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
      tz -= ((y0 + y1) / 2 - (TOP - 0.95) / 2) * ((z1 - z0) / Math.max(0.3, y1 - y0));
    }
    cam.fov = keep;
    cam.updateProjectionMatrix();
    return { R, tz, elev, fov, lookY };
  }

  viewAt(view, yaw, zoom, pos, tgt, lift = 0) {
    const R = view.R * zoom;
    const h = R * Math.cos(view.elev);
    const ly = (view.lookY ?? 0) + lift;
    pos.set(h * Math.sin(yaw), ly + R * Math.sin(view.elev), view.tz + h * Math.cos(yaw));
    tgt.set(0, ly, view.tz);
  }

  // ── 캐릭터 ─────────────────────────────────────────────────

  ensureChars(n) {
    if (this.P && n <= this.cap) return;
    const cap = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, n))));
    if (this.P) for (const m of Object.values(this.P)) this.drop(m);
    this.P = this.makeParts(cap);
    this.cap = cap;
    for (const c of this.chars) {
      c.shown = false;
      this.paint(c);
    }
  }

  // 캐릭터 부품 묶음
  makeParts(cap) {
    const g = this.G.ch;
    const I = (geo, mat = this.mat, colored = true) => this.inst(geo, mat, cap, colored);
    return {
      body: I(g.body),
      head: I(g.head),
      hairShort: I(g.hairShort),
      hairLong: I(g.hairLong),
      hairBun: I(g.hairBun),
      hairSpiky: I(g.hairSpiky),
      face: I(g.face, this.matDark, false),
      shades: I(g.shades, this.matDark, false),
      smile: I(g.smile, this.matDark, false),
      smileIn: I(g.smileIn),
      blush: I(g.blush),
      bib: I(g.bib),
      tie: I(g.tie),
      skirt: I(g.skirt),
      crown: I(g.crown),
      hatStraw: I(g.hatStraw),
      hatCap: I(g.hatCap),
      hatSprout: I(g.hatSprout),
      hatScarf: I(g.hatScarf), hatWide: I(g.hatWide), hatCarrot: I(g.hatCarrot),
      heldHoe: I(g.heldHoe), heldSpade: I(g.heldSpade), heldCan: I(g.heldCan), heldBasket: I(g.heldBasket), heldFlower: I(g.heldFlower),
      vestStripe: I(g.vestStripe), plaidStripe: I(g.plaidStripe),
      armL: I(g.arm),
      armR: I(g.arm),
      legL: I(g.leg),
      legR: I(g.leg),
      shoeL: I(g.shoe),
      shoeR: I(g.shoe),
      shadow: I(g.shadow, this.matShadow, false),
    };
  }

  // 옷 색 입히기: 2D 캐릭터와 같은 옷·머리색·피부색·선글라스(우승 장면에서는 왕관) · 로아는 활짝 웃는 얼굴
  paint(c) {
    const P = this.P;
    const lk = c.look;
    const o = lk.outfit;
    const skin = lk.skin[0];
    const col = (m, hex) => {
      _c.set(hex);
      m.setColorAt(c.i, _c);
      m.instanceColor.needsUpdate = true;
    };
    const hair = { long: P.hairLong, bun: P.hairBun, spiky: P.hairSpiky }[lk.style] ?? P.hairShort;
    const sleeve = o.sleeve ?? (o.type === 'dress' ? skin : o.main);
    const legs = o.legs === 'skin' ? skin : o.legs;
    col(P.body, o.main);
    col(P.head, skin);
    col(hair, lk.hair[0]);
    col(P.armL, sleeve);
    col(P.armR, sleeve);
    col(P.legL, legs);
    col(P.legR, legs);
    col(P.shoeL, lk.boots ? '#486b43' : o.shoes);
    col(P.shoeR, lk.boots ? '#486b43' : o.shoes);
    c.statics = [P.body, P.head, hair, lk.face === 'smile' ? P.smile : lk.glasses ? P.shades : P.face];
    if (lk.face === 'smile') {
      col(P.smileIn, '#e5364b');
      col(P.blush, '#ff9db5');
      c.statics.push(P.smileIn, P.blush);
    }
    if (o.type === 'suit') {
      col(P.bib, o.shirt);
      col(P.tie, o.tie);
      c.statics.push(P.bib, P.tie);
    } else if (o.type === 'dress') {
      col(P.skirt, o.shade);
      c.statics.push(P.skirt);
    }
    if (o.type === 'overalls') { col(P.bib, o.shade); c.statics.push(P.bib); }
    if (o.type === 'vest' || o.type === 'lab') { col(P.vestStripe, o.shade); c.statics.push(P.vestStripe); }
    if (o.type === 'plaid') { col(P.plaidStripe, o.shade); c.statics.push(P.plaidStripe); }
    c.heldMesh = [null, P.heldHoe, P.heldSpade, P.heldCan, P.heldBasket, P.heldFlower][lk.held ?? 0];
    if (c.heldMesh) col(c.heldMesh, ['','#8b6741','#93a5ac','#5698b8','#b5793d','#e8b744'][lk.held]);
    if (c.crown) {
      col(P.crown, '#ffd23f');
      c.statics.push(P.crown);
    } else if (lk.hat) {
      const hat = [null, P.hatStraw, P.hatCap, P.hatSprout, P.hatScarf, P.hatWide, P.hatCarrot][lk.hat];
      if (hat) { col(hat, ['','#e9bd62','#4dabf7','#51cf66','#d27b55','#e6c576','#f28b37'][lk.hat]); c.statics.push(hat); }
    }
    // 이 자리에서 안 쓰는 부품은 치운다(빠진 사람 자리를 다른 사람이 물려받을 때 머리·얼굴 조각이 남지 않게)
    for (const m of [P.hairShort, P.hairLong, P.hairBun, P.hairSpiky, P.face, P.shades, P.smile, P.smileIn, P.blush, P.bib, P.tie, P.skirt, P.crown, P.hatStraw, P.hatCap, P.hatSprout, P.hatScarf, P.hatWide, P.hatCarrot, P.vestStripe, P.plaidStripe]) {
      if (c.statics.includes(m)) continue;
      m.setMatrixAt(c.i, ZERO);
      m.instanceMatrix.needsUpdate = true;
    }
    for (const m of [P.heldHoe, P.heldSpade, P.heldCan, P.heldBasket, P.heldFlower]) if (m !== c.heldMesh) { m.setMatrixAt(c.i, ZERO); m.instanceMatrix.needsUpdate = true; }
  }

  refreshLook(id) {
    const c = this.byId.get(id);
    if (!c) return;
    c.look = lookFor(id);
    this.paint(c);
  }

  resetChars() {
    if (this.P) {
      for (const m of Object.values(this.P)) {
        for (let i = 0; i < this.cap; i++) m.setMatrixAt(i, ZERO);
        m.instanceMatrix.needsUpdate = true;
      }
    }
    this.chars = [];
    this.byId = new Map();
    this.anonNext = 1;
    for (const g of Object.values(this.gears ?? {})) g.visible = false;
  }

  // 등장인물 하나를 장면에서 뺀다(빈자리는 맨 뒤 캐릭터로 채운다)
  removeChar(c) {
    const i = this.chars.indexOf(c);
    if (i < 0) return;
    const last = this.chars.pop();
    if (last !== c) {
      this.chars[i] = last;
      last.i = i;
      last.shown = false;
      this.paint(last);
    }
    for (const m of Object.values(this.P)) {
      m.setMatrixAt(this.chars.length, ZERO);
      m.instanceMatrix.needsUpdate = true;
    }
    if (c.id) this.byId.delete(c.id);
  }

  addChar(id, name, x, z) {
    const c = {
      i: this.chars.length,
      id,
      name: name || '',
      look: lookFor(id),
      x,
      y: 0,
      z,
      ground: 0, // 발밑 바닥 높이(그림자 자리)
      ry: Math.PI,
      rx: 0,
      rz: 0,
      s: 1,
      aL: 0,
      aR: 0,
      sL: -0.1,
      sR: 0.1,
      lL: 0,
      lR: 0,
      vis: true,
      shown: false,
      statics: [],
      crown: false,
      walk: Math.random() * 6,
      wait: Math.random() * 0.8,
      speed: 1.2 + Math.random() * 0.8,
      tx: x,
      tz: z,
      go: null,
      drop: 0,
      sub: false,
      hop: 0,
      pick: null,
      plan: null,
      tagW: 0,
      tagFs: 0,
      tagText: '',
      tagged: false,
      tagNow: false,
      seed: Math.random() * 6.28,
    };
    this.chars.push(c);
    if (id) this.byId.set(id, c);
    this.ensureChars(this.chars.length);
    this.paint(c);
    return c;
  }

  anonId() {
    return -this.anonNext++;
  }

  // 참가자가 아닌 등장인물(로아 'gonju' · 빌런 심술쟁이 'villain'): 생김새·크기를 따로 정하고, 레이스 계산에서는 빠진다(id 0)
  addNpc(look, name, s = 1, crown = false) {
    const c = this.addChar(0, name, 0, 0);
    c.look = look;
    c.npc = look.key;
    c.crown = crown;
    c.s0 = s;
    c.plan = { kind: 'npc' };
    this.paint(c);
    return c;
  }

  npcOf(key) {
    return this.chars.find((c) => c.npc === key) ?? null;
  }

  // 등장인물 빌런 심술쟁이('villain') · 부활 수호천사('savior'): 장면에 하나씩(뿔·망토·후광·날개는 따로 그려 몸에 붙인다).
  // script: 동작 대본(g3d-villain.js actorPose)
  actorIn(kind, script) {
    const A = ACTORS[kind];
    let c = this.npcOf(kind);
    if (!c) c = this.addNpc(A.look, A.name, A.s);
    this.gears ??= {};
    if (!this.gears[kind]) {
      this.gears[kind] = buildGear(kind);
      this.scene.add(this.gears[kind]);
    }
    c.script = script;
    c.vis = false;
    return c;
  }

  villainIn(script) {
    return this.actorIn('villain', script);
  }

  // 등장인물 자세: 장면마다 마지막에(타고 있는 망치·배가 이번 장면에 옮겨진 뒤) 한 번
  poseActors(tau) {
    for (const kind of ['villain', 'savior']) {
      const c = this.npcOf(kind);
      const gear = this.gears?.[kind];
      if (!c) {
        if (gear) gear.visible = false;
        continue;
      }
      const px = c.x;
      const pz = c.z;
      actorPose(c, tau, c.script);
      if (c.prop === 'jet' && c.vis && Math.random() < 0.85) {
        const bx = c.x - Math.sin(c.ry) * 0.45 * c.s;
        const bz = c.z - Math.cos(c.ry) * 0.45 * c.s;
        this.emit(bx, c.y + 0.35 * c.s, bz, (Math.random() - 0.5) * 0.5, -1.8, (Math.random() - 0.5) * 0.5, 0.16 + Math.random() * 0.1, Math.random() < 0.5 ? 0xffa62b : 0xd8dde3, 0.5, -0.2);
      }
      const sp = Math.hypot(c.x - px, c.z - pz) / Math.max(1e-3, this.lastDt || 1 / 60);
      c.flap = lerp(c.flap ?? 0, clamp(sp * 0.06, 0, 1.1) + 0.08 * Math.sin(this.clock * 7), 0.2);
      if (gear) placeGear(gear, c, c.flap, this.clock);
    }
  }


  // 말풍선(등장인물 머리 위, 따라다닌다)
  say(c, text, life = 1.6) {
    if (!c || !text) return;
    this.fx = this.fx.filter((f) => !(f.kind === 'say' && f.c === c));
    this.fx.push({ kind: 'say', c, text, t0: this.tau, life });
  }

  // 명장면 후보: 이 장면에서 가장 극적인 순간 하나를 적어 둔다(큰 화면만 — 다시 보기 때 이 장면 자료 d 로 다시 짓는다)
  noteReel(d) {
    if (!this.big || this.follow || this.replayBuilding) return;
    const gk = this.gameKey();
    if (this.reel.game !== gk) this.reel = { game: gk, list: [], played: false, n: 0 };
    const c = this.reelPick();
    if (c) this.reel.list.push({ ...c, d, n: ++this.reel.n });
  }

  // 극적인 순간 [점수 · 시작 · 끝 · 글]: 황금 번호(95) > 심술쟁이 도장(88) > 가장 크게 겹친 칸(사람 수만큼 — 셋 60 · 여덟 85) ·
  // 수호천사 부활(80) · 로아 앞 성문 마감(80) > 가위바위보(76) > 짝꿍(55). 장면마다 가장 높은 하나
  reelPick() {
    const R = this.rv;
    const W = this.world;
    const L = R?.L ?? {};
    const out = [];
    const add = (score, t0, t1, label) => {
      if (Number.isFinite(t0) && Number.isFinite(t1) && t1 > t0) out.push({ score, t0: Math.max(0, t0), t1, label });
    };
    if (this.mode === 'duel') {
      const D = this.duel;
      const win = D?.reveal && D.L?.loserId ? this.chars.find((c) => c.id !== D.L.loserId) : null;
      if (win) add(76, 0.3, D.tEnd + 0.9, `마지막 한 자리 가위바위보 — ${short(win.name, 8)} 승리!`);
      return out[0] ?? null;
    }
    if (this.mode !== 'race' || !R || L.idle || !W?.n) return null;
    const by = new Map();
    for (const c of R.runners) by.set(c.pick, (by.get(c.pick) ?? 0) + 1);
    const rope = this.concept === ROPE3D;
    let big = null;
    for (let k = 1; k <= W.n; k++) {
      const h = W.holes[k];
      const m = by.get(k) ?? 0;
      if (h.twist) {
        const at = rope ? h.grabs?.[1] : h.closeAt;
        if (h.twist === 'gold' && m >= 2) add(95, at - 2.6, at + 2.2, `황금 번호 ${k}번 — ${m}명이 겹쳤는데 모두 살았다!`);
        else if (h.twist === 'pair' && m === 2) add(55, at - 2.4, at + 1.8, '짝꿍 판 — 둘이 같이 통과!');
        continue;
      }
      if (m < 3) continue;
      const at = this.concept === MOLE3D ? h.hitAt : rope ? h.snapAt : h.drop;
      if (Number.isFinite(at) && (!big || m > big.m)) big = { m, at };
    }
    if (big) {
      const label = this.concept === MOLE3D ? `${big.m}명이 한 구멍에! 뿅망치 쾅` : rope ? `${big.m}명이 한 줄에… 투둑!` : `정원 초과! ${big.m}명 태운 구명보트가 풍덩`;
      add(Math.min(85, 45 + big.m * 5), big.at - 2.4, big.at + 1.6, label);
    }
    if (R.stamp?.hits?.length) add(88, R.stamp.t0 - 0.6, R.stamp.end + 0.8, `심술쟁이의 '반려' 도장 — ${R.stamp.hits.length}명 탈락!`);
    if (R.saviorAt && R.revived?.length) add(80, R.saviorAt[4] - 0.6, R.saviorAt[5] + 3.0, `수호천사가 ${R.revived.length}명을 되살렸다!`);
    if (R.fin?.tClose != null && (L.race?.late ?? 0) > 0) add(80, R.fin.tClose - 4, R.fin.tClose + 1.8, '로아 앞 성문 마감 — 간발의 차!');
    return out.sort((a, b) => b.score - a.score)[0] ?? null;
  }

  // 다시 볼 명장면이 있나(방장 화면 '명장면 다시 보기' 단추)
  reelReady() {
    return !this.replay && this.reel.game === this.gameKey() && this.reel.list.length > 0;
  }

  // 명장면 다시 보기: 이번 게임에서 가장 극적인 순간(점수가 같으면 나중 것)의 장면을 다시 지어 그 순간 앞까지 소리 없이 빨리 감고(제목 화면)
  // 그 순간만 보통 빠르기로 보여 준 뒤 원래 장면으로 돌아온다(endReplay). 다시 볼 것이 없으면 false
  replayHighlight() {
    this.reelAt = null;
    if (this.replay || this.ff || this.failed || !this.data || !this.reelReady()) return false;
    const best = [...this.reel.list].sort((a, b) => b.score - a.score || b.n - a.n)[0];
    this.reel.played = true;
    const back = this.data;
    const backKey = this.key;
    this.replayBuilding = true;
    try {
      this.key = '';
      this.sync(best.d);
    } finally {
      this.replayBuilding = false;
    }
    this.replay = { best, back, backKey, t1: best.t1 };
    this.ff = { to: best.t0, card: best.label, until: performance.now() + REEL.CARD * 1000 };
    this.chatSay.clear();
    return true;
  }

  // 다시 보기 끝: 원래 장면(우승 장면)을 다시 지어 끝난 모습까지 소리·알림 없이 빨리 감는다
  endReplay() {
    const R = this.replay;
    if (!R) return;
    this.replay = null;
    this.key = '';
    this.sync(R.back);
    const end = this.rv?.tEnd;
    if (Number.isFinite(end)) this.ff = { to: end + 0.6, card: null };
  }

  // 채팅 말풍선 띄우기: 그 사람 캐릭터가 지금 화면 안에 보일 때만(화면 밖이면 자리만 차지하니 건너뛴다). 띄웠으면 true
  chatBubble(id, text) {
    const c = id ? this.byId.get(id) : null;
    if (!c?.vis || c.npc || !text || !this.W) return false;
    const now = performance.now();
    for (const [k, b] of this.chatSay) if (now - b.at >= CHAT_SAY.LIFE * 1000) this.chatSay.delete(k);
    if (!this.chatSay.has(id) && this.chatSay.size >= CHAT_SAY.MAX) return false;
    const sp = this.toScreen(c.x, c.y + (MID + 1.05) * c.s, c.z);
    if (!sp || sp[0] < 0 || sp[0] > this.W - this.offX || sp[1] < 0 || sp[1] > this.H) return false;
    this.chatSay.delete(id); // 같은 사람이 또 말하면 새 말풍선을 맨 위에(나중에 그린다)
    this.chatSay.set(id, { text, at: now });
    return true;
  }

  // 로아 둘레 하트·반짝이(사장님이 보내 준 그림 느낌) — 0.8초마다 하나씩
  gonjuSparkle(c, tau) {
    const k = Math.floor(tau / 0.8);
    if (k === c.sparkK || !c.vis) return;
    c.sparkK = k;
    const side = k % 2 ? 1 : -1;
    const top = c.y + 1.45 * c.s;
    if (k % 3 === 2) this.stars(c.x - side * 0.9 * c.s, top, c.z, 4);
    else this.fxText('♥', c.x + side * 0.85 * c.s, top + 0.2, c.z, '#ff6f91', 0.75, 1.3);
  }

  drawChars() {
    const P = this.P;
    if (!P) return;
    // 쓰는 자리까지만 그린다(묶음 크기는 2의 거듭제곱이라 남는 자리가 있다)
    if (P.body.count !== this.chars.length) for (const m of Object.values(P)) m.count = this.chars.length;
    for (const c of this.chars) {
      const i = c.i;
      if (!c.vis) {
        if (c.shown) {
          for (const m of Object.values(P)) m.setMatrixAt(i, ZERO);
          c.shown = false;
        }
        continue;
      }
      c.shown = true;
      _e.set(c.rx, c.ry, c.rz, 'YXZ');
      _q.setFromEuler(_e);
      _p.set(c.x, c.y + MID * c.s, c.z);
      _s.set(c.s, c.s, c.s);
      _m.compose(_p, _q, _s).multiply(MIDM);
      for (const m of c.statics) m.setMatrixAt(i, _m);
      this.limb(P.armL, null, i, ARM_L, c.aL, c.sL);
      this.limb(P.armR, c.heldMesh, i, ARM_R, c.aR, c.sR);
      this.limb(P.legL, P.shoeL, i, LEG_L, c.lL, 0);
      this.limb(P.legR, P.shoeR, i, LEG_R, c.lR, 0);
      const above = c.y - c.ground;
      if (above > -0.08 && above < 7 && Math.abs(c.rx) < 1.2) {
        const k = c.s / (1 + Math.max(0, above) * 0.45);
        _l.makeScale(k, 1, k).setPosition(c.x, c.ground + 0.018, c.z);
        P.shadow.setMatrixAt(i, _l);
      } else P.shadow.setMatrixAt(i, ZERO);
    }
    for (const m of Object.values(P)) m.instanceMatrix.needsUpdate = true;
  }

  limb(mesh, mesh2, i, piv, ax, az) {
    _le.set(ax, 0, az);
    _q.setFromEuler(_le);
    _p.set(piv[0], piv[1], piv[2]);
    _l.compose(_p, _q, _one).premultiply(_m);
    mesh.setMatrixAt(i, _l);
    if (mesh2) mesh2.setMatrixAt(i, _l);
  }

  // ── 자세 ───────────────────────────────────────────────────

  walkPose(c, amp) {
    const s = Math.sin(c.walk);
    c.lL = s * 0.8 * amp;
    c.lR = -s * 0.8 * amp;
    c.aL = -s * 0.9 * amp;
    c.aR = s * 0.9 * amp;
    c.sL = -0.12;
    c.sR = 0.12;
    c.y += Math.abs(Math.cos(c.walk)) * 0.08 * amp;
    c.rx = 0.12 * amp; // 달릴 때 앞으로 살짝 숙인다
  }

  standPose(c) {
    c.lL = 0;
    c.lR = 0;
    c.aL = 0;
    c.aR = 0;
    c.sL = -0.1;
    c.sR = 0.1;
  }

  // 출발 준비: 앞으로 숙이고 팔을 뒤로
  readyPose(c, t) {
    c.rx = 0.32;
    c.lL = -0.55;
    c.lR = 0.35;
    c.aL = 0.7 + Math.sin(t * 9 + c.seed) * 0.06;
    c.aR = -0.5;
    c.sL = -0.15;
    c.sR = 0.15;
    c.y = c.ground - 0.05;
  }

  cheerPose(c, t) {
    c.lL = 0;
    c.lR = 0;
    c.aL = 0;
    c.aR = 0;
    c.sL = -2.6 + Math.sin(t * 12 + c.seed) * 0.25;
    c.sR = 2.6 - Math.sin(t * 12 + c.seed) * 0.25;
  }

  // '휴~' — 한 손으로 이마의 땀을 훔치며 살짝 숙인다
  reliefPose(c, t) {
    this.standPose(c);
    c.rx = 0.14;
    c.aR = -2.35 + Math.sin(t * 7 + c.seed) * 0.15;
    c.sR = 0.55;
    c.aL = 0.2;
    c.sL = -0.25;
  }

  // 허우적: 팔은 위로 휘젓고 다리는 버둥
  flail(c, tau) {
    const w = Math.sin(tau * 31 + c.i);
    c.aL = -2.5 + w * 0.5;
    c.aR = -2.5 - w * 0.5;
    c.sL = -0.6;
    c.sR = 0.6;
    c.lL = Math.sin(tau * 27 + c.i) * 0.8;
    c.lR = -c.lL;
  }

  // 날아가기: plan 의 cx·cz·apex(출발 자리)와 vx·vy·vz(빠르기), wx2·wz2(회전)
  flyPose(c, t) {
    const p = c.plan;
    if (t > T.FLY || p.gone) {
      c.vis = false;
      return;
    }
    c.x = p.cx + p.vx * t;
    c.z = p.cz + p.vz * t;
    c.y = p.apex + p.vy * t - 2.5 * t * t;
    c.ry = p.th ?? 0;
    c.rx = 0.5 + p.wx2 * t;
    c.rz = p.wz2 * t;
    c.s = 1 - 0.25 * (t / T.FLY);
    c.sL = -1.4;
    c.sR = 1.4;
    c.aL = -0.5;
    c.aR = 0.3;
    c.lL = 0.6;
    c.lR = -0.5;
  }

  // ── 출발선 뒤 자리 ─────────────────────────────────────────
  // 앞줄 가운데부터 채운다(나 → 이름 아는 사람 → 나머지). 이름표가 잘 보이게.

  slotPos(j) {
    const F = this.world;
    const row = Math.floor(j / F.perRow);
    const inRow = Math.max(1, Math.min(F.perRow, F.crowdN - row * F.perRow));
    let order = this.rowOrder.get(inRow);
    if (!order) {
      const mid = (inRow - 1) / 2;
      order = [...Array(inRow).keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
      this.rowOrder.set(inRow, order);
    }
    const col = order[(j - row * F.perRow) % inRow];
    const jit = hash(j * 31 + 7) / 4294967296 - 0.5;
    return [(col - (inRow - 1) / 2) * SW + jit * 0.18, F.zS + 1.2 + row * SD + jit * 0.2];
  }

  // ── 장면: 대기실 ───────────────────────────────────────────
  // 참가한 사람이 출발선 뒤 마당에 하나둘 떨어져 내려와 돌아다닌다.

  lobbyWant(d) {
    return Math.min(1000, Math.max(d.joined ?? 0, (d.roster ?? []).length));
  }

  startLobby(d) {
    this.mode = 'lobby';
    this.drive = null;
    const want = this.lobbyWant(d);
    this.lobbyB = lobbyBucket(want);
    this.buildWorld({ holes: 24, crowd: this.lobbyB, concept: MOLE3D });
    this.lobbyStage = createLobbyStage(this.scene, this.world, { slow: this.follow });
    this.lobbyStage.update(d);
    this.hideHammers();
    this.resetChars();
    this.ensureChars(want + 9);
    this.addLobbyMc();
    for (const [id, name] of d.roster ?? []) this.addLobbyChar(id, name, false);
    while (this.lobbyPeople() < want) this.addLobbyChar(this.anonId(), '', false);
    for (const [id, pos] of d.plaza ?? []) this.plazaPosition(id, pos[0], pos[1], pos[2], true, !!pos[3]);
  }

  syncLobby(d) {
    const want = this.lobbyWant(d);
    this.dropLobbyChars(d, want);
    if (lobbyBucket(want) !== this.lobbyB) {
      this.lobbyB = lobbyBucket(want);
      this.buildWorld({ holes: 24, crowd: this.lobbyB, concept: MOLE3D });
      this.lobbyStage = createLobbyStage(this.scene, this.world, { slow: this.follow });
      for (const c of this.chars) {
        if (c.npc) continue;
        [c.x, c.z] = this.lobbySpot(Math.random);
        if (c.plaza) [c.x, c.z] = this.plazaSpot(c.plaza.u, c.plaza.v);
      }
      this.placeLobbyMc();
    }
    this.ensureChars(want + 9);
    // 이름이 늦게 온 사람: 먼저 그려 둔 이름 없는 캐릭터에 이름을 붙인다(사람 수가 늘어나지 않게)
    const anon = this.chars.filter((c) => c.id < 0);
    for (const [id, name] of d.roster ?? []) {
      const have = this.byId.get(id);
      if (have) {
        // 들어온 뒤 이름을 바꾼 사람(손님 → 내 이름): 이름표만 새로
        if (name && have.name !== name) { have.name = name; have.tagW = 0; }
        continue;
      }
      if (anon.length) this.renameChar(anon.pop(), id, name);
      else this.addLobbyChar(id, name, true);
    }
    while (this.lobbyPeople() < want) this.addLobbyChar(this.anonId(), '', true);
    this.lobbyStage?.update(d);
    for (const [id, pos] of d.plaza ?? []) this.plazaPosition(id, pos[0], pos[1], pos[2], false, !!pos[3]);
  }

  // 대기실에서 빠진 사람(방장이 잘못 넣어 뺀 봇 — 2026-10-18): 그 자리에서 흙먼지와 함께 펑 사라진다.
  // 명단에 없는 이름 있는 캐릭터 · 참가 수보다 많아진 이름 없는 캐릭터를 뺀다.
  dropLobbyChars(d, want) {
    const keep = new Set((d.roster ?? []).map(([id]) => id));
    const gone = this.chars.filter((c) => !c.npc && c.id > 0 && !keep.has(c.id));
    const extra = this.lobbyPeople() - gone.length - want;
    if (extra > 0) gone.push(...this.chars.filter((c) => !c.npc && c.id < 0).slice(0, extra));
    if (!gone.length) return;
    for (const c of gone) {
      this.dust(c.x, c.z);
      this.removeChar(c);
    }
    this.sfx('pop', 80);
  }

  // 이름 없이 그려 둔 캐릭터를 참가자로 바꾼다(생김새도 그 사람 것으로)
  renameChar(c, id, name) {
    c.id = id;
    c.name = name || '';
    c.look = lookFor(id);
    c.tagW = 0;
    this.byId.set(id, c);
    this.paint(c);
  }

  // (2026-12-08 사장님 "관리자도 캐릭터가 있으면 — 추천대로") 관리자 캐릭터: 무대 위 화면 오른쪽 옆에 서서 객석을 본다.
  // 참가자가 아니다(참가 수·투표·명단에 없다 — 화면에만 있는 등장인물). 공지를 보내면 이 캐릭터가 말한다(mcSay).
  lobbyPeople() {
    return this.chars.length - (this.npcOf('mc') ? 1 : 0);
  }

  addLobbyMc() {
    const c = this.addNpc({ ...lookFromSpec({ outfit: 7, style: 0, hair: 1, skin: 0, glasses: 0, hat: 0, held: 0, boots: 0 }), key: 'mc' }, '관리자', 1.12);
    this.placeLobbyMc();
    return c;
  }

  placeLobbyMc() {
    const c = this.npcOf('mc'), F = this.world;
    if (!c || !F) return;
    // lobby-stage.js 와 같은 무대 치수: 폭·배율·무대 가운데 z, 무대 화면 반폭 6.5×배율
    const width = Math.max(22, Math.min(54, F.cwHalf * 1.8 + 12)), scale = Math.max(1, Math.min(1.8, width / 25));
    c.x = -(6.5 * scale + 1.7);
    c.z = F.zBack + 4.5 - 1.6 * scale;
    c.ground = 0.68;
    c.ry = Math.PI;
    c.tx = c.x; c.tz = c.z;
  }

  mcSay(text) {
    const c = this.mode === 'lobby' ? this.npcOf('mc') : null;
    if (c && text) this.say(c, text, 7);
  }

  // 무대 앞쪽을 비워 QR·순서판이 이름표로 가려지지 않게 한다.
  lobbyYardEnd() {
    const F = this.world;
    return F.zS + Math.max(2, (F.zBack - F.zS) * 0.48);
  }

  lobbySpot(r) {
    const F = this.world;
    return [lerp(-F.cwHalf + 0.6, F.cwHalf - 0.6, r()), lerp(F.zS + 1.3, this.lobbyYardEnd(), r())];
  }

  // 폰과 방송 화면이 다른 크기의 마당을 써도 같은 자리를 보게 한다.
  plazaSpot(u, v) {
    const B = this.plazaBox();
    return [lerp(B.x0, B.x1, u), lerp(B.z0, B.z1, v)];
  }

  // (2026-12-09 사장님 "캐릭터가 이동할 수 있는 범위가 너무 적어") 조이스틱으로 다닐 수 있는 곳 = 강당 바닥 전체(벽에서 벽 · 무대 앞에서 맨 뒷줄 뒤 · 객석 사이 통로).
  // 예전에는 가만히 서 있는 사람들의 줄(폭 15 · 깊이 1칸 남짓)과 같았다. 서 있는 사람들이 모이는 자리(lobbySpot)는 그대로 무대 앞.
  plazaBox() {
    const F = this.world;
    return F.pz ??= this.lobbyHall ? hallFloor(F) : { x0: -F.cwHalf + 0.6, x1: F.cwHalf - 0.6, z0: F.zS + 1.3, z1: this.lobbyYardEnd(), blocks: [], lanes: [] };
  }

  // 객석·계단·연단 안인가
  plazaBlocked(x, z) {
    for (const [x0, x1, z0, z1] of this.plazaBox().blocks) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
    return false;
  }

  // 광장 조작을 끄면 이전 조이스틱 자리를 풀고 원래 마당 배회로 돌아간다.
  clearPlaza() {
    this.drive = null;
    if (this.mode !== 'lobby') return;
    for (const c of this.chars) if (c.plaza) {
      c.plaza = null; c.plazaEmo = null; c.plazaV = undefined; c.seat = null;
      c.wait = 0;
      [c.tx, c.tz] = this.lobbySpot(Math.random);
    }
  }

  // 지금 캐릭터 자리를 0~1 좌표로(조이스틱을 처음 움직일 때 출발점)
  plazaOf(id) {
    const c = this.mode === 'lobby' && this.world ? this.byId.get(id) : null;
    if (!c) return null;
    const B = this.plazaBox();
    const k = (a, lo, hi) => Math.max(0, Math.min(1, (a - lo) / (hi - lo)));
    return [k(c.x, B.x0, B.x1), k(c.z, B.z0, B.z1), c.ry, c.seat ? 1 : 0];
  }

  // sit: 그 자리의 객석에 앉아 있다(서버가 자리와 함께 기억한다 — 다른 화면·늦게 붙은 화면에도 앉은 모습으로)
  plazaPosition(id, u, v, r, first = false, sit = false) {
    if (this.mode !== 'lobby' || !this.world || ![u, v, r].every(Number.isFinite)) return;
    if (this.drive?.id === id && !first) return; // 내가 조이스틱으로 움직이는 중: 조금 늦은 자리(서버·화면 갱신)로 되돌리지 않는다
    const c = this.byId.get(id);
    if (!c) return; // 아직 이름을 받지 않았다면 다음 syncLobby 때 적용
    const moved = !c.plaza || c.plaza.u !== u || c.plaza.v !== v;
    c.plaza = { u, v, r };
    [c.tx, c.tz] = this.plazaSpot(u, v);
    c.wait = 0;
    const seat = sit && this.lobbyHall ? hallSeat(this.world, c.tx, c.tz) : null;
    if (seat) { c.plaza.seat = seat; c.tx = seat.x; c.tz = seat.z; }
    if (c.seat && (!seat || seat.row !== c.seat.row || seat.col !== c.seat.col)) c.seat = null; // 일어났다 · 자리를 옮겼다
    if (first) { c.x = c.tx; c.z = c.tz; c.ry = r; if (seat) c.seat = seat; return; }
    // (2026-12-08 사장님 "폰에서 캐릭터를 움직일 때 버벅거린다") 다른 사람 자리는 띄엄띄엄 온다(큰 화면 약 0.18초 · 폰 약 0.36초마다).
    // 제일 빠른 걸음으로 달려가 서 있다가 다음 자리를 받으면 또 달리는 '걷다 서다'가 되지 않게, 다음 자리가 올 때쯤 닿는 빠르기로 걷는다.
    if (moved) {
      const dd = Math.hypot(c.tx - c.x, c.tz - c.z);
      c.plazaV = Math.max(0.8, Math.min(Math.max(2, this.world.cwHalf * 0.75) * 1.6, dd / (this.follow ? 0.42 : 0.22)));
    }
  }

  // 내 캐릭터 조이스틱(폰): 방향만 받아 두고 그리는 장면마다 그만큼 움직인다(stepLobby).
  // 예전에는 0.05초 타이머가 목표 자리를 옮기고 캐릭터가 그 자리로 달려가 서는 방식이라, 화면은 초당 60장인데 움직임은 20번으로 끊겨 버벅였다.
  plazaDrive(id, x, y) {
    if (this.drive?.path && this.drive.id === id) return; // 객석을 드나드는 길(plazaWalkTo)은 끝까지 간다 — 중간에 끊으면 의자 사이에 서게 된다
    const c = this.mode === 'lobby' && id && (x || y) ? this.byId.get(id) : null;
    // 앉아 있다가 끌었다: 먼저 일어나 통로로 나온다(그다음부터 조이스틱)
    if (c?.seat) { this.drive = { id, x: 0, y: 0, at: 0, path: this.seatLeave(c) }; return; }
    this.drive = this.mode === 'lobby' && id && (x || y) ? { id, x, y, at: this.drive?.id === id ? this.drive.at : 0 } : null;
  }

  // (2026-12-09 폰 검토 — 객석에 앉기) 일어나서 통로까지: 앉은 줄 앞의 발 놓는 길로 나와 통로로. 길(점들)을 돌려주고 앉은 표시를 지운다.
  seatLeave(c) {
    const s = c.seat;
    c.seat = null;
    return [[s.x, s.cz], [s.lane, s.cz]];
  }

  // 지금 자리에서 그 의자까지 가는 길: (앉아 있었으면 일어나 통로로) → 통로가 다르면 객석 앞이나 뒤 바닥으로 돌아서 → 그 줄 → 의자 앞 → 앉는 점.
  // 모두 통로·줄 사이·객석 앞뒤 바닥을 지나는 곧은 길이라 장애물 검사 없이 걷는다.
  seatPath(c, seat) {
    const Z = hallSeatZone(this.world), pts = [];
    let cx = c.x, cz = c.z;
    if (c.seat) { pts.push(...this.seatLeave(c)); [cx, cz] = pts.at(-1); }
    const between = cz < Z.front && cz > Z.back; // 객석 옆 통로 안에 있다
    if (!between || Math.abs(cx - seat.lane) > 0.7) {
      const ez = !between ? (cz >= Z.front ? Z.frontZ : Z.backZ) : Z.frontZ - cz < cz - Z.backZ ? Z.frontZ : Z.backZ;
      pts.push([cx, ez], [seat.lane, ez]);
    }
    pts.push([seat.lane, seat.cz], [seat.x, seat.cz], [seat.x, seat.z]);
    return pts;
  }

  // 누른 곳이 객석이면 앉을 자리: 그 의자에 다른 사람이 앉아 있으면 같은 줄의 가까운 빈 의자. 객석이 아니면 null.
  seatFor(x, z, id) {
    if (!this.lobbyHall) return null;
    const B = this.plazaBox();
    if (!B.blocks.slice(0, 3).some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return null;
    const want = hallSeat(this.world, x, z), cols = hallSeatZone(this.world).cols;
    const taken = new Set();
    for (const o of this.chars) { const s = o.id !== id ? (o.seat ?? o.plaza?.seat) : null; if (s && s.row === want.row) taken.add(s.col); }
    for (let d = 0; d < cols; d++) for (const col of d ? [want.col + d, want.col - d] : [want.col]) {
      const s = !taken.has(col) ? hallSeatAt(this.world, want.row, col) : null;
      if (s && Math.abs(s.x - want.x) < 4) return s; // 같은 구역 안에서만(통로 건너편으로 보내지 않는다)
    }
    return null;
  }

  // 앉은 자세: 엉덩이를 방석에, 다리는 앞으로, 무대(+z)를 본다
  sitPose(c, dt) {
    const s = c.seat;
    c.x = c.tx = s.x; c.z = c.tz = s.z; c.y = s.y;
    c.ry = turn(c.ry, 0, dt * 9);
    this.standPose(c);
    c.lL = c.lR = -1.45;
  }

  // (2026-12-09 폰 검토 — 눌러서 이동) 화면의 한 점(캔버스 안 px)을 누르면 그 바닥 자리로 걸어간다: 누른 점을 바닥(y=0)에 내려 목표로 삼고,
  // 조이스틱과 같은 걸음(stepLobby — 객석·계단에 막히면 미끄러지고 가까운 통로로 비켜 든다)으로 간다. 닿거나 0.5초 넘게 막히면 선다.
  plazaWalkTo(id, sx, sy) {
    if (this.mode !== 'lobby' || !id || !this.W || !this.byId.get(id)) return false;
    _v.set((sx / this.W) * 2 - 1, 1 - (sy / this.H) * 2, 0.5).unproject(this.camera);
    const o = this.camera.position, dy = _v.y - o.y;
    if (dy > -1e-4) return false; // 바닥이 아니라 하늘 쪽을 눌렀다
    if (this.drive?.path && this.drive.id === id) return false; // 객석을 드나드는 중에는 끝까지 간다
    const k = -o.y / dy, B = this.plazaBox(), c = this.byId.get(id);
    const to = [clamp(o.x + (_v.x - o.x) * k, B.x0, B.x1), clamp(o.z + (_v.z - o.z) * k, B.z0, B.z1)];
    // 의자를 눌렀다: 통로 → 그 줄 → 의자로 걸어가 앉는다(빈 의자가 없으면 그냥 그쪽으로 걸어간다)
    const seat = this.seatFor(to[0], to[1], id);
    if (seat) this.drive = { id, x: 0, y: 0, at: 0, path: this.seatPath(c, seat), seat };
    // 앉아 있다가 다른 곳을 눌렀다: 일어나 통로로 나온 뒤 그리로
    else if (c.seat) this.drive = { id, x: 0, y: 0, at: 0, path: this.seatLeave(c), then: to };
    else this.drive = { id, x: 0, y: 0, to, at: 0, stuck: 0 };
    this.dust(seat ? seat.x : to[0], seat ? seat.cz : to[1]);
    return true;
  }

  // 눌러서 가는 중인가(앱이 그동안 내 자리를 서버에 알린다)
  plazaWalking(id) {
    return this.drive?.id === id && !!(this.drive.to || this.drive.path);
  }

  plazaEmote(id, k) {
    if (this.mode !== 'lobby' || !['wave', 'dance', 'jump', 'heart', 'clap'].includes(k)) return;
    const c = this.byId.get(id);
    if (!c) return;
    c.plazaEmo = { k, until: this.clock + 2, from: this.clock, face: c.ry };
    if (k === 'heart') this.say(c, '❤️', 2);
    if (k === 'clap') this.say(c, '👏', 2);
  }

  addLobbyChar(id, name, drop) {
    const [x, z] = this.lobbySpot(Math.random);
    const c = this.addChar(id, name, x, z);
    c.seat = null;
    c.ry = Math.PI + (Math.random() - 0.5) * 2;
    c.wait = Math.random() * 2;
    if (drop) {
      c.drop = 0.7; // 하늘에서 쿵
      this.sfx('pop', 80);
    }
    return c;
  }

  stepLobby(dt) {
    for (const c of this.chars) {
      c.rx = 0;
      c.rz = 0;
      c.s = 1;
      c.y = 0;
      if (c.npc === 'mc') {
        // 관리자: 무대 위 제자리에서 객석을 보고 선다(살짝 숨 쉬듯)
        c.s = c.s0 ?? 1;
        c.ry = Math.PI;
        this.standPose(c);
        c.y = c.ground + Math.abs(Math.sin(this.clock * 1.6)) * 0.02;
        continue;
      }
      if (c.drop > 0) {
        c.drop = Math.max(0, c.drop - dt);
        const u = 1 - c.drop / 0.7;
        c.y = (1 - easeIn(u)) * 7;
        this.flail(c, this.clock);
        if (!c.drop) this.dust(c.x, c.z);
        continue;
      }
      // 눌러서 가던 자리에 닿았다
      if (this.drive?.to && this.drive.id === c.id && Math.hypot(this.drive.to[0] - c.x, this.drive.to[1] - c.z) < 0.12) this.drive = null;
      if (this.drive?.path && this.drive.id === c.id) {
        // 객석을 드나드는 길: 점에서 점으로 곧게(장애물 검사 없이 — 통로와 줄 사이로만 짜인 길이다)
        const D = this.drive, nowMs = performance.now();
        const real = D.at ? Math.min(0.15, (nowMs - D.at) / 1000) : dt;
        D.at = nowMs;
        let left = real * PLAZA_WALK, mvx = 0, mvz = 0;
        while (left > 0 && D.path.length) {
          const [px, pz] = D.path[0], ddx = px - c.x, ddz = pz - c.z, dist = Math.hypot(ddx, ddz);
          if (dist <= left) { c.x = px; c.z = pz; left -= dist; D.path.shift(); if (dist > 1e-4) { mvx = ddx; mvz = ddz; } }
          else { c.x += (ddx / dist) * left; c.z += (ddz / dist) * left; mvx = ddx; mvz = ddz; left = 0; }
        }
        c.tx = c.x; c.tz = c.z; c.wait = 0;
        const B = this.plazaBox(), kk = (a, lo, hi) => clamp((a - lo) / (hi - lo), 0, 1);
        c.plaza = { u: kk(c.x, B.x0, B.x1), v: kk(c.z, B.z0, B.z1), r: c.ry };
        if (!D.path.length) {
          if (D.seat) { c.seat = D.seat; c.plaza.seat = D.seat; this.drive = null; } // 앉았다
          else this.drive = D.then ? { id: c.id, x: 0, y: 0, to: D.then, at: 0, stuck: 0 } : null;
        }
        if (!c.seat) {
          if (Math.hypot(mvx, mvz) > 1e-5) c.ry = turn(c.ry, Math.atan2(mvx, mvz), dt * 11);
          c.walk += dt * 10;
          this.walkPose(c, 0.7);
          this.plazaPose(c);
          continue;
        }
      }
      // 객석에 앉아 있다(내 캐릭터 · 다른 사람 모두)
      if (c.seat) { this.sitPose(c, dt); this.plazaPose(c); continue; }
      if (this.drive?.id === c.id && c.id) {
        // 조이스틱으로 움직이는 내 캐릭터: 초당 PLAZA_WALK 칸, 화면 오른쪽 = -x · 화면 위 = +z(무대 쪽)
        // 걷는 빠르기는 실제 시간으로 잰다 — 장면 시간(dt)은 느린 폰에서 한 장에 0.05초까지만 가서 그대로 쓰면 느린 폰일수록 느리게 걷는다
        let { x, y } = this.drive;
        const nowMs = performance.now();
        const real = this.drive.at ? Math.min(0.15, (nowMs - this.drive.at) / 1000) : dt;
        this.drive.at = nowMs;
        let k = real * PLAZA_WALK;
        const to = this.drive.to;
        if (to) {
          // 눌러서 가는 중: 목표 쪽으로(조이스틱 방향과 같은 뜻의 값으로 바꾼다 — 화면 오른쪽 = -x · 화면 위 = +z), 마지막 걸음은 남은 거리만큼만
          const ddx = to[0] - c.x, ddz = to[1] - c.z, dist = Math.hypot(ddx, ddz) || 1;
          x = -ddx / dist; y = -ddz / dist;
          k = Math.min(k, dist);
        }
        const mag = Math.max(1, Math.hypot(x, y));
        const B = this.plazaBox();
        const fx = clamp(c.x, B.x0, B.x1), fz = clamp(c.z, B.z0, B.z1);
        const dx = -(x / mag) * k, dz = -(y / mag) * k;
        let nx = clamp(fx + dx, B.x0, B.x1), nz = clamp(fz + dz, B.z0, B.z1);
        // 객석·계단·연단에 막히면 벽을 따라 미끄러진다. 이미 그 안에 서 있었다면(다른 화면과 자리가 조금 달랐을 때) 그냥 나오게 둔다.
        if (this.plazaBlocked(nx, nz) && !this.plazaBlocked(fx, fz)) {
          if (!this.plazaBlocked(nx, fz)) nz = fz;
          else if (!this.plazaBlocked(fx, nz)) nx = fx;
          else { nx = fx; nz = fz; }
          // 객석 쪽(앞뒤)으로 밀고 있는데 막혔으면 가까운 통로 쪽으로 비켜 준다 — 좁은 통로 입구를 손가락으로 정확히 맞추지 않아도 되게
          if (nz === fz && Math.abs(dz) > Math.abs(dx) * 1.2) {
            let lane = null;
            for (const lx of B.lanes) if (Math.abs(lx - fx) < 6 && (lane === null || Math.abs(lx - fx) < Math.abs(lane - fx))) lane = lx;
            if (lane !== null) {
              const sx = fx + clamp(lane - fx, -k, k);
              if (!this.plazaBlocked(sx, fz)) nx = sx;
            }
          }
        }
        const mvx = nx - c.x, mvz = nz - c.z;
        if (to) {
          // 객석 한가운데처럼 갈 수 없는 곳을 눌렀다: 더 못 가면(0.5초 넘게 거의 제자리) 거기서 선다
          this.drive.stuck = Math.hypot(nx - fx, nz - fz) < k * 0.2 ? this.drive.stuck + real : 0;
          if (this.drive.stuck > 0.5) this.drive = null;
        }
        const kk = (a, lo, hi) => clamp((a - lo) / (hi - lo), 0, 1);
        c.plaza = { u: kk(nx, B.x0, B.x1), v: kk(nz, B.z0, B.z1), r: Math.atan2(-x, -y) };
        c.x = c.tx = nx; c.z = c.tz = nz;
        c.wait = 0;
        if (Math.hypot(mvx, mvz) > 1e-5) c.ry = turn(c.ry, Math.atan2(mvx, mvz), dt * 11);
        c.walk += dt * 10;
        this.walkPose(c, 0.7);
        this.plazaPose(c);
        continue;
      }
      if (c.plaza) {
        const dx = c.tx - c.x, dz = c.tz - c.z;
        const dd = Math.hypot(dx, dz);
        if (dd > 0.012) {
          const st = Math.min(dd, (c.plazaV ?? Math.max(2, this.world.cwHalf * 0.75)) * dt);
          c.x += dx / dd * st; c.z += dz / dd * st;
          c.ry = turn(c.ry, Math.atan2(dx, dz), dt * 11);
          c.walk += dt * 10;
          this.walkPose(c, 0.7);
        } else if (c.plaza.seat) {
          c.seat = c.plaza.seat; // 다른 사람이 자리에 닿았다: 다음 장면부터 앉은 자세
          this.sitPose(c, dt);
        } else {
          this.standPose(c); // 20초가 지나도 그 자리에 머문다 — 멈춘 사람은 저절로 떠나지 않는다
          c.ry = turn(c.ry, c.plaza.r, dt * 5);
        }
        this.plazaPose(c);
        continue;
      }
      if (c.wait > 0) {
        c.wait -= dt;
        this.standPose(c);
        c.ry = turn(c.ry, 0, dt * 1.5);
        c.y = Math.abs(Math.sin(this.clock * 2 + c.seed)) * 0.03;
        if (c.wait <= 0) [c.tx, c.tz] = this.lobbySpot(Math.random);
        continue;
      }
      const dx = c.tx - c.x;
      const dz = c.tz - c.z;
      const dd = Math.hypot(dx, dz);
      if (dd < 0.05) {
        c.wait = 0.6 + Math.random() * 2.4;
        continue;
      }
      const st = Math.min(dd, c.speed * dt);
      c.x += (dx / dd) * st;
      c.z += (dz / dd) * st;
      c.ry = turn(c.ry, Math.atan2(dx, dz), dt * 10);
      c.walk += dt * 9;
      this.walkPose(c, 0.6);
    }
  }

  plazaPose(c) {
    const e = c.plazaEmo;
    if (!e || e.until <= this.clock) return;
    const t = this.clock - e.from;
    if (e.k === 'wave') { c.aR = -2.3 + Math.sin(t * 13) * 0.35; c.sR = 0.35; }
    else if (e.k === 'dance') { c.ry = e.face + t * 7; c.y += Math.abs(Math.sin(t * 12)) * 0.23; c.aL = Math.sin(t * 9) * 1.3; c.aR = -c.aL; }
    else if (e.k === 'jump') { c.aL = c.aR = -2.5; c.y += Math.abs(Math.sin(t * Math.PI * 2)) * 0.72; }
    else if (e.k === 'heart') { c.aL = c.aR = -1.8; c.sL = -0.35; c.sR = 0.35; }
    // 박수: 두 팔을 앞으로 들고 손을 모았다 벌렸다(1초에 세 번쯤)
    else if (e.k === 'clap') { const open = Math.abs(Math.sin(t * 10)); c.aL = c.aR = -1.35; c.sL = 0.32 - open * 0.42; c.sR = -c.sL; }
  }

  // ── 장면: 판 소개 · 숫자 고르기 ────────────────────────────
  // 출발선 뒤 자리로 모여 들판을 바라보고 선다. 낸 사람은 폴짝 + ✓. 마지막 3초에는 발을 동동.

  startRound(d) {
    const n = Math.max(1, d.n | 0);
    // 이번 판에 나설 사람 수 — 판마다 고르던 때는 칸 수와 같았지만, 미리 고른 게임(3D)은 단계마다 칸 수(범위)가 따로 정해져
    // 살아남은 사람이 칸보다 많을 수 있다(그때 칸 수만큼만 세우면 나머지가 판 소개에서 빠졌다가 레이스 때 불쑥 나타난다)
    const crowd = Math.max(1, d.alive | 0 || n);
    this.mode = 'round';
    this.roundNo = d.round ?? Number(/:r(\d+)/.exec(d.key ?? '')?.[1] ?? 0);
    this.intro = !!d.ready;
    const prev = this.chars;
    this.buildWorld({ holes: n, crowd, concept: CONCEPTS[d.theme] ?? MOLE3D, course: d.course }); // course: 1단계 맵이면 앞쪽에 2단계 들판을 미리 세운다(맵 잇기)
    this.hideHammers();
    const named = new Map(prev.filter((c) => c.id > 0 && c.vis).map((c) => [c.id, c]));
    const anon = prev.filter((c) => c.id < 0 && c.vis);
    this.resetChars();
    this.ensureChars(crowd + 4);
    const roster = [...(d.roster ?? [])].slice(0, crowd).sort((a, b) => (b[0] === this.meId) - (a[0] === this.meId));
    let j = 0;
    let ai = 0;
    for (const [id, name] of roster) this.placeRunner(id, name, j++, named.get(id), d.ready);
    while (j < crowd) this.placeRunner(this.anonId(), '', j++, anon[ai++], d.ready);
    this.concept.cast?.(this);
    if (this.npcOf('villain')) this.removeChar(this.npcOf('villain'));
    this.updateSubs(true);
  }

  placeRunner(id, name, j, prev, enter) {
    const F = this.world;
    const [sx, sz] = this.slotPos(j);
    // 이전 장면의 자리가 땅 위였을 때만 거기서 뛰어온다(동아줄 다음 층 등에서는 옆에서 들어온다)
    const from = prev && Math.abs(prev.ground) < 0.01 && prev.vis ? prev : null;
    const c = this.addChar(id, name, from ? from.x : sx, from ? from.z : sz);
    c.slot = j;
    c.sx = sx;
    c.sz = sz;
    if (!from && enter) {
      // 판 소개 동안 양옆에서 뛰어 들어온다
      c.x = sx + (sx < 0 ? -1 : 1) * (F.cwHalf + 3 + Math.random() * 5);
      c.z = sz + (Math.random() - 0.5) * 3;
    }
    const dist = Math.hypot(c.x - sx, c.z - sz);
    if (dist > 0.05) c.go = { speed: Math.max(4, dist / 2), delay: Math.random() * 0.5 };
    c.ry = c.go ? Math.atan2(sx - c.x, sz - c.z) : Math.PI;
    return c;
  }

  // 숫자를 낸 사람: 이름 아는 사람은 그 캐릭터가, 나머지는 이름 없는 캐릭터가 낸 수만큼 폴짝(무엇을 냈는지는 안 보인다)
  updateSubs(quiet = false) {
    const d = this.data;
    if (!d || d.scene !== 'round' || this.mode !== 'round') return;
    const subs = d.subs ?? new Set();
    let known = 0;
    let fresh = 0;
    const mark = (c) => {
      if (c.sub) return;
      c.sub = true;
      if (!quiet) {
        c.hop = 0.55;
        fresh++;
      }
    };
    for (const c of this.chars) {
      if (c.id > 0 && subs.has(c.id)) {
        known++;
        mark(c);
      }
    }
    let left = Math.max(0, (d.subsCount ?? 0) - known);
    for (const c of this.chars) {
      if (c.id >= 0 || left <= 0) continue;
      left--;
      mark(c);
    }
    if (fresh) this.sfx('pop', 70);
  }

  stepRound(dt) {
    const hurry = !!this.data?.hurry;
    for (const c of this.chars) {
      if (c.npc === 'villain' || c.npc === 'savior') continue;
      if (c.npc) {
        this.concept.poseNpc?.(this, c, this.clock);
        continue;
      }
      c.rx = 0;
      c.rz = 0;
      c.s = 1;
      c.y = 0;
      if (c.go) {
        if (c.go.delay > 0) {
          c.go.delay -= dt;
          this.standPose(c);
          continue;
        }
        const dx = c.sx - c.x;
        const dz = c.sz - c.z;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.05) {
          c.x = c.sx;
          c.z = c.sz;
          c.go = null;
        } else {
          const st = Math.min(dd, c.go.speed * dt);
          c.x += (dx / dd) * st;
          c.z += (dz / dd) * st;
          c.ry = turn(c.ry, Math.atan2(dx, dz), dt * 12);
          c.walk += dt * 15;
          this.walkPose(c, 1);
          continue;
        }
      }
      this.standPose(c);
      c.ry = turn(c.ry, Math.PI + Math.sin(this.clock * 0.6 + c.seed) * 0.25, dt * 3); // 들판을 바라보며 두리번
      c.y = Math.abs(Math.sin(this.clock * (hurry ? 9 : 2.2) + c.seed)) * (hurry ? 0.12 : 0.03);
      if (c.hop > 0) {
        c.hop = Math.max(0, c.hop - dt);
        c.y += Math.sin(Math.PI * (1 - c.hop / 0.55)) * 0.6;
        this.cheerPose(c, this.clock);
      } else if (c.sub) {
        c.sR = 2.5; // 낸 사람: 한 손 번쩍
      }
    }
    this.concept.idle?.(this, this.tau, this.intro); // 스테이지 소품(동아줄이 내려오기 등)
    this.poseActors(this.tau);
  }

  // ── 장면: 레이스(결과) — 공통 부분 ─────────────────────────
  // 이름·고른 칸 맞추기 → 달릴 길·도착 시각 → 스테이지(concept)가 마무리(숨기·끼임·망치·줄 당기기)를 정한다.

  startRace(d) {
    const L = d.last;
    const n = Math.max(1, L.range | 0);
    const concept = CONCEPTS[d.theme] ?? MOLE3D;
    // 맵 잇기: 바로 앞 단계 레이스 장면에 이어 붙일 수 있으면(미리 고른 게임 2·3단계) 앞 맵·사람 자리·카메라를 이어 간다
    const link = this.linkFrom(d, concept, n);
    // 안개 기준점: 이어 붙인 장면이면 앞 맵 원점이 옮겨 간 자리(카메라와 같이 옮긴다 — 이어 붙인 순간 먼 데 안개가 그대로)
    if (link) this.fogRef.copy(this.fogPrev).add(_v.set(0, link.dy, link.dz));
    this.mode = 'race';
    this.intro = false;
    const cont = !link && this.world && this.world.n === n && this.concept === concept && this.chars.length > 0 && this.chars.every((c) => c.slot != null || c.npc);
    if (!cont) {
      this.buildWorld({ holes: n, crowd: L.entrants ?? n, concept, course: d.course, link });
      this.resetChars();
    }
    this.hideHammers();
    const F = this.world;
    const rnd = rng(hash(n * 131 + (L.round | 0) * 17 + (L.entrants | 0)));

    // 이름: 무대 표본 + 결과표에 실린 이름
    const names = new Map(d.roster ?? []);
    const addName = (id, nm) => {
      if (id && nm && !names.has(id)) names.set(id, nm);
    };
    for (const [, , list] of L.crowds ?? []) for (const [id, nm] of list) addName(id, nm);
    for (const [id, nm] of L.survivors ?? []) addName(id, nm);
    for (const [id, nm] of L.timeouts ?? []) addName(id, nm);
    if (L.slowest) addName(L.slowest.id, L.slowest.name);
    if (d.meId && d.meName) addName(d.meId, d.meName);

    // 이번 판에 든 사람: 큰 화면이 받은 전원 명단(d.cast: 이름·고른 숫자·결과) — 없으면 표본(앞 150명) + 나 + 나머지(이름 없이)
    const known = new Map();
    if (d.cast?.length) {
      for (const [id, nm, pick] of d.cast) {
        known.set(id, pick ?? null);
        if (nm) names.set(id, nm);
      }
    } else for (const [id, pick] of L.sample ?? []) known.set(id, pick ?? null);
    if (d.meId && !known.has(d.meId) && d.meOut != null) known.set(d.meId, d.mePick ?? null);
    // 앞 단계에서 떨어졌다가 로아에게 달리기 전에 되살아난 사람(미리 고른 게임 3단계 — 서버 L.savior 다섯째 칸 1):
    // 이번 판에는 없었으니 들판·배에는 안 나오고, 수호천사가 출발선 앞에 빛기둥과 함께 새로 내려 준다(그 전에는 안 보인다)
    const back = new Map((L.savior ?? []).filter((s) => s[4]).map(([id, nm]) => [id, nm]));
    for (const id of back.keys()) known.delete(id);
    const anonNeed = Math.max(0, (L.entrants ?? known.size) - known.size);
    this.ensureChars(this.chars.length + known.size + anonNeed + back.size + 4);
    let j = this.chars.length;
    const cast = [];
    for (const [id, pick] of known) {
      let c = this.byId.get(id);
      if (!c) {
        // 이어 붙인 장면: 앞 장면에서 서 있던 자리(옮긴 맵 기준)에서 출발한다
        const at = link?.carry.get(id);
        const [x, z] = at ? [at[0], at[2]] : this.slotPos(j % F.crowdN);
        c = this.addChar(id, names.get(id) ?? '', x, z);
        c.slot = j++;
        if (at) c.ry = at[3];
      } else if (!c.name && names.get(id)) {
        c.name = names.get(id);
        c.tagW = 0;
      }
      c.pick = pick;
      cast.push(c);
    }
    const anons = this.chars.filter((c) => c.id < 0);
    while (anons.length < anonNeed) {
      const [x, z] = this.slotPos(j % F.crowdN);
      const c = this.addChar(this.anonId(), '', x, z);
      c.slot = j++;
      anons.push(c);
    }
    const fill = anons.slice(0, anonNeed);
    const ghosts = [];
    for (const [id, nm] of back) {
      let c = this.byId.get(id);
      const name = names.get(id) ?? nm ?? '';
      if (!c) {
        const [x, z] = this.slotPos(j % F.crowdN);
        c = this.addChar(id, name, x, z);
        c.slot = j++;
      } else if (!c.name && name) {
        c.name = name;
        c.tagW = 0;
      }
      c.pick = null;
      ghosts.push(c);
    }
    const inRound = new Set([...cast, ...fill, ...ghosts]);
    for (const c of this.chars) {
      if (c.npc) continue;
      c.fin = null; // 로아에게 달리기 계획(구명보트 판이 짠다)
      c.go = null;
      c.ground = 0;
      c.crown = false;
      if (c.slot != null) [c.x, c.z] = [c.sx ?? c.x, c.sz ?? c.z];
      if (!inRound.has(c)) c.plan = { kind: 'none' };
    }

    // 이름 없는 사람: 칸마다 남은 자리(들어간 수 − 이름 아는 사람)에, 서 있는 자리에서 가까운 쪽부터(옆으로 정렬해 짝짓기)
    const cnt = L.counts ?? [];
    const rem = new Int32Array(n + 1);
    for (let k = 1; k <= n; k++) rem[k] = cnt[k - 1] | 0;
    for (const c of cast) if (c.pick >= 1 && c.pick <= n) rem[c.pick]--;
    const seats = [];
    for (let k = 1; k <= n; k++) for (let i = 0; i < rem[k]; i++) seats.push(k);
    const jx = new Map(seats.map((k, i) => [i, F.holes[k].x + (rnd() - 0.5) * CW * 3]));
    const order = seats.map((_, i) => i).sort((a, b) => jx.get(a) - jx.get(b));
    fill.sort((a, b) => a.x - b.x);
    for (const c of fill) c.pick = null;
    // 자리가 사람보다 적으면(나머지는 시간 초과) 줄 전체에 고르게 나눠 준다
    const m = Math.min(seats.length, fill.length);
    for (let i = 0; i < m; i++) {
      const fi = m === 1 ? Math.floor(fill.length / 2) : Math.round((i * (fill.length - 1)) / (m - 1));
      fill[fi].pick = seats[order[i]];
    }

    // 칸마다 결과. sniped: 혼자 들어갔지만 심술쟁이가 저격할 칸(너무 많이 살아남은 판 — 처음엔 안전해 보인다)
    const slowPick = L.slowest?.pick ?? null;
    const snipe = new Set((L.villain ?? []).map(([, , pick]) => pick).filter((k) => k != null));
    // 깜짝 규칙(2026-10-18 밤): 짝꿍 판은 둘이 든 칸 · 황금 번호는 그 번호 칸 — 겹쳤지만 모두 산다. 그 칸은 'safe' 로 그리고 h.twist 로 표시한다
    // (서버도 그 칸 사람은 심술쟁이 저격·가장 늦게 낸 1명에서 뺀다 — 그 둘은 혼자 든 칸에만)
    const tw = L.twist;
    const saved = (k, c) => !L.voided && c >= 2 && ((tw?.kind === 'pair' && c === 2) || (tw?.kind === 'gold' && tw.n === k));
    let safeHoles = 0;
    for (let k = 1; k <= n; k++) {
      const h = F.holes[k];
      const c = cnt[k - 1] | 0;
      h.kind = c === 0 ? 'empty' : c >= 2 ? (L.voided ? 'void' : saved(k, c) ? 'safe' : 'clash') : slowPick === k ? 'late' : snipe.has(k) ? 'sniped' : 'safe';
      h.twist = c >= 1 && tw?.kind === 'gold' && tw.n === k ? 'gold' : saved(k, c) ? 'pair' : null;
      if (h.kind === 'safe') safeHoles++;
    }
    const kindOf = (k) => {
      if (L.idle) return 'idle';
      if (k == null || !F.holes[k]) return 'timeout';
      return F.holes[k].kind === 'empty' ? 'safe' : F.holes[k].kind;
    };

    // 달릴 길: 출발 자리 → (칸 옆 길로 들어가) → 스테이지가 정한 도착점. 먼 칸일수록 오래 달린다(가장 늦어도 출발 뒤 8.7초).
    const all = [...cast, ...fill];
    const runners = [];
    const timeouts = [];
    for (const c of all) {
      const kind = kindOf(c.pick);
      const p = (c.plan = { kind, x0: c.x, z0: c.z });
      c.sub = false;
      c.hop = 0;
      c.vis = true;
      if (kind === 'idle') continue;
      if (kind === 'timeout') {
        timeouts.push(c);
        continue;
      }
      const h = F.holes[c.pick];
      const ap = concept.approach(this, c, h);
      Object.assign(p, this.makePath(c.x, c.z, ap.end, ap.laneX, ap.laneZ), { hx: h.x, hz: h.z });
      runners.push(c);
    }
    let lmin = Infinity;
    let lmax = 0;
    for (const c of runners) {
      lmin = Math.min(lmin, c.plan.len);
      lmax = Math.max(lmax, c.plan.len);
    }
    for (const c of runners) {
      const p = c.plan;
      const f = lmax > lmin ? (p.len - lmin) / (lmax - lmin) : 0.5;
      p.t0 = GO + rnd() * T.REACT;
      const run = clamp(lerp(T.RUN_MIN, T.RUN_MAX, f ** 0.85) * (0.9 + rnd() * 0.2), 2.8, T.LAST - 0.1);
      p.A = Math.min(GO + T.LAST, p.t0 + run);
    }
    // 같은 칸: 들어오는 순서와 간격(먼저 온 사람이 기다리는 게 보이게)
    const groups = new Map();
    for (const c of runners) {
      if (c.plan.kind === 'safe' || c.plan.kind === 'sniped') continue;
      const g = groups.get(c.pick) ?? [];
      g.push(c);
      groups.set(c.pick, g);
    }
    for (const [, list] of groups) {
      list.sort((a, b) => a.plan.A - b.plan.A);
      for (let i = 1; i < list.length; i++) list[i].plan.A = Math.max(list[i].plan.A, list[i - 1].plan.A + T.GAP);
      const over = list[list.length - 1].plan.A - (GO + T.LAST);
      if (over > 0) {
        // 너무 늦어지면 간격을 줄여 끝 시각 안에 넣는다
        const gap = Math.max(0.3, (GO + T.LAST - list[0].plan.A) / Math.max(1, list.length - 1));
        for (let i = 1; i < list.length; i++) list[i].plan.A = Math.min(GO + T.LAST, list[0].plan.A + gap * i);
      }
      list.forEach((c, i) => (c.plan.order = i));
    }
    // 넘어졌다 일어나는 사람(도착 시각은 그대로 — 나머지 구간을 더 빨리 달린다). 박진감을 위해 열 명에 한 명꼴
    // (2026-10-17 사장님 "박진감이 없다"). 화면 가까이서 넘어지면 '꽈당!'과 별.
    for (const c of runners) {
      const p = c.plan;
      if (p.A - p.t0 > 4.2 && rnd() < 0.11) p.trip = { at: p.t0 + (p.A - p.t0) * (0.25 + rnd() * 0.4), dur: 0.62 };
    }
    // 시간 안에 못 낸 사람: 출발 때 두리번 → 늦게 들판으로 뛰어가 서성인다(어디로 갈지 모른다)
    for (const c of timeouts) {
      const p = c.plan;
      const [lx, lz] = concept.wanderTarget(this, rnd);
      Object.assign(p, this.makePath(c.x, c.z, [lx, lz], lx, lz));
      p.ph = rnd() * 6.28;
      p.t0 = GO + 1 + rnd() * 0.9;
      p.A = p.t0 + clamp(p.len / 5.5, 3, 6.2);
    }
    for (const c of ghosts) {
      c.plan = { kind: 'ghost', x0: c.x, z0: c.z };
      c.sub = false;
      c.hop = 0;
      c.vis = false;
    }
    let lastIn = GO;
    for (const c of runners) lastIn = Math.max(lastIn, c.plan.A + T.DIVE);

    this.rv = {
      L,
      concept,
      lastIn,
      end: GO + T.END,
      runners,
      timeouts,
      ghosts, // 앞 단계 탈락자 — 달리기 전 부활로만 나온다
      groups,
      safeHoles,
      safeN: L.survivorCount ?? 0,
      outN: Math.max(0, (L.entrants ?? 0) - (L.survivorCount ?? 0)), // 최종 탈락(수호천사가 되살린 사람은 빼고)
      snipes: [], // 심술쟁이가 저격할 칸(스테이지가 시각을 정한다)
      calls: [],
      shake: [],
      flash: [],
      beams: [], // 수호천사 빛기둥 [{ x, y, z, t0, t1, r }]
      revived: [],
      link, // 앞 장면에 이어 붙였으면 그 정보(카메라를 처음에 그대로 잡는다 — planShots)
      tEnd: GO + 1.4,
    };
    for (let k = 1; k <= n; k++) if (F.holes[k].kind === 'sniped') this.rv.snipes.push(F.holes[k]);
    // 심술쟁이: 이번 판에 설 쪽(숫자 고를 때 불려 왔으면 그 쪽)
    this.rv.vSide = this.villainSide(L.round | 0);
    concept.plan(this, this.rv, rnd);
    concept.cast?.(this);
    // 맵 잇기(미리 고른 게임 1·2단계): 다음 단계로 돌아설 때 수호천사는 하늘로 날아가 사라진다 — 이어 붙인 순간 갑자기 없어지지 않게
    if (L.pre && this.rv.turnAt != null && this.rv.sScript?.length && this.rv.saviorSpot) {
      const [sx, sy, sz] = this.rv.saviorSpot;
      const t = this.rv.turnAt + 0.05;
      this.rv.sScript.push({ t0: t, t1: t + 0.75, kind: 'float', from: [sx, sy, sz], to: [sx, sy + 18, sz], pose: 'cheer', ry: 0 }, { t0: t + 0.75, kind: 'hide' });
    }
    // 빌런 심술쟁이: 스테이지가 대본을 짰으면 나온다(판마다 결과 장면에 등장 · 방장이 부른 판은 저격까지)
    if (this.rv.vScript) this.villainIn(this.rv.vScript);
    else if (this.npcOf('villain')) this.removeChar(this.npcOf('villain'));
    if (this.rv.sScript) this.actorIn('savior', this.rv.sScript);
    else if (this.npcOf('savior')) this.removeChar(this.npcOf('savior'));
    this.ensureHammers(Math.max(1, this.rv.hams?.length ?? 1));
    this.planShots();
    this.planEvents();
    for (const c of this.chars) this.poseRace(c, 0);
    // 맵 잇기: 앞 장면 끝에 하던 말(말풍선)은 남은 시간 동안 그대로 — 이어 붙인 순간 말풍선이 사라지지 않게
    if (link && this.fxPrev) {
      const { fx, tau } = this.fxPrev;
      for (const f of fx) {
        if (f.kind !== 'say' || !(f.c?.id > 0) || f.c.npc || tau - f.t0 >= f.life) continue;
        const c = this.byId.get(f.c.id);
        if (c && !this.fx.some((e) => e.kind === 'say' && e.c === c)) this.fx.push({ ...f, c, t0: f.t0 - tau });
      }
    }
    this.fxPrev = null;
    this.noteReel(d);
  }

  // 달릴 길: 출발 자리 → (칸 옆 길로 들어가) → 도착점. 부드러운 곡선을 17점으로 잘라 거리표를 만든다.
  makePath(x0, z0, end, laneX, laneZ) {
    const F = this.world;
    const C1 = [lerp(x0, laneX, 0.85), lerp(z0, F.hd + 1.5, 0.78)];
    const C2 = [laneX, lerp(laneZ, F.hd + 1.5, 0.35)];
    const px = new Float32Array(17);
    const pz = new Float32Array(17);
    const cl = new Float32Array(17);
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const a = (1 - u) ** 3;
      const b = 3 * (1 - u) ** 2 * u;
      const e = 3 * (1 - u) * u * u;
      const f = u ** 3;
      px[i] = a * x0 + b * C1[0] + e * C2[0] + f * end[0];
      pz[i] = a * z0 + b * C1[1] + e * C2[1] + f * end[1];
      if (i) cl[i] = cl[i - 1] + Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]);
    }
    return { px, pz, cl, len: cl[16] };
  }

  // 시간 초과한 사람이 서성이는 자리(레이스가 끝나면 그 자리에 선다)
  wanderAt(c, tau) {
    const p = c.plan;
    if (tau < p.t0) return [p.x0, p.z0, Math.PI];
    if (tau < p.A) return this.pathAt(p, this.runFrac(p, tau));
    const t = Math.min(tau, GO + T.END) - p.A;
    return [p.px[16] + Math.sin(t * 1.3 + p.ph) * 0.6, p.pz[16] + Math.cos(t * 0.9 + p.ph) * 0.4, Math.PI + Math.sin(tau * 2.2 + p.ph) * 1.4];
  }

  // 달린 거리(0~1): 처음 12% 동안 빨라지고, 넘어지면 그동안 멈춘다
  runFrac(p, tau) {
    const total = p.A - p.t0;
    let t = tau - p.t0;
    const dur = p.trip ? p.trip.dur : 0;
    if (p.trip) {
      const a = p.trip.at - p.t0;
      if (t > a) t -= Math.min(t - a, dur);
    }
    const s = clamp(t / Math.max(0.05, total - dur), 0, 1);
    const a = 0.12;
    return s < a ? (s * s) / (2 * a) / (1 - a / 2) : (s - a / 2) / (1 - a / 2);
  }

  pathAt(p, f) {
    const d = f * p.len;
    let i = 1;
    while (i < 16 && p.cl[i] < d) i++;
    const seg = p.cl[i] - p.cl[i - 1] || 1;
    const u = clamp((d - p.cl[i - 1]) / seg, 0, 1);
    return [lerp(p.px[i - 1], p.px[i], u), lerp(p.pz[i - 1], p.pz[i], u), Math.atan2(p.px[i] - p.px[i - 1], p.pz[i] - p.pz[i - 1])];
  }

  // 레이스 동안의 자세는 장면 시각만으로 정한다(다시 그리기에도 어긋나지 않게).
  // 도착하기 전까지는 여기서, 도착한 뒤(시간 초과는 레이스가 끝난 뒤)는 스테이지가 정한다.
  poseRace(c, tau) {
    const p = c.plan;
    c.vis = true;
    c.rx = 0;
    c.rz = 0;
    c.s = 1;
    c.y = 0;
    c.ground = 0;
    if (!p || p.kind === 'none') {
      c.vis = false;
      return;
    }
    // 앞 단계 탈락자(달리기 전 부활): 되살아나기 전에는 안 보인다
    if (p.kind === 'ghost' && !(p.revive && tau >= p.revive.at - 0.35)) {
      c.vis = false;
      return;
    }
    if (p.kind === 'npc') {
      if (c.npc === 'gonju') this.concept.poseNpc?.(this, c, tau); // 심술쟁이·수호천사는 stepRace 끝에서(poseActors)
      return;
    }
    // 로아에게 달리기(구명보트 판): 섬에 내려 출발한 뒤로는 달리기 계획대로(g3d-finale.js) — 달리다 '반려' 도장에 맞으면 아래 도장 자세로
    const stamped = p.stamp && tau >= p.stamp.t;
    if (c.fin && this.rv?.fin && tau >= c.fin.from && !stamped) {
      FINAL.pose(this, c, tau, this.rv.fin);
      return;
    }
    // 수호천사가 되살린 사람: 빛기둥 안으로 내려와 선다(스테이지 자세보다 먼저 — '반려' 도장에 맞았던 사람도)
    if (p.revive && tau >= p.revive.at - 0.35) {
      this.revivePose(c, tau);
      return;
    }
    // 심술쟁이 '반려' 도장에 맞은 사람: 납작 → 날아가 반짝(g3d-stamp.js)
    if (p.stamp && tau >= p.stamp.t) {
      stampedPose(this, c, tau);
      return;
    }
    if (p.kind === 'idle') {
      c.x = p.x0;
      c.z = p.z0;
      c.ry = Math.PI + (tau > GO ? Math.sin(tau * 2.5 + c.seed) * 0.7 : 0);
      this.standPose(c);
      if (tau > GO) {
        c.sL = -0.9; // 어깨 으쓱
        c.sR = 0.9;
      } else if (tau > 0.6) this.readyPose(c, tau);
      return;
    }
    if (p.kind === 'timeout') {
      if (tau >= GO + T.END) {
        this.concept.pose(this, c, tau);
        return;
      }
      const [x, z, dir] = this.wanderAt(c, tau);
      c.x = x;
      c.z = z;
      this.standPose(c);
      if (tau >= p.t0 && tau < p.A) {
        c.ry = dir;
        c.walk = (tau - p.t0) * 13;
        this.walkPose(c, 1);
      } else {
        c.ry = tau < p.t0 ? Math.PI + Math.sin(tau * 3.1 + c.seed) * 1.1 : dir; // 두리번두리번
        c.sL = -0.55;
        c.sR = 0.55;
      }
      return;
    }
    // 출발 전: 출발선 뒤 제자리(3·2·1 동안 출발 자세)
    if (tau < p.t0) {
      c.x = p.x0;
      c.z = p.z0;
      c.ry = Math.PI;
      this.standPose(c);
      if (tau > 0.6) this.readyPose(c, tau);
      return;
    }
    if (tau < p.A) {
      const [x, z, dir] = this.pathAt(p, this.runFrac(p, tau));
      c.x = x;
      c.z = z;
      c.ry = dir;
      if (p.trip && tau >= p.trip.at && tau < p.trip.at + p.trip.dur) {
        // 꽈당 — 앞으로 넘어졌다가 벌떡
        const u = (tau - p.trip.at) / p.trip.dur;
        const lie = u < 0.25 ? u / 0.25 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
        c.rx = 1.45 * lie;
        c.y = -0.46 * lie;
        c.aL = -2.6 * lie;
        c.aR = -2.6 * lie;
        c.lL = Math.sin(tau * 20) * 0.6 * lie;
        c.lR = -c.lL;
        return;
      }
      c.walk = (tau - p.t0) * (12 + p.len / Math.max(1, p.A - p.t0));
      this.walkPose(c, 1.2);
      return;
    }
    this.concept.pose(this, c, tau);
  }

  // 날아간 사람이 화면 밖으로 나가는 자리(가장자리)에서 반짝
  twinkles(tau) {
    const R = this.rv;
    const m = 14;
    for (const c of this.chars) {
      const p = c.plan;
      if (!p || p.vx == null || p.gone || p.kind === 'void' || !c.vis || p.hit == null || tau < p.hit || (p.revive && tau >= p.revive.at - 0.35)) continue;
      const sp = this.toScreen(c.x, c.y + MID, c.z);
      const off = !sp || sp[0] < -m || sp[0] > this.W + m || sp[1] < -m || sp[1] > this.H + m;
      if (!off && tau - p.hit < T.FLY - 0.02) continue;
      p.gone = true;
      c.vis = false;
      if (!sp || (R.stars = (R.stars ?? 0) + 1) > 90) continue;
      this.fx.push({ kind: 'star', sx: clamp(sp[0], 16, this.W - 16), sy: clamp(sp[1], 16, this.H - 16), t0: tau, life: 0.7, size: clamp(this.H / 30, 12, 30) });
      this.sfx('twinkle', 70);
    }
  }

  // 카메라 계획(2026-10-17 사장님 "구도가 정적이면 몰입감이 떨어진다 — 다양한 각도로"):
  // 결과가 오면 곧바로 달리니(3·2·1 없음) 처음부터 뒤·앞·옆·위·한 사람 따라가기를 2초 안팎으로 번갈아 자른다.
  // 스테이지가 크게 비출 순간(focus)과 마무리 장면(finale)을 주면, 그 사이를 이 돌림 장면으로 채운다.
  planShots() {
    const R = this.rv;
    this.pack = null;
    if (R.L.idle) {
      // 아무도 안 낸 판: 출발선 앞에서 어깨 으쓱하는 사람들
      R.shots = [{ t: 0, kind: 'start', v: Math.floor(this.roll() * 4), side: this.coin() }];
      return;
    }
    const shots = [];
    const plan = this.concept.shots(this, R);
    R.focusXZ = (plan.focus ?? []).map((f) => [f.shot.x, f.shot.z]); // 크게 비추는 칸 — 같은 번호 한마디는 여기서 꼭(clashLines)
    // 돌림 장면: 판마다 무작위 순서·길이·자리(같은 장면을 잇달아 쓰지 않는다)
    const pool = ['chase', 'front', 'hero', 'side', 'crane', 'low', 'circle', 'top', 'tele', 'diag', 'hero', 'sweep', 'chase', 'sweep', 'hero'];
    // 무리가 들판(칸 사이)에 들어간 뒤로는 바닥에 붙은 장면(low)을 빼고 고른다 — 구멍 둔덕·배에 가려 아무도 안 보인다
    const F = this.world;
    const packZ = (t) => {
      const zs = [];
      for (const c of R.runners) {
        const p = c.plan;
        if (t >= p.t0 && t < p.A) zs.push(this.pathAt(p, this.runFrac(p, t))[1]);
      }
      if (!zs.length) return -Infinity;
      zs.sort((a, b) => a - b);
      const k = Math.max(1, Math.round(zs.length * 0.3));
      return zs.slice(0, k).reduce((a, z) => a + z, 0) / k;
    };
    let prev = null;
    const fill = (a, b) => {
      // 1초도 안 남은 틈은 새로 자르지 않고 앞 장면을 조금 더 보여 준다(0.3초짜리 번쩍 장면 막기)
      if (b - a < 1.0) return;
      let x = a;
      while (b - x > 0.05) {
        let len = 1.3 + this.roll() * 1.1;
        if (b - (x + len) < 1.1) len = b - x;
        const kinds = packZ(x) < F.hd + 1.5 ? pool.filter((k) => k !== 'low') : pool;
        let kind = this.pick(kinds);
        if (kind === prev) kind = this.pick(kinds.filter((k) => k !== prev));
        prev = kind;
        shots.push(this.fillShot(kind, x, x + len));
        x += len;
      }
    };
    let t = 0;
    if (R.link) {
      // 맵 잇기: 앞 장면 카메라를 옮긴 맵 기준으로 그대로 잡고 있다가(그동안 사람들이 출발한다) 레이스 장면으로
      const C = R.link.cam;
      shots.push({ t: 0, kind: 'look', p0: C.pos, q0: C.tgt, fov: C.fov, k: 8, cut: true });
      t = LINK_HOLD;
    }
    for (const w of plan.focus) {
      if (w.from > t + 0.05) fill(t, w.from);
      shots.push({ ...w.shot, t: Math.max(t, w.from), to: w.to });
      t = Math.max(t, w.to);
    }
    if (plan.finaleAt > t + 0.05) fill(t, plan.finaleAt);
    // 넓은 장면은 도는 방향도 무작위
    for (const f of plan.finale) if ((f.kind === 'end' || f.kind === 'upper') && f.yaw0) f.yaw0 *= this.coin();
    shots.push(...plan.finale);
    shots.sort((a, b) => a.t - b.t);
    R.shots = shots;
  }

  // 돌림 장면 하나(자리·높이·거리·도는 방향은 주사위). hero 는 그 동안 계속 달리는 이름 아는 사람 하나를 바짝 따라간다(없으면 뒤에서 쫓기)
  fillShot(kind, t0, t1) {
    const base = { t: t0, len: t1 - t0, kind, side: this.coin(), hk: 0.82 + this.roll() * 0.4, dk: 0.85 + this.roll() * 0.35, off: (this.roll() - 0.5) * 4, a0: (this.roll() - 0.5) * 1.6 };
    if (kind === 'hero') {
      const list = this.rv.runners.filter((c) => c.name && c.plan.t0 < t0 - 0.2 && c.plan.A > t1 + 0.3);
      if (!list.length) return { ...base, kind: 'chase' };
      const any = this.pick(list); // 내 캐릭터가 있어도 굴린다 — 방송 화면(내가 없음)과 참가자 폰의 주사위 순서가 어긋나지 않게
      return { ...base, c: list.find((c) => c.id === this.meId) ?? any };
    }
    return base;
  }

  // 달리는 무리 앞쪽(가장 앞선 30%)의 가운데 — 따라가는 카메라들이 쓴다
  packAt(tau) {
    if (this.pack && this.pack.t === tau) return this.pack;
    const R = this.rv;
    const F = this.world;
    const zs = [];
    let sx = 0;
    for (const c of R.runners) {
      const p = c.plan;
      if (tau < p.t0 || tau >= p.A) continue;
      zs.push(c.z);
      sx += c.x;
    }
    let x = this.pack?.x ?? 0;
    let z = this.pack?.z ?? F.zS;
    if (zs.length) {
      zs.sort((a, b) => a - b);
      const k = Math.max(1, Math.round(zs.length * 0.3));
      let az = 0;
      for (let i = 0; i < k; i++) az += zs[i];
      z = az / k;
      x = (sx / zs.length) * 0.6;
    }
    this.pack = { t: tau, x, z: Math.max(z, -F.hd + 3) };
    return this.pack;
  }

  shotAt(tau) {
    const S = this.rv.shots;
    let s = S[0];
    for (const x of S) if (x.t <= tau) s = x;
    return s;
  }

  // 소리·글자 효과·알갱이: 시각 순서대로 한 번씩
  planEvents() {
    const R = this.rv;
    const L = R.L;
    const ev = [];
    const at = (t, f) => ev.push({ t, f });
    // 결과가 오면 곧바로 출발(시간 종료 호루라기·3·2·1 없음)
    at(GO, () => {
      this.sfx('gun', 0);
      this.sfx('go', 0);
      if (!L.idle) {
        this.onMoment?.({ kind: 'go' });
        let k = 0;
        for (const c of R.runners) if (k++ < 260) this.dust(c.plan.x0, c.plan.z0);
      }
    });
    if (!L.idle && R.runners.length) at(GO + 0.15, () => this.sfx('rush', 0));
    let trips = 0;
    for (const c of R.runners) {
      const p = c.plan;
      if (!p.trip) continue;
      at(p.trip.at + 0.1, () => {
        if (!this.near(c.x, c.z, 18)) return;
        this.sfx('bump', 120);
        this.stars(c.x, 0.8, c.z, 5);
        if (trips++ < 6) this.fxText('꽈당!', c.x, 2.1, c.z, '#ffffff', 0.72, 0.9);
      });
    }
    // 레이스 마지막 3초: 두근두근(현황판 남은 시간이 빨갛게 커진다)
    if (!L.idle) for (const k of [3, 2, 1]) at(R.end - k, () => this.sfx('heart', 0));
    if (!L.idle) this.concept.events(this, R, at);
    if (!L.idle) this.clashLines(R, at);
    if (R.revived?.length) this.saviorEvents(R, at);
    if (R.stamp) STAMP.events(this, R, at);
    at(R.tEnd, () => {
      // 미리 고른 단계는 결과 도장 없이 곧바로 다음 단계로 이어진다(맵 잇기) — 도장 소리·환호도 없다
      if (!L.idle && !L.pre) this.sfx('stamp', 0);
      if (!L.idle && !L.pre && !L.voided && !this.data?.meOut && (L.survivorCount ?? 0) > 0) setTimeout(() => this.sfx(L.clinched ? 'win' : 'celebrate', 0), 250);
      this.meMoment();
      this.onMoment?.({ kind: 'end' });
    });
    ev.sort((a, b) => a.t - b.t);
    R.ev = ev;
    R.evI = 0;
  }

  // 지금 카메라가 보는 곳 가까이인가(효과 글자를 너무 많이 띄우지 않으려고)
  near(x, z, r) {
    return Math.hypot(x - this.camTgt.x, z - this.camTgt.z) < r;
  }

  // 같은 번호를 고른 사람끼리 한마디: 같은 칸에 두 번째 사람이 뛰어드는 순간, 그 칸의 한 사람이(무작위) 같은 칸 다른 사람 이름을 부른다.
  // 카메라가 크게 비추는 칸은 꼭, 나머지는 무작위로 — 판마다 CLASH_MAX 곳까지(0.5초 안에 둘이 겹치지 않게)
  clashLines(R, at) {
    const W = this.world;
    const focus = R.focusXZ ?? [];
    const list = [];
    for (const [k, group] of R.groups ?? []) {
      const who = group.filter((c) => c.name);
      if (group.length < 2 || who.length < 2) continue;
      const h = W.holes?.[k];
      const hot = h && focus.some(([x, z]) => Math.abs(x - h.x) < 0.01 && Math.abs(z - h.z) < 0.01);
      list.push({ who, t: group[1].plan.A + T.DIVE * 0.8, pri: hot ? -1 : this.roll() });
    }
    list.sort((a, b) => a.pri - b.pri);
    const used = [];
    for (const x of list) {
      if (used.length >= CLASH_MAX) break;
      if (x.t > R.end || used.some((u) => Math.abs(u - x.t) < 0.5)) continue;
      const sp = this.pick(x.who);
      const other = this.pick(x.who.filter((c) => c !== sp));
      const text = this.pick(CLASH_LINES)(callName(other.name));
      used.push(x.t);
      at(x.t, () => this.say(sp, text, 1.6));
    }
  }

  // ── 심술쟁이 '반려' 도장(방장이 부른 판 — 스테이지 연출이 끝난 뒤, g3d-stamp.js) ─────────
  // victims: [{ c, x, y, z }] · from: 심술쟁이가 그때 서 있는 자리 · face: 보는 방향. 돌려주는 값: 도장이 다 끝나는 시각
  planStamp(R, t0, victims, from, face = 0) {
    return STAMP.plan(this, R, t0, victims, from, face);
  }

  stampShots(R) {
    return STAMP.shots(this, R);
  }

  stampVillain(R) {
    return STAMP.villain(this, R);
  }

  // ── 부활 수호천사(통과한 사람이 적은 판 — 서버가 정한 L.savior) ─────────
  // 2026-10-17 사장님 "통과한 사람이 적다면 수호천사가 부활시켜 주는 것도, 다양한 이펙트로 — 결과 이펙트가 진행되고 나서".
  // 결과 장면이 다 끝난 뒤(t0) 금빛 기둥과 함께 하늘에서 내려와 떠 있다가, 두 팔을 한 번 뻗으면 되살릴 사람 모두에게
  // 빛기둥이 한꺼번에 꽂히고 다 같이 빛 속에서 빙글빙글 내려와 선다('부활!' · 하트 이름표 · 깃털·반짝이).
  // 2026-10-18 사장님 "수호천사가 살려 줄 때 한 번에 한 명씩 살리고 있는데, 살릴 사람은 한 번에 다 살리게 해 줘" — 전에는 한 명씩 차례로.
  // 2026-10-18 밤 사장님 "수호천사가 살려 줄 때 하는 대사가 너무 빨리 지나가서 뭐라고 하는지도 모르겠어 · 누가 살아나는지도 잘 모르겠다" —
  // 전에는 5초 안에 말 셋이 1초 남짓씩 덮어쓰였고, 그동안 카메라가 되살아나는 사람들을 비춰 말풍선이 화면 밖이나 현황판 밑에 있었다.
  // 이제 말마다 2초 넘게, 수호천사를 비출 때 한다: 내려오며 첫마디 → 떠서 두 팔을 뻗으며 '부활 승인!' → 빛기둥(되살아나는 사람들 +
  // 가운데 '누구, 누구 부활!') → 한 바퀴 돌며 응원(구명보트 판은 달리기가 이어지니 응원은 빼고 이름까지)
  // land(c, i): 되살아난 사람이 내려설 자리 [x, y, z](스테이지가 정한다) · spot: 수호천사가 떠 있을 자리 [x, y, z]
  // 돌려주는 값: 다 끝나는 시각(되살릴 사람이 없으면 t0 그대로)
  planSavior(R, t0, land, spot) {
    const order = new Map((R.L.savior ?? []).map(([id], i) => [id, i]));
    R.revived = [];
    R.reviveShow = null;
    if (!order.size) return t0;
    const list = [...R.runners, ...R.timeouts, ...(R.ghosts ?? [])].filter((c) => order.has(c.id)).sort((a, b) => order.get(a.id) - order.get(b.id));
    if (!list.length) return t0;
    const [sx, sy, sz] = spot;
    const enter = t0 + 0.5;
    const hover = enter + 1.9;
    const cast = hover + 0.8; // 첫마디를 다 읽은 뒤 두 팔을 뻗으며 '부활 승인!'
    const at = cast + 2.75; // 모두 같은 때 되살아난다(빛기둥은 0.55초 앞서 꽂히고 카메라가 그리로 간다)
    const outro = !R.fin; // 구명보트 판(달리기 — R.fin)은 이름까지만
    const pts = list.map((c, i) => land(c, i));
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cz = pts.reduce((a, p) => a + p[2], 0) / pts.length;
    const S = [{ t0: enter, t1: hover, kind: 'float', from: [sx, sy + 16, sz], to: [sx, sy, sz], pose: 'bless', ry: 0 }];
    // 두 팔을 뻗는다 — 말하는 동안은 카메라 쪽을 보고, 빛기둥이 꽂힐 때 되살릴 사람들 가운데 쪽으로
    S.push({ t0: cast, t1: at - 0.55, kind: 'float', from: [sx, sy, sz], to: [sx, sy, sz], pose: 'cast', ry: 0 });
    S.push({ t0: at - 0.55, t1: at + 0.6, kind: 'float', from: [sx, sy, sz], to: [sx, sy, sz], pose: 'cast', ry: Math.atan2(cx - sx, cz - sz) });
    S.push({ t0: at + 0.6, kind: 'float', from: [sx, sy, sz], to: [sx, sy, sz], pose: 'bless', ry: 0 });
    list.forEach((c, i) => {
      const [x, y, z] = pts[i];
      c.plan.revive = { at, x, y, z };
      R.revived.push(c);
      R.beams.push({ x, y, z, t0: at - 0.55, t1: at + 1.5, r: 0.85 });
    });
    const done = at + (outro ? 5.0 : 3.0);
    if (outro) S.push({ t0: at + 2.9, kind: 'float', from: [sx, sy, sz], to: [sx, sy, sz], pose: 'cheer', ry: 0 });
    R.beams.unshift({ x: sx, y: sy - 6, z: sz, t0, t1: hover + 0.5, r: 1.6 });
    R.sScript = S;
    R.saviorAt = [t0, done, enter, hover, cast, at];
    R.saviorSpot = spot;
    R.saviorOutro = outro;
    // 가운데 이름(서버 명단 순서 · 이름은 서버가 가린 그대로): 빛기둥 속에서 빙글빙글 내려올 때부터 2.6초 — 응원(한 바퀴)은 그다음
    R.reviveNames = (R.L.savior ?? []).map((s) => short(s[1] ?? '', 8)).filter(Boolean);
    if (R.reviveNames.length) R.reviveShow = [at + 0.3, at + 2.9];
    return done;
  }

  // 되살아난 사람: 빛기둥 안에서 빙글빙글 내려와(두 팔 번쩍) 내려선 뒤 폴짝폴짝
  revivePose(c, tau) {
    const v = c.plan.revive;
    const t = tau - (v.at - 0.35);
    c.vis = true;
    c.x = v.x;
    c.z = v.z;
    c.ground = v.y;
    c.s = 1;
    c.rx = 0;
    c.rz = 0;
    this.standPose(c);
    if (t < 1.25) {
      const u = t / 1.25;
      c.y = v.y + 10 * (1 - ease(u));
      c.ry = u * Math.PI * 4;
      c.sL = -2.4;
      c.sR = 2.4;
      c.lL = -0.3;
      c.lR = 0.2;
      return;
    }
    // 맵 잇기: 장면 끝에 다음 단계 쪽(앞쪽 −z)으로 돌아서서 달릴 채비(두더지굴·동아줄 판 — 곧바로 다음 단계 레이스가 이어진다)
    const R = this.rv;
    if (R?.turnAt != null && tau >= R.turnAt) {
      const k = clamp((tau - R.turnAt) / 0.45, 0, 1);
      c.ry = turn(0, Math.PI, k);
      c.y = v.y;
      if (k >= 1) this.readyPose(c, tau);
      return;
    }
    c.ry = 0;
    this.cheerPose(c, tau);
    c.y = v.y + Math.abs(Math.sin((t - 1.25) * 7 + c.seed)) * 0.4;
  }

  // 몇 명(이름 아는 사람, 0.5초 넘게 떨어져)이 차례로 한마디 — 다음 단계로 돌아설 때 '동아줄로 가자!' 같은 말
  crowdLines(list, at, t0, lines) {
    const used = new Set();
    let t = t0;
    for (const c of list) {
      if (used.size >= Math.min(3, lines.length)) break;
      if (!c || c.id <= 0 || !c.name || c.npc) continue;
      const text = this.pick(lines.filter((s) => !used.has(s)));
      used.add(text);
      at(t, () => c.vis && this.say(c, text, 1.5));
      t += 0.5 + this.roll() * 0.3;
    }
  }

  saviorEvents(R, at) {
    const [t0, done, enter, hover, cast] = R.saviorAt;
    const [sx, sy, sz] = R.saviorSpot;
    const sav = () => this.npcOf('savior');
    at(t0, () => {
      this.sfx('angel', 0);
      R.flash.push([this.tau, 0.35]);
    });
    // 말마다 2초 넘게(앞 말을 다 읽기 전에 다음 말이 덮지 않게): 내려오며 첫마디(2.5초) → 두 팔을 뻗으며 '부활 승인!'(2.2초 — 카메라가 사람들에게 가기 전까지)
    at(enter + 0.2, () => this.say(sav(), line(R.L.saviorRace ? 'arriveRace' : 'arrive', R.L.round), cast - enter - 0.2));
    at(cast, () => this.say(sav(), line('revive', R.L.round | 0), 2.2));
    // 내려오는 동안·떠 있는 동안 하얀 깃털과 금빛 반짝이
    for (let t = enter; t < done; t += 0.3) at(t, () => this.feathers(sav()?.x ?? sx, (sav()?.y ?? sy) + 2.4, sav()?.z ?? sz, 3));
    at(hover, () => {
      this.stars(sx, sy + 2, sz, 20);
      this.sfx('chime', 0);
    });
    if (R.vScript) at(hover + 0.2, () => this.say(this.npcOf('villain'), '헉! 수호천사다!', 1.8));
    // 모두 한꺼번에: 소리는 한 번, 빛 알갱이·'부활!'은 사람마다(많으면 알갱이를 덜어 — 알갱이가 모자라지 않게)
    const tv = R.revived[0].plan.revive.at;
    const many = R.revived.length;
    const per = clamp(Math.round(240 / many), 4, 18);
    at(tv - 0.5, () => this.sfx('zap', 0));
    at(tv, () => {
      this.sfx('revive', 0);
      for (const c of R.revived) {
        const v = c.plan.revive;
        for (let k = 0; k < per; k++) {
          const a = (k / per) * Math.PI * 2;
          this.emit(v.x + Math.cos(a) * 0.4, v.y + 0.3, v.z + Math.sin(a) * 0.4, Math.cos(a) * 2.6, 2.4 + Math.random() * 1.6, Math.sin(a) * 2.6, 0.1, k % 2 ? 0xffe066 : 0xffffff, 1.1, 0.35);
        }
      }
    });
    at(tv + 0.92, () => {
      this.sfx('pop', 0);
      this.sfx('celebrate', 60);
      R.revived.forEach((c, i) => {
        const v = c.plan.revive;
        if (i < 40) this.stars(v.x, v.y + 1.2, v.z, many > 12 ? 4 : 10);
        this.fxText('부활!', v.x, v.y + 2.6, v.z, '#ffd23f', many > 12 ? 0.8 : 1.05, 1.8);
        this.dust(v.x, v.z, v.y + 0.15);
      });
    });
    // 한 바퀴 돌며 응원(구명보트 판은 없다 — 곧바로 달리기)
    if (R.saviorOutro) {
      at(tv + 3.0, () => {
        this.say(sav(), line('cheer', R.L.round), 1.9);
        this.sfx('celebrate', 0);
      });
    }
  }

  // 수호천사 카메라: 내려오는 모습을 아래에서 올려다보고(말하는 동안 — 머리 위 말풍선이 현황판 밑에 들게 머리 쪽을 본다) →
  // 빛기둥이 한꺼번에 꽂히는 걸 되살아나는 사람들 모두 한 화면에(가운데 이름) → 수호천사 둘레를 돌며(응원 — 구명보트 판은 없다)
  saviorShots(R) {
    if (!R.revived?.length) return [];
    const [t0] = R.saviorAt;
    const [sx, sy, sz] = R.saviorSpot;
    const shots = [{ t: t0, kind: 'look', p0: [sx + 4.5, sy + 0.5, sz + 10], p1: [sx + 3.4, sy + 1.3, sz + 8.4], q0: [sx, sy + 10, sz], q1: [sx, sy + 2.4, sz], dur: 2.6, fov: 56, k: 6 }];
    const vs = R.revived.map((c) => c.plan.revive);
    const cx = vs.reduce((a, v) => a + v.x, 0) / vs.length;
    const cy = vs.reduce((a, v) => a + v.y, 0) / vs.length;
    const cz = vs.reduce((a, v) => a + v.z, 0) / vs.length;
    const spread = Math.max(1, ...vs.map((v) => Math.hypot(v.x - cx, v.z - cz)));
    const side = this.coin();
    const D = Math.max(6, spread * 1.4 + 4.5);
    const cam = R.saviorCam?.({ x: cx, y: cy, z: cz }, side, spread); // 스테이지가 카메라 자리를 따로 정할 수 있다(구명보트 판: 출발 아치에 가리지 않게 길 옆에서)
    shots.push({ t: vs[0].at - 0.55, kind: 'look', p0: cam?.p0 ?? [cx + side * D * 0.4, cy + D * 0.5, cz + D * 0.9], p1: cam?.p1 ?? [cx + side * D * 0.3, cy + D * 0.42, cz + D * 0.8], q0: [cx, cy + 5, cz], q1: [cx, cy + 1.2, cz], dur: 2.6, fov: 58, k: 6 });
    if (R.saviorOutro) shots.push({ t: vs[0].at + 2.9, kind: 'orbit', c: [sx, sy - 1.5, sz], r: 10, h: 3.2, a0: -0.55, a1: 0.35, dur: 2.2, ty: 3.0, fov: 52 });
    return shots;
  }

  // 하얀 깃털(천천히 흩날리며 떨어진다)
  feathers(x, y, z, n) {
    const r = Math.random;
    for (let i = 0; i < n; i++) this.emit(x + (r() - 0.5) * 2.4, y + r(), z + (r() - 0.5) * 2.4, (r() - 0.5) * 0.8, -0.4 - r() * 0.3, (r() - 0.5) * 0.8, 0.07 + r() * 0.04, r() < 0.75 ? 0xffffff : 0xffe066, 2.4, 0.02);
  }

  // 빛기둥(바깥 옅은 금빛 + 안쪽 흰빛): 위에서 꽂히며 굵어졌다가 가늘어지며 사라진다
  drawBeams(tau) {
    const list = this.rv?.beams ?? [];
    if (!list.length && !this.BM) return;
    // 한꺼번에 되살리면 빛기둥이 사람 수만큼 동시에 선다 — 모자라면 묶음을 늘린다(256개까지)
    const need = Math.min(256, list.length);
    if (!this.BM || this.BM.cap < need) {
      if (this.BM) {
        for (const m of [this.BM.outer, this.BM.inner]) {
          this.scene.remove(m);
          m.material.dispose();
        }
      }
      const cap = Math.max(24, 2 ** Math.ceil(Math.log2(Math.max(1, need))));
      const geo = this.BM?.geo ?? new CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0);
      const mk = (color, opacity) => {
        const m = new InstancedMesh(geo, new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), cap);
        m.frustumCulled = false;
        for (let i = 0; i < cap; i++) m.setMatrixAt(i, ZERO);
        this.scene.add(m);
        return m;
      };
      this.BM = { geo, cap, outer: mk(0xffe58a, 0.28), inner: mk(0xffffff, 0.55), used: 0 };
    }
    let i = 0;
    for (const b of list) {
      if (i >= this.BM.cap) break;
      if (tau < b.t0 || tau > b.t1) continue;
      const u = (tau - b.t0) / (b.t1 - b.t0);
      const k = u < 0.12 ? back(u / 0.12) : u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
      const H = 46;
      const r = b.r * k * (1 + 0.06 * Math.sin(tau * 18));
      const drop = u < 0.12 ? (1 - u / 0.12) * H : 0; // 위에서 내리꽂힌다
      _m.makeScale(r, H, r).setPosition(b.x, b.y + drop, b.z);
      this.BM.outer.setMatrixAt(i, _m);
      _m.makeScale(r * 0.42, H, r * 0.42).setPosition(b.x, b.y + drop, b.z);
      this.BM.inner.setMatrixAt(i, _m);
      i++;
    }
    for (let j = i; j < this.BM.used; j++) {
      this.BM.outer.setMatrixAt(j, ZERO);
      this.BM.inner.setMatrixAt(j, ZERO);
    }
    this.BM.used = i;
    this.BM.outer.instanceMatrix.needsUpdate = true;
    this.BM.inner.instanceMatrix.needsUpdate = true;
  }

  // 결과 도장 글: 생존 · 탈락(스테이지 말) · 심술쟁이 저격 · 수호천사 부활
  stampText(R, outWord = '탈락') {
    const L = R.L;
    let s = `생존 ${fmt(R.safeN)}명 · ${outWord} ${fmt(R.outN)}명`;
    if (L.villain?.length) s += ` · 저격 ${fmt(L.villain.length)}`;
    if (L.savior?.length) s += ` · 부활 ${fmt(L.savior.length)}`;
    return s;
  }

  // 명단 훑기(2026-10-17 사장님 "시청자들이 내 캐릭터가 살았는지 죽었는지 확인할 수 있게"):
  // 칸 들판을 앞줄부터 지그재그로 낮게 지나가며 이름표를 차례로 보여 준다(넓은 들판은 가운데만, 빠르기 speed m/초 안에서).
  // y: 사람 발 높이 · zo: 들판이 옮겨 간 만큼(구명보트 섬) · h: 그 위 카메라 높이 · back: 줄 앞으로 떨어진 거리
  rollCall(t, dur, { y = 0, h = 3.3, back = 6.4, look = 0.9, zo = 0, fov = 50, speed = 10, k = 10, rev = this.roll() < 0.5 } = {}) {
    const F = this.world;
    h *= 0.88 + this.roll() * 0.3;
    const edge = Math.max(1, F.hw - 1.2); // 맨 바깥 줄보다 조금 안쪽(옆 숲이 화면을 가리지 않게)
    const full = 2 * edge;
    const allow = speed * dur;
    const depth = F.rows * CD;
    let B = clamp(Math.ceil(F.rows / 4), 1, 3);
    while (B > 1 && B * full + (B - 1) * (depth / B) > allow) B--;
    const half = Math.min(edge, allow / 2);
    const ps = [];
    const qs = [];
    for (let b = 0; b < B; b++) {
      const zf = zo + F.hd - (depth * b) / B; // 이 묶음 맨 앞줄
      const zc = zo + F.hd - (depth * (b + 0.5)) / B;
      const [a, c] = (b % 2 === 1) !== rev ? [half, -half] : [-half, half];
      ps.push([a, y + h, zf + back], [c, y + h, zf + back]);
      qs.push([a * 0.85, y + look, zc], [c * 0.85, y + look, zc]);
    }
    return { t, kind: 'path', P: poly(ps), qs, dur, fov, k };
  }

  // 화면이 하얗게 번쩍(쿵·투둑·풍덩 같은 큰 순간)
  flashAt(t, pow = 0.45) {
    this.rv?.flash?.push([t, pow]);
  }

  // 불꽃놀이: (x, y0, z) 에서 쏘아 0.75초 뒤 높이 y 에서 터진다
  rocket(x, y0, z, y) {
    const t0 = 0.75;
    const gq = 12 * 0.35;
    const vy = (y - y0) / t0 + 0.5 * gq * t0;
    this.emit(x, y0 + 0.3, z, 0, vy, 0, 0.2, 0xfff3c4, t0, 0.35);
    for (let i = 1; i <= 5; i++) this.emit(x, y0 + 0.3, z, (Math.random() - 0.5) * 0.4, vy * (1 - i * 0.08), (Math.random() - 0.5) * 0.4, 0.1, 0xffb347, t0 * (1 - i * 0.12), 0.35);
  }

  burst(x, y, z, color, n = 56) {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const v = 5.5 + r() * 2;
      this.emit(x, y, z, Math.cos(a) * s * v, u * v + 1, Math.sin(a) * s * v, 0.2 + r() * 0.12, i % 6 ? color : 0xffffff, 1.2 + r() * 0.5, 0.2);
    }
  }

  // 불꽃 count 발을 t0 부터 dur 동안 예약한다(at: 레이스 이벤트 등록 함수). (cx, cz) 둘레 spread 안에서, 높이 y0 + hmin ~ hmax
  fireworks(at, t0, dur, cx, cz, spread, count, y0 = 0, hmin = 9, hmax = 15) {
    const rnd = rng(hash(Math.round(t0 * 100) * 7 + count * 31 + Math.round(cx * 10)));
    for (let i = 0; i < count; i++) {
      const t = t0 + (dur * i) / Math.max(1, count) + rnd() * 0.25;
      const x = cx + (rnd() - 0.5) * 2 * spread;
      const z = cz + (rnd() - 0.5) * spread;
      const y = y0 + hmin + rnd() * (hmax - hmin);
      const col = SPARK[Math.floor(rnd() * SPARK.length)];
      at(t, () => {
        this.rocket(x, y0, z, y);
        this.sfx('firework', 90);
      });
      at(t + 0.75, () => {
        this.burst(x, y, z, col);
        this.sfx('boom', 80);
      });
    }
  }

  // 꽃가루: (cx, cz) 둘레 spread 안 높이 y 에서 천천히 떨어진다
  confetti(cx, y, cz, spread, n = 40) {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      this.emit(cx + (r() - 0.5) * 2 * spread, y + r() * 2, cz + (r() - 0.5) * 2 * spread, (r() - 0.5) * 1.5, -0.6 - r(), (r() - 0.5) * 1.5, 0.09, SPARK[Math.floor(r() * SPARK.length)], 3.2, 0.12);
    }
  }

  fxText(text, x, y, z, color, sizeK = 1, life = 1) {
    if (this.fx.length > 60) return;
    this.fx.push({ kind: 'text', text, x, y, z, t0: this.tau, life, size: clamp(this.H / 22, 16, 44) * sizeK, color, rise: 0.4 });
  }

  meMoment() {
    const d = this.data;
    const L = d?.last;
    if (!L || !d.meId || d.meOut == null || L.idle) return;
    this.onMoment?.({ kind: 'me', out: !!d.meOut, pick: d.mePick ?? null, theme: this.concept.id, voided: !!L.voided && !d.meOut });
  }

  stepRace() {
    const R = this.rv;
    if (!R) return;
    const tau = this.tau;
    for (const c of this.chars) this.poseRace(c, tau);
    if (tau > GO) this.twinkles(tau);
    while (R.evI < R.ev.length && R.ev[R.evI].t <= tau) R.ev[R.evI++].f();
    this.concept.draw(this, tau);
    this.poseActors(tau);
    this.drawBeams(tau);
    STAMP.draw(this, tau);
  }

  // ── 뿅망치(결승의 작은 망치 · 두더지굴의 커다란 망치가 같이 쓴다) ──

  ensureHammers(n) {
    if (!this.HM || n > this.hamCap) {
      if (this.HM) for (const m of Object.values(this.HM)) this.drop(m);
      const cap = Math.max(16, 2 ** Math.ceil(Math.log2(Math.max(1, n))));
      const g = this.G.ham;
      this.HM = {
        red: this.inst(g.red, this.matHam.red, cap, false),
        yellow: this.inst(g.yellow, this.matHam.yellow, cap, false),
        white: this.inst(g.white, this.matHam.white, cap, false),
      };
      this.hamCap = cap;
    }
    this.hideHammers();
  }

  hideHammers() {
    if (!this.HM) return;
    for (const m of Object.values(this.HM)) {
      for (let i = 0; i < this.hamCap; i++) m.setMatrixAt(i, ZERO);
      m.instanceMatrix.needsUpdate = true;
    }
  }

  // 망치 하나 놓기(손잡이 끝 위치·회전·크기·찌그러짐 — sq: 손잡이 쪽 · sz: 머리 축 쪽)
  setHammer(i, x, y, z, rx, ry, S, sq = 1, sz = 1) {
    _e.set(rx, ry, 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(S, S * sq, S * sz);
    _m.compose(_p, _q, _s);
    for (const m of Object.values(this.HM)) {
      m.setMatrixAt(i, _m);
      m.instanceMatrix.needsUpdate = true;
    }
  }

  clearHammer(i) {
    for (const m of Object.values(this.HM)) {
      m.setMatrixAt(i, ZERO);
      m.instanceMatrix.needsUpdate = true;
    }
  }

  // 작은 망치(결승): 나타나 → 뒤로 젖혔다가 → 옆에서 휘둘러 '뿅' → 살짝 튕겼다가 사라진다(t: 맞는 순간 기준)
  hammerPose(t) {
    const a = -T.POP - 0.05;
    if (t < a) return null;
    if (t < a + 0.2) return { s: back((t - a) / 0.2), th: -0.45 };
    const sw = -T.SWING;
    if (t < sw) return { s: 1, th: lerp(-0.45, -0.9, ease((t - a - 0.2) / Math.max(0.01, sw - a - 0.2))) };
    if (t < 0) return { s: 1, th: lerp(-0.9, HIT, easeIn((t - sw) / T.SWING)) };
    if (t < 0.42) return { s: 1, th: HIT - 0.25 * Math.sin((t / 0.42) * Math.PI) };
    if (t < 0.8) {
      const u = (t - 0.42) / 0.38;
      return { s: 1 - ease(u), th: lerp(HIT, 0.2, ease(u)) };
    }
    return null;
  }

  drawHammers(tau, list) {
    if (!list?.length || !this.HM) return;
    list.forEach((h, i) => {
      const pose = this.hammerPose(tau - h.hit);
      if (!pose) {
        if (h.shown) this.clearHammer(i);
        h.shown = false;
        return;
      }
      h.shown = true;
      this.setHammer(i, h.x + h.side * 1.86 * h.S, h.y + 0.74 * h.S, h.z, pose.th, h.side > 0 ? -Math.PI / 2 : Math.PI / 2, h.S * pose.s);
    });
  }

  // ── 장면: 결승 가위바위보 ───────────────────────────────────
  // 광장 가운데 디딤판 둘 위에 마주 보고 선다. 낸 사람은 말풍선 '!'. 결과: 가위·바위·보! → 그림 공개 → 진 사람 뿅망치.

  startDuel(d, reveal) {
    this.mode = 'duel';
    const duel = (d.duel ?? []).slice(0, 2);
    const L = reveal ? d.last : null;
    this.buildWorld({ plaza: 'duel' });
    this.resetChars();
    this.hideHammers();
    this.rv = { L: L ?? {}, tEnd: Infinity, hams: [], runners: [], timeouts: [], groups: new Map(), shots: [{ t: 0, kind: 'duel' }], ev: [], evI: 0, shake: [] };
    const ppl = duel.length ? duel : [[0, ''], [0, '']];
    ppl.forEach(([id, name], i) => {
      const c = this.addChar(id || this.anonId(), name, i === 0 ? -1.3 : 1.3, 0);
      c.ground = 0.36;
      c.ry = i === 0 ? Math.PI / 2 : -Math.PI / 2;
      c.duelIdx = i;
    });
    const pick = (id) => L?.picks?.find(([pid]) => pid === id)?.[2] ?? null;
    this.duel = { reveal, L, picks: this.chars.map((c) => pick(c.id)) };
    if (!reveal) return;
    const loser = this.chars.find((c) => c.id === L.loserId);
    const D = this.duel;
    D.hitAt = 2.6 + T.POP;
    D.tEnd = L.draw || !loser ? 3.2 : D.hitAt + 1.4;
    this.rv.tEnd = D.tEnd;
    if (loser) {
      const side = loser.duelIdx === 0 ? 1 : -1;
      loser.plan = { kind: 'duelOut', cx: loser.x, cz: loser.z, apex: 0.36 + 0.7, th: loser.ry, side, popAt: 2.6, hit: D.hitAt, vx: -side * 7, vy: 7.5, vz: -5, wx2: 9, wz2: -6, gone: false };
      this.rv.hams = [{ x: loser.x, y: 0.36 + 0.7 + MID + 0.3, z: loser.z, S: 0.9, side, hit: D.hitAt }];
      this.ensureHammers(1);
    }
    const ev = this.rv.ev;
    ev.push({ t: 0, f: () => this.sfx('whistle', 0) });
    ev.push({ t: 0.7, f: () => this.sfx('tickHi', 0) }, { t: 1.3, f: () => this.sfx('tickHi', 0) }, { t: 1.9, f: () => this.sfx('go', 0) });
    if (loser) ev.push({ t: D.hitAt, f: () => (this.sfx('squeak', 0), this.stars(loser.x, 1.9, loser.z, 12), this.fxText('뿅!', loser.x, 2.9, loser.z, '#ffffff', 1.4, 0.95)) });
    ev.push({ t: D.tEnd, f: () => (this.sfx(L.draw ? 'boing' : L.clinched ? 'win' : 'celebrate', 0), this.meMoment(), this.onMoment?.({ kind: 'end' })) });
    ev.sort((a, b) => a.t - b.t);
    this.noteReel(d);
  }

  stepDuel() {
    const D = this.duel;
    const tau = this.tau;
    const subs = this.data?.subs ?? new Set();
    for (const c of this.chars) {
      c.rx = 0;
      c.rz = 0;
      c.s = 1;
      c.y = c.ground + Math.abs(Math.sin(this.clock * 2.4 + c.seed)) * 0.04;
      c.vis = true;
      this.standPose(c);
      if (!D.reveal) {
        if (subs.has(c.id)) c.sR = 2.5;
        continue;
      }
      const p = c.plan;
      if (p?.kind === 'duelOut' && tau >= p.popAt) {
        if (tau < p.hit) {
          c.y = c.ground + Math.sin((Math.PI / 2) * ease((tau - p.popAt) / T.POP)) * 0.7;
          this.flail(c, tau);
        } else this.flyPose(c, tau - p.hit);
        continue;
      }
      if (tau > 1.9 && tau < 2.6) {
        c.sR = 2.2; // 내민 손
        c.aR = -1.2;
      }
      if (D.L.draw && tau > 2.4) {
        c.sL = -0.9;
        c.sR = 0.9;
      } else if (D.L.loserId && c.id !== D.L.loserId && tau > D.hitAt) this.cheerPose(c, tau);
    }
    if (D.reveal) {
      while (this.rv.evI < this.rv.ev.length && this.rv.ev[this.rv.evI].t <= tau) this.rv.ev[this.rv.evI++].f();
      if (tau > 2.6) this.twinkles(tau);
      this.drawHammers(tau, this.rv.hams);
    }
  }

  // ── 장면: 돌 굴리기(g3d-rock.js) ──────────────────────────
  // 2026-10-19 사장님 "커다랗게 굴러가는 돌에 매달려 약 40초간 여러 요소가 있는 맵을 굴러가고 마지막에 우승자만큼 살아남는" · "마지막 장면은 보물 신전".
  // 결과(reveal · scene 'rock')는 돌이 굴러가며 장애물마다 떨어지는 장면, 우승자 발표(done)는 보물 방에서 만세.
  // 돌 크기는 이 판에 든 사람 수(entrants)로 정한다 — 우승자 발표 장면도 같은 크기(같은 방)

  startRock(d, finale) {
    this.mode = 'rock';
    this.rockR = rockRadius(d.last?.entrants ?? d.cast?.length ?? 1);
    this.buildWorld({ plaza: 'rock' });
    this.resetChars();
    this.hideHammers();
    ROCK3D.start(this, d, finale);
  }

  // ── 장면: 구슬 레이스(g3d-marble.js) ──────────────────────────
  // 2026-10-19 사장님 — 고르는 것 없이 결승선에 먼저 들어온 사람이 우승 · "코스가 단조롭지 않아?" → 집 안 한 바퀴(거실 → 부엌 → 욕실 → 침실).
  // 결과(reveal · scene 'marble')는 투명 공에 든 사람들이 레일을 굴러가며 구간마다 떨어지고 결승선에 순서대로 들어오는 장면, 우승자 발표(done)는 침실 시상대.

  startMarble(d, finale) {
    this.mode = 'marble';
    this.buildWorld({ plaza: 'marble' });
    this.resetChars();
    this.hideHammers();
    MARBLE3D.start(this, d, finale);
  }

  // ── 장면: 무궁화 꽃이 피었습니다(g3d-mugung.js) ──────────────
  // 2026-11-03 사장님 — 실시간: 로아가 노래하는 동안 폰 단추를 꾹 누르면 달리고, 돌아볼 때 움직이면 뿅망치. 판 소개·노래·결과가 한 장면(scene 'mugung'),
  // 우승자 발표(done)는 로아 둘레에 우승자가 모여 만세.

  startMugung(d, finale) {
    this.mode = 'mugung';
    this.buildWorld({ plaza: 'mugung' });
    this.resetChars();
    this.hideHammers();
    MUGUNG3D.start(this, d, finale);
  }

  // ── 장면: 우승 — 로아에게 달리기(g3d-finale.js) ──────────────
  // 2026-10-17 사장님 "로아에게 달려가는 길을 레퍼런스처럼 길게 — 서로 넘어뜨리고 아이템으로 방해하며
  // 정해진 수의 사람만 선착순으로 로아 앞에 도착" + "마지막에 로아가 우승자들에게 선물상자".
  // 우승자는 숫자 게임이 이미 정했다 — 이 장면은 우승자가 먼저 닿게 짜 둔 연출이다(같이 달리는 사람은 마지막에 떨어진 사람들).

  startPodium(d) {
    this.mode = 'final';
    this.buildWorld({ plaza: 'final' });
    this.resetChars();
    this.hideHammers();
    FINAL.start(this, d);
  }

  // 선물상자 묶음(상자는 색을 칠하고 리본은 흰색)
  ensureGifts(m) {
    if (!this.GF || this.GF.cap < m) {
      if (this.GF) for (const k of ['box', 'ribbon']) this.drop(this.GF[k]);
      const geo = giftGeos();
      const cap = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(1, m))));
      this.GF = { cap, box: this.inst(geo.box, this.matFlat, cap), ribbon: this.inst(geo.ribbon, this.mat, cap, false) };
    }
    for (let i = 0; i < m; i++) {
      _c.set(GIFT_COLORS[i % GIFT_COLORS.length]);
      this.GF.box.setColorAt(i, _c);
    }
    this.GF.box.instanceColor.needsUpdate = true;
    this.hideGifts();
  }

  hideGifts() {
    if (!this.GF) return;
    for (const k of ['box', 'ribbon']) {
      for (let i = 0; i < this.GF.cap; i++) this.GF[k].setMatrixAt(i, ZERO);
      this.GF[k].instanceMatrix.needsUpdate = true;
    }
  }

  // 선물상자: 로아 두 손 위에서 나와 포물선으로 날아가 받는 사람 머리 위(두 손 사이)에 내려앉는다.
  // this.gifts = [{ c: 받는 사람, t0: 날아가기 시작하는 장면 시각 }]
  drawGifts(tau) {
    const G = this.GF;
    if (!G || !this.gifts) return;
    const pr = this.npcOf('gonju');
    const fx = pr?.x ?? 0;
    const fy = (pr?.ground ?? 0) + 1.95 * (pr?.s0 ?? 1.7);
    const fz = pr?.z ?? 0;
    this.gifts.forEach((gf, i) => {
      const c = gf.c;
      const u = (tau - gf.t0) / 0.75;
      if (u < 0) {
        G.box.setMatrixAt(i, ZERO);
        G.ribbon.setMatrixAt(i, ZERO);
        return;
      }
      const hy = c.y + 1.62 * c.s; // 왕관 위
      let x = c.x;
      let y = hy;
      let z = c.z;
      let rot = c.ry;
      let k = 1;
      if (u < 1) {
        const e = smooth(u);
        x = lerp(fx, c.x, e);
        y = lerp(fy, hy, e) + 2.2 * Math.sin(Math.PI * u);
        z = lerp(fz, c.z, e);
        rot = u * 6;
        k = back(clamp(u * 4, 0, 1));
      }
      _m.makeRotationY(rot).scale(_s.set(k, k, k)).setPosition(x, y, z);
      G.box.setMatrixAt(i, _m);
      G.ribbon.setMatrixAt(i, _m);
    });
    G.box.instanceMatrix.needsUpdate = true;
    G.ribbon.instanceMatrix.needsUpdate = true;
  }

  // ── 알갱이(먼지·흙·별·꽃가루) ──────────────────────────────

  makeParticles(cap) {
    const m = this.inst(new IcosahedronGeometry(1, 0), this.matFlat, cap);
    return { m, list: [], free: Array.from({ length: cap }, (_, i) => cap - 1 - i) };
  }

  emit(x, y, z, vx, vy, vz, size, color, life, grav = 1) {
    const P = this.pt;
    const i = P.free.pop();
    if (i == null) return;
    P.list.push({ i, x, y, z, vx, vy, vz, size, life, age: 0, grav });
    _c.set(color);
    P.m.setColorAt(i, _c);
    P.m.instanceColor.needsUpdate = true;
  }

  dust(x, z, y = 0.15) {
    const r = Math.random;
    for (let i = 0; i < 2; i++) this.emit(x + (r() - 0.5) * 0.5, y, z + (r() - 0.5) * 0.5, (r() - 0.5) * 1.4, 1 + r(), (r() - 0.5) * 1.4, 0.13 + r() * 0.08, 0xf6ead0, 0.55, 0.15);
  }

  dirt(x, z, n, power, y = 0.2) {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      this.emit(x + (r() - 0.5) * 0.6, y, z + (r() - 0.5) * 0.6, (r() - 0.5) * power, power * (0.6 + r() * 0.6), (r() - 0.5) * power, 0.07 + r() * 0.06, r() < 0.5 ? 0x8b5a2b : 0xb98249, 0.9);
    }
  }

  stars(x, y, z, n) {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const b = (r() - 0.3) * Math.PI;
      const v = 3 + r() * 3;
      this.emit(x, y, z, Math.cos(a) * Math.cos(b) * v, Math.sin(b) * v + 2, Math.sin(a) * Math.cos(b) * v, 0.08 + r() * 0.05, r() < 0.6 ? 0xfff07a : 0xffffff, 0.6, 0.3);
    }
  }

  // 쿵 — 둥글게 퍼지는 흙먼지
  shockwave(x, z, radius, n = 40, y = 0) {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.2;
      const v = radius * (2.2 + r() * 1.4);
      this.emit(x + Math.cos(a) * 0.5, y + 0.25, z + Math.sin(a) * 0.5, Math.cos(a) * v, 1.5 + r() * 2, Math.sin(a) * v, 0.18 + r() * 0.16, r() < 0.5 ? 0xf3e2bd : 0xc9a06b, 0.9, 0.6);
    }
  }

  stepParticles(dt) {
    const P = this.pt;
    if (!P.list.length) return;
    const keep = [];
    for (const q of P.list) {
      q.age += dt;
      if (q.age >= q.life) {
        P.m.setMatrixAt(q.i, ZERO);
        P.free.push(q.i);
        continue;
      }
      q.vy -= 12 * q.grav * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y < q.size * 0.6 && q.vy < 0) {
        q.y = q.size * 0.6;
        q.vy *= -0.35;
        q.vx *= 0.6;
        q.vz *= 0.6;
      }
      const s = q.size * (1 - (q.age / q.life) ** 3);
      _m.makeScale(s, s, s).setPosition(q.x, q.y, q.z);
      P.m.setMatrixAt(q.i, _m);
      keep.push(q);
    }
    P.list = keep;
    P.m.instanceMatrix.needsUpdate = true;
  }

  // ── 움직이기 ───────────────────────────────────────────────

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.data || !this.world || this.failed || !this.el.isConnected) {
      this.prevNow = now;
      return;
    }
    this.watchSlow(now, now - (this.prevNow ?? now));
    const dt = Math.min(0.05, Math.max(0, (now - (this.prevNow ?? now)) / 1000));
    this.prevNow = now;
    // 한 곳에서 오류가 나도 나머지(장면 진행 · 3D 그리기 · 글씨)는 계속 — 폰 무대가 통째로 멈춘 것처럼 보이지 않게(처음 한 번만 알린다)
    try {
      this.advance(now, dt);
    } catch (e) {
      this.loopErr('장면', e);
    }
    try {
      this.renderer.render(this.scene, this.camera);
    } catch (e) {
      this.loopErr('3D 그리기', e);
    }
    try {
      this.drawOverlay();
    } catch (e) {
      this.loopErr('글씨', e);
    }
  }

  // 폰(따라가기)이 계속 너무 느리면(4초 동안 한 장에 평균 0.1초 넘게 — 1초에 10장도 못 그림) onSlow 로 알린다 — 앱이 가벼운 글자 화면으로 바꾼다
  // (2026-11-03 정원 2,000명 — 오래된 폰). 화면이 가려져 있었거나 한 장이 1초 넘게 멈춘 때(다른 앱을 보다 돌아옴)는 세지 않는다 · 한 번만
  watchSlow(now, gap) {
    if (!this.follow || !this.onSlow || this.slowSent) return;
    if (document.visibilityState !== 'visible' || gap > 1000) {
      this.slowWin = null;
      return;
    }
    const W = (this.slowWin ??= { t0: now, n: 0, sum: 0 });
    W.n++;
    W.sum += gap;
    if (now - W.t0 < 4000) return;
    const avg = W.sum / W.n;
    this.slowWin = null;
    // (2026-12-09 폰 검토) 버벅이면 먼저 화질(그리는 점의 수)을 단계로 낮춰 본다 — 1초에 22장을 못 그리면 한 단계씩(1.25 → 1 → 0.75 → 0.6배).
    // 예전에는 1초에 10장도 못 그릴 때 곧바로 3D 를 끄는 것뿐이라, 그 사이의 폰은 끝까지 버벅였다. 끝까지 낮춰도 10장을 못 그리면 그때 가벼운 화면으로.
    if (avg > 45 && (this.pxStep ?? 0) < PX_STEPS.length - 1) {
      this.pxStep = (this.pxStep ?? 0) + 1;
      this.W = this.H = 0; // resize 가 같은 크기라도 다시 맞추게
      this.resize();
      return;
    }
    if (avg > 100) {
      this.slowSent = true;
      this.onSlow(avg);
    }
  }

  loopErr(where, e) {
    this.errSeen ??= new Set();
    if (this.errSeen.has(where)) return;
    this.errSeen.add(where);
    console.error(`무대 ${where} 오류`, e);
  }

  // 한 장면만큼 진행: 빨리 감기(명장면 앞뒤) · 다시 보기 · 보통(게임 배속)
  advance(now, dt) {
    if (this.ff) {
      // 빨리 감기(명장면 다시 보기 앞뒤): 한 번에 장면 시각 FF × FF_STEPS 초씩 — 소리·알림 없이(어두운 화면에 제목)
      for (let i = 0; i < REEL.FF_STEPS && this.tau < this.ff.to; i++) this.step(REEL.FF);
      if (this.tau >= this.ff.to && now >= (this.ff.until ?? 0)) {
        this.ff = null;
        this.shotId = ''; // 카메라를 바로 그 자리로
      }
    } else if (this.replay) {
      this.step(dt); // 다시 보기는 보통 빠르기(게임 배속 없이)
      if (this.tau >= this.replay.t1) this.endReplay();
    } else {
      this.step(this.mode === 'lobby' ? dt : dt * this.speed); // 게임 배속(대기실은 그대로)
      if (this.reelAt != null && this.clock >= this.reelAt) this.replayHighlight();
    }
  }

  step(dt) {
    this.clock += dt;
    this.lastDt = dt;
    // 느린 화면은 없다(2026-10-17 밤 사장님 "탈락자들 보여줄 때 슬로우모션도 하지 말고")
    const dtau = dt;
    this.tau += dtau;
    if (this.mode === 'lobby') this.stepLobby(dt);
    else if (this.mode === 'round') this.stepRound(dt);
    else if (this.mode === 'race') this.stepRace();
    else if (this.mode === 'duel') this.stepDuel();
    else if (this.mode === 'final') FINAL.step(this, dt);
    else if (this.mode === 'rock') ROCK3D.step(this, dt);
    else if (this.mode === 'marble') MARBLE3D.step(this, dt);
    else if (this.mode === 'mugung') MUGUNG3D.step(this, dt);
    if (this.world?.pre) this.preShow(this.mode === 'race' && this.rv?.turnAt != null && this.tau >= this.rv.turnAt - 0.35);
    if (this.clock - (this.rosterAt ?? -9) >= 0.25) {
      this.rosterAt = this.clock;
      this.rosterTick();
      if (this.follow) this.meTick();
    }
    this.stepParticles(dtau);
    this.drawChars();
    this.updateCamera(dt);
    if (this.sceneryOn) this.scenery.step(dt, this.camera); // 구름 · 열기구 · 새(먼 풍경)
    this.farm?.step(dt); // 풍차 날개 · 깃발(길가 구조물)
  }

  // ── 카메라 ─────────────────────────────────────────────────

  // 지금 장면이 원하는 카메라 자리. cut 이면 바로 옮기고, 아니면 부드럽게 따라간다.
  wantShot(pos, tgt) {
    const F = this.world;
    const tau = this.tau;
    const clock = this.clock;
    // 참가자 폰: 내 캐릭터를 따라간다(이번 장면에 없거나 떨어진 뒤에는 아래 방송 화면과 같은 카메라)
    if (this.follow) {
      const w = this.followShot(pos, tgt);
      if (w) return w;
    }
    if (this.mode === 'rock') return ROCK3D.shot(this, pos, tgt);
    if (this.mode === 'marble') return MARBLE3D.shot(this, pos, tgt);
    if (this.mode === 'mugung') return MUGUNG3D.shot(this, pos, tgt);
    if (this.mode === 'lobby' && F.n) {
      // (2026-12-05 사장님 "무대 로비 C안") 무대 뒤 화면과 앞마당 사람을 한 프레임에.
      // 옆으로 쓸면 화면이 잘리므로 정면 고정; 이름표보다 화면을 높게 놓았다.
      const depth = F.zBack - F.zS;
      // (2026-12-08 "새로 설계") lobbyFit < 1 = 무대 화면(QR·투표·결과)을 크게 보려고 다가간 것 — 다가갈수록 눈높이를 낮추고, 볼 곳(lobbyLookY)은 app.js 가 정한다.
      if (this.lobbyFrame) {
        // 투표판이 떠 있을 때(app.js): 무대 치수로 계산한 자리에서 정면으로 본다
        const fr = hallVoteShot({ ...this.lobbyFrame, W: this.W, H: this.H, leftInset: this.leftInset, rightInset: this.rightInset, right: this.lobbyFrame.right + this.rightInset, cwHalf: F.cwHalf, zBack: F.zBack });
        pos.set(0, fr.camY, fr.camZ);
        tgt.set(0, fr.lookY, fr.z);
        return { id: 'lobby', fov: HALL_FOV, k: 3 };
      }
      const fit = this.lobbyFit || 1;
      pos.set(0, Math.max(11, depth * 0.35) * (fit < 1 ? 0.6 + 0.4 * fit : 1), F.zS - Math.max(25, F.cwHalf * 1.4, depth * 0.85) * fit);
      // (2026-12-06 "현수막") 무대 뒤 3:1 현수막 위끝까지 들어오게 시선을 조금 위로.
      tgt.set(0, this.lobbyLookY ?? 4.9, F.zBack + 1.2);
      return { id: 'lobby', fov: 52, k: 3 };
    }
    if (this.mode === 'lobby') {
      const cz = (F.zS + F.zBack) / 2;
      const r = Math.max(9, F.cwHalf * 1.25, (F.zBack - F.zS) * 1.3) * this.fitK();
      const a = clock * 0.07;
      pos.set(Math.sin(a) * r, r * 0.55, cz + Math.cos(a) * r);
      tgt.set(0, 0.6, cz - 1.5);
      return { id: 'lobby', fov: 42, k: 2 };
    }
    if (this.mode === 'round' && F.n) {
      // 세 숫자 고르기 · 1단계 소개: 출발선 뒤에 줄 선 참가자들을 앞에서(얼굴·이름표 — 낸 사람은 폴짝 ✓). 들판은 레이스가 시작되면 보인다
      let zoom = 1;
      if (this.intro) zoom = lerp(1.3, 1, ease(tau / 2.6));
      const left = this.data?.left ?? 9999;
      if (this.data?.hurry) zoom *= lerp(1, 0.82, 1 - clamp(left / 3000, 0, 1));
      this.crowdShot(pos, tgt, zoom, clock * 0.16);
      return { id: 'wait', fov: 48, k: 3 };
    }
    if (this.mode === 'duel') {
      pos.set(0.6 + Math.sin(clock * 0.3) * 0.4, 2.3, 6.6);
      tgt.set(0, 1.4, 0);
      return { id: 'duel', fov: 44, k: 3 };
    }
    if ((this.mode !== 'race' && this.mode !== 'final') || !this.rv?.shots) return null;
    const s = this.shotAt(tau);
    const X = Math.max(F.hw, F.cwHalf) + 1.2; // 숲 안쪽
    this.hero = null;
    const lerp3 = (v, a, b, u) => v.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
    switch (s.kind) {
      case 'start': {
        const u = Math.min(tau, GO);
        const sd = s.side ?? 1;
        if (s.v === 1) {
          // 앞줄 얼굴 바짝(낮게) — 옆으로 흘러간다
          pos.set(sd * (-1.8 + u * 1.0), 1.25, F.zS - 3.6);
          tgt.set(sd * (-0.6 + u * 0.35), 1.1, F.zS + 1.5);
          return { id: `start${s.t}`, fov: 52, k: 6, cut: true };
        }
        if (s.v === 2) {
          // 위에서 줄 선 사람들을 내려다보다 내려온다
          pos.set(sd * 2, lerp(11, 4.2, ease(u / GO)), F.zS - 7 + u * 0.4);
          tgt.set(0, 0.8, F.zS + 2.5);
          return { id: `start${s.t}`, fov: 50, k: 6, cut: true };
        }
        if (s.v === 3) {
          // 출발선을 따라 한쪽 끝에서(얼굴들이 줄지어 보인다)
          const ex = Math.max(3, F.cwHalf) + 2.2;
          pos.set(sd * ex, 1.9, F.zS - 1.8 - u * 0.3);
          tgt.set(-sd * ex * 0.4, 1.2, F.zS + 1.2);
          return { id: `start${s.t}`, fov: 46, k: 6, cut: true };
        }
        // 출발선 앞 낮은 곳에서 앞줄 얼굴을 보며 옆으로 천천히
        pos.set(sd * (-2.4 + u * 1.3), 2.3, F.zS - 6 - u * 0.3);
        tgt.set(0, 1.2, F.zS + 2.4);
        return { id: `start${s.t}`, fov: 48, k: 6, cut: true };
      }
      case 'chase':
      case 'front':
      case 'side':
      case 'crane':
      case 'low':
      case 'circle':
      case 'top':
      case 'tele':
      case 'diag':
      case 'sweep': {
        const P = this.packAt(tau);
        const sd = s.side ?? 1;
        const hk = s.hk ?? 1;
        const dk = s.dk ?? 1;
        const u = tau - s.t;
        if (s.kind === 'front') {
          // 무리 앞에서 뒤돌아본다 — 달려오는 얼굴
          const cz = Math.max(P.z - 8 * dk, -F.hd - 1);
          pos.set(clamp(P.x + 1.4 * sd, -X, X), 1.9 * hk, cz);
          tgt.set(P.x, 1.2, cz + 9.5);
          return { id: `front${s.t}`, fov: 58, k: 4, cut: true };
        }
        if (s.kind === 'side') {
          pos.set(clamp(P.x + sd * 12 * dk, -X, X), 3.4 * hk, P.z + 1.5);
          tgt.set(P.x + sd * 0.5, 1, P.z - 1.8);
          return { id: `side${s.t}`, fov: 50, k: 4, cut: true };
        }
        if (s.kind === 'crane') {
          pos.set(P.x * 0.7 + sd * 2, 15 * hk, P.z + 7 * dk);
          tgt.set(P.x, 0, P.z - 3.5);
          return { id: `crane${s.t}`, fov: 50, k: 3, cut: true };
        }
        if (s.kind === 'low') {
          // 땅바닥에 붙어 올려다보기(발이 크게 지나간다)
          pos.set(clamp(P.x + sd * 2.4, -X, X), 0.45, P.z + 5.5 * dk);
          tgt.set(P.x, 1.7, P.z - 3);
          return { id: `low${s.t}`, fov: 64, k: 4, cut: true };
        }
        if (s.kind === 'circle') {
          // 무리 둘레를 빙 돌기
          const a = (s.a0 ?? 0) + u * 0.55 * sd;
          const r = 10 * dk;
          pos.set(clamp(P.x + Math.sin(a) * r, -X, X), 4.2 * hk, P.z + Math.cos(a) * r);
          tgt.set(P.x, 0.9, P.z);
          return { id: `circle${s.t}`, fov: 52, k: 5, cut: true };
        }
        if (s.kind === 'top') {
          // 바로 위에서 내려다보며 천천히 돈다
          const a = (s.a0 ?? 0) + u * 0.5 * sd;
          pos.set(P.x + Math.sin(a) * 3, 21 * hk, P.z + 1.5 + Math.cos(a) * 3);
          tgt.set(P.x, 0, P.z - 0.5);
          return { id: `top${s.t}`, fov: 48, k: 4, cut: true };
        }
        if (s.kind === 'tele') {
          // 멀리 앞에서 망원으로(무리가 빽빽하게 다가온다)
          const cz = Math.max(P.z - 20 * dk, -F.hd - 2);
          pos.set(clamp(P.x + sd * 3, -X, X), 2.6 * hk, cz);
          tgt.set(P.x, 1.1, P.z + 1);
          return { id: `tele${s.t}`, fov: 24, k: 4, cut: true };
        }
        if (s.kind === 'sweep') {
          // 무리 앞을 옆으로 훑으며 달려오는 얼굴·이름표를 차례로(내 캐릭터 찾기)
          const k = clamp(u / Math.max(0.5, s.len ?? 2), 0, 1);
          const e = sd > 0 ? k : 1 - k;
          const cz = Math.max(P.z - 5.5, -F.hd - 1);
          pos.set(lerp(-X * 0.85, X * 0.85, e), 2.5 * hk, cz);
          tgt.set(lerp(-X * 0.5, X * 0.5, e), 1.1, P.z + 2);
          return { id: `sweep${s.t}`, fov: 52, k: 5, cut: true };
        }
        if (s.kind === 'diag') {
          // 앞 옆 비스듬히(달려오는 무리를 대각선으로)
          const cz = Math.max(P.z - 6 * dk, -F.hd - 1);
          pos.set(clamp(P.x + sd * 7 * dk, -X, X), 2.8 * hk, cz);
          tgt.set(P.x, 1, P.z + 1.5);
          return { id: `diag${s.t}`, fov: 54, k: 4, cut: true };
        }
        // 쫓기: 앞쪽 무리 뒤에서(옆으로 조금 비켜)
        pos.set(clamp(P.x * 0.9 + (s.off ?? 0) + Math.sin(tau * 0.6) * 1.2 * sd, -X, X), 5.4 * hk, P.z + 9 * dk);
        tgt.set(P.x, 0.6, P.z - 4.5);
        return { id: `chase${s.t}`, fov: 55, k: 3.2, cut: true };
      }
      case 'hero': {
        // 한 사람을 바짝 따라간다(이름표가 크게 보인다)
        const c = s.c;
        this.hero = c;
        pos.set(c.x + 2.1 * (s.side ?? 1), 2.7 * (s.hk ?? 1), c.z + 4.3 * (s.dk ?? 1));
        tgt.set(c.x, 1.1, c.z - 2.4);
        return { id: `hero${s.t}`, fov: 52, k: 5, cut: true };
      }
      case 'focus': {
        // 칸 하나를 크게(스테이지가 정한 자리) — 천천히 다가간다
        const u = clamp((tau - s.t) / Math.max(0.5, (s.to ?? s.t + 2) - s.t), 0, 1);
        tgt.set(s.x, s.ty, s.z);
        pos.set(s.x + s.dx, s.dy, s.z + s.dz).lerp(tgt, 0.14 * smooth(u));
        return { id: `focus${s.t}`, fov: s.fov ?? 46, k: 6, cut: true };
      }
      case 'look': {
        // 정해 둔 자리에서 자리로(p0→p1, 보는 곳 q0→q1) dur 초 동안 움직인다
        const u = s.dur ? ease((tau - s.t) / s.dur) : 0;
        lerp3(pos, s.p0, s.p1 ?? s.p0, u);
        lerp3(tgt, s.q0, s.q1 ?? s.q0, u);
        return { id: `look${s.t}`, fov: s.fov ?? 50, k: s.k ?? 8, cut: s.cut ?? true };
      }
      case 'fn': {
        // 스테이지가 매 순간 정한다(끊어진 줄을 따라 내려가기 등)
        const fov = s.fn(tau, pos, tgt) ?? 50;
        return { id: `fn${s.t}`, fov, k: s.k ?? 8, cut: s.cut ?? true };
      }
      case 'path': {
        // 정해 둔 길을 같은 빠르기로 지나간다(명단 훑기 등) — 끝 무렵 살짝 느려진다
        const x = clamp((tau - s.t) / s.dur, 0, 1);
        polyAt(s.P, lerp(x, smooth(x), 0.35), pos, s.qs, tgt);
        return { id: `path${s.t}`, fov: s.fov ?? 50, k: s.k ?? 10, cut: s.cut ?? true };
      }
      case 'orbit': {
        // 한 점(c) 둘레를 a0 → a1 로 돈다(반지름 r, 높이 h)
        const u = clamp((tau - s.t) / s.dur, 0, 1);
        const a = lerp(s.a0, s.a1, smooth(u));
        const r = s.r * this.fitK();
        pos.set(s.c[0] + Math.sin(a) * r, s.c[1] + s.h, s.c[2] + Math.cos(a) * r);
        tgt.set(s.c[0], s.c[1] + (s.ty ?? 0), s.c[2]);
        return { id: `orbit${s.t}`, fov: s.fov ?? 48, k: s.k ?? 8, cut: s.cut ?? true };
      }
      default: {
        // 넓게(end: 들판 · upper: 위층) — 좌우로 천천히 흔들며 돈다
        // view 'wide': 판 소개·숫자 고르기와 같은 자리(출발선 뒤 줄 + 들판) — 다음 단계로 넘어가는 장면이 그대로 이어지게
        const view = s.view === 'wide' ? this.wide : (s.view ?? (s.kind === 'upper' ? this.wideEnd : this.endView));
        const yaw = (s.yaw0 ?? 0) + (s.sway ? s.sway[0] * Math.sin((tau - s.t) * s.sway[1]) : 0);
        this.viewAt(view, yaw, (s.zoom ?? 1) * this.fitK(), pos, tgt, s.lift ?? 0);
        return { id: `${s.kind}${s.t}`, fov: view.fov, k: s.k ?? 1.4, cut: !!s.cut };
      }
    }
  }

  // 기다리는 참가자들(대기실 · 세 숫자 고르기 · 1단계 소개): 출발선 앞(달리기 길 쪽)에서 줄 선 사람들의 얼굴을 보며 줄을 따라 옆으로 천천히 오간다.
  // 2026-10-18 사장님 "이 단계에서 참가자들을 보여 주는 샷으로 해 달라" — 뒤쪽 높은 데서 내려다보니 빈 달리기 길이 화면 반을 차지하고
  //   참가자는 뒷모습·이름표뿐이었다. 사람이 많을수록 조금 물러나고 높이 · 옆으로 많이 지나간다(300명이면 양쪽 끝까지).
  // 카메라는 사람 키보다 조금 높게(3~3.8m), 출발선에서 5.6m 넘게 앞. phase: 옆으로 오가는 진행(라디안). zoom: 1보다 작으면 다가간다.
  crowdShot(pos, tgt, zoom, phase) {
    const F = this.world;
    const cw = Math.max(3, F.cwHalf);
    const depth = Math.max(2, F.zBack - F.zS);
    const sweep = Math.max(0, cw - 3.5) * 0.8;
    const x = Math.sin(phase) * sweep;
    const d = (5.6 + Math.min(2.4, depth * 0.2)) * zoom * this.fitK();
    pos.set(x, 3.0 + Math.min(0.8, depth * 0.06), F.zS - d);
    tgt.set(x * 0.85, 1.7, F.zS + Math.min(depth * 0.4, 5)); // 얼굴이 화면 가운데 아래쪽에 크게(위쪽은 하늘 · 가운데는 큰 남은 초)
  }

  // 참가자 목록(방장 화면 오른쪽 — app.js updateRoster, 2026-10-18 사장님 "오른쪽에 참가자의 목록을 계속 띄워 주고 … 달리기가 시작되면
  // 순위로 바꿔서"): 사람마다 장면에 드러난 결과를 기억한다. 이름표가 빨간 ✗(탈락)가 된 순간 'out', 하트(부활)가 된 순간 'in'.
  // 서버는 결과를 장면보다 먼저 보내니, 목록은 장면이 보여 준 만큼만 바뀐다(게임이 바뀌면 처음부터).
  rosterTick() {
    if (this.replay || this.ff) return; // 다시 보는 장면의 결과로 목록이 바뀌지 않게
    const gk = this.gameKey();
    if (this.rosterGame !== gk) {
      this.rosterGame = gk;
      this.rosterSeen = new Map();
    }
    if (this.mode !== 'race' && this.mode !== 'duel' && this.mode !== 'rock' && this.mode !== 'marble') return;
    for (const c of this.chars) {
      if (c.npc || !(c.id > 0)) continue;
      const st = this.tagOf(c, this.tau)?.style;
      if (st === 'out') this.rosterSeen.set(c.id, 'out');
      else if (st === 'revive') this.rosterSeen.set(c.id, 'in');
    }
  }

  // 참가자 목록에 줄 것: 로아에게 달리기(구명보트 판 섬에서 출발한 뒤 · 우승 장면)면 지금 순위 [id, 이름, run|done|late|out],
  // 아니면 장면에 드러난 결과(rosterSeen)
  rosterView() {
    // 구슬 레이스: 지금 순위(결승선에 들어온 순 → 달리는 공 앞선 순 → 아깝게 들어온 공 → 떨어진 공)
    if (this.mode === 'marble' && this.rv?.marble && !this.rv.still) return { mode: 'rank', title: '구슬 레이스 순위', rows: MARBLE3D.ranking(this) };
    // 무궁화: 로아까지 가까운 순(닿은 사람 → 안 걸린 사람 → 걸린 사람)
    if (this.mode === 'mugung' && this.rv?.mugung && !this.rv.finale) return { mode: 'rank', title: '로아까지 가까운 순', rows: MUGUNG3D.ranking(this) };
    const Q = this.mode === 'final' ? this.rv : this.mode === 'race' ? this.rv?.fin : null;
    if (Q?.runners?.length && (this.mode === 'final' || this.tau >= (Q.go ?? Infinity) - 0.3)) {
      return { mode: 'rank', rows: FINAL.ranking(Q, this.tau).map(({ c, state }) => [c.id, c.name, state]) };
    }
    return { mode: 'list', seen: this.rosterSeen };
  }

  // 참가자 폰 카메라: 내 캐릭터를 따라간다 — 기다리는 동안(대기실·숫자 고르기·판 소개)은 앞(출발선 쪽)에서 얼굴을,
  // 달리는 동안·결과 장면은 뒤 위에서 조금 내려다보며(모두 앞쪽 −z 로 간다 — 구멍·줄·배·다음 층·로아 섬 모두. 뒤따라 달리는 사람에게 덜 가리게 높이).
  // 안 보이는 동안(구멍 속 · 다음 층으로 올라가는 사이)은 그 자리를 보며 2초에 걸쳐 높이·뒤로 물러나 둘레(뿅망치 등)를 보인다.
  // 내 캐릭터가 이번 장면에 없거나(앞 단계에서 떨어짐 · 아직 안 되살아남), 떨어지고 3초가 지나면(meGone) null — 방송 화면과 같은 카메라.
  // 가위바위보(둘이 마주 봄)·우승 장면도 방송 화면 그대로.
  followShot(pos, tgt) {
    if (this.meGone || this.mode === 'duel' || this.mode === 'final') return null;
    if (this.mode === 'rock') return ROCK3D.follow(this, pos, tgt);
    if (this.mode === 'marble') return MARBLE3D.follow(this, pos, tgt);
    if (this.mode === 'mugung') return MUGUNG3D.follow(this, pos, tgt); // 폰 무궁화: 내 뒤에서 로아 쪽을(구경은 방송 화면 카메라)
    const c = this.meId ? this.byId.get(this.meId) : null;
    if (!c) return null;
    if (this.mode === 'race') {
      const p = c.plan;
      if (!p || p.kind === 'none' || (p.kind === 'ghost' && !(p.revive && this.tau >= p.revive.at - 0.35))) return null;
    }
    if (c.vis) {
      const y = Math.max(0, c.y || 0); // 구멍·바닥 문으로 들어갈 때 카메라가 땅속으로 따라가지 않게
      if (this.mode === 'race') {
        this._fp.set(c.x * 0.92, y + 5.2, c.z + 5.8);
        this._ft.set(c.x, y + 0.9, c.z - 3);
      } else if (this.mode === 'lobby') {
        // (2026-12-07 사장님 "대기실 카메라를 조금 멀리 해서 행사장이 더 잘 보이게") 내 캐릭터 뒤 더 멀리·높이서 무대 쪽(+z)을 본다
        // — 방향(뒤 -z 에서 +z)은 그대로라 조이스틱 방향 계산은 바뀌지 않는다
        // 세로 폰은 화면이 좁아 옆이 덜 보이므로 더 물러나고 더 높이(가로 폰은 그대로)
        const L = this.H > this.W ? { ...LOBBY_FOLLOW_TALL, lookUp: -0.1 } : LOBBY_FOLLOW;
        this._fp.set(c.x * 0.85 + 0.6, y + L.up, c.z - L.back);
        this._ft.set(c.x * 0.7, y + L.lookUp, c.z + L.ahead);
        if (this.stageFocus) {
          // (2026-12-09 폰 검토) 무대 화면이 투표 결과를 발표하는 동안: 내가 강당 어디에 있든 폰 카메라가 무대 화면을 정면에서 화면 폭에 맞춰 비춘다
          // (객석 통로 뒤쪽에 있으면 '무대 화면을 봐 주세요'라고 해도 화면이 안 보였다). 발표가 끝나면 다시 내 캐릭터로.
          const F = this.world;
          const width = Math.max(22, Math.min(54, F.cwHalf * 1.8 + 12)), scale = Math.max(1, Math.min(1.8, width / 25)); // lobby-stage.js 와 같은 무대 치수
          const sz = F.zBack + 4.5 - 1.04, sy = 1 + 3 * scale;
          const t = Math.tan((LOBBY_FOLLOW.fov * Math.PI) / 360);
          const tall = this.H > this.W;
          const d = Math.max((13 * scale * 0.56) / (t * (this.W / this.H)), (6 * scale * 0.95) / t); // 세로 폰은 폭에, 가로 폰은 높이에(윗줄·댓글 줄 사이) 맞춘다
          this._fp.set(0, sy + d * 0.07, sz - d);
          this._ft.set(0, sy - (tall ? d * 0.05 : 0), sz); // 세로 폰은 화면을 가운데보다 조금 위에(아래는 댓글 자리)
        }
      } else {
        this._fp.set(c.x + 0.8, y + 2.4, c.z - 5.2);
        this._ft.set(c.x, y + 1.2, c.z + 0.6);
      }
      this._fpOk = true;
      this._fHold = null;
      pos.copy(this._fp);
    } else {
      if (!this._fpOk) return null;
      this._fHold ??= this.clock;
      const e = ease((this.clock - this._fHold) / 2);
      pos.set(this._fp.x, this._fp.y + 7 * e, this._fp.z + 6 * e);
    }
    tgt.copy(this._ft);
    return { id: 'follow', fov: this.mode === 'lobby' ? LOBBY_FOLLOW.fov : 56, k: 4.5 };
  }

  // 참가자 폰: 내 캐릭터가 장면에서 떨어지는 순간(이름표가 빨간 ✗)과 되살아나는 순간(하트)을 알린다(onMoment meOut · meRevive) —
  // 서버 결과가 장면보다 먼저 와도 폰에는 방송 화면과 같은 때 보인다. 떨어지고 3초 뒤부터는 따라가지 않는다(meGone).
  meTick() {
    if (this.meKey !== this.key) {
      this.meKey = this.key;
      this.meState = '';
      this.meOutAt = null;
      this.meGone = false;
    }
    if (this.mode !== 'race' && this.mode !== 'duel' && this.mode !== 'rock' && this.mode !== 'marble') return;
    const c = this.meId ? this.byId.get(this.meId) : null;
    if (!c) return;
    const st = this.tagOf(c, this.tau)?.style;
    // 실제로 떨어지는 순간(쿵 · 투둑 · 풍덩 · '반려' 도장 · 가위바위보 뿅) — 이름표가 먼저 빨개져도 그때까지 기다린다
    const at = this.mode === 'duel' ? c.plan?.hit : this.mode === 'rock' ? ROCK3D.outAt(c) : this.mode === 'marble' ? MARBLE3D.outAt(c) : (c.plan?.stamp?.t ?? this.concept.outAt?.(this, c));
    if (st === 'out' && this.meState !== 'out' && !(Number.isFinite(at) && this.tau < at)) {
      this.meState = 'out';
      this.meOutAt = this.clock;
      this.onMoment?.({ kind: 'meOut', round: this.rv?.L?.round ?? this.duel?.L?.round ?? 0 });
    } else if (st === 'revive' && this.meState === 'out') {
      this.meState = 'in';
      this.meOutAt = null;
      this.meGone = false;
      this.onMoment?.({ kind: 'meRevive', round: this.rv?.L?.round ?? 0 });
    }
    if (this.meOutAt != null && this.clock - this.meOutAt > 3) this.meGone = true;
  }

  // 오른쪽에 덮인 칸이 있을 때 넓은 장면이 물러날 비율
  fitK() {
    return this.W / Math.max(1, this.W - this.rightInset);
  }

  updateCamera(dt) {
    const want = this.wantShot(this._sp, this._st);
    if (!want) return;
    const cam = this.camera;
    if ((want.cut && want.id !== this.shotId) || !this.shotId) {
      this.camPos.copy(this._sp);
      this.camTgt.copy(this._st);
      this.camFov = want.fov;
    } else {
      const k = 1 - Math.exp(-dt * want.k);
      this.camPos.lerp(this._sp, k);
      this.camTgt.lerp(this._st, k);
      this.camFov += (want.fov - this.camFov) * k;
    }
    this.shotId = want.id;
    cam.position.copy(this.camPos);
    // 크게 비춘 순간·쿵 할 때 흔들림(shake: [시각, 세기])
    const R = this.rv;
    if (R?.shake?.length) {
      for (const sh of R.shake) {
        const [t, power] = Array.isArray(sh) ? sh : [sh, 0.12];
        const d = this.tau - t;
        if (d > 0 && d < 0.45) {
          const a = (1 - d / 0.45) * power;
          cam.position.x += (Math.random() - 0.5) * a;
          cam.position.y += (Math.random() - 0.5) * a;
        }
      }
    }
    cam.lookAt(this.camTgt);
    if (Math.abs(cam.fov - this.camFov) > 0.01) {
      cam.fov = this.camFov;
      cam.updateProjectionMatrix();
    }
    // 오른쪽 칸이 덮이면 장면 가운데(카메라 중심)를 그 왼쪽 빈 곳 가운데로 민다
    this.offX += (this.rightInset - this.offX) * (1 - Math.exp(-dt * 5));
    if (Math.abs(this.rightInset - this.offX) < 0.5) this.offX = this.rightInset;
    this.offL += (this.leftInset - this.offL) * (1 - Math.exp(-dt * 5));
    if (Math.abs(this.leftInset - this.offL) < 0.5) this.offL = this.leftInset;
    const off = Math.round(this.offX);
    const offL = Math.round(this.offL);
    if (off * 100000 + offL !== this.offApplied) {
      this.offApplied = off * 100000 + offL;
      cam.aspect = (this.W + off + offL) / this.H;
      // 가상 화면을 양옆으로 넓히고 보이는 창을 off 만큼 → 장면 가운데가 [왼쪽 칸, 오른쪽 칸] 사이 빈 곳 가운데로
      if (off > 0 || offL > 0) cam.setViewOffset(this.W + off + offL, this.H, off, 0, this.W, this.H);
      else {
        cam.clearViewOffset();
        cam.updateProjectionMatrix();
      }
    }
    cam.updateMatrixWorld();
    const far = _v.copy(cam.position).sub(this.fogRef).length() + 60; // 안개 기준점(맵 잇기 — 보통은 원점)에서 잰 거리
    this.scene.fog.near = Math.max(30, far * 0.5);
    this.scene.fog.far = Math.max(120, far * 2.4);
  }

  // ── 글씨(이름표 · 효과 · 큰 글씨 · 현황판) ──────────────────

  toScreen(x, y, z) {
    _v.set(x, y, z).project(this.camera);
    if (_v.z > 1 || _v.z < -1) return null;
    return [((_v.x + 1) / 2) * this.W, ((1 - _v.y) / 2) * this.H, _v.z];
  }

  drawOverlay() {
    const t = this.t;
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, this.tx.width, this.tx.height);
    t.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.lineJoin = 'round';
    this.drawMood(t);
    this.drawTags(t);
    if (this.mode === 'duel') this.drawBubbles(t);
    this.drawFx(t);
    this.drawChat(t);
    this.drawRevive(t);
    if (this.replay || this.ff) this.drawReel(t);
    else this.drawBanner(t);
    this.drawFlash(t);
  }

  // 명장면 다시 보기 화면: 빨리 감는 동안은 어두운 화면에 제목 · 다시 보는 동안은 위아래 검은 띠 + 왼쪽 위 '● 다시 보기' + 아래 띠에 그 순간 글
  drawReel(t) {
    const W = this.W;
    const H = this.H;
    const cx = (W - this.offX) / 2;
    if (this.ff) {
      t.save();
      t.fillStyle = 'rgba(12, 8, 22, 0.94)';
      t.fillRect(0, 0, W, H);
      t.restore();
      if (this.ff.card) {
        this.bigText(t, '📺 오늘의 명장면', cx, H * 0.42, clamp(Math.min(W / 14, H / 9), 22, 72), '#ffd23f');
        this.bigText(t, this.ff.card, cx, H * 0.56, clamp(Math.min(W / 30, H / 18), 14, 34), '#ffffff');
      }
      return;
    }
    const R = this.replay;
    const bar = Math.round(H * 0.075);
    t.save();
    t.fillStyle = '#000000';
    t.fillRect(0, 0, W, bar);
    t.fillRect(0, H - bar, W, bar);
    const fs = clamp(Math.round(bar * 0.42), 12, 30);
    t.font = `bold ${fs}px AppFont, sans-serif`;
    t.textAlign = 'left';
    t.textBaseline = 'middle';
    const on = Math.floor(performance.now() / 500) % 2 === 0;
    t.fillStyle = on ? '#ff3b47' : '#7a1d24';
    t.beginPath();
    t.arc(16 + fs * 0.4, bar / 2, fs * 0.36, 0, Math.PI * 2);
    t.fill();
    t.fillStyle = '#ffffff';
    t.fillText('다시 보기', 16 + fs * 1.1, bar / 2 + 1);
    t.restore();
    this.bigText(t, R.best.label, cx, H - bar / 2, fs * 1.05, '#ffd23f');
  }

  // 화면 분위기(2026-10-17 사장님 "박진감이 없다"): 달리는 동안 속도선 · 심술쟁이 경고(가장자리가 빨갛게 번쩍) ·
  // 레이스 마지막 3초 붉은 가장자리
  drawMood(t) {
    const tau = this.tau;
    const R = this.rv;
    const racing = this.mode === 'race' && R && !R.L?.idle;
    let speed = 0;
    if (racing && tau > GO + 0.3 && tau < R.end) {
      const s = this.shotAt(tau);
      if (s.kind === 'chase' || s.kind === 'hero' || s.kind === 'front') speed = 0.85;
      else if (s.kind === 'side') speed = 0.5;
    } else if (racing && R.fin) speed = FINAL.speedy(this, R.fin);
    else if (this.mode === 'final') speed = FINAL.speedy(this);
    else if (this.mode === 'rock') speed = ROCK3D.speedy(this);
    else if (this.mode === 'marble') speed = MARBLE3D.speedy(this);
    if (speed > 0) this.speedLines(t, speed);
    let red = 0;
    if (racing && tau > R.end - 3 && tau < R.end) red = Math.max(red, 0.12 + 0.14 * Math.abs(Math.sin(this.clock * 6)));
    if (R?.vWarn && tau >= R.vWarn[0] && tau < R.vWarn[1]) red = Math.max(red, 0.3 + 0.35 * Math.abs(Math.sin(this.clock * 6)));
    if (this.mode === 'rock') red = Math.max(red, ROCK3D.red(this)); // 돌 굴리기: 끝으로 갈수록 조이기
    if (this.mode === 'marble') red = Math.max(red, MARBLE3D.red(this)); // 구슬 레이스: 승강기 ~ 결승선 조이기
    if (this.mode === 'mugung') red = Math.max(red, MUGUNG3D.red(this)); // 무궁화: 로아가 보고 있는 동안
    if (red > 0) {
      const W = this.W;
      const H = this.H;
      const g = t.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.56);
      g.addColorStop(0, 'rgba(229, 54, 75, 0)');
      g.addColorStop(1, `rgba(229, 54, 75, ${red.toFixed(3)})`);
      t.fillStyle = g;
      t.fillRect(0, 0, W, H);
    }
  }

  // 속도선: 화면 가장자리에서 가운데로 몰리는 흰 줄(그릴 때마다 흔들린다)
  speedLines(t, k) {
    const W = this.W - this.offX;
    const H = this.H;
    const cx = W / 2;
    const cy = this.topInset + (H - this.topInset) * 0.5;
    const R0 = Math.hypot(W, H) * 0.5;
    t.save();
    t.strokeStyle = '#ffffff';
    t.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = R0 * (0.62 + Math.random() * 0.2);
      const r1 = r0 + R0 * (0.15 + Math.random() * 0.25);
      t.globalAlpha = (0.12 + Math.random() * 0.28) * k;
      t.lineWidth = 1 + Math.random() * 3;
      t.beginPath();
      t.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      t.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      t.stroke();
    }
    t.restore();
  }

  // 번쩍(rv.flash: [시각, 세기])
  drawFlash(t) {
    const R = this.rv;
    if (!R?.flash?.length) return;
    let a = 0;
    for (const [t0, pow] of R.flash) {
      const d = this.tau - t0;
      if (d >= 0 && d < 0.3) a = Math.max(a, pow * (1 - d / 0.3));
    }
    if (a <= 0) return;
    t.save();
    t.globalAlpha = a;
    t.fillStyle = '#ffffff';
    t.fillRect(0, 0, this.W, this.H);
    t.restore();
  }

  // 말풍선(등장인물 머리 위): 빌런은 검정 바탕 빨간 테두리, 수호천사는 흰 바탕 금색 테두리.
  // 머리가 화면 위쪽(현황판·결과 도장 밑)이나 가장자리에 걸리면 말풍선만 화면 안으로 들인다 — 꼬리는 말한 사람 쪽
  // (2026-10-18 밤: 떠 있는 수호천사 말풍선이 현황판에 가려 안 보였다)
  sayBubble(t, text, x, y, k, who) {
    const evil = who === 'villain';
    const fs = clamp(Math.round(this.H / 34), 14, 30);
    t.save();
    t.font = `bold ${fs}px AppFont, sans-serif`;
    const w = t.measureText(text).width + fs * 1.2;
    const h = fs * 1.7;
    const pop = k < 0.12 ? back(k / 0.12) : 1;
    const top = this.topInset + (this.bandH || 0) + h / 2 + 6;
    const by = clamp(y - fs * 2.6, top, Math.max(top, this.H - h / 2 - 6));
    const bx = clamp(x, w / 2 + 6, Math.max(w / 2 + 6, this.W - this.offX - w / 2 - 6));
    const up = y < by - h / 2; // 머리가 말풍선보다 위(화면 위로 나감) — 꼬리를 위로
    const tx = clamp(x - bx, -w / 2 + fs * 0.8, w / 2 - fs * 0.8);
    t.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
    t.translate(bx, by);
    t.scale(pop, pop);
    t.fillStyle = evil ? '#2a1b3d' : '#ffffff';
    t.strokeStyle = evil ? '#ff5a6e' : who === 'savior' ? '#ffd23f' : '#2a1b3d';
    t.lineWidth = 3;
    t.beginPath();
    t.roundRect(-w / 2, -h / 2, w, h, h * 0.35);
    const e = up ? -h / 2 + 1 : h / 2 - 1;
    t.moveTo(tx - fs * 0.3, e);
    t.lineTo(tx, up ? -h / 2 - fs * 0.6 : h / 2 + fs * 0.6);
    t.lineTo(tx + fs * 0.3, e);
    t.fill();
    t.stroke();
    t.fillStyle = evil ? '#ffd23f' : '#2a1b3d';
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.fillText(text, 0, 1);
    t.restore();
  }

  // 이름표를 붙일 자리와 모양: name(옷 색) · sub(냈다 ✓) · ask(?) · safe(초록) · out(빨강) · win(금색) · villain(빌런)
  head(c, style, alpha = 1) {
    return { x: c.x, y: c.y + (MID + 1.05) * c.s, z: c.z, style, alpha };
  }

  tagOf(c, tau) {
    if (c.npc === 'mc') return this.mode === 'lobby' ? this.head(c, 'name') : null;
    if (c.npc) return c.vis ? this.head(c, c.npc === 'villain' ? 'villain' : c.npc === 'savior' ? 'angel' : 'win') : null;
    if (!c.vis && this.mode !== 'race') return null;
    if (this.mode === 'lobby') return this.head(c, 'name');
    if (this.mode === 'round') return this.head(c, c.sub ? 'sub' : 'name');
    if (this.mode === 'final') return FINAL.tag(this, c, tau);
    if (this.mode === 'rock') return ROCK3D.tag(this, c, tau);
    if (this.mode === 'marble') return MARBLE3D.tag(this, c, tau);
    if (this.mode === 'mugung') return MUGUNG3D.tag(this, c, tau);
    if (this.mode === 'duel') {
      const p = c.plan;
      if (p?.kind === 'duelOut' && tau >= p.hit) return tau - p.hit < 0.9 ? this.head(c, 'out', 1 - (tau - p.hit) / 0.9) : null;
      return this.head(c, this.duel?.reveal && this.duel.L.loserId && c.id !== this.duel.L.loserId && tau > this.duel.hitAt ? 'safe' : 'name');
    }
    const p = c.plan;
    if (!p || p.kind === 'none') return null;
    if (p.kind === 'ghost' && !(p.revive && tau >= p.revive.at - 0.35)) return null;
    if (c.fin && this.rv?.fin && tau >= c.fin.from && !(p.stamp && tau >= p.stamp.t)) return FINAL.tag(this, c, tau, this.rv.fin);
    if (p.revive && tau >= p.revive.at - 0.35) return c.vis ? this.head(c, 'revive') : null;
    if (p.stamp && tau >= p.stamp.t) {
      const k = tau - p.stamp.t;
      return k < OUT_TAG + FLAT && c.vis ? this.head(c, 'out', 1 - clamp((k - FLAT) / OUT_TAG, 0, 1)) : null;
    }
    // 맵 잇기: 앞 장면에서 이어 온 생존자는 카메라를 그대로 잡고 있는 동안 앞 장면 이름표(통과) 그대로
    if (this.rv?.link?.carry.has(c.id) && tau < this.rv.link.hold) return c.vis ? this.head(c, 'safe') : null;
    if (p.kind === 'idle') return this.head(c, tau > GO ? 'ask' : 'name');
    if (p.kind === 'timeout' && tau < GO + T.END) return this.head(c, tau > 0.6 ? 'ask' : 'name');
    if (p.kind !== 'timeout' && tau < p.A) return c.vis ? this.head(c, 'name') : null;
    if (p.revive && tau >= p.revive.at - 0.35) return c.vis ? this.head(c, 'revive') : null;
    return this.concept.tag(this, c, tau);
  }

  drawTags(t) {
    const fs = this.fs;
    t.font = `bold ${fs}px AppFont, sans-serif`;
    const cell = 6;
    const gw = Math.ceil(this.W / cell) + 1;
    const gh = Math.ceil(this.H / cell) + 1;
    if (!this.occ || this.occ.length !== gw * gh) this.occ = new Uint8Array(gw * gh);
    else this.occ.fill(0);
    const occ = this.occ;
    const tau = this.tau;
    // 위쪽 띠(결과 도장·현황판·안내 띠) 밑으로는 이름표를 넣지 않는다
    const band = this.topInset + (this.bandH || 0);
    if (band) for (let b = 0; b <= Math.floor(band / cell) && b < gh; b++) for (let a = 0; a < gw; a++) occ[b * gw + a] = 1;
    const list = [];
    for (const c of this.chars) {
      c.tagged = c.tagNow;
      c.tagNow = false;
      if (!c.name) continue;
      const tag = this.tagOf(c, tau);
      if (!tag) continue;
      const sp = this.toScreen(tag.x, tag.y, tag.z);
      if (!sp) continue;
      // QR·순서판 위에 겹치는 2D 이름표는 건너뛴다(3D 깊이 검사는 캔버스 글자에 적용되지 않는다).
      if (this.mode === 'lobby' && c.npc !== 'mc' && this.lobbyStage?.avoid.some((s) => {
        const a = this.toScreen(s.x - s.w / 2, s.y + s.h / 2, s.z);
        const b = this.toScreen(s.x + s.w / 2, s.y - s.h / 2, s.z);
        return a && b && sp[0] >= Math.min(a[0], b[0]) - 14 && sp[0] <= Math.max(a[0], b[0]) + 14 && sp[1] >= Math.min(a[1], b[1]) - 12 && sp[1] <= Math.max(a[1], b[1]) + 12;
      })) continue;
      const prio = (c.npc ? 16 : 0) + (c === this.hero ? 8 : 0) + (c.id === this.meId && c.id ? 4 : 0) + (tag.style === 'out' ? 2 : 0) + (c.tagged ? 1 : 0);
      list.push({ c, sx: sp[0], sy: sp[1], d: sp[2], style: tag.style, alpha: tag.alpha ?? 1, prio });
    }
    list.sort((a, b) => b.prio - a.prio || a.d - b.d);
    let shown = 0;
    for (const it of list) {
      if (shown >= (this.follow ? 70 : 220)) break; // 폰은 덜(작은 화면이 이름표로 덮이지 않게)
      const c = it.c;
      if (!c.tagW || c.tagFs !== fs) {
        c.tagText = short(c.name);
        c.tagW = Math.ceil(t.measureText(c.tagText).width);
        c.tagFs = fs;
      }
      const badge = it.style !== 'name';
      const w = c.tagW + fs * 0.9 + (badge ? fs * 1.1 : 0);
      const h = Math.round(fs * 1.5);
      const x0 = it.sx - w / 2;
      const y0 = it.sy - h - 4;
      if (x0 < 0 || x0 + w > this.W || y0 < 0 || y0 + h > this.H) continue;
      const a0 = Math.floor(x0 / cell);
      const a1 = Math.floor((x0 + w) / cell);
      const b0 = Math.floor(y0 / cell);
      const b1 = Math.floor((y0 + h) / cell);
      let free = true;
      for (let b = b0; b <= b1 && free; b++) {
        for (let a = a0; a <= a1; a++) {
          if (occ[b * gw + a]) {
            free = false;
            break;
          }
        }
      }
      if (!free) continue;
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) occ[b * gw + a] = 1;
      c.tagNow = true;
      shown++;
      this.drawTag(t, c, it, x0, y0, w, h, fs, badge);
    }
  }

  drawTag(t, c, it, x0, y0, w, h, fs, badge) {
    const st = it.style;
    const bg = { safe: '#19b34f', out: '#e5364b', ask: '#6b7280', win: '#f5b80c', villain: '#2a1b3d', angel: '#fffaf0', revive: '#ff8fb8' }[st] ?? c.look.outfit.main;
    const light = (st === 'name' || st === 'sub' || st === 'angel') && lum(bg) > 0.66;
    t.globalAlpha = it.alpha;
    t.fillStyle = 'rgba(30, 20, 40, 0.35)';
    t.beginPath();
    t.roundRect(x0 + 1.5, y0 + 2, w, h, 5);
    t.fill();
    t.fillStyle = bg;
    t.beginPath();
    t.roundRect(x0, y0, w, h, 5);
    t.moveTo(it.sx - 4, y0 + h - 0.5);
    t.lineTo(it.sx, y0 + h + 4);
    t.lineTo(it.sx + 4, y0 + h - 0.5);
    t.fill();
    const mine = c.id && c.id === this.meId;
    t.lineWidth = mine || st === 'villain' || st === 'angel' || st === 'revive' ? 2.5 : 1.2;
    t.strokeStyle = st === 'villain' ? '#ff5a6e' : st === 'angel' || st === 'revive' ? '#ffd23f' : mine ? '#ffd23f' : 'rgba(40, 25, 50, 0.55)';
    t.beginPath();
    t.roundRect(x0, y0, w, h, 5);
    t.stroke();
    let tx = x0 + w / 2;
    if (badge) {
      const bx = x0 + fs * 0.72;
      const by = y0 + h / 2;
      const r = fs * 0.46;
      t.fillStyle = st === 'sub' ? '#19b34f' : 'rgba(255, 255, 255, 0.92)';
      t.beginPath();
      t.arc(bx, by, r, 0, Math.PI * 2);
      t.fill();
      const ink = { sub: '#ffffff', safe: '#19b34f', out: '#e5364b', win: '#b8860b', villain: '#e5364b', angel: '#e8a400', revive: '#e5367a' }[st] ?? '#2a1b3d';
      t.strokeStyle = ink;
      t.fillStyle = ink;
      t.lineWidth = Math.max(2, fs * 0.16);
      t.beginPath();
      if (st === 'sub' || st === 'safe') {
        t.moveTo(bx - r * 0.5, by);
        t.lineTo(bx - r * 0.12, by + r * 0.38);
        t.lineTo(bx + r * 0.52, by - r * 0.36);
        t.stroke();
      } else if (st === 'out') {
        t.moveTo(bx - r * 0.4, by - r * 0.4);
        t.lineTo(bx + r * 0.4, by + r * 0.4);
        t.moveTo(bx + r * 0.4, by - r * 0.4);
        t.lineTo(bx - r * 0.4, by + r * 0.4);
        t.stroke();
      } else {
        t.font = `bold ${Math.round(fs * 0.85)}px AppFont, sans-serif`;
        t.fillText({ win: '★', villain: '!', angel: '♥', revive: '♥' }[st] ?? '?', bx, by + 1);
        t.font = `bold ${fs}px AppFont, sans-serif`;
      }
      tx += fs * 0.55;
    }
    if (!light) {
      t.strokeStyle = 'rgba(40, 25, 50, 0.7)';
      t.lineWidth = 3;
      t.strokeText(c.tagText, tx, y0 + h / 2 + 1);
    }
    t.fillStyle = light ? '#2a1b3d' : '#ffffff';
    t.fillText(c.tagText, tx, y0 + h / 2 + 1);
    // 참가자 폰: 내 이름표 위에 통통 튀는 '▼ 나'(사람이 많아도 내 캐릭터를 바로 찾게)
    if (mine && this.follow) {
      const by = y0 - fs * 0.85 - Math.abs(Math.sin(this.clock * 4)) * fs * 0.35;
      t.font = `bold ${Math.round(fs * 1.05)}px AppFont, sans-serif`;
      t.lineWidth = 4;
      t.strokeStyle = 'rgba(40, 25, 50, 0.85)';
      t.strokeText('▼ 나', it.sx, by);
      t.fillStyle = '#ffd23f';
      t.fillText('▼ 나', it.sx, by);
      t.font = `bold ${fs}px AppFont, sans-serif`;
    }
    t.globalAlpha = 1;
  }

  // 말풍선(흰 바탕 둥근 네모 + 꼬리) — 결승 손 그림
  speech(t, x, y, w, h) {
    t.fillStyle = '#ffffff';
    t.strokeStyle = '#2a1b3d';
    t.lineWidth = 3;
    t.beginPath();
    t.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.3);
    t.moveTo(x - h * 0.12, y + h / 2 - 1);
    t.lineTo(x, y + h * 0.72);
    t.lineTo(x + h * 0.12, y + h / 2 - 1);
    t.fill();
    t.stroke();
  }

  // 결승 말풍선: 고민 중 ? · 냈다 ! · 결과 때 가위바위보 그림
  drawBubbles(t) {
    const D = this.duel;
    const tau = this.tau;
    const subs = this.data?.subs ?? new Set();
    for (const c of this.chars) {
      if (!c.vis) continue;
      const sp = this.toScreen(c.x, c.y + 2.15, c.z);
      if (!sp) continue;
      const r = clamp(this.H / 11, 26, 70);
      const x = sp[0];
      const y = sp[1] - r * 0.6;
      this.speech(t, x, y, r * 1.5, r * 1.24);
      const pick = D.picks[c.duelIdx];
      if (D.reveal && tau > 1.9) {
        if (pick) {
          const img = rpsIcon[pick]();
          t.imageSmoothingEnabled = false;
          const s = (r * 1.05) / Math.max(img.width, img.height);
          t.drawImage(img, x - (img.width * s) / 2, y - (img.height * s) / 2, img.width * s, img.height * s);
        } else this.bigText(t, 'zZ', x, y, r * 0.55, '#6b7280');
      } else {
        const done = D.reveal || subs.has(c.id);
        this.bigText(t, done ? '!' : '?', x, y + 1, r * 0.7, done ? '#ff5a4e' : '#6b7280');
      }
    }
    if (!D.reveal || tau < 1.9) this.bigText(t, 'VS', this.W / 2, this.H * 0.42, clamp(this.H / 7, 28, 96), '#ffd23f');
  }

  drawFx(t) {
    const tau = this.tau;
    this.fx = this.fx.filter((f) => tau - f.t0 < f.life && tau >= f.t0 - 0.05);
    for (const f of this.fx) {
      const k = (tau - f.t0) / f.life;
      if (f.kind === 'say') {
        if (!f.c.vis) continue;
        const sp = this.toScreen(f.c.x, f.c.y + (MID + 1.05) * f.c.s, f.c.z);
        if (sp) this.sayBubble(t, f.text, sp[0], sp[1], k, f.c.npc);
        continue;
      }
      const sp = f.kind === 'star' ? [f.sx, f.sy] : this.toScreen(f.x, f.y + (f.rise ?? 0) * k, f.z);
      if (!sp) continue;
      if (f.kind === 'text') {
        const size = f.size * (k < 0.15 ? back(k / 0.15) : 1);
        this.bigText(t, f.text, sp[0], sp[1], size, f.color, k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      } else {
        // 반짝: 네 갈래 별
        const r = f.size * Math.sin(Math.PI * clamp(k, 0, 1));
        t.save();
        t.translate(sp[0], sp[1]);
        t.rotate(k * 1.5);
        t.fillStyle = '#fff7b0';
        t.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const rr = i % 2 ? r * 0.28 : r;
          t.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        t.closePath();
        t.fill();
        t.restore();
      }
    }
  }

  // 채팅 말풍선: 자동 한마디와 같은 흰 말풍선(조금 작은 글씨 · 길면 두 줄) — 꼬리 끝이 자동 한마디와 같은 자리(이름표 바로 위).
  // 그 사람이 마침 자동 한마디를 하고 있으면 그 말풍선 위로 올린다. 모여 선 사람끼리 말풍선이 겹치면 나중 말풍선을 위로 쌓는다(꼬리를 늘여 말한 사람을 가리킨다)
  drawChat(t) {
    if (!this.chatSay.size) return;
    const now = performance.now();
    const fs = clamp(Math.round(this.H / 40), 13, 26);
    const sfs = clamp(Math.round(this.H / 34), 14, 30); // 자동 한마디 글씨 크기(sayBubble)
    const tail = fs * 0.6;
    const placed = [];
    for (const [id, b] of this.chatSay) {
      const k = (now - b.at) / (CHAT_SAY.LIFE * 1000);
      if (k >= 1) {
        this.chatSay.delete(id);
        continue;
      }
      const c = this.byId.get(id);
      if (!c?.vis) continue;
      const sp = this.toScreen(c.x, c.y + (MID + 1.05) * c.s, c.z);
      if (!sp) continue;
      this.chatLayout(t, b, fs);
      const busy = this.fx.some((f) => f.kind === 'say' && f.c === c);
      const anchor = busy ? sp[1] - sfs * 3.45 - 4 : sp[1] - sfs * 1.15;
      const bx = clamp(sp[0], b.w / 2 + 6, this.W - this.offX - b.w / 2 - 6); // 화면 가장자리(오른쪽 칸)에 걸리면 안쪽으로 — 꼬리는 그대로 말한 사람에게
      let tip = anchor;
      for (let n = 0; n < 8; n++) {
        const hit = placed.find((r) => Math.abs(r.x - bx) < (r.w + b.w) / 2 + 4 && tip - tail - b.h < r.y1 + 4 && tip > r.y0 - 4);
        if (!hit) break;
        tip = hit.y0 - 6;
      }
      placed.push({ x: bx, w: b.w, y0: tip - tail - b.h, y1: tip });
      this.chatBubbleDraw(t, b, bx, tip, k, anchor, sp[0] - bx);
    }
  }

  // 채팅 말풍선 크기: 줄 나누기 · 너비 · 높이(글씨 크기가 바뀔 때만 다시 잰다)
  chatLayout(t, b, fs) {
    if (b.fs === fs) return;
    t.save();
    t.font = `bold ${fs}px AppFont, sans-serif`;
    b.fs = fs;
    b.lines = this.wrapText(t, b.text, fs * 14, 3);
    b.w = Math.max(...b.lines.map((s) => t.measureText(s).width)) + fs * 1.2;
    b.h = fs * 0.45 + fs * 1.25 * b.lines.length;
    t.restore();
  }

  // 채팅 말풍선 하나: tip = 꼬리 끝(줄이 늘면 위로 자란다) · anchor = 원래 꼬리 끝(위로 쌓였으면 거기까지 꼬리를 늘인다) ·
  // dx = 말풍선 가운데에서 말한 사람까지(가장자리라 안쪽으로 밀었을 때 — 꼬리가 말한 사람 쪽으로 기운다)
  chatBubbleDraw(t, b, x, tip, k, anchor = tip, dx = 0) {
    const fs = b.fs;
    const lh = fs * 1.25;
    const h = b.h;
    const tail = fs * 0.6;
    const pop = k < 0.06 ? back(k / 0.06) : 1;
    t.save();
    t.font = `bold ${fs}px AppFont, sans-serif`;
    t.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
    t.translate(x, tip);
    t.scale(pop, pop);
    if (anchor - tip > 2) {
      t.strokeStyle = '#2a1b3d';
      t.lineWidth = 3;
      t.beginPath();
      t.moveTo(dx, -2);
      t.lineTo(dx, anchor - tip);
      t.stroke();
    }
    const base = clamp(dx, -b.w / 2 + fs * 0.7, b.w / 2 - fs * 0.7); // 꼬리 밑동은 말풍선 안에
    t.fillStyle = '#ffffff';
    t.strokeStyle = '#2a1b3d';
    t.lineWidth = 3;
    t.beginPath();
    t.roundRect(-b.w / 2, -tail - h, b.w, h, Math.min(h * 0.35, fs * 0.6));
    t.moveTo(base - fs * 0.3, -tail - 1);
    t.lineTo(dx, 0);
    t.lineTo(base + fs * 0.3, -tail - 1);
    t.fill();
    t.stroke();
    t.fillStyle = '#2a1b3d';
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    b.lines.forEach((s, i) => t.fillText(s, 0, -tail - h + fs * 0.225 + lh * (i + 0.5) + 1));
    t.restore();
  }

  // 글을 maxW 너비 줄로 나눈다(띄어 쓴 곳에서 먼저 끊고, 긴 낱말은 글자 단위로) — max 줄을 넘으면 마지막 줄 끝을 …으로
  wrapText(t, text, maxW, max) {
    const out = [];
    let line = '';
    for (const ch of Array.from(text)) {
      if (line && t.measureText(line + ch).width > maxW) {
        const sp = line.lastIndexOf(' ');
        if (sp > 0 && ch !== ' ') {
          out.push(line.slice(0, sp));
          line = line.slice(sp + 1) + ch;
        } else {
          out.push(line);
          line = ch === ' ' ? '' : ch;
        }
      } else line += ch;
    }
    if (line) out.push(line);
    if (out.length > max) {
      out.length = max;
      out[max - 1] = `${Array.from(out[max - 1]).slice(0, -1).join('')}…`;
    }
    const lines = out.map((s) => s.trim()).filter(Boolean);
    return lines.length ? lines : [text];
  }

  // 수호천사가 되살린 사람: 가운데에 '누구, 누구, 누구 부활!'(2026-10-18 밤 사장님 "누가 살아나는지도 너무 빨리 지나가서 잘 모르겠다 —
  // 차라리 살아나는 사람들을 가운데에 누구, 누구, 누구 부활 이런 식으로") — 빛기둥 속에서 내려올 때부터 2.6초. 이름은 흰 글씨 · '부활!'은 금색.
  // 가운데 줄에서 현황판 바로 밑(되살아난 사람들 머리와 '부활!' 글자를 가리지 않게) — 구명보트 판 오른쪽 실시간 순위가 떠 있으면 비켜 선다.
  // 이름은 8명까지(나머지 '외 N명') · 두 줄까지(글자를 줄여 가며) — 그래도 넘치면 더 접는다
  drawRevive(t) {
    const R = this.rv;
    const show = R?.reviveShow;
    if (!show || this.ff) return;
    const tau = this.tau;
    const [a, b] = show;
    if (tau < a || tau >= b) return;
    const names = R.reviveNames;
    const W = this.W - this.offX;
    const H = this.H;
    // 실시간 순위판(구명보트 판 — g3d-finale.js board): 남은 너비가 넉넉하면 그 왼쪽 가운데, 좁으면(폰) 순위판 밑
    const Q = R.fin;
    const box = Q?.boardBox && !this.rosterOn && tau >= Q.go + 0.3 && tau <= (Q.tClose ?? Infinity) + 2.5 ? Q.boardBox : null;
    const AW = box && box[0] - 12 >= W * 0.6 ? box[0] - 12 : W;
    const below = box && AW === W ? box[1] + box[3] : 0;
    const maxW = AW - clamp(AW * 0.12, 30, 160);
    let size = clamp(Math.min(W / 16, H / 10), 18, 60);
    const min = Math.max(14, size * 0.62);
    const cap = Math.min(names.length, 8);
    const font = () => (t.font = `bold ${Math.round(size)}px AppFont, sans-serif`);
    font();
    let lines = this.reviveLines(t, names, maxW, cap);
    while (!lines && size * 0.9 >= min) {
      size *= 0.9;
      font();
      lines = this.reviveLines(t, names, maxW, cap);
    }
    for (let keep = cap - 1; !lines && keep >= 1; keep--) lines = this.reviveLines(t, names, maxW, keep);
    if (!lines) lines = [`${fmt(names.length)}명 부활!`];
    const TAIL = ' 부활!';
    const lh = size * 1.3;
    const bw = Math.min(AW - 12, Math.max(...lines.map((s) => t.measureText(s).width)) + size * 1.4);
    const bh = lines.length * lh + size * 0.6;
    const cy = below ? below + 12 + bh / 2 : Math.max(this.topInset + (this.bandH || 0) + bh / 2 + 12, this.topInset + (H - this.topInset) * 0.2);
    const u = tau - a;
    const pop = u < 0.25 ? back(u / 0.25) : 1;
    t.save();
    t.globalAlpha = b - tau < 0.35 ? (b - tau) / 0.35 : 1;
    t.translate(AW / 2, cy);
    t.scale(pop, pop);
    t.fillStyle = 'rgba(30, 22, 48, 0.84)';
    t.strokeStyle = '#ffd23f';
    t.lineWidth = 3;
    t.beginPath();
    t.roundRect(-bw / 2, -bh / 2, bw, bh, Math.min(18, bh * 0.3));
    t.fill();
    t.stroke();
    lines.forEach((s, i) => {
      const y = (i - (lines.length - 1) / 2) * lh + 1;
      if (!s.endsWith(TAIL)) return this.bigText(t, s, 0, y, size, '#ffffff');
      const head = s.slice(0, -TAIL.length);
      const wh = t.measureText(head).width;
      const wt = t.measureText(TAIL).width;
      const x0 = -(wh + wt) / 2;
      this.bigText(t, head, x0 + wh / 2, y, size, '#ffffff');
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      this.bigText(t, TAIL.trim(), x0 + wh + wt - t.measureText(TAIL.trim()).width / 2, y, size, '#ffd23f');
    });
    t.restore();
  }

  // 이름 목록 → 줄(두 줄까지, 너비 maxW 안): '이름, 이름, 이름 부활!' — keep 명만 쓰고 나머지는 '외 N명'. 안 들어가면 null
  reviveLines(t, names, maxW, keep) {
    const more = names.length - keep;
    const toks = names.slice(0, keep).map((n, i) => (i < keep - 1 ? `${n},` : n));
    if (more > 0) toks.push(`외 ${fmt(more)}명`);
    toks[toks.length - 1] += ' 부활!';
    const lines = [''];
    for (const w of toks) {
      const cur = lines[lines.length - 1];
      const next = cur ? `${cur} ${w}` : w;
      if (!cur || t.measureText(next).width <= maxW) lines[lines.length - 1] = next;
      else lines.push(w);
    }
    return lines.length <= 2 && lines.every((s) => t.measureText(s).width <= maxW) ? lines : null;
  }

  bigText(t, text, x, y, size, color, alpha = 1, rot = 0) {
    if (alpha <= 0 || size <= 1) return;
    t.save();
    t.globalAlpha = alpha;
    t.translate(x, y);
    t.rotate(rot);
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    t.lineWidth = Math.max(4, size * 0.17);
    t.strokeStyle = '#2a1b3d';
    t.strokeText(text, 0, 0);
    t.fillStyle = color;
    t.fillText(text, 0, 0);
    t.restore();
  }

  // 위쪽 띠: 결과 도장(또는 레이스 현황판). 덮인 안내 띠(topInset) 바로 아래에 그린다.
  band(t, text, color, s = 1) {
    const W = this.W - this.offX;
    let size = clamp(Math.min(W / 17, this.H / 14), 18, 60);
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    const tw = t.measureText(text).width + size * 1.4;
    if (tw > W - 24) {
      size = Math.max(14, (size * (W - 24)) / tw);
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    }
    const bw = Math.min(W - 16, t.measureText(text).width + size * 1.4);
    const bh = size * 1.45;
    const y = this.topInset + 6 + bh / 2;
    this.bandH = bh + 10;
    t.save();
    t.translate(W / 2, y);
    t.scale(s, s);
    t.fillStyle = 'rgba(30, 22, 48, 0.86)';
    t.strokeStyle = '#ffd23f';
    t.lineWidth = 3;
    t.beginPath();
    t.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
    t.fill();
    t.stroke();
    t.restore();
    this.bigText(t, text, W / 2, y + 1, size * s, color);
    return size;
  }

  // 깜짝 규칙이 걸린 단계(2026-10-18 밤): 처음 4초 동안 현황판 아래 큰 글자 — 짝꿍 판 · 황금 번호(몇 번인지는 그 칸이 보여 준다)
  twistBanner(t, L, tau, W) {
    const tw = L.twist;
    if (!tw || tau > GO + 4.2) return;
    const msg = tw.kind === 'gold' ? '⚡ 황금 번호! 그 번호면 겹쳐도 살아요' : '⚡ 짝꿍 판! 둘까지는 같이 살아요';
    let size = clamp(Math.min(W / 20, this.H / 14), 16, 46);
    t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
    const w = t.measureText(msg).width;
    if (w > W - 40) size *= (W - 40) / w;
    const u = tau / (GO + 4.2);
    const pop = u < 0.06 ? back(u / 0.06) : 1;
    const y = this.topInset + clamp(Math.min(W / 30, this.H / 22), 13, 30) * 1.7 + 16 + size * 0.8;
    this.bigText(t, msg, W / 2, y, size * pop, '#ffd23f', u > 0.85 ? (1 - u) / 0.15 : 1);
  }

  // 큰 글씨: (달리는 동안 현황판 · 스테이지 외침) → 결과 도장 — 시간 종료!·3·2·1·출발!·결과 공개! 같은 안내 글자는 없다(2026-10-17 밤 사장님)
  drawBanner(t) {
    const W = this.W - this.offX; // 오른쪽 칸에 덮이지 않은 너비
    const H = this.H;
    const tau = this.tau;
    this.bandH = 0;
    if (this.mode === 'final') return FINAL.banner(this, t, W, H);
    if (this.mode === 'rock') return ROCK3D.banner(this, t, W, H);
    if (this.mode === 'marble') return MARBLE3D.banner(this, t, W, H);
    if (this.mode === 'mugung') return MUGUNG3D.banner(this, t, W, H);
    if (this.mode === 'round') return;
    if (this.mode === 'duel') {
      const D = this.duel;
      if (!D?.reveal) return;
      const L = D.L;
      // 호루라기(0.6초) 뒤 곧바로 가위… 바위… 보! — '시간 종료!' 글자는 없다(2026-10-17 밤 사장님 "글자를 보여 줄 필요 없이 자연스럽게")
      if (tau >= 0.6 && tau < 1.9) this.bigText(t, tau < 1.3 ? '가위…' : '바위…', W / 2, H * 0.32, Math.min(W / 8, H / 6), '#ffffff');
      else if (tau >= 1.9 && tau < 2.5) this.bigText(t, '보!', W / 2, H * 0.32, Math.min(W / 6, H / 4.5) * back((tau - 1.9) / 0.2), '#ffd23f');
      if (tau >= D.tEnd) {
        const win = this.chars.find((c) => L.loserId && c.id !== L.loserId);
        this.band(t, L.draw ? '비겼어요! 다시' : win ? `${short(win.name, 8)} 승리!` : '결승 끝!', '#ffffff', 1);
        if (L.clinched && !L.draw) this.bigText(t, '우승 확정!', W / 2, H - clamp(H / 14, 18, 60) * 0.9, clamp(H / 16, 18, 54), '#ffd23f');
      }
      return;
    }
    if (this.mode !== 'race' || !this.rv) return;
    const R = this.rv;
    const L = R.L;
    const big = Math.min(W / 6, H / 4.2);
    const cy = this.topInset + (H - this.topInset) * 0.4;
    // 아무도 안 낸 판만 '어…?'
    if (L.idle && tau < GO + 1.2) {
      const u = tau / (GO + 1.2);
      this.bigText(t, '어…?', W / 2, cy, big * 0.9 * (u < 0.2 ? back(u / 0.2) : 1), '#ffd23f', u > 0.7 ? (1 - u) / 0.3 : 1);
    }
    // 스테이지 외침(역전! · 마감! 같은 순간 글자)
    for (const call of R.calls ?? []) FINAL.call(this, t, call, tau, W, H, big, cy);
    // 로아에게 달리기(구명보트 판): 오른쪽에 실시간 순위
    if (R.fin) FINAL.board(this, t, W, H, R.fin, tau);
    if (tau >= R.tEnd && !L.pre) {
      const k = tau - R.tEnd;
      const s = k < 0.22 ? lerp(1.6, 1, ease(k / 0.22)) : 1;
      const text = L.idle ? (L.pre ? '아무도 안 골랐어요! 무효' : '아무도 안 골랐어요! 다시') : L.voided ? '모두 겹쳤어요! 무효' : this.concept.stamp(this, R);
      const size = this.band(t, text, L.voided || L.idle ? '#ffd23f' : '#ffffff', s);
      if (L.clinched) this.bigText(t, `우승 확정 ${fmt(L.clinched)}명!`, W / 2, H - size * 0.9, size * 0.9 * s, '#ffd23f');
    } else if (tau > GO + 0.2 && !L.idle) {
      this.twistBanner(t, L, tau, W);
      // 달리는 동안·마무리 동안: 현황판(스테이지가 문구를 정한다)
      const text = (L.pre ? `${L.round}단계 · ` : '') + this.concept.hud(this, R, tau);
      const left = Math.max(0, Math.ceil(R.end - tau));
      const size = clamp(Math.min(W / 30, H / 22), 13, 30);
      t.font = `bold ${Math.round(size)}px AppFont, sans-serif`;
      const tw = t.measureText(text).width;
      const showLeft = tau < R.end;
      const bw = tw + size * 1.6 + (showLeft ? size * 2.4 : 0);
      const bh = size * 1.7;
      const x = W / 2;
      const y = this.topInset + 6 + bh / 2;
      this.bandH = bh + 10;
      t.fillStyle = 'rgba(30, 22, 48, 0.8)';
      t.beginPath();
      t.roundRect(x - bw / 2, y - bh / 2, bw, bh, 8);
      t.fill();
      // 마지막 3초: 남은 시간이 빨갛게 콩닥콩닥
      const beat = left <= 3 ? 1 + 0.35 * Math.max(0, Math.sin((R.end - tau) * Math.PI * 2 - Math.PI / 2)) : 1;
      if (showLeft) this.bigText(t, `${left}`, x - bw / 2 + size * 1.3, y + 1, size * 1.1 * beat, left <= 3 ? '#ff5a6e' : '#ffd23f');
      this.bigText(t, text, x + (showLeft ? size * 1.1 : 0), y + 1, size, '#ffffff');
    }
  }
}
