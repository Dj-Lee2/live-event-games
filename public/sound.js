// 소리: 8비트 효과음과 배경음악을 웹오디오로 바로 만든다(소리 파일 없음).
// 브라우저는 사람이 화면을 한 번 누르기 전까지 소리를 막으니, 첫 누름에서 소리를 깨운다.
// 설정은 세 단계: all(음악+효과음) · sfx(효과음만) · off(끔). 기기마다 기억한다.
//
// 배경음악(2026-10-17 사장님 "음악이 단조롭다"): 장면별 곡 7개 — 대기실 · 코믹 · 아케이드 · 스릴러(맵 분위기별 판 음악) ·
// 결승 · 결과 살펴보기 · 우승. 곡마다 앞부분(A 8마디)·뒷부분(B 8마디), 화음·베이스·아르페지오·북이 있고,
// 긴장 단계(판이 거듭될수록)가 오르면 빨라지고 악기가 하나씩 더해지며 4단계부터는 반음 올라간다.
// 판 마지막 3초에는 다급한 고음이 깔린다(setHurry).

const KEY = 'nunchi:sound';
let ctx = null;
let master = null;
let sfxBus = null;
let bgmBus = null;
let echoIn = null;
let noiseBuf = null;
let waves = {};
let mode = 'sfx';
const listeners = new Set();

let track = null; // 지금 곡 이름(없으면 조용히)
let level = 0; // 긴장 단계 0~6
let hurry = false;
let loopTimer = null;
let step = 0;
let nextAt = 0;

function load(fallback) {
  try {
    return localStorage.getItem(KEY) || fallback;
  } catch {
    return fallback;
  }
}

function save(v) {
  try {
    localStorage.setItem(KEY, v);
  } catch {}
}

export function initSound({ music = false } = {}) {
  mode = load(music ? 'all' : 'sfx');
  // 첫 터치에 소리를 깨우고, 그 뒤에도 소리가 멈춰 있으면(아이폰: 화면을 잠그거나 앱을 바꾸면 소리가 멈춘다) 다음 터치에 다시 깨운다.
  // 전에는 첫 터치 한 번 뒤 듣기를 떼어 버려서, 한 번 멈춘 소리는 끝까지 안 났다
  let first = true;
  const wake = () => {
    ensure();
    if (!ctx || (!first && ctx.state === 'running')) return;
    const resumed = ctx.resume?.();
    if (first) {
      first = false;
      if (mode === 'all') startLoop();
      emit();
    } else {
      resumed?.then?.(() => emit(), () => {});
    }
  };
  addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wake, true);
}

export function soundMode() {
  return mode;
}

export function soundReady() {
  return !!ctx && ctx.state === 'running';
}

export function onSoundChange(fn) {
  listeners.add(fn);
}

function emit() {
  for (const fn of listeners) fn(mode);
}

// 누를 때마다 all → sfx → off → all
export function cycleSound() {
  mode = mode === 'all' ? 'sfx' : mode === 'sfx' ? 'off' : 'all';
  save(mode);
  ensure();
  ctx?.resume?.();
  if (mode === 'all') startLoop();
  else stopLoop();
  if (mode !== 'off') play('click');
  emit();
  return mode;
}

export function setIntensity(n) {
  level = Math.max(0, Math.min(6, Math.floor(Number(n) || 0)));
}

export function setHurry(on) {
  hurry = !!on;
}

// 곡 바꾸기: 다른 곡이면 처음(A 1마디)부터. null 이면 조용히(결과 공개 중 드럼롤 정적).
export function setTrack(name) {
  const t = name && TRACKS[name] ? name : null;
  if (t === track) return;
  track = t;
  step = 0;
  if (ctx) nextAt = Math.max(nextAt, ctx.currentTime + 0.06);
}

function ensure() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.gain.value = 0.6;
  master.connect(comp);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.6;
  sfxBus.connect(master);
  bgmBus = ctx.createGain();
  bgmBus.gain.value = 0.22;
  bgmBus.connect(master);
  // 메아리: 앞소리를 살짝 되울려 공간감을 준다
  echoIn = ctx.createGain();
  echoIn.gain.value = 0.22;
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.27;
  const fb = ctx.createGain();
  fb.gain.value = 0.3;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  echoIn.connect(delay);
  delay.connect(tone);
  tone.connect(fb);
  fb.connect(delay);
  tone.connect(bgmBus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  // 펄스파(듀티 25%·12.5%) — 사각파와 다른 8비트 음색
  for (const [name, duty] of [
    ['pulse25', 0.25],
    ['pulse12', 0.125],
  ]) {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    waves[name] = ctx.createPeriodicWave(real, imag);
  }
}

