@echo off
chcp 65001
if /i "%~1"=="--verify-only" (
  node --version
  exit /b
)
cd /d "%~dp0"
where node
if errorlevel 1 (
  echo Node.js 22+ is required. Install from https://nodejs.org/en/download
  pause
  exit /b 1
)
node -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)"
if errorlevel 1 (
  echo Please update Node.js to version 22 or newer.
  pause
  exit /b 1
)
start "" http://localhost:8789/
node stream/twitch-server.mjs
pause
