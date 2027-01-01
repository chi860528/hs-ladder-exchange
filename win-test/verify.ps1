# Run with & (Join-Path $PSScriptRoot 'win-test/verify.ps1') from the existing job.
# No package installation, cloud service, browser, real data, or authorization.
# A private scope and restored process environment also permit dot-sourcing.
& {
  param([string]$Assets)
  $ErrorActionPreference = 'Stop'
  $PSNativeCommandUseErrorActionPreference = $false
  if ($env:OS -ne 'Windows_NT') { throw 'Native Windows is required for the CMD acceptance test.' }
  Add-Type -AssemblyName System.Net.Http
  $nodePath = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
  $oldEnv = @{}
  foreach ($key in @('NODE_OPTIONS','NAGI_DATA_DIR','NAGI_BACKUP_DIR','SHORT_TEST_WORKER','BALANCE_TEST_WORKER')) {
    $oldEnv[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
  }
  $tempBase = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [IO.Path]::GetTempPath() }
  $work = Join-Path $tempBase ('HS offline ' + [guid]::NewGuid().ToString('N'))
  $utf8 = [Text.UTF8Encoding]::new($false)
  $handler = [System.Net.Http.HttpClientHandler]::new()
  $handler.AllowAutoRedirect = $false
  $handler.UseProxy = $false
  $client = [System.Net.Http.HttpClient]::new($handler)
  $client.Timeout = [TimeSpan]::FromSeconds(3)

  function Read-ExchangeFixture([string]$Route, [int]$Expected = 200) {
    $response = $client.GetAsync('http://127.0.0.1:8789' + $Route).GetAwaiter().GetResult()
    try {
      if ([int]$response.StatusCode -ne $Expected) {
        throw "Unexpected HTTP $([int]$response.StatusCode) on $Route"
      }
      $text = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
      if ([string]::IsNullOrEmpty($text)) { throw "Empty response on $Route" }
      return $text
    } finally { $response.Dispose() }
  }

  try {
    New-Item -ItemType Directory -Path $work -ErrorAction Stop | Out-Null
    $hook = Join-Path $work 'offline.cjs'
    # PowerShell makes the only HTTP probes. Block even loopback fetch in the
    # application so its Windows launcher cannot open an external browser.
    $offline = @'
'use strict';
const deny = () => { throw new Error('Offline verification: external network disabled'); };
globalThis.fetch = async () => deny();
globalThis.WebSocket = class { constructor() { deny(); } };
require('node:net').Socket.prototype.connect = deny;
require('node:dgram').createSocket = deny;
require('node:child_process').spawn = deny;
require('node:module').syncBuiltinESMExports();
'@
    [IO.File]::WriteAllText($hook, $offline, $utf8)
    $env:NODE_OPTIONS = '--require "' + $hook.Replace('\','/') + '"'
    & $nodePath --version
    if ($LASTEXITCODE -ne 0) { throw 'Node.js unavailable' }

    foreach ($suffix in @('3', '4')) {
      $version = "V33.$suffix"
      $stem = "HS-Exchange-$version"
      $name = "Start-V33$suffix-Node.cmd"
      $archive = Join-Path $Assets ($stem + '.zip')
      $launcher = Join-Path $Assets $name
      $source = [IO.File]::ReadAllText($launcher)
      $digest = [regex]::Match($source, "digest\('hex'\)==='([0-9a-f]{64})'")
      $actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
      if (!$digest.Success -or $digest.Groups[1].Value -ne $actual -or !$source.Contains($stem)) {
        throw "$name does not match its ZIP"
      }
      Write-Host "PASS $version reduced archive SHA256 $actual"
      $caseDir = Join-Path $work ($version + ' ' + [char]0x6e2c + [char]0x8a66 + ' folder')
      New-Item -ItemType Directory -Path $caseDir | Out-Null
      Copy-Item -LiteralPath $archive -Destination $caseDir
      Copy-Item -LiteralPath $launcher -Destination $caseDir
      $env:NAGI_DATA_DIR = Join-Path $caseDir 'fixture-data'
      $env:NAGI_BACKUP_DIR = Join-Path $caseDir 'fixture-backups'
      New-Item -ItemType Directory -Path $env:NAGI_DATA_DIR | Out-Null
      $stdout = Join-Path $caseDir 'launcher.out'
      $stderr = Join-Path $caseDir 'launcher.err'
      $fixture = Join-Path $env:NAGI_DATA_DIR 'nagi-event-gap-v1.json'
      $bundle = Join-Path $caseDir $stem
      $sync = Join-Path $bundle 'sync-start.mjs'
      $proc = Start-Process -FilePath $env:ComSpec -WorkingDirectory $caseDir -PassThru -WindowStyle Hidden -ArgumentList '/d','/c',("call $name < NUL") -RedirectStandardOutput $stdout -RedirectStandardError $stderr
      try {
        $ready = $false
        for ($n = 0; $n -lt 80; $n++) {
          Start-Sleep -Milliseconds 500
          $proc.Refresh()
          if ($proc.HasExited) { throw "$name exited before startup ($($proc.ExitCode))" }
          if (!(Test-Path -LiteralPath $fixture -PathType Leaf)) { continue }
          try {
            $homePage = Read-ExchangeFixture '/'
            if ($homePage.Contains($version) -and $homePage.Contains('/admin/issuer')) {
              $ready = $true
              break
            }
          } catch { }
        }
        if (!$ready) { throw "$name failed to start its own local fixture" }
        foreach ($route in @('/overlay','/dashboard','/trend','/quotes','/ladder-scan','/api/ticker','/api/sync-status')) {
          $null = Read-ExchangeFixture $route
        }
        foreach ($route in @('/admin','/admin/support','/admin/issuer')) {
          $null = Read-ExchangeFixture $route 403
        }
        $scan = $null
        for ($n = 0; $n -lt 25; $n++) {
          $scan = Read-ExchangeFixture '/api/ladder-scan' | ConvertFrom-Json
          if ($null -ne $scan) { break }
          Start-Sleep -Milliseconds 200
        }
        if (!$scan.at -or $scan.scanned -ne 0 -or $scan.rows.Count -ne 0) {
          throw "$name missing offline ladder report"
        }
        foreach ($realm in @('AP','NA','EU')) {
          if ($scan.regions.$realm.valid -ne $false) { throw "$realm not explicitly offline" }
        }
        Write-Host "PASS $version native CMD, extraction, loopback HTTP, OBS, dashboard, offline ladder, unauthorized admin denied"
      } finally {
        $proc.Refresh()
        if (!$proc.HasExited) {
          & taskkill.exe /PID $proc.Id /T /F | Out-Null
          if (!$proc.WaitForExit(10000)) { throw "$name did not stop" }
        }
        $proc.Dispose()
        Start-Sleep -Milliseconds 1000
        if (Test-Path -LiteralPath $stderr) { Get-Content -LiteralPath $stderr -Tail 12 | Out-Host }
      }

      & $nodePath $sync --verify-only
      if ($LASTEXITCODE -ne 0) { throw "$version manifest failed" }
      [IO.File]::WriteAllText($fixture, '{"fixture":true}', $utf8)
      & $nodePath $sync --backup-only
      if ($LASTEXITCODE -ne 0) { throw "$version backup failed" }
      $copies = @(Get-ChildItem -LiteralPath $env:NAGI_BACKUP_DIR -Recurse -File -Filter 'nagi-event-gap-v1.json')
      if ($copies.Count -ne 1 -or (Get-FileHash -LiteralPath $copies[0].FullName).Hash -ne (Get-FileHash -LiteralPath $fixture).Hash) {
        throw "$version backup bytes differ"
      }
      Write-Host "PASS $version per-file manifest and synthetic backup"
      if ($suffix -eq '4') {
        $env:SHORT_TEST_WORKER = './index.mjs'
        $env:BALANCE_TEST_WORKER = './index.mjs'
        foreach ($file in @('test-short-round.mjs','test-balance-sheet.mjs')) {
          $tests = @(Get-ChildItem -LiteralPath $bundle -Recurse -File -Filter $file)
          if ($tests.Count -ne 1) { throw "Expected one copy of $file" }
          $testPath = $tests[0].FullName
          & $nodePath $testPath
          if ($LASTEXITCODE -ne 0) { throw "$version $file failed" }
        }
        Write-Host "PASS $version short collateral and balance-sheet fixtures"
      }
    }
    Write-Host 'PASS V33.3 and V33.4 reduced packages on Windows (offline)'
  } finally {
    $client.Dispose()
    foreach ($key in $oldEnv.Keys) { [Environment]::SetEnvironmentVariable($key, $oldEnv[$key], 'Process') }
    if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
  }
} $PSScriptRoot
