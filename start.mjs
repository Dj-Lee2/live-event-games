// 행사용 실행기 — '서버_켜기.bat'을 더블클릭하면 이 파일이 돈다.
//   1) 필요한 부품(ws)이 없으면 한 번만 설치(인터넷 필요) — 이미 있으면 건너뛰어 행사장에 인터넷이 없어도 켜진다
//   2) 안내를 보여 주고, 2초 뒤 방장 화면을 브라우저로 연다(NO_BROWSER=1 이면 열지 않는다)
//   3) 게임 서버(server.js)를 켠다 — 이 창을 닫으면 서버도 꺼진다
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
process.chdir(dir);
const PORT = Number(process.env.PORT) || 8787;
process.env.PORT = String(PORT);

if (!fs.existsSync(path.join(dir, 'node_modules', 'ws', 'package.json'))) {
  console.log('처음 실행이라 필요한 부품을 설치하는 중이에요. 인터넷이 필요하고 1분쯤 걸려요...');
  const r = spawnSync('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], { stdio: 'inherit', shell: true });
  if (r.status !== 0) {
    console.error('\n[!] 부품 설치에 실패했어요. 인터넷 연결을 확인하고 다시 실행해 주세요.');
    process.exit(1);
  }
}

console.log('');
console.log(' ★ 이 검은 창을 닫으면 게임 서버가 꺼져요. 행사가 끝날 때까지 열어 두세요.');
console.log(' ★ Windows 방화벽 창이 뜨면 꼭 [허용]을 눌러 주세요. 그래야 폰이 들어와요.');
console.log('');

if (!process.env.NO_BROWSER) {
  setTimeout(() => {
    const url = `http://localhost:${PORT}/host/6787`;
    try {
      // Windows 는 start, 맥은 open, 리눅스는 xdg-open
      if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
      else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    } catch {}
  }, 2000);
}

await import('./server.js');
