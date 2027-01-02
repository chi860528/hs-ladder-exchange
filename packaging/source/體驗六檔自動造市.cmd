@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0離線驗收" || exit /b 1
call "啟動V31驗收.cmd"
exit /b %errorlevel%
