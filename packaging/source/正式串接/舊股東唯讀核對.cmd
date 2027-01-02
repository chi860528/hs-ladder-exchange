@echo off
chcp 65001
if /i "%~1"=="--verify-only" (
  node --version
  exit /b
)
cd /d "%~dp0"
node stream/legacy-reconcile.mjs %*
echo.
pause
