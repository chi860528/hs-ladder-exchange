import {independentConfig} from "./independent-market.mjs";
import {lstatSync,readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from "node:fs";
import {resolve} from "node:path";
import {randomBytes} from "node:crypto";
import {atomicWrite,createMarketTransaction} from "./market-transaction.mjs";
export {atomicWrite} from "./market-transaction.mjs";
import {newLedger} from "./ledger-core.mjs";
import {newInverse} from "./inverse.mjs";
import {newRegions,validateRegionState} from "./regions.mjs";
import {appendReset} from "./sentiment-ledger.mjs";
import {assertPreviewLedger,assertPreviewMarket,validateLedger} from "./migration.mjs";
import {mergeLegacy} from "./twitch-rewards.mjs";

export const backupFile=(file,tag,now=Date.now())=>atomicWrite(file+"."+tag+"-"+now+".bak",readFileSync(file));
const readJSON=file=>JSON.parse(readFileSync(file,"utf8"));
const random=()=>randomBytes(32).toString("base64url");
const journalName="nagi-market-transaction-v1.json";
const desktopFile=/^(?:twitch-\d+-(?:nagi2|support)\.json|nagi-(?:global-stock-publish-key\.txt|(?:credit-grant-audit-v1|event-gap-v1|legacy-migration-v1|legacy-migration-intent-v2)\.json))(?:\.tmp)?$/i;
function checkImage(name,value){
 if(desktopFile.test(name))throw Error("偵測到新版主播端資料，請改用獨立的預覽資料夾。");
 if(/^twitch-\d+-multi\.json$/i.test(name))assertPreviewLedger(value);
 if(name==="nagi-inverse-quotes-v1.json")assertPreviewMarket({inverseState:value});
 if(name==="nagi-regional-quotes-v1.json")assertPreviewMarket({regions:value});
}

// Check the current files AND proposed journal images before recovery can
// install anything. Never interpret user-supplied journal names as paths.
export function assertPreviewDirectory(dir){
 if(!existsSync(dir))return;
 const names=readdirSync(dir),pending=names.includes(journalName);
 for(const name of names){
  if(desktopFile.test(name))checkImage(name);
  if(name!==journalName&&!/^(?:twitch-\d+-multi|nagi-(?:inverse|regional)-quotes-v1)\.json$/i.test(name))continue;
  const path=resolve(dir,name),stat=lstatSync(path);
  if(!stat.isFile()||stat.nlink!==1)throw Error("行情交易日誌無法安全復原。請保留原始資料。");
  let value;
  try{value=readJSON(path)}catch{
   if(pending)throw Error("行情交易日誌無法安全復原。請保留原始資料。");
   throw Error(name.startsWith("nagi-inverse")?"反1行情紀錄異常":name.startsWith("nagi-regional")?"三區基準資料異常":"本機名冊無法安全載入");
  }
  if(name!==journalName){checkImage(name.toLowerCase(),value);continue}
  if(Array.isArray(value?.files))for(const entry of value.files){
   let image;
   try{image=JSON.parse(entry.text)}catch{throw Error("行情交易日誌無法安全復原。請保留原始資料。")}
   checkImage(entry.name,image);
  }
 }
}
// The same on-disk names, formats, backup tags and write ordering are preserved.
// Market files share a recoverable roll-forward transaction.
export function createStore(dir,{warn=console.warn,clock=Date.now,fault}={}){
 mkdirSync(dir,{recursive:true});
 const inverseFile=resolve(dir,"nagi-inverse-quotes-v1.json"),regionalFile=resolve(dir,"nagi-regional-quotes-v1.json"),
 holderSecretFile=resolve(dir,"nagi-holder-lookup-secret-v1.txt"),viewerClientFile=resolve(dir,"nagi-viewer-client-id.txt"),publicKeyFile=resolve(dir,"nagi-public-publish-key.txt");
 const independentFile=resolve(dir,"nagi-independent-publish-v1.json");
 let file=null;
 const transaction=createMarketTransaction(dir,{fault});
 let checked=false,blocked=false;
 function checkBoundary(){
  if(blocked)throw Error("預覽資料夾已停止使用。請檢查原始資料。");
  if(!checked){
   try{assertPreviewDirectory(dir);checked=true}catch(error){blocked=true;throw error}
  }
 }
 const ledgerName=l=>{if(!/^\d+$/.test(l?.broadcasterId||""))throw Error("本機股東名冊與授權頻道不符，停止避免清空");return "twitch-"+l.broadcasterId+"-multi.json"};
 function commitMarket({ledger,inverseState,regions}){
  checkBoundary();transaction.requireHealthy();
  assertPreviewLedger(ledger);assertPreviewMarket({inverseState,regions});
  const images=[];let nextFile=file;
  if(ledger!==undefined){
   const name=ledgerName(ledger);nextFile=resolve(dir,name);
   if(file&&file!==nextFile)throw Error("本機股東名冊與授權頻道不符，停止避免清空");
   images.push({name,text:JSON.stringify(ledger,null,2)});
  }
  if(inverseState!==undefined)images.push({name:"nagi-inverse-quotes-v1.json",text:JSON.stringify(inverseState)});
  if(regions!==undefined)images.push({name:"nagi-regional-quotes-v1.json",text:JSON.stringify(regions)});
  transaction.commit(images);file=nextFile;
 }
 const saveRegions=regions=>commitMarket({regions});
 const saveInverse=inverseState=>commitMarket({inverseState});
 const saveLedger=ledger=>{if(file)commitMarket({ledger})};
 const backupLedger=(tag,now=clock())=>{checkBoundary();transaction.requireHealthy();if(file)backupFile(file,tag,now)};
 const ensureInitialEpoch=l=>{if(l.sentimentResets?.some(r=>r.kind==="initial"))return false;appendReset(l,{id:random(),kind:"initial",reason:"比例人氣首次啟用",at:clock()});return true};
 function readInitialState(){
  checkBoundary();transaction.recover();
  let inverseState=newInverse(),regions=newRegions(),ledger=newLedger(),holderSecret=null,viewerClientId="",publicKey="",connection="尚未授權 Twitch";
  if(existsSync(inverseFile)){try{inverseState=readJSON(inverseFile);if(inverseState.version!==1||!Array.isArray(inverseState.points))throw Error()}catch{throw Error("反1行情紀錄異常，停止以免覆寫。請保留備份。")}}
  if(existsSync(inverseFile)&&inverseState.continuity===undefined){try{backupFile(inverseFile,"before-v26",clock())}catch{throw Error("無法建立月結升級前行情備份，停止以免覆寫")}}
  if(existsSync(regionalFile)){try{regions=validateRegionState(readJSON(regionalFile))}catch{throw Error("三區基準資料異常，停止避免覆寫。請保留備份。")}}
  // Verified US #481 (page 20) is only a search hint, never a quote.
  if(!regions.naHintV14){const t=regions.trackers.US;if(!t.last){t.hint=20;t.scanning=false}regions.naHintV14=true}
  try{if(!existsSync(holderSecretFile))writeFileSync(holderSecretFile,random(),{flag:"wx",mode:0o600});const saved=readFileSync(holderSecretFile,"utf8").trim();if(!/^[A-Za-z0-9_-]{43}$/.test(saved))throw Error("invalid");holderSecret=Buffer.from(saved,"base64url");if(holderSecret.length!==32)throw Error("invalid")}catch{holderSecret=null;warn("個人查詢碼密鑰暫不可用，行情與股東資料不受影響。")}
  try{const x=readFileSync(viewerClientFile,"utf8").trim();if(/^[A-Za-z0-9]{16,100}$/.test(x))viewerClientId=x}catch{}
  if(existsSync(publicKeyFile)){try{const k=readFileSync(publicKeyFile,"utf8").trim();if(/^[A-Za-z0-9_-]{43}$/.test(k))publicKey=k}catch{}}
  let independent=null,independentInvalid=false;
  if(existsSync(independentFile)){
   try{
    const item=readJSON(independentFile);
    if(item!==null){
     if(item.key===publicKey)throw Error("配對碼重複");
     independent=independentConfig(item.origin,item.key);
    }
   }catch{independentInvalid=true}
  }
  try{const files=readdirSync(dir).filter(x=>/^twitch-\d+-multi\.json$/.test(x));if(files.length>1)throw Error("多個頻道名冊，請先檢查備份");if(files.length===1){file=resolve(dir,files[0]);ledger=validateLedger(readJSON(file));if(files[0]!=="twitch-"+ledger.broadcasterId+"-multi.json")throw Error("名冊檔名與頻道不符");connection="已載入既有股東；尚未授權 Twitch"}}catch(e){throw Error("本機名冊無法安全載入："+e.message)}
  if(ensureInitialEpoch(ledger)&&file){backupLedger("before-v10-epoch");saveLedger(ledger)}
  return {inverseState,regions,ledger,holderSecret,viewerClientId,publicKey,independent,independentInvalid,connection};
 }
 function prepareLedger(b,units,products){
  checkBoundary();transaction.requireHealthy();if(!/^\d+$/.test(b||""))throw Error("本機股東名冊與授權頻道不符，停止避免清空");
  const p=resolve(dir,"twitch-"+b+"-multi.json");
  if(file&&file!==p)throw Error("本機股東名冊與授權頻道不符，停止避免清空");
  let l=newLedger();
  if(existsSync(p)){l=readJSON(p);if(l.version!==1||!l.events||typeof l.events!=="object"||Array.isArray(l.events)||l.broadcasterId!==b||!l.rewardUnits||typeof l.rewardUnits!=="object")throw Error("本機資料不符，停止避免覆寫")}
  else{l.broadcasterId=b;l.rewardUnits={};l.importedRewards=[]}
  l.rewardProducts??={};for(const [r,n] of Object.entries(units)){if(Object.hasOwn(l.rewardUnits,r)&&(l.rewardUnits[r]!==n||(l.rewardProducts[r]||"long")!==products[r]))throw Error("既有獎勵股數或商品不符，停止避免重算");l.rewardUnits[r]=n;l.rewardProducts[r]=products[r];if(!l.importedRewards?.includes(r)){const old=resolve(dir,"twitch-"+b+"-"+r+".json");if(existsSync(old)){if(products[r]!=="long")throw Error("反1獎勵不能移轉舊版多方紀錄");const legacy=readJSON(old);assertPreviewLedger(legacy);mergeLegacy(l,legacy,r,n);}(l.importedRewards??=[]).push(r)}}
  ensureInitialEpoch(l);validateLedger(l);return l;
 }
 function loadLedger(b,units,products){const ledger=prepareLedger(b,units,products);commitMarket({ledger});return ledger}
 const saveConfig=(path,data)=>{checkBoundary();atomicWrite(path,data)};
 return {dir,readInitialState,loadLedger,prepareLedger,commitMarket,saveLedger,saveInverse,saveRegions,hasLedger:()=>!!file,isHealthy:()=>!blocked&&transaction.isHealthy(),
  backupLedger,
  saveIndependent:destination=>saveConfig(independentFile,JSON.stringify(destination)),
  savePublicKey:key=>saveConfig(publicKeyFile,key),saveViewerClientId:id=>saveConfig(viewerClientFile,id)};
}
