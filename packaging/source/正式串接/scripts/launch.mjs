import {releaseVersion} from '../stream/version.mjs'
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {dataDir} from '../stream/data-dir.mjs';
import {reserve} from '../stream/loopback.mjs';

// Shared by the primary launcher and the legacy desktop shortcut.
// Always snapshot under the same exclusive port reservation used for recovery.
const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=m=>{throw new Error(m)};
const journal='nagi-market-transaction-v1.json';
const fixed=new Set([journal,'nagi-inverse-quotes-v1.json','nagi-regional-quotes-v1.json',
  'nagi-event-gap-v1.json','nagi-credit-grant-audit-v1.json','nagi-legacy-migration-v1.json',
  'nagi-legacy-migration-intent-v2.json']);
function ledgerNames(dir){
  let names;
  try{names=readdirSync(dir)}
  catch(e){if(e.code==='ENOENT')return [];throw e}
  return names.filter(n=>fixed.has(n)||/^twitch-\d+-(?:multi|nagi2|support)\.json$/.test(n)).sort();
}
function backup(dir){
  const names=ledgerNames(dir),pendingRecovery=names.includes(journal);
  console.log('本機資料位置　'+dir);
  if(!names.length){
    console.log('此位置沒有可備份的名冊或行情。若是舊用戶，請先確認 Windows 帳戶與資料位置，再登入 Twitch。');
    return;
  }
  console.log(names.some(n=>n.endsWith('-multi.json'))?'已偵測到既有名冊。':'找到部分紀錄，將只備份現有檔案。');
  if(pendingRecovery)console.warn('偵測到交易日誌。這是復原前的完整快照，必須連同日誌一起還原，啟動後才會執行復原。');
  const base=resolve(process.env.NAGI_BACKUP_DIR||join(homedir(),'NAGI-Backups'));
  mkdirSync(base,{recursive:true,mode:0o700});
  const id=randomUUID(),temp=join(base,'.partial-'+id),now=new Date().toISOString();
  const target=join(base,releaseVersion+'-'+now.replace(/[:.]/g,'-')+'-'+id.slice(0,8));
  const read=name=>{
    const f=join(dir,name);
    const info=lstatSync(f);
    if(!info.isFile()||info.nlink!==1)fail('資料檔非一般檔案，請核對本機資料位置。');
    return readFileSync(f);
  };
  mkdirSync(temp,{mode:0o700});
  try{
    const files=names.map(name=>{
      const bytes=read(name),dest=join(temp,name),sha256=sha(bytes);
      writeFileSync(dest,bytes,{mode:0o600,flag:'wx'});
      if(sha(readFileSync(dest))!==sha256)fail('備份校驗失敗。');
      return {name,size:bytes.length,sha256};
    });
    if(files.some(f=>sha(read(f.name))!==f.sha256)||JSON.stringify(ledgerNames(dir))!==JSON.stringify(names))fail('備份期間資料變動，請關閉舊程式後重試。');
    writeFileSync(join(temp,'manifest.json'),JSON.stringify({version:releaseVersion,backupAt:now,pendingRecovery,files},null,2),{mode:0o600,flag:'wx'});
    renameSync(temp,target);
    console.log('已備份並校驗 '+names.length+' 個本機檔案。備份包含私人資料，請勿分享。\n'+target);
  }catch(e){rmSync(temp,{recursive:true,force:true});throw e}
}
export async function launch({backupOnly=false}={}){
 const server=await reserve();
 try{
  if(process.platform==='win32'&&!process.env.LOCALAPPDATA&&!process.env.NAGI_DATA_DIR)fail('Windows 資料路徑不明，請確認原帳戶或 NAGI_DATA_DIR。');
  backup(dataDir());
  if(backupOnly){server.close();console.log('僅執行備份，未啟動行情、帳務或 Twitch 連線。');return}
  await import('../stream/twitch-server.mjs');
 }catch(e){server.close();throw e}
 if(process.platform!=='win32')return;
 const home='http://localhost:8789/';
 try{
  const r=await fetch('http://127.0.0.1:8789/',{signal:AbortSignal.timeout(3000)});
  if(r.ok&&(await r.text()).includes(releaseVersion+' 六檔自動造市版')){
   const child=spawn('explorer.exe',[home],{detached:true,stdio:'ignore'});
   child.once('error',()=>console.log('請手動開啟 '+home));child.unref();return;
  }
 }catch{}
 console.log('請手動開啟 '+home);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 launch().catch(e=>{console.error(e.message);process.exitCode=1});
}
