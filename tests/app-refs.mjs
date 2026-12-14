// (2026-12-09) 지워진 화면 조각 함수를 아직 부르는 곳이 없는지 — 2026-12-07 에 `leaveBtnHtml()` 이 지워진 뒤에도 가벼운 화면이 그것을 불러,
// 3D 를 못 켜는 폰이 이름 화면에 갇혀 있었다(그 화면은 브라우저에서만 그려져 서버 스모크로는 안 잡혔다).
// 화면 조각 이름(…Html · …View · …Sheet · open…/bind…/update…)으로 부르는 것은 그 파일에 정의됐거나 import 되어 있어야 한다.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['public/app.js', 'public/vote.js', 'public/hostlock.js'];
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const defined = new Set();
  for (const m of code.matchAll(/\b(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) defined.add(m[1]);
  for (const m of code.matchAll(/\bimport\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) { const name = part.trim().split(/\s+as\s+/).pop(); if (name) defined.add(name); }
  for (const m of code.matchAll(/^\s{2,}([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm)) defined.add(m[1]); // 객체 안 메서드
  for (const m of code.matchAll(/[,{(]\s*([A-Za-z_$][\w$]*)\s*(?:=[^=>]|[,})])/g)) defined.add(m[1]); // 매개변수·구조 분해
  const missing = new Set();
  for (const m of code.matchAll(/(^|[^.\w$])((?:[a-z][A-Za-z0-9]*(?:Html|View|Sheet))|(?:open|bind|update)[A-Z][A-Za-z0-9]*)\s*\(/g)) if (!defined.has(m[2])) missing.add(m[2]);
  assert.deepEqual([...missing], [], `${file}: 정의되지 않은 화면 함수를 부른다`);
}
console.log('화면 조각 함수 참조 PASS');
