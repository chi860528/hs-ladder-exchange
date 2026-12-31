@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22.13+ or 24 LTS first.
 pause
 exit /b 1
)
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
 echo This test requires Node.js 22.13+ or 24 LTS with node:sqlite.
 pause
 exit /b 1
)
start "" "http://127.0.0.1:8790/"
node server.mjs
pause
