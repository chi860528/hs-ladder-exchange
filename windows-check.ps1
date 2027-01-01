$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$root = $PSScriptRoot
$archive = Join-Path $root 'HS-Exchange-V33.1.zip'
$expected = '375b748a6e57d94e7caeb160337f524eb9a8664b7c29ca84b9385009b3c1bc8e'
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $archive).Hash -ne $expected) { throw 'Archive hash mismatch' }
node --version
if ($LASTEXITCODE -ne 0) { throw 'Node unavailable' }
$testRoot = Join-Path $env:RUNNER_TEMP 'HS V331 native Windows'
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
# Block external HTTP requests; no OAuth, cloud writes, real data or credentials.
$hook = Join-Path $env:RUNNER_TEMP 'hs-v331-local-only.cjs'
@'
const realFetch = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (!['localhost','127.0.0.1','[::1]'].includes(u.hostname)) return Promise.reject(new Error('Offline fixture'));
  return realFetch(input, options);
};
'@ | Set-Content -LiteralPath $hook -Encoding utf8NoBOM
$env:NODE_OPTIONS = '--require "' + $hook.Replace('\','/') + '"'
foreach ($name in @('Start-V331-Node.cmd')) {
  $dir = Join-Path $testRoot ($name.Replace('.cmd','')+' 測試資料夾')
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  Copy-Item -LiteralPath $archive -Destination $dir
  Copy-Item -LiteralPath (Join-Path $root $name) -Destination $dir
  $env:NAGI_DATA_DIR = Join-Path $dir 'fixture-data'
  $env:NAGI_BACKUP_DIR = Join-Path $dir 'fixture-backups'
  New-Item -ItemType Directory -Path $env:NAGI_DATA_DIR -Force | Out-Null
  $out = Join-Path $dir 'launcher.stdout.txt'
  $err = Join-Path $dir 'launcher.stderr.txt'
  $proc = Start-Process -FilePath $env:ComSpec -ArgumentList '/d','/c',("call "+$name+" < NUL") -WorkingDirectory $dir -RedirectStandardOutput $out -RedirectStandardError $err -PassThru -WindowStyle Hidden
  try {
    $ok = $false
    for($i=0;$i -lt 45;$i++) {
      Start-Sleep -Seconds 1
      $proc.Refresh()
      if ($proc.HasExited) { throw "$name exited early: $($proc.ExitCode)" }
      try {
        $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8789/' -TimeoutSec 2
        if($r.StatusCode -eq 200 -and $r.Content -match 'V33.1') { $ok=$true; break }
      } catch { }
    }
    if(!$ok) { throw "$name failed localhost startup" }
    foreach($route in @('/overlay','/dashboard')) {
      $r=Invoke-WebRequest -UseBasicParsing -Uri ("http://127.0.0.1:8789"+$route) -TimeoutSec 5
      if($r.StatusCode -ne 200) { throw "Unexpected status on $route" }
    }
    Write-Host "PASS $name native CMD, ZIP extraction, localhost, overlay, dashboard"
  } finally {
    if (!$proc.HasExited) { & taskkill.exe /PID $proc.Id /T /F | Out-Host }
    Start-Sleep -Seconds 2
    Get-Content -LiteralPath $out -ErrorAction SilentlyContinue | Out-Host
    Get-Content -LiteralPath $err -ErrorAction SilentlyContinue | Out-Host
  }
  $bundle=Join-Path $dir 'HS-Exchange-V33.1'
  $launcher=Join-Path $bundle 'sync-start.mjs'
  & node $launcher --verify-only
  if($LASTEXITCODE -ne 0) {throw 'manifest failed'}
  # Test backup exact bytes independently; never use an actual Windows user ledger.
  $fixture=Join-Path $env:NAGI_DATA_DIR 'nagi-event-gap-v1.json'
  '{"fixture":true}' | Set-Content -LiteralPath $fixture -Encoding utf8NoBOM
  & node $launcher --backup-only
  if($LASTEXITCODE -ne 0) {throw 'backup workflow failed'}
  $copied=Get-ChildItem -LiteralPath $env:NAGI_BACKUP_DIR -Recurse -File -Filter 'nagi-event-gap-v1.json' | Select-Object -First 1
  if(!$copied -or ((Get-FileHash -LiteralPath $copied.FullName).Hash -ne (Get-FileHash -LiteralPath $fixture).Hash)) {throw 'backup bytes mismatch'}
  Write-Host "PASS $name backup parity, manifest"
}
# Full original bundled test suite in Windows, with synthetic accounts.
$bundle=Join-Path (Join-Path $testRoot 'Start-V331-Node 測試資料夾') 'HS-Exchange-V33.1'
Remove-Item Env:NODE_OPTIONS -ErrorAction SilentlyContinue
& node (Join-Path $bundle '回歸檢查/run.mjs')
if($LASTEXITCODE -ne 0) {throw 'bundled regression failed'}
Push-Location (Join-Path $bundle '開發備份/全球行情')
try { & npm test; if($LASTEXITCODE -ne 0){throw 'global regression failed'} } finally { Pop-Location }
Write-Host 'PASS native Windows full QA'

& (Join-Path $PSScriptRoot 'win-test/verify.ps1')
