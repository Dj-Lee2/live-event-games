import assert from 'node:assert/strict';

const base = (process.env.HTTP_BASE || 'http://127.0.0.1:18900').replace(/^ws/, 'http');
for (const [path, status] of [['/', 200], ['/6787', 200], ['/host/6787', 200], ['/style.css', 200], ['/api/features', 200], ['/nothing-here', 404], ['/robots.txt', 200]]) {
  const response = await fetch(`${base}${path}`);
  assert.equal(response.status, status, path);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow', path);
  if (path === '/') {
    const html = await response.text();
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    assert.match(html, /<title>친환경농업 논문 경진대회<\/title>/);
  }
  if (path === '/robots.txt') {
    assert.match(response.headers.get('content-type'), /^text\/plain/);
    assert.equal(await response.text(), 'User-agent: *\nDisallow: /\n');
  }
}
// 정적 파일 표식: 같은 것을 다시 달라고 하면 내용 없이 304 · 화면 코드는 매번 확인 · 글꼴·라이브러리는 하루 동안 그대로
for (const [path, cache] of [['/app.js', 'no-cache'], ['/style.css', 'no-cache'], ['/fonts/Pretendard-Bold.woff2', 'public, max-age=86400'], ['/vendor/three.min.js', 'public, max-age=86400']]) {
  const first = await fetch(`${base}${path}`);
  const etag = first.headers.get('etag');
  assert.equal(first.status, 200, path); assert.match(etag, /^W\/"[a-z0-9]+-[a-z0-9]+"$/, path); assert.equal(first.headers.get('cache-control'), cache, path);
  const size = (await first.arrayBuffer()).byteLength;
  assert.ok(size > 1000, path);
  for (const sent of [etag, etag.replace(/"$/, '-gzip"'), `"zzz", ${etag}`]) {
    const again = await fetch(`${base}${path}`, { headers: { 'If-None-Match': sent } });
    assert.equal(again.status, 304, `${path} ${sent}`); assert.equal((await again.arrayBuffer()).byteLength, 0); assert.equal(again.headers.get('x-robots-tag'), 'noindex, nofollow');
  }
  assert.equal((await fetch(`${base}${path}`, { headers: { 'If-None-Match': 'W/"old-one"' } })).status, 200, '다른 표식이면 새로 준다');
}
console.log('HTTP: noindex headers/meta/robots, etag 304 PASS');
