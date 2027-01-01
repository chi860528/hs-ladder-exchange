import {readFileSync,writeFileSync,renameSync,openSync,fsyncSync,closeSync,unlinkSync,readdirSync,lstatSync,fstatSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {createHash} from "node:crypto";
export const JOURNAL="nagi-market-transaction-v1.json";
const roster=/^twitch-(\d+)-(multi|nagi2|support)\.json$/;
export const INVERSE="nagi-inverse-quotes-v1.json",REGIONS="nagi-regional-quotes-v1.json";
const hash=text=>createHash("sha256").update(text).digest("hex");
const digest=/^[0-9a-f]{64}$/;
const bad=()=>Error("行情交易日誌無法安全復原。請保留日誌及原始資料，停止覆寫。");
const stopped=()=>Error("行情交易儲存已停止。請重新啟動完成復原。");

// lstat also catches dangling symlinks. Only private, single-link regular files
// are valid journal, target and temporary files in this single-writer store.
function regularFile(file){
 const stat=lstatSync(file,{throwIfNoEntry:false,bigint:true});
 if(stat&&(!stat.isFile()||stat.nlink!==1n))throw bad();
 return stat;
}
const previousHash=file=>regularFile(file)?hash(readFileSync(file)):null;
function syncDir(dir){
 // Windows does not expose portable directory fsync through Node. Each file
 // is synced before rename; directory metadata durability is POSIX-only.
 if(process.platform==="win32")return;
 const fd=openSync(dir,"r");try{fsyncSync(fd)}finally{closeSync(fd)}
}
export function atomicWrite(file,content,fault=()=>{}){
 const tmp=file+".tmp";
 regularFile(file);
 if(regularFile(tmp))unlinkSync(tmp);
 const fd=openSync(tmp,"wx",0o600);
 let written;
 try{
  writeFileSync(fd,content);
  fsyncSync(fd);
  written=fstatSync(fd,{bigint:true});
 }finally{closeSync(fd)}
 fault("after-temp");
 const pending=regularFile(tmp);
 if(!pending||pending.dev!==written.dev||pending.ino!==written.ino)throw bad();
 regularFile(file);
 renameSync(tmp,file);fault("after-rename");syncDir(dirname(file));
}

// Adapters supply validators, never file paths. The preview supports only
// multi + the two quote files. The desktop adds support and nagi2. A pending
// intent cannot expand the allowlist or join balances from different channels.
export function createJournal(dir, {validateLedger,validateRegionState,validateInverse,
  validateNagi2Ledger,validateSupportLedger}, {fault=()=>{}}={}) {
 const validators={multi:validateLedger, nagi2:validateNagi2Ledger, support:validateSupportLedger};
 const maxFiles=2+Object.values(validators).filter(fn=>typeof fn==="function").length;
 const channels=names=>new Set([...names].map(n=>roster.exec(n)?.[1]).filter(Boolean));
 function allowedName(name){
  if(typeof name!=="string")return false;
  if(name===INVERSE||name===REGIONS)return true;
  const match=roster.exec(name);
  return !!match && typeof validators[match[2]]==="function";
 }
 function validateImage(name,text){
  const value=JSON.parse(text),match=roster.exec(name);
  if(match){
   validators[match[2]](value);
   if(match[1]!==String(value.broadcasterId))throw bad();
  }else if(name===INVERSE){
   if(value?.version!==1||!Array.isArray(value.points))throw bad();
   validateInverse(value);
  }else if(name===REGIONS)validateRegionState(value);
  else throw bad();
 }
 function validateIntent(intent){
  if(intent?.version!==1||!Array.isArray(intent.files)||!intent.files.length||intent.files.length>maxFiles)throw bad();
  if(intent.checksum!==hash(JSON.stringify(intent.files)))throw bad();
  const names=new Set();
  for(const entry of intent.files){
   if(!entry||!allowedName(entry.name)||names.has(entry.name)||typeof entry.text!=="string"||
    !(entry.before===null||typeof entry.before==="string"&&digest.test(entry.before))||entry.after!==hash(entry.text))throw bad();
   validateImage(entry.name,entry.text);names.add(entry.name);
  }
  if(channels(names).size>1)throw bad();
  return intent.files;
 }

 // One writer. A synced intent is the commit point: always roll forward exact
// afterimages, never replay accounting operations. All targets and staging
// paths are checked before the first write.

 const journal=resolve(dir,JOURNAL);
 let failed=false, snapshot=null;
 // Protect the loaded state against a stale second writer. Normal hosts also
 // take the loopback reservation first. Digests protect manual edits between
 // transactions, not simultaneous multi-process commits on shared disks.
 function snapshotOnDisk(){
  const files = readdirSync(dir).filter(allowedName);
  return new Map(files.map(name=>[name,previousHash(resolve(dir,name))]));
 }
 function stillCurrent(loaded,current){
  return loaded.size===current.size &&
    [...loaded].every(([name,h])=>h===current.get(name));
 }
 function isHealthy(){
  if(failed)return false;
  try{if(regularFile(journal))failed=true}catch{failed=true}
  return !failed;
 }
 function requireHealthy(){if(!isHealthy())throw stopped()}
 function checkTargets(entries){
  if(channels([...readdirSync(dir), ...entries.map(e=>e.name)]).size>1)throw bad();
  for(const {name,before,after} of entries){
   const path=resolve(dir,name),h=previousHash(path);
   if(h!==before&&h!==after)throw bad();
   regularFile(path+".tmp");
  }
 }
 function apply(entries){
  checkTargets(entries);
  for(const {name,text,before,after} of entries){
   const path=resolve(dir,name),current=previousHash(path);
   if(current!==after){
    if(current!==before)throw bad();
    atomicWrite(path,text,stage=>fault(stage+":"+name));
   }
   fault("after-file:"+name);
  }
  fault("before-clear");
  for(const {name,after} of entries)if(previousHash(resolve(dir,name))!==after)throw bad();
  unlinkSync(journal);syncDir(dir);
  fault("after-clear");
 }
 function recover(){
  if(failed)throw stopped();
  try{
   // The store also loads existing market files when there is no intent.
   const files=readdirSync(dir);
   if(channels(files).size>1)throw bad();
   for(const name of files){
    const target=name.endsWith(".tmp")?name.slice(0,-4):name;
    if(target===JOURNAL||allowedName(target))regularFile(resolve(dir,name));
   }
   if(regularFile(journal))apply(validateIntent(JSON.parse(readFileSync(journal,"utf8"))));
   snapshot=snapshotOnDisk();
  }catch(e){failed=true;throw Error(bad().message,{cause:e})}
 }
 function commit(images){
  requireHealthy();
  if(!images.length)return;
  try{
   for(const {name,text} of images)if(!allowedName(name)||typeof text!=="string")throw bad();
   const current=snapshotOnDisk();
   if(snapshot && !stillCurrent(snapshot,current))throw bad();
   const files=images.map(({name,text})=>({name,text,before:current.get(name)??null,after:hash(text)}));
   const intent={version:1,files,checksum:hash(JSON.stringify(files))};
   validateIntent(intent);checkTargets(files);
   if(files.every(e=>e.before===e.after))return;
   fault("before-intent");
   atomicWrite(journal,JSON.stringify(intent),stage=>fault(stage+":intent"));
   fault("after-intent");
   apply(files);
   for(const {name,after} of files)current.set(name,after);
   snapshot=current;
  }catch(e){failed=true;throw Error("行情交易儲存失敗。請重新啟動完成復原。",{cause:e})}
 }
 return {commit,recover,requireHealthy,isHealthy};
}
