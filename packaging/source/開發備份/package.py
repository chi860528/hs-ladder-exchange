"""Pack a verified local Windows release with its development sources.

Run from a full extracted development copy after rebuild-runtime.py and tests.
This tool does not deploy, connect to Twitch or operate on account files.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import json
import re
import subprocess
import zipfile

BASE = Path(__file__).resolve().parent
RELEASE = json.loads((BASE/'release.json').read_text(encoding='utf-8'))
VERSION = 'V'+RELEASE['version']
NAME = 'HS-Exchange-' + VERSION
START = 'Start-'+VERSION.replace('.', '')+'-Node.cmd'
MANIFEST = '版本與檔案校驗.json'

def require(ok, message):
    if not ok:
        raise ValueError(message)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def inputs(pack, trade):
    require(pack.is_dir() and not pack.is_symlink(), 'Invalid release folder')
    files, seen = {}, set()
    for source in sorted(pack.rglob('*')):
        name = source.relative_to(pack).as_posix()
        require(not source.is_symlink(), 'Unexpected symlink: ' + name)
        if source.is_dir() or name == MANIFEST or (name.startswith('開發備份/') and '/dist/' in name):
            continue
        require(source.is_file() and name.casefold() not in seen, 'Path conflict: ' + name)
        seen.add(name.casefold())
        require(not re.search(r'[<>:"\\|?*\x00-\x1f]', name), 'Bad Windows path: ' + name)
        for part in name.split('/'):
            require(part and part[-1] not in '. ' and part not in
                    {'.nagi-local','node_modules','dist','.git','__pycache__','tmp','.wrangler'},
                    'Unexpected path: ' + name)
            require(not re.match(r'(?i)^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)',part),
                    'Reserved Windows name: ' + name)
        require(source.suffix.lower() in {'.md','.json','.js','.mjs','.html','.cmd','.py',
                '.css','.jsonc','.sql','.txt'}, 'Unexpected file: ' + name)
        require(not re.search(r'(?:publish-key\.txt|twitch-\d+-(?:multi|nagi2|support)\.json|\.env|\.dev\.vars)$',
                    name, re.IGNORECASE), 'Private file: ' + name)
        data = source.read_bytes()
        require(len(data) <= 8388608 and not re.search(
            rb'/workspace[/]scratch/|/mnt[/]data/|BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY', data),
            'Unexpected path or private content in ' + name)
        files[name] = data
    db_names = {f.name for f in (trade/'drizzle').glob('*.sql')}
    latest = RELEASE['schemaMigration']
    require(latest in db_names and sorted(n[:4] for n in db_names) ==
            [f'{i:04d}' for i in range(int(latest[:4])+1)], 'Missing or duplicate migration')
    for prefix in ['開發備份/正式雲端/drizzle/','離線驗收/drizzle/']:
        require({n[len(prefix):] for n in files if n.startswith(prefix) and n.endswith('.sql')} == db_names,
                'Migration list mismatch in '+prefix)
        for n in db_names:
            require(files[prefix+n] == (trade/'drizzle'/n).read_bytes(),'Migration differs: '+prefix+n)
    require(files['離線驗收/worker/index.mjs'] == (trade/'dist/server/index.js').read_bytes(),
            'Please sync the compiled offline trading Worker')
    for n in ('test-capital.mjs','issuance.mjs','orderbook.mjs','market-maker.mjs'):
        require(files['開發備份/正式雲端/worker/'+n] == (trade/'worker'/n).read_bytes(),
                'Please sync trading source: '+n)
    for name in ('正式串接/scripts/launch.mjs','正式串接/stream/twitch-server.mjs'):
        require(b'releaseVersion' in files[name] and '六檔自動造市版'.encode() in files[name],'Readiness title differs: '+name)
    require(VERSION.encode() in files['先讀我.txt'],'Update package notes')
    guide = files['先讀我.txt'].decode('utf-8-sig')
    require(set(re.findall(r'Start-V[0-9]+-Node[.]cmd',guide)) == {START},'Mismatched launcher in package notes')
    require(set(re.findall(r'HS-Exchange-V[0-9.]+[.]zip',guide)) == {NAME+'.zip'},'Mismatched archive in package notes')
    for project in ('正式串接', '開發備份/全球行情', '開發備份/正式雲端'):
        require(json.loads(files[project+'/package.json'])['version']==RELEASE['version'],'Package version mismatch: '+project)
    for path in ('同步並啟動.cmd','一鍵回歸檢查.cmd'):
        require(VERSION.encode() in files[path], 'Launcher title mismatch: '+path)
    require(files['開發備份/全球行情/worker/ticker.html'] == files['正式串接/stream/ticker.html'],'Desktop and cloud OBS templates differ')
    require((VERSION+' 六檔自動造市版').encode() in files['先讀我.txt'],'Update title in first-run guide')
    require(b'capitalVersion' in files['正式串接/stream/issuer-admin.mjs'],'Outdated issuer panel')
    require(b'test-capital.mjs' in files['回歸檢查/run.mjs'],'Missing capital regression')
    return files

def launcher(zip_bytes, count):
    # Use a single quoted argument to Node so the launcher does not depend on
    # PowerShell, the system locale, or a separately installed ZIP utility.
    code = r"""
    'use strict';
    const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), zlib=require('node:zlib');
    const dest='@FOLDER@', zip=dest+'.zip';
    let temp;
    function check(ok,message){ if(!ok)throw new Error(message); }
    try{
      check(+process.versions.node.split('.')[0]>=24,'Please install Node.js 24.');
      const stat=fs.lstatSync(zip);
      check(stat.isFile()&&stat.size===@BYTES@,'Incorrect or incomplete ZIP.');
      const archive=fs.readFileSync(zip);
      check(crypto.createHash('sha256').update(archive).digest('hex')==='@HASH@','ZIP checksum mismatch. Use the original @VERSION@ ZIP.');
      const previous=fs.lstatSync(dest,{throwIfNoEntry:false});
      if(previous)check(previous.isDirectory(),'Invalid existing folder.');
      else temp=fs.mkdtempSync(dest+'.extract-');
      const root=temp||dest;
      let count=0,p=0;
      while(archive.readUInt32LE(p)===0x04034b50){
        const u16=i=>archive.readUInt16LE(p+i),u32=i=>archive.readUInt32LE(p+i);
        const start=p+30+u16(26)+u16(28),end=start+u32(18);
        check((u16(6)===0||u16(6)===2048)&&u16(8)===8&&end<=archive.length,'Unexpected ZIP format.');
        const name=archive.toString('utf8',p+30,p+30+u16(26)),parts=name.split('/');
        check(parts.every(s=>s&&s!=='.'&&s!=='..'&&!s.includes('\\')&&!s.includes(':')),'Invalid entry.');
        const data=zlib.inflateRawSync(archive.subarray(start,end),{maxOutputLength:8388608});
        check(data.length===u32(22),'Incomplete entry.');
        let folder=root;
        for(const part of parts.slice(0,-1)){
          folder=path.join(folder,part);
          if(temp&&!fs.existsSync(folder))fs.mkdirSync(folder);
          check(fs.lstatSync(folder).isDirectory(),'Invalid existing directory.');
        }
        const target=path.join(root,...parts);
        if(temp)fs.writeFileSync(target,data,{flag:'wx'});
        check(fs.lstatSync(target).isFile()&&fs.readFileSync(target).equals(data),'Existing files differ. Use a new folder.');
        p=end;
        count++;
      }
      check(count===@COUNT@&&archive.readUInt32LE(p)===0x02014b50,'Incomplete ZIP.');
      if(temp){fs.renameSync(temp,dest);temp=undefined;}
      console.log('@VERSION@ ZIP verified. All @COUNT@ entries match.');
    }catch(e){console.error('Setup stopped: '+e.message);process.exitCode=1;}
    finally{if(temp)fs.rmSync(temp,{force:true,recursive:true});}
    """
    code = ' '.join(line.strip() for line in code.splitlines() if line.strip())
    code = (code.replace('@FOLDER@',NAME).replace('@VERSION@',VERSION).replace('@BYTES@',str(len(zip_bytes)))
                .replace('@HASH@',digest(zip_bytes)).replace('@COUNT@',str(count)))
    require('"' not in code and '%' not in code and len(code)<7000, 'Unsafe command-line argument')
    cmd = r'''@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if not exist "@NAME@.zip" goto missing
set "runner=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "runner=%ProgramFiles%\nodejs\node.exe"
echo Checking original @NAME@.zip with Node.js ...
"%runner%" --input-type=commonjs -e "@CODE@"
if errorlevel 1 goto fail
if not errorlevel 0 goto fail
if not exist "@NAME@\sync-start.mjs" goto fail
"%runner%" "@NAME@\sync-start.mjs"
set "result=%errorlevel%"
popd
pause
exit /b %result%
:missing
echo Place @NAME@.zip beside this CMD and keep its original name.
:fail
echo Stopped. Use Node.js 24 and a new folder. Existing program files were not replaced.
popd
pause
exit /b 1
'''.replace('@NAME@',NAME).replace('@CODE@',code)
    return cmd.replace('\n','\r\n').encode('ascii'), code

def build(pack,trade,out):
    files = inputs(pack,trade)
    manifest = {'version':VERSION,'basedOn':RELEASE['baseCommit'],
                'sha256':{name:digest(data) for name,data in files.items()}}
    files[MANIFEST]=(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n').encode('utf-8')
    with TemporaryDirectory(prefix=VERSION+' 驗證 ') as tmp:
        root = Path(tmp)
        archive = root/(NAME+'.zip')
        # Fixed metadata makes a second build from the same files byte-identical.
        with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as bundle:
            for name,data in files.items():
                info=zipfile.ZipInfo(name,date_time=(2027,1,1,0,0,0))
                info.create_system=0
                info.external_attr=0x20
                bundle.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        with zipfile.ZipFile(archive) as check:
            require(check.testzip() is None and check.namelist()==list(files),'ZIP layout error')
        payload=archive.read_bytes()
        cmd,code=launcher(payload,len(files))
        run=['node','--input-type=commonjs','-e',code]
        # Exercise first run, re-opening and a modified installation with the exact
        # JavaScript embedded in the CMD. Never access the desktop ledger.
        for _ in range(2):
            subprocess.run(run,cwd=root,check=True,capture_output=True)
        extracted=root/NAME
        for n,data in files.items():
            require((extracted/n).read_bytes()==data,'Node extraction differs: '+n)
        subprocess.run(['node','sync-start.mjs','--verify-only'],cwd=extracted,check=True)
        sentinel=extracted/'sync-start.mjs'
        sentinel.write_bytes(b'// test modification')
        r=subprocess.run(run,cwd=root,capture_output=True)
        require(r.returncode!=0 and sentinel.read_bytes()==b'// test modification','Modified file overwritten')
        damaged=bytearray(payload)
        damaged[len(damaged)//2]^=1
        archive.write_bytes(damaged)
        r=subprocess.run(run,cwd=root,capture_output=True)
        require(r.returncode!=0 and b'checksum mismatch' in r.stderr,'Bad archive was not refused')
    (pack/MANIFEST).write_bytes(files[MANIFEST])
    out.mkdir(parents=True,exist_ok=True)
    (out/(NAME+'.zip')).write_bytes(payload)
    (out/START).write_bytes(cmd)
    print(NAME+'.zip',len(files),'entries',len(payload),'bytes',digest(payload))
    print(START,len(cmd),'bytes',digest(cmd))

if __name__=='__main__':
    subprocess.run(['node','render.mjs','--check'],cwd=BASE,check=True)
    build(BASE.parent,BASE/'正式雲端',BASE.parent.parent/'output')