// 음 하나. wave: square · triangle · sine · sawtooth · pulse25 · pulse12
function tone(freq, at, dur, { type = 'square', vol = 0.25, slide = 0, bus = sfxBus, vib = false, echo = false, attack = 0.006 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  if (waves[type]) o.setPeriodicWave(waves[type]);
  else o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(bus);
  if (echo && echoIn) g.connect(echoIn);
  if (vib && dur > 0.25) {
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 5.6;
    lg.gain.value = 14;
    lfo.connect(lg);
    lg.connect(o.detune);
    lfo.start(at + 0.12);
    lfo.stop(at + dur + 0.03);
  }
  o.start(at);
  o.stop(at + dur + 0.03);
}

function noise(at, dur, { vol = 0.3, freq = 1500, to = 0, kind = 'lowpass', bus = sfxBus, q = 0 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = kind;
  f.frequency.setValueAtTime(freq, at);
  if (q) f.Q.value = q;
  if (to) f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.03);
}

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

// ── 효과음 ─────────────────────────────────────────────
const SFX = {
  tick: (t) => tone(880, t, 0.05, { vol: 0.12 }),
  tickHi: (t) => tone(1320, t, 0.09, { vol: 0.22 }),
  // 마지막 3초 심장 소리(두근)
  heart: (t) => {
    tone(70, t, 0.13, { type: 'sine', slide: 0.6, vol: 0.55 });
    tone(62, t + 0.16, 0.16, { type: 'sine', slide: 0.6, vol: 0.45 });
    tone(1320, t, 0.06, { vol: 0.12 });
  },
  go: (t) => {
    tone(660, t, 0.07);
    tone(990, t + 0.08, 0.16);
    noise(t + 0.08, 0.2, { vol: 0.12, freq: 5000, kind: 'highpass' });
  },
  start: (t) => [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.09, 0.12, { vol: 0.2 })),
  click: (t) => tone(1400, t, 0.025, { vol: 0.1 }),
  submit: (t) => {
    tone(988, t, 0.07, { vol: 0.22 });
    tone(1319, t + 0.07, 0.18, { vol: 0.22 });
  },
  pop: (t) => tone(520, t, 0.08, { type: 'triangle', slide: 1.9, vol: 0.18 }),
  jump: (t) => tone(260, t, 0.16, { slide: 2.6, vol: 0.1 }),
  crack: (t) => {
    noise(t, 0.12, { vol: 0.3, freq: 2500, kind: 'highpass' });
    noise(t + 0.1, 0.1, { vol: 0.25, freq: 3500, kind: 'highpass' });
    noise(t + 0.2, 0.14, { vol: 0.3, freq: 2000, kind: 'highpass' });
  },
  break: (t) => {
    noise(t, 0.35, { vol: 0.45, freq: 2600, to: 400 });
    tone(150, t, 0.25, { slide: 0.5, vol: 0.18 });
  },
  splash: (t) => {
    noise(t, 0.45, { vol: 0.35, freq: 1800, to: 250 });
    tone(460, t, 0.2, { type: 'sine', slide: 0.35, vol: 0.18 });
  },
  cheer: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.12, { vol: 0.16 })),
  out: (t) => [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.13, 0.17, { type: 'triangle', vol: 0.24 })),
  // 내 칸이 살았을 때(폰): 짧고 밝게
  yay: (t) => {
    [72, 76, 79, 84, 88].forEach((n, i) => tone(midi(n), t + i * 0.05, 0.1, { type: 'pulse25', vol: 0.18 }));
    for (let i = 0; i < 5; i++) tone(2400 + i * 300, t + 0.28 + i * 0.04, 0.05, { type: 'sine', vol: 0.06 });
  },
  reveal: (t) => {
    for (let i = 0; i < 8; i++) noise(t + i * 0.03, 0.03, { vol: 0.18, freq: 900 });
    tone(784, t + 0.28, 0.1, { vol: 0.2 });
    tone(1047, t + 0.38, 0.22, { vol: 0.2 });
  },
  // 결과 직전 드럼롤(1.4초) — 점점 커지다가 '착'
  drumroll: (t) => {
    const n = 40;
    for (let i = 0; i < n; i++) noise(t + i * 0.034, 0.05, { vol: 0.05 + (i / n) * 0.3, freq: 1900, kind: 'bandpass', q: 0.8 });
    tone(55, t, 1.3, { type: 'triangle', vol: 0.12 });
  },
  // 결과 도장 '쾅'
  stamp: (t) => {
    tone(95, t, 0.32, { type: 'sine', slide: 0.5, vol: 0.6 });
    noise(t, 0.25, { vol: 0.35, freq: 900, to: 200 });
    noise(t, 0.6, { vol: 0.08, freq: 6000, kind: 'highpass' });
  },
  boing: (t) => tone(300, t, 0.45, { type: 'sine', slide: 2.4, vol: 0.25 }),
  fanfare: (t) => {
    const notes = [
      [67, 0, 0.12],
      [67, 0.13, 0.12],
      [67, 0.26, 0.12],
      [72, 0.4, 0.5],
      [64, 0.95, 0.12],
      [67, 1.08, 0.12],
      [72, 1.21, 0.7],
    ];
    for (const [n, at, d] of notes) {
      tone(midi(n + 12), t + at, d, { vol: 0.2 });
      tone(midi(n), t + at, d, { type: 'triangle', vol: 0.22 });
    }
  },
  // 판마다 살아남은 사람이 나올 때: 짧은 축하 팡파르 + 반짝이(2026-10-17 사장님)
  celebrate: (t) => {
    [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.08, 0.13, { vol: 0.2 }));
    tone(midi(84), t + 0.34, 0.5, { vol: 0.17 });
    tone(midi(76), t + 0.34, 0.5, { type: 'triangle', vol: 0.24 });
    tone(midi(79), t + 0.34, 0.5, { type: 'triangle', vol: 0.18 });
    tone(midi(60), t + 0.34, 0.5, { type: 'triangle', vol: 0.26 });
    for (let i = 0; i < 6; i++) tone(2200 + Math.random() * 1600, t + 0.42 + i * 0.06, 0.05, { type: 'sine', vol: 0.06 });
  },
  // 우승이 확정될 때: 더 큰 팡파르와 심벌
  win: (t) => {
    const notes = [
      [67, 0, 0.1],
      [72, 0.1, 0.1],
      [76, 0.2, 0.1],
      [79, 0.3, 0.12],
      [84, 0.44, 0.7],
    ];
    for (const [n, at, d] of notes) {
      tone(midi(n), t + at, d, { vol: 0.2 });
      tone(midi(n - 12), t + at, d, { type: 'triangle', vol: 0.24 });
    }
    tone(midi(48), t + 0.44, 0.7, { type: 'triangle', vol: 0.3 });
    noise(t + 0.44, 0.6, { vol: 0.12, freq: 6000, kind: 'highpass' });
  },
  // 패자부활전: 물에서 다시 솟아오르는 소리
  revive: (t) => {
    tone(220, t, 0.5, { type: 'triangle', slide: 4, vol: 0.22 });
    noise(t, 0.4, { vol: 0.12, freq: 400, to: 3000, kind: 'bandpass' });
    [76, 79, 83, 88].forEach((n, i) => tone(midi(n), t + 0.45 + i * 0.07, 0.1, { vol: 0.16 }));
  },

  // ── 맵마다 성공·실패 소리 ──
  switch: (t) => {
    noise(t, 0.02, { vol: 0.25, freq: 3000, kind: 'highpass' });
    tone(1800, t + 0.01, 0.03, { type: 'pulse12', vol: 0.12 });
  },
  boss: (t) => {
    tone(180, t, 0.32, { type: 'sawtooth', slide: 0.7, vol: 0.18 });
    tone(90, t, 0.32, { type: 'square', slide: 0.8, vol: 0.12 });
  },
  pop2: (t) => {
    noise(t, 0.05, { vol: 0.35, freq: 1600, kind: 'bandpass', q: 1.5 });
    tone(600, t, 0.07, { type: 'triangle', slide: 2.2, vol: 0.16 });
  },
  sizzle: (t) => {
    noise(t, 0.5, { vol: 0.16, freq: 4500, kind: 'highpass' });
    for (let i = 0; i < 5; i++) noise(t + Math.random() * 0.4, 0.02, { vol: 0.2, freq: 3000, kind: 'highpass' });
  },
  chime: (t) => {
    tone(midi(76), t, 0.3, { type: 'sine', vol: 0.2 });
    tone(midi(72), t + 0.18, 0.4, { type: 'sine', vol: 0.18 });
  },
  bump: (t) => {
    tone(130, t, 0.12, { type: 'sine', slide: 0.5, vol: 0.45 });
    noise(t, 0.08, { vol: 0.25, freq: 700 });
  },
  clack: (t) => {
    tone(1500, t, 0.03, { type: 'triangle', vol: 0.18 });
    tone(1100, t + 0.05, 0.03, { type: 'triangle', vol: 0.14 });
  },
  jam: (t) => tone(110, t, 0.3, { type: 'square', vol: 0.14, vib: true }),
  lock: (t) => {
    noise(t, 0.02, { vol: 0.3, freq: 2500, kind: 'highpass' });
    noise(t + 0.06, 0.03, { vol: 0.3, freq: 1800, kind: 'highpass' });
  },
  whoosh: (t) => noise(t, 0.3, { vol: 0.2, freq: 500, to: 3500, kind: 'bandpass', q: 1 }),
  fall: (t) => tone(1200, t, 0.6, { type: 'sine', slide: 0.18, vol: 0.14 }),
  launch: (t) => {
    noise(t, 0.6, { vol: 0.25, freq: 300, to: 2500 });
    tone(200, t, 0.5, { type: 'triangle', slide: 3, vol: 0.12 });
  },
  alarm: (t) => {
    for (let i = 0; i < 3; i++) {
      tone(880, t + i * 0.16, 0.08, { vol: 0.1 });
      tone(660, t + i * 0.16 + 0.08, 0.08, { vol: 0.1 });
    }
  },
  snip: (t) => {
    noise(t, 0.015, { vol: 0.3, freq: 6000, kind: 'highpass' });
    noise(t + 0.04, 0.02, { vol: 0.3, freq: 5000, kind: 'highpass' });
  },
  zap: (t) => {
    tone(140, t, 0.25, { type: 'sawtooth', slide: 3, vol: 0.14 });
    noise(t, 0.3, { vol: 0.22, freq: 2500, kind: 'highpass' });
  },
  spot: (t) => {
    tone(80, t, 0.15, { type: 'sine', slide: 0.6, vol: 0.4 });
    noise(t, 0.04, { vol: 0.25, freq: 3500, kind: 'highpass' });
  },

  // ── 1단계 두더지굴(3D) ──
  // 시간 종료 호루라기 '삐익!'
  whistle: (t) => {
    tone(2350, t, 0.07, { type: 'sine', vol: 0.22 });
    tone(2500, t + 0.09, 0.42, { type: 'sine', vol: 0.26, vib: true });
    noise(t + 0.09, 0.4, { vol: 0.05, freq: 2600, kind: 'bandpass', q: 3 });
  },
  // 우르르 달려가는 발소리
  rush: (t) => {
    for (let i = 0; i < 22; i++) noise(t + i * 0.055 + Math.random() * 0.02, 0.05, { vol: 0.1 + (i < 6 ? i * 0.02 : 0.12), freq: 500 + Math.random() * 300 });
    tone(70, t, 1.2, { type: 'triangle', vol: 0.08 });
  },
  // 구멍에 쏙
  dive: (t) => tone(900, t, 0.12, { type: 'triangle', slide: 0.35, vol: 0.13 }),
  // 뚜껑 '딸깍'
  thud: (t) => {
    tone(150, t, 0.12, { type: 'sine', slide: 0.6, vol: 0.45 });
    noise(t, 0.05, { vol: 0.25, freq: 2200, kind: 'highpass' });
  },
  // 초록 불 '띵동'
  greenlight: (t) => {
    tone(midi(84), t, 0.22, { type: 'sine', vol: 0.18 });
    tone(midi(91), t + 0.11, 0.35, { type: 'sine', vol: 0.16 });
  },
  // 엉덩이가 끼인 채 튀어 오름 '뿅'
  spring: (t) => {
    tone(180, t, 0.32, { type: 'sine', slide: 4, vol: 0.28 });
    tone(360, t + 0.02, 0.25, { type: 'triangle', slide: 3, vol: 0.1 });
  },
  // 뿅망치 '뾱!' — 장난감 삑 소리 + 통
  squeak: (t) => {
    tone(1500, t, 0.07, { type: 'sine', slide: 1.5, vol: 0.28 });
    tone(2100, t + 0.06, 0.14, { type: 'sine', slide: 0.65, vol: 0.24 });
    tone(110, t, 0.16, { type: 'sine', slide: 0.5, vol: 0.5 });
    noise(t, 0.08, { vol: 0.3, freq: 1200, to: 300 });
  },
  // 출발 신호 '탕!'
  gun: (t) => {
    noise(t, 0.35, { vol: 0.55, freq: 3000, to: 300 });
    tone(90, t, 0.25, { type: 'sine', slide: 0.4, vol: 0.5 });
  },
  // 같은 구멍에 끼었다 '뿌직'
  stuck: (t) => {
    tone(420, t, 0.26, { type: 'square', slide: 0.45, vol: 0.13, vib: true });
    noise(t, 0.12, { vol: 0.18, freq: 900, kind: 'bandpass', q: 2 });
  },
  // 멀리 날아가 '반짝'
  twinkle: (t) => {
    tone(2637, t, 0.08, { type: 'sine', vol: 0.12 });
    tone(3520, t + 0.07, 0.18, { type: 'sine', vol: 0.12 });
    tone(4186, t + 0.14, 0.22, { type: 'sine', vol: 0.08 });
  },
  // 커다란 뿅망치가 나타날 때 '우르릉'
  rumble: (t) => {
    noise(t, 1.2, { vol: 0.22, freq: 180, to: 90 });
    tone(48, t, 1.1, { type: 'triangle', vol: 0.16, vib: true });
  },
  // 커다란 뿅망치 '쿵!' — 땅 울림 + 장난감 삑
  slam: (t) => {
    tone(60, t, 0.5, { type: 'sine', slide: 0.45, vol: 0.7 });
    noise(t, 0.45, { vol: 0.5, freq: 1200, to: 120 });
    tone(900, t, 0.09, { type: 'sine', slide: 1.6, vol: 0.22 });
    tone(1300, t + 0.07, 0.18, { type: 'sine', slide: 0.6, vol: 0.2 });
  },
  // 생존자가 뚜껑을 열고 나올 때 '뽁'
  lidpop: (t) => {
    tone(400, t, 0.09, { type: 'triangle', slide: 2.4, vol: 0.2 });
    noise(t, 0.04, { vol: 0.2, freq: 1800, kind: 'bandpass', q: 2 });
  },
  // 살았다 '휴~'
  relief: (t) => {
    noise(t, 0.6, { vol: 0.16, freq: 2400, to: 700, kind: 'bandpass', q: 0.7 });
    tone(midi(76), t + 0.05, 0.5, { type: 'sine', slide: 0.75, vol: 0.08 });
  },

  // ── 2단계 운명의 동아줄(3D) ──
  // 줄을 잡는 '탁'
  grab: (t) => {
    noise(t, 0.05, { vol: 0.3, freq: 900, kind: 'bandpass', q: 1.5 });
    tone(220, t, 0.06, { type: 'triangle', slide: 0.7, vol: 0.15 });
  },
  // 버티는 줄 '끼이익'
  creak: (t) => {
    tone(320, t, 0.7, { type: 'sawtooth', slide: 0.7, vol: 0.07, vib: true });
    tone(480, t + 0.05, 0.6, { type: 'square', slide: 1.25, vol: 0.04, vib: true });
  },
  // 줄이 끊어지는 '투둑!'
  snap: (t) => {
    noise(t, 0.06, { vol: 0.5, freq: 2200, kind: 'highpass' });
    noise(t + 0.09, 0.07, { vol: 0.45, freq: 1800, kind: 'highpass' });
    tone(180, t, 0.18, { type: 'triangle', slide: 0.4, vol: 0.3 });
  },
  // 바닥 문이 열리는 '덜컹'
  trapdoor: (t) => {
    tone(140, t, 0.14, { type: 'square', slide: 0.6, vol: 0.18 });
    noise(t, 0.12, { vol: 0.35, freq: 700 });
    tone(95, t + 0.1, 0.16, { type: 'triangle', slide: 0.5, vol: 0.22 });
  },
  // 다음 층으로 '슝!'
  zip: (t) => {
    noise(t, 0.5, { vol: 0.3, freq: 400, to: 5000, kind: 'bandpass', q: 1.2 });
    tone(300, t, 0.45, { type: 'sine', slide: 5, vol: 0.14 });
  },

  // ── 3단계 구명보트(3D) ──
  // 프로펠러가 도는 '두두두두'
  rotor: (t) => {
    for (let i = 0; i < 15; i++) noise(t + i * 0.08, 0.05, { vol: 0.1 + i * 0.008, freq: 320, kind: 'lowpass' });
    tone(55, t, 1.2, { type: 'sawtooth', slide: 1.6, vol: 0.06 });
  },
  // 프로펠러가 멎는 '퍽퍽 푸슝'
  sputter: (t) => {
    for (let i = 0; i < 6; i++) noise(t + i * 0.09 + Math.random() * 0.03, 0.04, { vol: 0.3, freq: 600, kind: 'bandpass', q: 2 });
    tone(90, t, 0.5, { type: 'square', slide: 0.4, vol: 0.08 });
  },
  // 배가 바다에 '풍덩!' — 묵직한 울림 + 길게 쏟아지는 물소리
  plunge: (t) => {
    tone(70, t, 0.6, { type: 'sine', slide: 0.4, vol: 0.6 });
    noise(t, 0.9, { vol: 0.5, freq: 2200, to: 300 });
    noise(t + 0.05, 0.5, { vol: 0.22, freq: 5000, kind: 'highpass' });
    tone(420, t + 0.02, 0.25, { type: 'sine', slide: 0.3, vol: 0.12 });
  },
  // 공주님 선물 '반짝반짝'
  gift: (t) => {
    [88, 91, 96, 100, 103].forEach((n, i) => tone(midi(n), t + i * 0.06, 0.2, { type: 'sine', vol: 0.12 }));
    noise(t, 0.6, { vol: 0.06, freq: 7000, kind: 'highpass' });
  },

  // ── 결과 장면 · 빌런 심술쟁이 · 부활 수호천사 · 로아에게 달리기(3D, 2026-10-17) ──
  // 결과 공개 전 긴 드럼롤(2.4초) — 점점 빨라지고 커지다가 '착'
  suspense: (t) => {
    let at = 0;
    for (let i = 0; i < 70 && at < 2.3; i++) {
      const k = i / 70;
      noise(t + at, 0.05, { vol: 0.05 + k * 0.32, freq: 1800, kind: 'bandpass', q: 0.8 });
      at += 0.06 - 0.035 * k;
    }
    tone(55, t, 2.3, { type: 'triangle', vol: 0.12 });
    noise(t + 2.35, 0.35, { vol: 0.35, freq: 5000, kind: 'highpass' });
  },
  // 빌런 출동 사이렌(위아래로 세 번)
  siren: (t) => {
    for (let i = 0; i < 3; i++) {
      tone(620, t + i * 0.5, 0.25, { type: 'sawtooth', slide: 1.5, vol: 0.11 });
      tone(930, t + i * 0.5 + 0.25, 0.25, { type: 'sawtooth', slide: 0.66, vol: 0.11 });
    }
  },
  // 빌런 웃음 '크하하하'
  evil: (t) => {
    [0, 0.17, 0.34, 0.51].forEach((d, i) => {
      tone(220 - i * 18, t + d, 0.14, { type: 'square', slide: 0.7, vol: 0.15 });
      noise(t + d, 0.1, { vol: 0.12, freq: 900, kind: 'bandpass', q: 1.5 });
    });
    tone(110, t, 0.7, { type: 'triangle', vol: 0.12 });
  },
  // 불꽃 쏘아 올림 '피융' · 터짐 '펑 파바박'
  firework: (t) => tone(500, t, 0.7, { type: 'sine', slide: 3, vol: 0.07 }),
  boom: (t) => {
    noise(t, 0.4, { vol: 0.4, freq: 800, to: 120 });
    tone(70, t, 0.3, { type: 'sine', slide: 0.5, vol: 0.35 });
    for (let i = 0; i < 6; i++) noise(t + 0.15 + Math.random() * 0.45, 0.03, { vol: 0.12, freq: 4000, kind: 'highpass' });
  },
  // 부활 수호천사가 내려올 때: 하늘의 화음(아—)
  angel: (t) => {
    [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.12, 1.6 - i * 0.12, { type: 'sine', vol: 0.1, vib: true, attack: 0.2 }));
    noise(t, 1.6, { vol: 0.05, freq: 6000, kind: 'highpass' });
  },
  // 아이템 상자 '띠링'
  item: (t) => [84, 88, 91].forEach((n, i) => tone(midi(n), t + i * 0.05, 0.08, { type: 'pulse25', vol: 0.12 })),
  // 바나나 '미끄덩 — 쿵'
  slip: (t) => {
    tone(900, t, 0.35, { type: 'sine', slide: 0.25, vol: 0.18 });
    tone(140, t + 0.3, 0.15, { type: 'sine', slide: 0.5, vol: 0.4 });
  },
  // 펀치 장갑 '퍽'
  punch: (t) => {
    noise(t, 0.12, { vol: 0.5, freq: 1200, to: 200 });
    tone(110, t, 0.15, { type: 'sine', slide: 0.5, vol: 0.5 });
  },
  // 부스터 '부웅'
  boost: (t) => {
    noise(t, 0.6, { vol: 0.25, freq: 300, to: 3000, kind: 'bandpass', q: 1 });
    tone(150, t, 0.55, { type: 'sawtooth', slide: 2.5, vol: 0.08 });
  },
  // 로아 앞 도착 '띵'
  ding: (t) => tone(midi(88), t, 0.35, { type: 'sine', vol: 0.18, echo: true }),
  // 성문 쇠창살 '쾅 철컹'
  gate: (t) => {
    tone(85, t, 0.4, { type: 'square', slide: 0.6, vol: 0.25 });
    noise(t, 0.35, { vol: 0.45, freq: 2500, to: 400 });
    noise(t + 0.12, 0.2, { vol: 0.25, freq: 3500, kind: 'highpass' });
  },
  // 아깝다 '아~'
  aww: (t) => {
    tone(midi(67), t, 0.5, { type: 'triangle', slide: 0.8, vol: 0.16, vib: true });
    tone(midi(63), t + 0.05, 0.5, { type: 'triangle', slide: 0.8, vol: 0.12, vib: true });
  },
  // 돌 굴리기: 한꺼번에 우르르 떨어질 때 단체 비명 '으아아악~'
  scream: (t) => {
    [74, 78, 81, 85].forEach((n, i) => tone(midi(n), t + i * 0.03, 0.8, { type: i % 2 ? 'sawtooth' : 'triangle', slide: 0.55, vol: 0.07, vib: true }));
    noise(t, 0.7, { vol: 0.1, freq: 2600, to: 900, kind: 'bandpass', q: 1.2 });
  },
  // 구슬 레이스: 고양이 '냐옹'
  meow: (t) => {
    tone(midi(81), t, 0.18, { type: 'triangle', slide: 1.25, vol: 0.14, vib: true });
    tone(midi(84), t + 0.16, 0.32, { type: 'triangle', slide: 0.7, vol: 0.14, vib: true });
  },
  // 구슬 레이스: 로봇청소기 '위잉'
  vacuum: (t) => {
    noise(t, 0.9, { vol: 0.12, freq: 900, to: 1800, kind: 'bandpass', q: 0.8 });
    tone(140, t, 0.9, { type: 'sawtooth', slide: 1.3, vol: 0.05 });
  },
  // 돌 굴리기: 새 떼가 날아오르는 '푸드덕'
  flap: (t) => {
    for (let i = 0; i < 6; i++) noise(t + i * 0.07, 0.05, { vol: 0.2 - i * 0.02, freq: 700 + i * 60, kind: 'bandpass', q: 1.5 });
  },
};

