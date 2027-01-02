@echo off
chcp 65001
if /i "%~1"=="--verify-only" (
  node --version
  exit /b
)
setlocal
cd /d "%~dp0"
where node
if errorlevel 1 (
  echo Please install Node.js 24.
  pause
  exit /b 1
)
node -e "require('node:sqlite')"
if errorlevel 1 (
  echo Please install Node.js 24 with node:sqlite.
  pause
  exit /b 1
)
node server.mjs --open
set "result=%errorlevel%"
pause
exit /b %result%
