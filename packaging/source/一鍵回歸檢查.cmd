@echo off
setlocal DisableDelayedExpansion
chcp 65001
if /i "%~1"=="--verify-only" (
  node --version
  exit /b
)
title 爐石全球交易所 V34.2.1 離線回歸檢查
pushd "%~dp0" || exit /b 1
set "runner=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "runner=%ProgramFiles%\nodejs\node.exe"
"%runner%" --version
if errorlevel 1 (
  echo 找不到 Node.js。請先安裝 Node.js 24，再重新開啟。
  echo https://nodejs.org/en/download
  popd
  pause
  exit /b 1
)
"%runner%" "回歸檢查\run.mjs"
set "result=%errorlevel%"
popd
if "%~1"=="" pause
exit /b %result%
