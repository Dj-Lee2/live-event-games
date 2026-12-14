@echo off
title 눈치게임 서버
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto NONODE
node start.mjs
echo.
echo 서버가 멈췄어요. 위의 메시지를 확인해 주세요.
pause
exit /b

:NONODE
echo [!] Node.js 가 설치되어 있지 않아요.
echo     https://nodejs.org 에서 LTS 버전을 설치한 뒤 이 파일을 다시 실행해 주세요.
pause
exit /b 1
