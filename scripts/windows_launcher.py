"""Generate a Windows launcher compatibility revision without changing the ZIP.

The archive digest is embedded at generation time, and the original and
existing installation bytes are compared before invoking the Node entrypoint.
The inner runtime and finance files are untouched.
"""
from pathlib import Path
import argparse, hashlib, re, subprocess, tempfile, zipfile, os, shutil


def verify_command_source(data: bytes, name: str):
    # Device aliases can trigger the user's security policy even if merely
    # used to silence a command.
    if re.search(rb'(?i)\bNUL\b', data):
        raise ValueError("Forbidden Windows NUL reference: " + name)
    normalized=data.replace(b'\r\n',b'')
    if b'\r' in normalized or b'\n' in normalized or data.startswith(b'\xef\xbb\xbf'):
        raise ValueError("Windows command scripts require CRLF and no BOM: " + name)


def make(zip_path: Path, output: Path):
    version = re.fullmatch(r'HS-Exchange-(V\d+\.\d+\.\d+)\.zip', zip_path.name)
    if not version:
        raise ValueError("Unexpected ZIP name")
    version = version.group(1)
    folder = zip_path.stem
    payload = zip_path.read_bytes()
    digest = hashlib.sha256(payload).hexdigest()
    with zipfile.ZipFile(zip_path) as z:
        assert z.testzip() is None
        count = len(z.infolist())
        assert 'sync-start.mjs' in z.namelist() and '版本與檔案校驗.json' in z.namelist()
        for entry in z.infolist():
            if entry.filename.lower().endswith(('.cmd', '.bat')):
                verify_command_source(z.read(entry), entry.filename)
    # Use standard Windows PowerShell only, not a nested cmd/start command,
    # no NUL redirection, no execution-policy changes, no network.
    ps = "; ".join([
        "$ErrorActionPreference='Stop'",
        "$zip=Join-Path (Get-Location) $env:HS_ZIP",
        "$dest=Join-Path (Get-Location) $env:HS_DEST",
        "$tmp=$null",
        "function Hash($stream){ $sha=[Security.Cryptography.SHA256]::Create(); try { [BitConverter]::ToString($sha.ComputeHash($stream)) } finally { $sha.Dispose(); $stream.Dispose() } }",
        "function SafeItem($p){ $item=Get-Item -LiteralPath $p -Force; if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse point refused'}; $item }",
        "try { if((Get-Item -LiteralPath $zip).Length -ne [long]$env:HS_SIZE -or (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $env:HS_SHA){ throw 'ZIP checksum mismatch. Download the original ZIP.' }; Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead($zip); try { if($z.Entries.Count -ne [int]$env:HS_COUNT){throw 'ZIP entry count mismatch'}; if(Test-Path -LiteralPath $dest){ $root=(SafeItem $dest).FullName; if(-not (Get-Item -LiteralPath $root).PSIsContainer){throw 'Existing destination is not a directory'} } else { $tmp=$dest+'.extract-'+[Guid]::NewGuid().ToString('N'); [IO.Compression.ZipFile]::ExtractToDirectory($zip,$tmp); $root=$tmp }; foreach($e in $z.Entries){ $parts=$e.FullName.Split('/'); $file=$root; foreach($part in $parts){ if(!$part -or $part -eq '.' -or $part -eq '..' -or $part.Contains(':') -or $part.Contains([char]92)){throw 'Invalid archive entry'}; $file=Join-Path $file $part; $item=SafeItem $file }; if($item.PSIsContainer -or $item.Length -ne $e.Length -or (Hash ($e.Open())) -ne (Hash ([IO.File]::OpenRead($file)))){throw ('Existing file differs: '+$e.FullName)} }; if($tmp){[IO.Directory]::Move($tmp,$dest);$tmp=$null}; Write-Host 'Verified ZIP and extracted files.' } finally {$z.Dispose()} } catch {Write-Host ('Setup stopped: '+$_.Exception.Message);exit 1} finally {if($tmp -and (Test-Path -LiteralPath $tmp)){Remove-Item -LiteralPath $tmp -Recurse -Force}}",
        "exit 0",
    ])
    # CMD's outer quoting is simple: internal PowerShell uses single quoted
    # literals, no percent variables, double quotes or shell redirection.
    assert '"' not in ps and '%' not in ps and '\n' not in ps
    script = rf'''@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "mode="
if "%~1"=="" goto args_ok
if not "%~1"=="--verify-only" goto fail
if not "%~2"=="" goto fail
set "mode=--verify-only"
:args_ok
set "HS_ZIP={zip_path.name}"
set "HS_DEST={folder}"
set "HS_SIZE={len(payload)}"
set "HS_SHA={digest}"
set "HS_COUNT={count}"
if not exist "%HS_ZIP%" goto missing
set "runner=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "runner=%ProgramFiles%\nodejs\node.exe"
echo Checking the original ZIP and extracted files...
powershell.exe -NoLogo -NoProfile -NonInteractive -Command "{ps}"
if errorlevel 1 goto fail
if not exist "%HS_DEST%\sync-start.mjs" goto fail
"%runner%" "%HS_DEST%\sync-start.mjs" %mode%
set "result=%errorlevel%"
popd
if not defined mode pause
exit /b %result%
:missing
echo Put the original {zip_path.name} beside this CMD file.
:fail
echo Stopped. Existing program files have not been overwritten.
popd
if not defined mode pause
exit /b 1
'''
    assert max(map(len, script.splitlines()))<7500
    data=script.replace('\n','\r\n').encode('ascii')
    verify_command_source(data, output.name)
    output.write_bytes(data)
    return output


