# 행사 참여형 실시간 웹게임

> 운영 중인 서비스 https://game.orfa.shop의 공개용 소스 스냅샷입니다. 배포 설정과 운영 데이터는 제외했습니다.
> 설치 없이 브라우저로 열어 보는 축약 체험판은 [`demo` 브랜치](https://github.com/Dj-Lee2/live-event-games/tree/demo)에 있습니다.

Node.js 서버(`server.js`)와 브라우저 화면(`public/`)으로 구성된 행사용 멀티플레이어 게임입니다. QR 입장, 방장 화면, 참가자 화면, 투표와 채팅, 눈치게임·돌 굴리기·구슬 레이스·무궁화 꽃·지렁이 게임을 제공합니다.

- 실행: `npm ci` 후 `npm start` (기본 포트 8787, 다른 포트는 `PORT` 환경변수로 지정)
- 설정 예시: `config.example.json` (`hostPassword` 값은 비어 있음). 실제 `config.json`은 공개하지 않습니다.
- 화면 이름과 행사 문구: `public/brand.js`
- 2D 모션 연출 소스와 빌드 안내: `motion/README.md`
- 기능 검증: 빈 포트에서 `PORT=<빈 포트> bash tests/run-features.sh`

## 저작권

별도의 오픈소스 라이선스를 부여하지 않았습니다(모든 권리 보유). 코드는 열람 목적으로 공개하며, 복제·수정·재배포가 필요하면 이슈로 문의해 주세요. 포함된 외부 구성요소(글꼴·라이브러리)는 각자의 라이선스를 따릅니다.
