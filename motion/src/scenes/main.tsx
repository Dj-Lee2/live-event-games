// 연출 장면 하나가 변수 kind 로 갈라진다(프로젝트·재생기를 연출마다 따로 만들지 않으려고).
import {makeScene2D, Rect, Txt, Line, Circle, Node, View2D} from '@motion-canvas/2d';
import {all, chain, sequence, waitFor, createRef, makeRef, range, easeOutBack, easeOutCubic, easeInCubic, easeOutExpo, useScene, ThreadGenerator} from '@motion-canvas/core';

const FONT = 'AppFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const INK = '#191f28';

// 게임 제목 등장: 비스듬한 색 판 두 장이 화면을 쓸고 들어와 → 제목이 튀어나오고 → 밑줄이 그어지고 → 판이 반대쪽으로 빠지며 게임 장면이 드러난다(약 2.8초 — 게임 준비 5초 안에 규칙 카드를 읽을 시간을 남긴다)
function* title(view: View2D, v: {title: string; sub: string; kicker: string; color: string; fast: boolean}): ThreadGenerator {
  const a = createRef<Rect>(), b = createRef<Rect>(), box = createRef<Node>();
  const t = createRef<Txt>(), s = createRef<Txt>(), k = createRef<Txt>(), bar = createRef<Line>();
  const streaks: Line[] = [], dots: Circle[] = [];
  view.add(
    <>
      <Rect ref={a} width={3200} height={1900} rotation={-11} x={-3400} fill={v.color} />
      <Rect ref={b} width={3200} height={1900} rotation={-11} x={-3400} fill={INK} />
      {range(9).map(i => (
        <Line ref={makeRef(streaks, i)} points={[[-1300, -470 + i * 118 + (i % 3) * 22], [1300, -470 + i * 118 + (i % 3) * 22 - 500]]} stroke={i % 2 ? v.color : '#ffffff'} opacity={i % 2 ? 0.5 : 0.1} lineWidth={i % 3 === 0 ? 26 : 10} lineCap={'round'} start={0} end={0} />
      ))}
      <Node ref={box}>
        {range(6).map(i => (
          <Circle ref={makeRef(dots, i)} size={[70, 44, 30, 56, 24, 38][i]} x={[-760, -640, 700, 780, -420, 520][i]} y={[-210, 190, -230, 170, -300, 290][i]} fill={i % 2 ? '#ffffff' : v.color} opacity={0} scale={0} />
        ))}
        <Txt ref={k} text={v.kicker} fontFamily={FONT} fontWeight={800} fontSize={48} letterSpacing={12} fill={'#ffffff'} y={-210} opacity={0} />
        <Txt ref={t} text={v.title} fontFamily={FONT} fontWeight={800} fontSize={v.title.length > 9 ? 156 : v.title.length > 5 ? 210 : 260} letterSpacing={-4} fill={'#ffffff'} y={-30} opacity={0} scale={0.6} />
        <Line ref={bar} points={[[-380, 128], [380, 128]]} stroke={v.color} lineWidth={20} lineCap={'round'} end={0} />
        <Txt ref={s} text={v.sub} fontFamily={FONT} fontWeight={700} fontSize={66} fill={'#dfe6ee'} y={250} opacity={0} />
      </Node>
    </>,
  );
  yield* all(
    a().x(0, 0.42, easeOutExpo),
    chain(waitFor(0.09), b().x(230, 0.42, easeOutExpo)), // 왼쪽에 색 판이 비스듬한 띠로 남는다
    chain(waitFor(0.12), sequence(0.035, ...streaks.map(l => l.end(1, 0.38, easeOutCubic)))),
  );
  yield* all(
    t().opacity(1, 0.12),
    t().scale(1, 0.34, easeOutBack),
    k().opacity(0.8, 0.25),
    k().y(-190, 0.3, easeOutCubic),
    chain(waitFor(0.14), bar().end(1, 0.3, easeOutCubic)),
    chain(waitFor(0.2), all(s().opacity(1, 0.3), s().y(226, 0.32, easeOutCubic))),
    sequence(0.04, ...dots.map(d => all(d.opacity(0.9, 0.15), d.scale(1, 0.4, easeOutBack)))),
    sequence(0.03, ...streaks.map(l => l.start(1, 0.5, easeInCubic))),
  );
  const hold = v.fast ? 0.15 : 0.75; // fast: 판 소개 시간이 짧은 게임(눈치게임 3.2초) — 뒤의 소개 카드를 읽을 시간을 남긴다
  yield* all(box().scale(1.04, hold), waitFor(hold)); // 읽는 동안 아주 조금씩 다가온다
  yield* all(
    box().opacity(0, 0.22),
    box().x(260, 0.3, easeInCubic),
    b().x(3500, 0.42, easeInCubic),
    chain(waitFor(0.08), a().x(3500, 0.42, easeInCubic)),
  );
}

