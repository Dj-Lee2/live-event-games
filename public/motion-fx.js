// 큰 화면 위 모션 연출 — (2026-12-09 사장님 "motion canvas를 이용해서 … 더 역동감 있게")
// 연출은 Motion Canvas 로 만들어 vendor/motion.js 한 파일로 지어 둔다(소스 motion/ · 짓는 법 motion/README.md).
// 그 파일(약 200KB)은 연출이 처음 필요할 때만 받는다 — 참가자 폰과 게임을 끈 행사는 받지 않는다.
// 연출은 장식이다: 움직임 줄이기 설정이면 끄고, 파일을 못 받거나 그리다 실패해도 게임은 그대로 간다.
let mod = null;
let quality = 1; // 느린 PC 에서 낮아진다(그리는 크기 배율)
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function motionPreload() {
  if (reduced()) return null;
  mod ??= import('./vendor/motion.js').catch(() => null);
  return mod;
}

// kind: 'title'(게임 제목 등장, 약 2.8초 · fast 면 2.2초 — vars: title · sub · kicker · color · fast)
//       'sweep'(가로 띠 알림, 약 1.5초 — vars: kicker · title · color) · 'burst'(한 마디 터뜨리기, 약 0.9초 — vars: text · color)
// 돌려주는 값: 연출을 끝까지 보여 줬으면 true
export async function motionPlay(kind, vars = {}, opts = {}) {
  try {
    const m = await motionPreload();
    if (!m?.play || !m.KINDS?.includes(kind)) return false;
    let host = document.getElementById('motionFx');
    if (!host) {
      host = document.createElement('div');
      host.id = 'motionFx';
      host.setAttribute('aria-hidden', 'true');
      document.body.append(host);
    }
    // 그리는 크기: 가로 1280 을 넘기지 않는다(빠르게 지나가는 그림이라 화면에 맞게 늘려도 티가 안 나고, 그래픽 가속이 약한 PC 에서
    // 큰 캔버스는 장면을 못 따라간다 — 가속 없는 브라우저에서 1920 은 초당 3장, 960 은 20장이었다).
    // 그래도 장면을 절반도 못 그렸으면(느린 PC) 다음 연출부터 한 단계 더 작게.
    const scale = Math.max(0.3, Math.min(0.667, innerWidth / 1920) * quality);
    const r = await m.play(host, { kind, ...vars }, { scale, ...opts });
    if (r?.duration > 20 && r.frames / r.duration < 0.3 && quality > 0.5) quality *= 0.7;
    window.__motionLog?.push({ kind, scale, ...r }); // 확인용(시험 도구가 이 배열을 만들어 두었을 때만)
    return true;
  } catch {
    return false;
  }
}
