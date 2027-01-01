@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo 請先安裝 Node.js 24，再執行本檔。
  echo https://nodejs.org/en/download
  goto fail
)
if not exist "HS-Exchange-V33.1.zip" (
  echo 請把 HS-Exchange-V33.1.zip 和 Start-V331.cmd 放在同一個資料夾，保留原檔名。
  echo 若已手動解壓，請直接執行解壓目錄中的「同步並啟動.cmd」。
  goto fail
)
echo 正在確認 ZIP 版本與檔案完整性…
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $z=(Get-Item -LiteralPath '.\HS-Exchange-V33.1.zip').FullName; if((Get-FileHash -LiteralPath $z -Algorithm SHA256).Hash -ne '375b748a6e57d94e7caeb160337f524eb9a8664b7c29ca84b9385009b3c1bc8e'){throw 'Unexpected archive. Download the original V33.1 ZIP again.'}; $dest=Join-Path (Get-Location) 'HS-Exchange-V33.1'; if(Test-Path -LiteralPath $dest){if(!(Test-Path -LiteralPath (Join-Path $dest 'sync-start.mjs') -PathType Leaf)){throw 'Folder already exists. Move the ZIP and CMD to a new folder.'}}else{Expand-Archive -LiteralPath $z -DestinationPath $dest}; if((Get-FileHash -LiteralPath (Join-Path $dest 'sync-start.mjs') -Algorithm SHA256).Hash -ne 'fe6ee27e52dc5de187e7201375e8120c1f6c9493556e42ef126fe9728a26c5eb'){throw 'Launcher mismatch'}; if((Get-FileHash -LiteralPath (Join-Path $dest '版本與檔案校驗.json') -Algorithm SHA256).Hash -ne '07ca4f58b703fa98416707c6ef03212a4e8496e6040cbef131c54da35388a003'){throw 'Manifest mismatch'}"
if errorlevel 1 goto fail
node.exe "HS-Exchange-V33.1\sync-start.mjs"
set "code=%errorlevel%"
popd
pause
exit /b %code%
:fail
echo 未啟動。也可手動解壓 ZIP 到新資料夾，再雙擊「同步並啟動.cmd」。
popd
pause
exit /b 1