// 가로 띠 알림(약 1.5초): 비스듬한 띠가 왼쪽에서 들어와 가운데에 섰다가 오른쪽으로 빠진다 — 'STAGE 2 · 동아줄' · '우승자 발표'
// 화면을 다 덮지 않는다(뒤의 게임 장면이 위아래로 보인다).
function* sweep(view: View2D, v: {title: string; kicker: string; color: string}): ThreadGenerator {
  const band = createRef<Node>(), edgeA = createRef<Rect>(), edgeB = createRef<Rect>(), t = createRef<Txt>(), k = createRef<Txt>();
  view.add(
    <Node ref={band} rotation={-5} x={-2700}>
      <Rect ref={edgeA} width={3000} height={300} y={-14} fill={v.color} />
      <Rect width={3000} height={270} fill={INK} />
      <Rect ref={edgeB} width={3000} height={10} y={150} fill={'#ffffff'} opacity={0.85} />
      <Txt ref={k} text={v.kicker} fontFamily={FONT} fontWeight={800} fontSize={58} letterSpacing={10} fill={'#ffffff'} y={-80} opacity={0} />
      <Txt ref={t} text={v.title} fontFamily={FONT} fontWeight={800} fontSize={v.title.length > 9 ? 124 : 164} letterSpacing={-3} fill={'#ffffff'} y={34} opacity={0} scale={0.8} />
    </Node>,
  );
  yield* all(
    band().x(0, 0.32, easeOutExpo),
    chain(waitFor(0.14), all(t().opacity(1, 0.14), t().scale(1, 0.3, easeOutBack), k().opacity(0.82, 0.2))),
  );
  yield* all(t().x(26, 0.62), k().x(14, 0.62)); // 서 있는 동안에도 글자가 조금씩 미끄러진다
  yield* band().x(2800, 0.34, easeInCubic); // 글자는 띠와 함께 빠진다
}

// 한 마디 터뜨리기(약 0.9초): '출발!' · '시작!' — 고리가 퍼지고 빗금이 튀어 나가며 글자가 쿵 하고 박혔다가 커지며 사라진다. 화면을 덮지 않는다.
function* burst(view: View2D, v: {text: string; color: string}): ThreadGenerator {
  const t = createRef<Txt>(), shadow = createRef<Txt>(), r1 = createRef<Circle>(), r2 = createRef<Circle>();
  const rays: Line[] = [];
  const N = 12;
  view.add(
    <>
      <Circle ref={r1} size={120} stroke={v.color} lineWidth={36} opacity={0} />
      <Circle ref={r2} size={120} stroke={'#ffffff'} lineWidth={18} opacity={0} />
      {range(N).map(i => {
        const a = (i / N) * Math.PI * 2 + 0.2;
        return <Line ref={makeRef(rays, i)} points={[[Math.cos(a) * 430, Math.sin(a) * 250], [Math.cos(a) * 860, Math.sin(a) * 500]]} stroke={i % 2 ? v.color : '#ffffff'} lineWidth={i % 2 ? 26 : 14} lineCap={'round'} start={0} end={0} />;
      })}
      <Txt ref={shadow} text={v.text} fontFamily={FONT} fontWeight={800} fontSize={300} letterSpacing={-6} fill={INK} x={10} y={14} opacity={0} scale={2.3} />
      <Txt ref={t} text={v.text} fontFamily={FONT} fontWeight={800} fontSize={300} letterSpacing={-6} fill={'#ffffff'} stroke={v.color} lineWidth={14} strokeFirst opacity={0} scale={2.3} />
    </>,
  );
  yield* all(
    t().opacity(1, 0.08), t().scale(1, 0.2, easeOutBack),
    shadow().opacity(0.55, 0.08), shadow().scale(1, 0.2, easeOutBack),
    r1().opacity(0.9, 0.05), r1().size(1500, 0.5, easeOutCubic), chain(waitFor(0.2), r1().opacity(0, 0.3)),
    chain(waitFor(0.08), all(r2().opacity(0.8, 0.05), r2().size(1150, 0.45, easeOutCubic), chain(waitFor(0.18), r2().opacity(0, 0.27)))),
    sequence(0.012, ...rays.map(l => chain(l.end(1, 0.2, easeOutCubic), l.start(1, 0.22, easeInCubic), l.opacity(0, 0.04)))), // 다 나간 빗금은 지운다(둥근 끝이 점으로 남는다)
  );
  yield* waitFor(0.12);
  yield* all(t().scale(1.35, 0.24, easeInCubic), t().opacity(0, 0.24), shadow().scale(1.35, 0.24, easeInCubic), shadow().opacity(0, 0.18));
}

export default makeScene2D(function* (view) {
  const vars = useScene().variables;
  const str = (name: string, d = '') => String(vars.get(name, d)() ?? d).slice(0, 40);
  const kind = str('kind', 'title');
  const color = /^#[0-9a-f]{6}$/i.test(str('color')) ? str('color') : '#1f6fe8';
  if (kind === 'title') yield* title(view, {title: str('title', '게임'), sub: str('sub'), kicker: str('kicker', 'GAME START'), color, fast: !!vars.get('fast', false)()});
  else if (kind === 'sweep') yield* sweep(view, {title: str('title'), kicker: str('kicker'), color});
  else if (kind === 'burst') yield* burst(view, {text: str('text', 'GO!').slice(0, 8), color});
  else yield* waitFor(0.05);
});
