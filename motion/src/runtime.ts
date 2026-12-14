// 사이트(public/motion-fx.js)가 부르는 얇은 틀. 연출 하나를 host 위 투명 캔버스에 한 번 재생하고 스스로 치운다.
import {Player, Stage, Vector2} from '@motion-canvas/core';
import project from './project?project';

export const KINDS = ['title', 'sweep', 'burst'];

export function play(
  host: HTMLElement,
  variables: Record<string, unknown> = {},
  {fps = 60, scale = 1, trace}: {fps?: number; scale?: number; trace?: (frame: number, ms: number, duration: number) => void} = {},
): Promise<{frames: number; calcMs: number; duration: number}> {
  const tCall = performance.now();
  const player = new Player(project, undefined, {loop: false, paused: true, muted: true, volume: 0, speed: 1});
  const stage = new Stage();
  const settings = {...project.meta.getFullRenderingSettings(), fps, size: new Vector2(1920, 1080), resolutionScale: scale, background: null};
  stage.configure(settings as any);
  player.configure(settings as any);
  player.setVariables(variables);
  const canvas = stage.finalBuffer;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  return new Promise(resolve => {
    // 벽시계 기준으로 장면을 넘긴다: Motion Canvas 의 기본 재생은 느린 기기에서 '느리게' 돈다(3초짜리가 12초).
    // 게임 진행과 시간이 어긋나면 안 되므로 느리면 장면을 건너뛴다.
    let duration = 0, frames = 0, done = false, t0 = 0, raf = 0, calcMs = -1;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      player.deactivate();
      canvas.remove();
      resolve({frames, calcMs, duration}); // calcMs: 부른 때부터 첫 장면을 낼 준비가 될 때까지(장면 계산 시간)
    };
    player.onRender.subscribe(async () => {
      frames++;
      await stage.render(player.playback.currentScene, player.playback.previousScene);
      trace?.(player.playback.frame, t0 ? performance.now() - t0 : -1, duration); // 시험용: 그린 장면 번호와 그때의 시각
    });
    player.onDurationChanged.subscribe(d => {
      duration = d;
    });
    const tick = () => {
      if (done) return;
      if (duration > 0) {
        if (!t0) {
          t0 = performance.now();
          calcMs = Math.round(t0 - tCall);
        }
        const f = Math.floor(((performance.now() - t0) / 1000) * fps);
        if (f >= duration - 1) return finish();
        player.requestSeek(f);
      }
      raf = requestAnimationFrame(tick);
    };
    player.activate();
    raf = requestAnimationFrame(tick);
    setTimeout(finish, 15000); // 어떤 까닭으로든 끝을 못 잡아도 화면에 남지 않게
  });
}

// 확인용: 연출의 어느 한 순간(sec 초)을 멈춘 그림으로 그려 둔다 — 재생은 순식간이라 캡처로는 잡기 어렵다.
// 돌려주는 값: { duration(장면 수), remove() }. 사이트는 쓰지 않는다(시험 · 미리 보기에서만).
export async function still(host: HTMLElement, variables: Record<string, unknown>, sec: number, {fps = 60, scale = 1}: {fps?: number; scale?: number} = {}) {
  const player = new Player(project, undefined, {loop: false, paused: true, muted: true, volume: 0, speed: 1});
  const stage = new Stage();
  const settings = {...project.meta.getFullRenderingSettings(), fps, size: new Vector2(1920, 1080), resolutionScale: scale, background: null};
  stage.configure(settings as any);
  player.configure(settings as any);
  player.setVariables(variables);
  const canvas = stage.finalBuffer;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  let duration = 0, renders = 0;
  player.onDurationChanged.subscribe(d => {
    duration = d;
  });
  player.onRender.subscribe(async () => {
    await stage.render(player.playback.currentScene, player.playback.previousScene);
    renders++;
  });
  player.activate();
  const wait = (ok: () => boolean) => new Promise<void>(res => { const t0 = performance.now(); const f = () => (ok() || performance.now() - t0 > 8000 ? res() : requestAnimationFrame(f)); f(); });
  await wait(() => duration > 0);
  const frame = Math.max(0, Math.min(duration - 1, Math.round(sec * fps)));
  const before = renders;
  player.requestSeek(frame);
  await wait(() => renders > before && player.playback.frame === frame);
  player.deactivate();
  return {duration, frame: player.playback.frame, remove: () => canvas.remove()};
}
