import {readFileSync,writeFileSync,renameSync,existsSync,openSync,fsyncSync,closeSync,unlinkSync,readdirSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {createHash} from "node:crypto";
import {validateLedger} from "./migration.mjs";
import {validateRegionState} from "./regions.mjs";

const JOURNAL="nagi-market-transaction-v1.json";
const LEDGER=/^twitch-\d+-multi\.json$/;
const INVERSE="nagi-inverse-quotes-v1.json",REGIONS="nagi-regional-quotes-v1.json";
const hash=text=>createHash("sha256").update(text).digest("hex");
const digest=/^[0-9a-f]{64}$/;
const readIfExists=file=>existsSync(file)?readFileSync(file):null;
const previousHash=file=>{const data=readIfExists(file);return data===null?null:hash(data)};
const bad=()=>Error("行情交易日誌無法安全復原；請保留日誌及原始資料，停止覆寫。");

function syncFile(file){const fd=openSync(file,"r+");try{fsyncSync(fd)}finally{closeSync(fd)}}
function syncDir(dir){
 // Windows does not expose portable directory fsync through Node. Each file
 // is synced before rename; directory metadata durability is POSIX-only.
 if(process.platform==="win32")return;
 const fd=openSync(dir,"r");try{fsyncSync(fd)}finally{closeSync(fd)}
}
export function atomicWrite(file,content,fault=()=>{}){
 const tmp=file+".tmp";
 writeFileSync(tmp,content,{mode:0o600});syncFile(tmp);fault("after-temp");
 renameSync(tmp,file);fault("after-rename");syncDir(dirname(file));
}

const allowedName=name=>typeof name==="string"&&(LEDGER.test(name)||name===INVERSE||name===REGIONS);
function validateImage(name,text){
 const value=JSON.parse(text);
 if(LEDGER.test(name)){validateLedger(value);if(name!=="twitch-"+value.broadcasterId+"-multi.json")throw bad()}
 else if(name===INVERSE){if(value?.version!==1||!Array.isArray(value.points))throw bad()}
 else if(name===REGIONS)validateRegionState(value);
 else throw bad();
}
function validateIntent(intent){
 if(intent?.version!==1||!Array.isArray(intent.files)||!intent.files.length||intent.files.length>3)throw bad();
 if(intent.checksum!==hash(JSON.stringify(intent.files)))throw bad();
 const names=new Set();
 for(const entry of intent.files){
  if(!entry||typeof entry.name!=="string"||names.has(entry.name)||typeof entry.text!=="string"||
   !(entry.before===null||typeof entry.before==="string"&&digest.test(entry.before))||entry.after!==hash(entry.text))throw bad();
  validateImage(entry.name,entry.text);names.add(entry.name);
 }
 if([...names].filter(n=>LEDGER.test(n)).length>1)throw bad();
 return intent.files;
}

// One writer. A synced intent is the commit point: always roll forward exact
// afterimages, never replay accounting operations. All targets are checked
// before the first write; external edits fail closed rather than being lost.
export function createMarketTransaction(dir,{fault=()=>{}}={}){
 const journal=resolve(dir,JOURNAL);
 let failed=false;
 function requireHealthy(){if(failed||existsSync(journal))throw Error("行情交易儲存已停止；請重新啟動完成復原。")}
 function checkTargets(entries){
  const ledger=entries.find(e=>LEDGER.test(e.name));
  if(ledger&&readdirSync(dir).some(n=>LEDGER.test(n)&&n!==ledger.name))throw bad();
  for(const {name,before,after} of entries){const h=previousHash(resolve(dir,name));if(h!==before&&h!==after)throw bad()}
 }
 function apply(entries){
  checkTargets(entries);
  for(const {name,text,after} of entries){
   const path=resolve(dir,name);
   if(previousHash(path)!==after)atomicWrite(path,text,stage=>fault(stage+":"+name));
   fault("after-file:"+name);
  }
  fault("before-clear");
  unlinkSync(journal);syncDir(dir);
  fault("after-clear");
 }
 function recover(){
  if(failed)throw Error("行情交易儲存已停止；請重新啟動完成復原。");
  if(!existsSync(journal))return;
  try{apply(validateIntent(JSON.parse(readFileSync(journal,"utf8"))))}catch(e){failed=true;throw Error(bad().message,{cause:e})}
 }
 function commit(images){
  requireHealthy();
  if(!images.length)return;
  // Validate and serialize before replacing any persistent state.
  for(const {name,text} of images){if(!allowedName(name)||typeof text!=="string")throw bad()}
  const files=images.map(({name,text})=>({name,text,before:previousHash(resolve(dir,name)),after:hash(text)}));
  const intent={version:1,files,checksum:hash(JSON.stringify(files))};validateIntent(intent);checkTargets(files);
  if(files.every(e=>e.before===e.after))return;
  try{
   fault("before-intent");
   atomicWrite(journal,JSON.stringify(intent),stage=>fault(stage+":intent"));
   fault("after-intent");
   apply(files);
  }catch(e){failed=true;throw Error("行情交易儲存失敗；請重新啟動完成復原。",{cause:e})}
 }
 return {commit,recover,requireHealthy,isHealthy:()=>!failed&&!existsSync(journal)};
}