export function play(name) {
  if (mode === 'off' || !ctx || ctx.state !== 'running') return;
  SFX[name]?.(ctx.currentTime + 0.01);
}

// 무궁화 꽃이 피었습니다 — 로아가 부르는 한 글자(i 0~9 · ms 그 글자 길이): 놀이터 가락처럼 '무 궁 화 꽃 이 피 었 습 니 다' — 마지막 '다'는 힘주어
const SYL_NOTES = [67, 67, 69, 67, 64, 67, 67, 64, 62, 60];
export function playSyl(i, ms = 300) {
  if (mode === 'off' || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.01;
  const n = SYL_NOTES[i] ?? 64;
  const last = i === 9;
  const dur = Math.min(last ? 0.5 : 0.42, Math.max(0.08, (ms / 1000) * 0.9));
  tone(midi(n), t, dur, { type: 'triangle', vol: last ? 0.34 : 0.26, vib: dur > 0.25 });
  tone(midi(n + 12), t, dur * 0.8, { type: 'pulse25', vol: last ? 0.08 : 0.05 });
}

// 무궁화 게임의 음성 클립은 합성 음성 도구(Eleven v4)로 생성했다.
// public/voice/: slow0~9 — 한 글자씩 끊어 부른 글자 · tail0~9 — i 번째 글자부터 끝까지 빠르게 부른 줄. 무궁화 판이 시작되면 한 번 받아 둔다(88KB).
// 누가 언제 무엇을 낼지는 app.js mgVoiceStep(목소리는 스스로 빨라지지 않는다 — 방장이 누르는 동안 글자마다 느림 · 떼는 순간 꼬리 하나)
const VOICE = { slow: [], tail: [], loading: null, cur: null };
export function loadMgVoice() {
  if (VOICE.loading) return VOICE.loading;
  ensure();
  if (!ctx) return Promise.resolve(false);
  const get = (name) =>
    fetch(`/voice/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => new Promise((ok, bad) => ctx.decodeAudioData(b, ok, bad)));
  const jobs = [];
  for (let i = 0; i < 10; i++) {
    jobs.push(get(`slow${i}`).then((b) => (VOICE.slow[i] = b)));
    jobs.push(get(`tail${i}`).then((b) => (VOICE.tail[i] = b)));
  }
  VOICE.loading = Promise.all(jobs).then(
    () => true,
    () => {
      VOICE.loading = null; // 다음 판에 다시
      return false;
    },
  );
  return VOICE.loading;
}

export const mgVoiceReady = () => VOICE.slow.filter(Boolean).length === 10 && VOICE.tail.filter(Boolean).length === 10;

// kind 'slow' 한 글자 · 'tail' i 번째 글자부터 끝까지 — 앞소리(꼬리)는 끊고 낸다
export function playMgVoice(kind, i) {
  if (mode === 'off' || !ctx || ctx.state !== 'running') return false;
  const buf = VOICE[kind]?.[i];
  if (!buf) return false;
  stopMgVoice();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = 1.5;
  src.connect(g);
  g.connect(sfxBus);
  src.start(ctx.currentTime + 0.005);
  const cur = { src, g };
  VOICE.cur = cur;
  src.onended = () => {
    if (VOICE.cur === cur) VOICE.cur = null;
  };
  return true;
}

// 방장이 다시 눌러 느려질 때: 내던 꼬리를 짧게 줄여 끊는다
export function stopMgVoice() {
  const c = VOICE.cur;
  if (!c || !ctx) return;
  VOICE.cur = null;
  try {
    c.g.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    c.src.stop(ctx.currentTime + 0.06);
  } catch {}
}

// ── 배경음악 ───────────────────────────────────────────
// 곡 = A(8마디) + B(8마디). 마디마다 화음 하나와 앞소리 8칸(8분음표: 음이름 · '-' 늘이기 · '.' 쉼).
// 베이스·아르페지오·북은 곡마다 정한 모양으로 16분음표 단위로 친다.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const parseNote = (s) => {
  const m = /^([A-G])([#b]?)(\d)$/.exec(s);
  if (!m) return null;
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
// 화음 이름 → [밑음(3옥타브), 3음, 5음, 7음?]
const parseChord = (s) => {
  const m = /^([A-G])([#b]?)(m7|maj7|m|7|dim|sus4)?$/.exec(s);
  const root = 48 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const q = m[3] ?? '';
  const third = q.startsWith('m') && q !== 'maj7' ? 3 : q === 'dim' ? 3 : q === 'sus4' ? 5 : 4;
  const fifth = q === 'dim' ? 6 : 7;
  const notes = [root, root + third, root + fifth];
  if (q === '7' || q === 'm7') notes.push(root + 10);
  if (q === 'maj7') notes.push(root + 11);
  return notes;
};
// 앞소리 한 마디 → [{ s16: 시작 칸, len: 16분음표 수, n: 음 }]
const parseBar = (str) => {
  const toks = str.trim().split(/\s+/);
  const out = [];
  toks.forEach((tk, i) => {
    if (tk === '-') {
      if (out.length && out[out.length - 1].end === i) {
        out[out.length - 1].len += 2;
        out[out.length - 1].end = i + 1;
      }
      return;
    }
    if (tk === '.') return;
    const n = parseNote(tk);
    if (n != null) out.push({ s16: i * 2, len: 2, n, end: i + 1 });
  });
  return out;
};

function makeTrack(def) {
  const sec = (x) => ({ chords: x.chords.map(parseChord), lead: x.lead.map(parseBar) });
  return { ...def, A: sec(def.A), B: sec(def.B) };
}

const TRACKS = {
  lobby: makeTrack({
    bpm: 112,
    lead: { type: 'pulse25', vol: 0.12 },
    bass: 'walk',
    arp: 'broken',
    drums: 'pop',
    A: {
      chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'],
      lead: ['E5 - G5 - A5 G5 E5 -', 'C5 - E5 - D5 C5 A4 -', 'F5 - A5 - G5 F5 D5 -', 'G5 - - - B4 - D5 -', 'E5 - G5 - C6 - B5 A5', 'G5 - E5 - C5 - D5 E5', 'F5 - D5 - A5 - G5 F5', 'E5 - D5 - - - . .'],
    },
    B: {
      chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'],
      lead: ['A5 - C6 - A5 - F5 -', 'G5 - B5 - G5 - D5 -', 'E5 - G5 - B5 A5 G5 E5', 'A5 - - - E5 - C5 -', 'F5 A5 C6 A5 F5 - E5 F5', 'G5 B5 D6 B5 G5 - F5 E5', 'E5 - G5 - C6 - - -', 'C6 - G5 - E5 - C5 -'],
    },
  }),
  comic: makeTrack({
    bpm: 124,
    swing: 0.14,
    lead: { type: 'pulse12', vol: 0.13, stacc: true },
    bass: 'oompah',
    arp: 'stab',
    drums: 'shuffle',
    A: {
      chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm', 'C'],
      lead: ['C5 . F5 . A5 . F5 .', 'D5 . F5 . A5 G5 F5 .', 'Bb4 . D5 . F5 . D5 .', 'C5 . E5 . G5 . E5 .', 'F5 . A5 . C6 . A5 .', 'F5 . D5 . F5 E5 D5 .', 'G5 . Bb5 . A5 . G5 .', 'E5 - - . C5 . . .'],
    },
    B: {
      chords: ['Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'],
      lead: ['D6 . Bb5 . F5 . D5 .', 'E5 . G5 . C6 . G5 .', 'C6 . A5 . E5 . C5 .', 'D5 . F5 . A5 . D6 .', 'Bb5 . G5 . D5 . G5 .', 'C6 . G5 . E5 . C5 .', 'F5 . A5 . C6 . A5 F5', 'F5 - - - . . . .'],
    },
  }),
  arcade: makeTrack({
    bpm: 136,
    lead: { type: 'pulse25', vol: 0.12 },
    bass: 'octave',
    arp: 'up16',
    drums: 'drive',
    A: {
      chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B'],
      lead: ['E5 - B4 - E5 G5 F#5 E5', 'G5 - E5 - C5 - E5 -', 'D5 - G5 - B5 - A5 G5', 'F#5 - D5 - A4 - D5 -', 'E5 G5 B5 - A5 G5 F#5 E5', 'C6 - B5 - G5 - E5 -', 'A5 - C6 - B5 - A5 G5', 'F#5 - D#5 - B4 - - -'],
    },
    B: {
      chords: ['C', 'D', 'Bm', 'Em', 'Am', 'D', 'B7', 'B7'],
      lead: ['G5 - E5 - C5 - E5 G5', 'A5 - F#5 - D5 - F#5 A5', 'B5 - F#5 - D5 - F#5 -', 'E5 - G5 - B5 - E6 -', 'C6 - A5 - E5 - A5 C6', 'D6 - A5 - F#5 - A5 D6', 'D#6 - B5 - F#5 - D#5 -', 'B5 - - - . . . .'],
    },
  }),
  thriller: makeTrack({
    bpm: 104,
    lead: { type: 'square', vol: 0.1 },
    bass: 'ostinato',
    arp: 'high',
    drums: 'tense',
    A: {
      chords: ['Am', 'Am', 'F', 'E', 'Am', 'Am', 'Dm', 'E'],
      lead: ['A4 - - - C5 - - -', 'E5 - - - D5 C5 B4 -', 'C5 - - - A4 - - -', 'G#4 - - - B4 - E5 -', 'A5 - - - G5 - E5 -', 'F5 - E5 - D5 - C5 -', 'D5 - - - F5 - A5 -', 'G#5 - - - E5 - - -'],
    },
    B: {
      chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'E', 'E7'],
      lead: ['C6 - - - A5 - F5 -', 'D6 - - - B5 - G5 -', 'E6 - - - B5 - G5 -', 'A5 - - - E5 - C5 -', 'F5 - A5 - C6 - A5 -', 'G5 - B5 - D6 - B5 -', 'G#5 - B5 - E6 - D6 -', 'B5 - - - G#5 - - -'],
    },
  }),
  final: makeTrack({
    bpm: 150,
    lead: { type: 'square', vol: 0.11 },
    bass: 'drive',
    arp: 'up16',
    drums: 'boss',
    A: {
      chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A'],
      lead: ['D5 - A5 - D6 - C6 A5', 'Bb5 - F5 - D5 - F5 -', 'C6 - G5 - E5 - G5 -', 'C#6 - A5 - E5 - C#5 -', 'D6 - - A5 F5 - D5 -', 'F5 - Bb5 - D6 - C6 Bb5', 'G5 - Bb5 - D6 - Bb5 G5', 'A5 - C#6 - E6 - - -'],
    },
    B: {
      chords: ['Bb', 'C', 'Dm', 'Dm', 'Gm', 'A', 'Dm', 'A7'],
      lead: ['F6 - D6 - Bb5 - D6 -', 'E6 - C6 - G5 - C6 -', 'D6 - A5 - F5 - A5 -', 'D6 - F6 - A6 - - -', 'Bb5 - G5 - D5 - G5 Bb5', 'C#6 - A5 - E5 - A5 C#6', 'D6 - - - A5 - F5 -', 'E5 - C#5 - A4 - - -'],
    },
  }),
  // 3D 레이스: 달리는 10초 동안(빠른 말발굽 북)
  race: makeTrack({
    bpm: 168,
    lead: { type: 'pulse25', vol: 0.12 },
    bass: 'drive',
    arp: 'up16',
    drums: 'gallop',
    A: {
      chords: ['G', 'G', 'C', 'D', 'Em', 'C', 'A', 'D'],
      lead: ['G5 - D5 - G5 A5 B5 -', 'D6 - B5 - G5 - B5 -', 'C6 - G5 - E5 - G5 C6', 'D6 - A5 - F#5 - A5 -', 'E6 - B5 - G5 - E5 G5', 'C6 - E6 - G6 - E6 -', 'C#6 - A5 - E5 - A5 C#6', 'D6 - - - F#5 - A5 -'],
    },
    B: {
      chords: ['C', 'D', 'Bm', 'Em', 'C', 'D', 'G', 'G'],
      lead: ['E6 - C6 - G5 - C6 E6', 'F#6 - D6 - A5 - D6 F#6', 'D6 - B5 - F#5 - B5 D6', 'E6 - B5 - G5 - - -', 'G6 - E6 - C6 - E6 -', 'A6 - F#6 - D6 - F#6 -', 'G6 - D6 - B5 - G5 B5', 'G5 - - - . . . .'],
    },
  }),
  victory: makeTrack({
    bpm: 126,
    lead: { type: 'pulse25', vol: 0.13 },
    bass: 'walk',
    arp: 'broken',
    drums: 'march',
    A: {
      chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'G'],
      lead: ['G4 - C5 - E5 - G5 -', 'A5 - - F5 - - A5 -', 'G5 - F5 - E5 - D5 -', 'E5 - - - C5 - - -', 'C6 - - B5 A5 - E5 -', 'F5 - A5 - C6 - A5 -', 'B5 - - G5 - - D5 -', 'G5 - - - . . . .'],
    },
    B: {
      chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'],
      lead: ['A5 - C6 - A5 - F5 -', 'B5 - D6 - B5 - G5 -', 'G5 - B5 - E6 - B5 -', 'A5 - - - E5 - C5 -', 'F5 - A5 - C6 - F6 -', 'G5 - B5 - D6 - G6 -', 'E6 - D6 - C6 - G5 -', 'C6 - - - . . . .'],
    },
  }),
};
// 결과를 살펴보는 동안: 대기실 곡을 느리고 부드럽게
TRACKS.review = { ...TRACKS.lobby, bpm: 92, lead: { type: 'triangle', vol: 0.12 }, arp: 'none', drums: 'soft', calm: true };

const BASS = {
  walk: (c, s, t, d, up) => {
    const pat = { 0: c[0], 6: c[2], 8: c[0] + 12, 12: c[2] };
    if (pat[s] != null) tone(midi(pat[s] - 12 + up), t, d * 3.6, { type: 'triangle', vol: 0.32, bus: bgmBus });
  },
  oompah: (c, s, t, d, up) => {
    if (s % 8 === 0) tone(midi(c[0] - 12 + up), t, d * 1.8, { type: 'triangle', vol: 0.34, bus: bgmBus });
    if (s % 8 === 4) tone(midi(c[2] - 12 + up), t, d * 1.6, { type: 'triangle', vol: 0.28, bus: bgmBus });
  },
  octave: (c, s, t, d, up) => {
    if (s % 2) return;
    tone(midi(c[0] - (s % 4 ? 0 : 12) + up), t, d * 1.7, { type: 'triangle', vol: 0.32, bus: bgmBus });
  },
  ostinato: (c, s, t, d, up) => {
    if (s % 2) return;
    const n = s === 14 ? c[0] - 1 : c[0];
    tone(midi(n - 12 + up), t, d * 1.6, { type: 'triangle', vol: 0.34, bus: bgmBus });
  },
  drive: (c, s, t, d, up) => {
    tone(midi(c[0] - 12 + (s % 4 === 3 ? 12 : 0) + up), t, d * 0.9, { type: 'triangle', vol: 0.3, bus: bgmBus });
  },
};

const ARP = {
  none: () => {},
  broken: (c, s, t, d, up) => {
    if (s % 2) return;
    const seq = [0, 1, 2, 1, 3, 2, 1, 2];
    const tones = [c[0], c[1], c[2], c[0] + 12];
    tone(midi(tones[seq[s / 2]] + 12 + up), t, d * 1.5, { type: 'pulse12', vol: 0.05, bus: bgmBus });
  },
  stab: (c, s, t, d, up) => {
    if (s % 4 !== 2) return;
    for (const n of c.slice(0, 3)) tone(midi(n + 12 + up), t, d * 0.7, { type: 'pulse12', vol: 0.035, bus: bgmBus });
  },
  up16: (c, s, t, d, up) => {
    const tones = [c[0], c[1], c[2], c[0] + 12];
    tone(midi(tones[s % 4] + 24 + up), t, d * 0.8, { type: 'pulse12', vol: 0.04, bus: bgmBus });
  },
  high: (c, s, t, d, up) => {
    if (s % 2) return;
    const n = s % 4 ? c[2] : c[0] + 12;
    tone(midi(n + 24 + up), t, d * 1.2, { type: 'pulse12', vol: 0.03, bus: bgmBus });
  },
};

const kick = (t, v = 1) => tone(150, t, 0.13, { type: 'sine', slide: 0.3, vol: 0.85 * v, bus: bgmBus });
const snare = (t, v = 1) => {
  noise(t, 0.13, { vol: 0.45 * v, freq: 1800, kind: 'bandpass', bus: bgmBus });
  tone(190, t, 0.06, { type: 'triangle', vol: 0.18 * v, bus: bgmBus });
};
const hat = (t, v = 0.3) => noise(t, 0.03, { vol: v, freq: 7500, kind: 'highpass', bus: bgmBus });
const crash = (t) => noise(t, 0.9, { vol: 0.14, freq: 5000, kind: 'highpass', bus: bgmBus });

// 북: 단계(lv)가 오를수록 하나씩 더한다
const DRUMS = {
  pop: (s, t, lv) => {
    if (s === 0 || s === 8) kick(t);
    if (lv >= 1 && (s === 4 || s === 12)) snare(t);
    if (s % 4 === 2) hat(t);
    if (lv >= 3 && s % 2 === 1) hat(t, 0.15);
  },
  shuffle: (s, t, lv) => {
    if (s === 0 || s === 8 || (lv >= 2 && s === 10)) kick(t);
    if (s === 4 || s === 12) snare(t, lv >= 1 ? 1 : 0.6);
    if (s % 2 === 0) hat(t, s % 4 ? 0.3 : 0.18);
  },
  drive: (s, t, lv) => {
    if (s % 4 === 0) kick(t);
    if (lv >= 1 && (s === 4 || s === 12)) snare(t);
    hat(t, s % 2 ? 0.12 : 0.24);
    if (lv >= 5 && s === 14) snare(t, 0.6);
  },
  tense: (s, t, lv) => {
    if (s === 0 || s === 3 || s === 8 || s === 11) kick(t, s % 8 ? 0.6 : 1); // 두근두근
    if (lv >= 1 && s === 12) snare(t, 0.7);
    if (lv >= 2 && s % 4 === 2) hat(t, 0.2);
    if (lv >= 4 && s % 2 === 1) hat(t, 0.1);
  },
  boss: (s, t, lv) => {
    if (s === 0 || s === 2 || s === 8 || s === 10 || (lv >= 3 && s === 14)) kick(t);
    if (s === 4 || s === 12) snare(t);
    hat(t, s % 2 ? 0.12 : 0.24);
  },
  march: (s, t) => {
    if (s === 0 || s === 8) kick(t);
    if (s === 4 || s === 12 || s >= 13) snare(t, s >= 13 ? 0.5 : 1);
    if (s % 4 === 2) hat(t);
  },
  soft: (s, t) => {
    if (s === 2 || s === 10) hat(t, 0.15);
  },
  gallop: (s, t) => {
    if (s === 0 || s === 3 || s === 8 || s === 11) kick(t, s % 8 ? 0.7 : 1);
    if (s === 4 || s === 12) snare(t);
    hat(t, s % 2 ? 0.1 : 0.22);
    if (s >= 14) snare(t, 0.35);
  },
};

function bpmNow(T) {
  return T.calm ? T.bpm : T.bpm * (1 + level * 0.06);
}

function playStep(T, st, t, d) {
  const bar = Math.floor(st / 16);
  const s = st % 16;
  const sec = bar < 8 ? T.A : T.B;
  const bi = bar % 8;
  const chord = sec.chords[bi];
  const up = !T.calm && level >= 4 ? 1 : 0; // 높은 단계: 반음 올려 더 다급하게
  // 앞소리
  for (const nt of sec.lead[bi]) {
    if (nt.s16 !== s) continue;
    const len = T.lead.stacc ? Math.min(nt.len, 1.4) : nt.len * 0.92;
    tone(midi(nt.n + up), t, d * len, { type: T.lead.type, vol: T.lead.vol, bus: bgmBus, vib: !T.lead.stacc, echo: true });
  }
  BASS[T.bass]?.(chord, s, t, d, up);
  if (T.calm || level >= 2 || T === TRACKS.lobby || T === TRACKS.victory || T === TRACKS.race) ARP[T.arp]?.(chord, s, t, d, up);
  DRUMS[T.drums]?.(s, t, T.calm ? 0 : level);
  if (bar === 0 && s === 0 && !T.calm && level >= 3) crash(t);
  // 마지막 3초: 다급한 고음 페달
  if (hurry && !T.calm) tone(midi(chord[0] + 36 + up), t, d * 0.5, { type: 'pulse12', vol: 0.05, bus: bgmBus });
}

function startLoop() {
  if (!ctx || loopTimer) return;
  nextAt = ctx.currentTime + 0.08;
  loopTimer = setInterval(() => {
    if (mode !== 'all') return;
    while (nextAt < ctx.currentTime + 0.25) {
      const T = track ? TRACKS[track] : null;
      const d = T ? 60 / bpmNow(T) / 4 : 0.1; // 16분음표 길이
      if (T) {
        const swing = T.swing && step % 4 === 2 ? T.swing * d : 0;
        playStep(T, step, nextAt + swing, d);
        step = (step + 1) % (16 * 16);
      }
      nextAt += d;
    }
  }, 50);
}

function stopLoop() {
  clearInterval(loopTimer);
  loopTimer = null;
}

// 시험 페이지(/_music)에서 쓰는 곡 목록
export const TRACK_NAMES = Object.keys(TRACKS);