def verify_windows(zip_path: Path, cmd_path: Path):
    """Real cmd.exe tests on a Windows runner, never start a real account."""
    if os.name != 'nt':
        raise RuntimeError('Windows launcher execution requires actual Windows')
    with tempfile.TemporaryDirectory(prefix='hs launcher 中文 ') as folder:
        root=Path(folder)
        archive=root/zip_path.name
        cmd=root/cmd_path.name
        shutil.copyfile(zip_path,archive)
        shutil.copyfile(cmd_path,cmd)
        def run(expected):
            p=subprocess.run(['cmd.exe','/d','/c',cmd.name,'--verify-only'],cwd=root,
                             stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=120)
            print(p.stdout.decode('utf-8',errors='backslashreplace').encode('ascii','backslashreplace').decode('ascii'))
            assert (p.returncode==0)==expected,(p.returncode,expected)
        run(True)
        dest=root/zip_path.stem
        assert (dest/'sync-start.mjs').is_file()
        run(True)
        # Exercise every shipped Windows shortcut, not just the outer
        # archive launcher. --verify-only never starts the stream/ledger.
        scripts=sorted(dest.rglob('*.cmd'))+sorted(dest.rglob('*.bat'))
        assert scripts, 'Missing inner shortcuts'
        for shortcut in scripts:
            verify_command_source(shortcut.read_bytes(), str(shortcut.relative_to(dest)))
            child=subprocess.run(['cmd.exe','/d','/c',shortcut.name,'--verify-only'],
                                 cwd=shortcut.parent, stdout=subprocess.PIPE,
                                 stderr=subprocess.STDOUT, timeout=60)
            assert child.returncode==0,(str(shortcut.relative_to(dest)),child.returncode,child.stdout)
            print(('PASS Windows inner shortcut: '+str(shortcut.relative_to(dest))).encode('ascii','backslashreplace').decode('ascii'))
        print(f'PASS {len(scripts)} inner Windows shortcuts')
        f=dest/'sync-start.mjs';baseline=f.read_bytes();f.write_bytes(b'// synthetic tamper')
        run(False);assert f.read_bytes()==b'// synthetic tamper'
        f.write_bytes(baseline)
        data=bytearray(archive.read_bytes());data[len(data)//2]^=1;archive.write_bytes(data)
        run(False);assert f.read_bytes()==baseline
        assert not list(root.glob('*.extract-*'))
        print('PASS actual cmd.exe: first extraction, repeat, tamper and archive digest refusal')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('zip',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--verify-windows',action='store_true')
    args=parser.parse_args()
    make(args.zip,args.output)
    print('ZIP SHA256',hashlib.sha256(args.zip.read_bytes()).hexdigest())
    print('CMD SHA256',hashlib.sha256(args.output.read_bytes()).hexdigest())
    if args.verify_windows:verify_windows(args.zip,args.output)

if __name__=='__main__':
    main()
