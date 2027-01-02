import {readFileSync,writeFileSync,mkdirSync,readdirSync,renameSync,rmSync,existsSync,lstatSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const local=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=resolve(local,process.env.NAGI_DATA_DIR||resolve(process.env.LOCALAPPDATA||'', 'NAGI-Ladder-Exchange','data'));
const root=resolve(local,process.env.NAGI_BACKUP_DIR||resolve(process.env.USERPROFILE||'', 'NAGI-Backups'));
const fail=m=>{throw new Error(m)};
function requireSettled(){
  if(lstatSync(resolve(source,'nagi-market-transaction-v1.json'),{throwIfNoEntry:false}))
    fail('交易日誌待復原，請保留整個資料夾，使用原版本啟動復原後再執行月結備份。');
}
let temp;
try{
  if(!process.env.NAGI_DATA_DIR&&!process.env.LOCALAPPDATA)fail('Windows 本機資料路徑不明。');
  if(!existsSync(source))fail('找不到皓賢本機資料夾。');
  requireSettled();
  const ledgers=readdirSync(source).filter(x=>/^twitch-\d+-multi\.json$/.test(x));
  if(ledgers.length!==1)fail('找不到唯一現行股東名冊，未備份。請保留原始資料。');
  const product=readdirSync(source).filter(x=>/^twitch-\d+-nagi2\.json$/.test(x));if(product.length>1)fail('正2名冊有多個，請先核對。');if(product.length&&product[0]!==ledgers[0].replace('-multi.json','-nagi2.json'))fail('原股與正2名冊頻道不同。');const support=readdirSync(source).filter(x=>/^twitch-\d+-support\.json$/.test(x));if(support.length>1||support.length&&support[0]!==ledgers[0].replace('-multi.json','-support.json'))fail('應援名冊頻道不符。');const v31=['nagi-event-gap-v1.json','nagi-credit-grant-audit-v1.json','nagi-legacy-migration-v1.json','nagi-legacy-migration-intent-v2.json'].filter(x=>existsSync(resolve(source,x)));const required=[ledgers[0],'nagi-inverse-quotes-v1.json','nagi-regional-quotes-v1.json',...product,...support,...v31];
  const files=required.map(name=>{
    if(!existsSync(resolve(source,name)))fail('缺少資料：'+name);
    const info=lstatSync(resolve(source,name));
    if(!info.isFile()||info.nlink!==1)fail('資料檔非單一一般檔案，請先核對。');
    const bytes=readFileSync(resolve(source,name));const data=JSON.parse(bytes);
    return {name,bytes,data,sha256:hash(bytes)};
  });
  const l=files[0].data;
  if(l.version!==1||!l.events||typeof l.events!=='object'||Array.isArray(l.events)||l.broadcasterId!==ledgers[0].match(/^twitch-(\d+)-multi\.json$/)[1])fail('股東名冊格式或頻道不符。');
  if(files[1].data.version!==1||!Array.isArray(files[1].data.points))fail('行情歷史格式異常。');
  if(!files[2].data||typeof files[2].data!=='object')fail('三服資料格式異常。');
  mkdirSync(root,{recursive:true});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-'),target=resolve(root,'month-end-'+stamp);
  temp=resolve(root,'.partial-'+randomUUID());mkdirSync(temp,{mode:0o700});
  for(const f of files){
    const dest=resolve(temp,f.name);writeFileSync(dest,f.bytes,{flag:'wx',mode:0o600});
    if(hash(readFileSync(dest))!==f.sha256)fail('備份校驗不符。');
  }
  // Do not report success if any source changed during the snapshot. No source writes.
  for(const f of files)if(hash(readFileSync(resolve(source,f.name)))!==f.sha256)fail('資料正在更新，請等幾秒再試；先暫停認購、應援及交易審核。');
  const after=readdirSync(source).filter(x=>/^twitch-\d+-(?:multi|nagi2|support)\.json$/.test(x)||['nagi-event-gap-v1.json','nagi-credit-grant-audit-v1.json','nagi-legacy-migration-v1.json','nagi-legacy-migration-intent-v2.json'].includes(x));if(after.some(x=>!required.includes(x)))fail('備份期間有新名冊，請重新備份。');
  requireSettled();
  const manifest={backupAt:new Date().toISOString(),files:files.map(({name,bytes,sha256})=>({name,size:bytes.length,sha256})),eventCount:Object.keys(l.events).length,switchCount:Array.isArray(l.switches)?l.switches.length:0};
  writeFileSync(resolve(temp,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600});
  renameSync(temp,target);temp=undefined;
  console.log('備份成功／'+files.length+'個檔案已校驗。');console.log('交易事件：'+manifest.eventCount+'；轉倉事件：'+manifest.switchCount);console.log('本機儲存位置：'+target);console.log('原始資料未變更。請勿分享備份內的股東資料。');
}catch(e){if(temp)rmSync(temp,{recursive:true,force:true});console.error('備份未完成：'+e.message);process.exitCode=1;}
