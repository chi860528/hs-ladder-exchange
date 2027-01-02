@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24.
  pause
  exit /b 1
)
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 24 with node:sqlite.
  pause
  exit /b 1
)
node server.mjs --open
set "result=%errorlevel%"
pause
exit /b %result%
