@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if not exist "HS-Exchange-V33.4.zip" goto missing
set "runner=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "runner=%ProgramFiles%\nodejs\node.exe"
echo Checking original HS-Exchange-V33.4.zip with Node.js ...
"%runner%" --input-type=commonjs -e "'use strict'; const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), zlib=require('node:zlib'); const dest='HS-Exchange-V33.4', zip=dest+'.zip'; let temp; function check(ok,message){ if(!ok)throw new Error(message); } try{ check(+process.versions.node.split('.')[0]>=22,'Please install Node.js 24.'); const stat=fs.lstatSync(zip); check(stat.isFile()&&stat.size===514197,'Incorrect or incomplete ZIP.'); const archive=fs.readFileSync(zip); check(crypto.createHash('sha256').update(archive).digest('hex')==='d4ebfd56d471324d8a2764ae581c6d27fb358a365a7d2dd7d0eb8e43595b04c5','ZIP checksum mismatch. Use the original V33.4 ZIP.'); const previous=fs.lstatSync(dest,{throwIfNoEntry:false}); if(previous)check(previous.isDirectory(),'Invalid existing folder.'); else temp=fs.mkdtempSync(dest+'.extract-'); const root=temp||dest; let count=0,p=0; while(archive.readUInt32LE(p)===0x04034b50){ const u16=i=>archive.readUInt16LE(p+i),u32=i=>archive.readUInt32LE(p+i); const start=p+30+u16(26)+u16(28),end=start+u32(18); check((u16(6)===0||u16(6)===2048)&&u16(8)===8&&end<=archive.length,'Unexpected ZIP format.'); const name=archive.toString('utf8',p+30,p+30+u16(26)),parts=name.split('/'); check(parts.every(s=>s&&s!=='.'&&s!=='..'&&!s.includes('\\')&&!s.includes(':')),'Invalid entry.'); const data=zlib.inflateRawSync(archive.subarray(start,end),{maxOutputLength:8388608}); check(data.length===u32(22),'Incomplete entry.'); let folder=root; for(const part of parts.slice(0,-1)){ folder=path.join(folder,part); if(temp&&!fs.existsSync(folder))fs.mkdirSync(folder); check(fs.lstatSync(folder).isDirectory(),'Invalid existing directory.'); } const target=path.join(root,...parts); if(temp)fs.writeFileSync(target,data,{flag:'wx'}); check(fs.lstatSync(target).isFile()&&fs.readFileSync(target).equals(data),'Existing files differ. Use a new folder.'); p=end; count++; } check(count===89&&archive.readUInt32LE(p)===0x02014b50,'Incomplete ZIP.'); if(temp){fs.renameSync(temp,dest);temp=undefined;} console.log('V33.4 ZIP verified. All 89 entries match.'); }catch(e){console.error('Setup stopped: '+e.message);process.exitCode=1;} finally{if(temp)fs.rmSync(temp,{force:true,recursive:true});}"
if errorlevel 1 goto fail
if not errorlevel 0 goto fail
if not exist "HS-Exchange-V33.4\sync-start.mjs" goto fail
"%runner%" "HS-Exchange-V33.4\sync-start.mjs"
set "result=%errorlevel%"
popd
pause
exit /b %result%
:missing
echo Place HS-Exchange-V33.4.zip beside this CMD and keep its original name.
:fail
echo Stopped. Use Node.js 24 and a new folder. Existing program files were not replaced.
popd
pause
exit /b 1
