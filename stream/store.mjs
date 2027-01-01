import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync,readdirSync,copyFileSync} from "node:fs";
import {resolve} from "node:path";
import {randomBytes} from "node:crypto";
import {newLedger} from "./ledger-core.mjs";
import {newInverse} from "./inverse.mjs";
import {newRegions,validateRegionState} from "./regions.mjs";
import {appendReset} from "./sentiment-ledger.mjs";
import {validateLedger} from "./migration.mjs";
import {mergeLegacy} from "./twitch-rewards.mjs";

export const atomicWrite=(file,content)=>{writeFileSync(file+".tmp",content,{mode:0o600});renameSync(file+".tmp",file)};
export const backupFile=(file,tag,now=Date.now())=>copyFileSync(file,file+"."+tag+"-"+now+".bak");
const readJSON=file=>JSON.parse(readFileSync(file,"utf8"));
const random=()=>randomBytes(32).toString("base64url");
// The same on-disk names, formats, backup tags and write ordering are preserved.
// Each write is atomic; a ledger + inverse pair is not a single transaction.
export function createStore(dir,{warn=console.warn,clock=Date.now}={}){
 mkdirSync(dir,{recursive:true});
 const inverseFile=resolve(dir,"nagi-inverse-quotes-v1.json"),regionalFile=resolve(dir,"nagi-regional-quotes-v1.json"),
 holderSecretFile=resolve(dir,"nagi-holder-lookup-secret-v1.txt"),viewerClientFile=resolve(dir,"nagi-viewer-client-id.txt"),publicKeyFile=resolve(dir,"nagi-public-publish-key.txt");
 let file=null;
 const saveRegions=state=>atomicWrite(regionalFile,JSON.stringify(state));
 const saveInverse=state=>atomicWrite(inverseFile,JSON.stringify(state));
 const saveLedger=ledger=>{if(file)atomicWrite(file,JSON.stringify(ledger,null,2))};
 const backupLedger=(tag,now=clock())=>{if(file)backupFile(file,tag,now)};
 const ensureInitialEpoch=l=>{if(l.sentimentResets?.some(r=>r.kind==="initial"))return false;appendReset(l,{id:random(),kind:"initial",reason:"比例人氣首次啟用",at:clock()});return true};
 function readInitialState(){
  let inverseState=newInverse(),regions=newRegions(),ledger=newLedger(),holderSecret=null,viewerClientId="",publicKey="",connection="尚未授權 Twitch";
  if(existsSync(inverseFile)){try{inverseState=readJSON(inverseFile);if(inverseState.version!==1||!Array.isArray(inverseState.points))throw Error()}catch{throw Error("反1行情紀錄異常，停止以免覆寫。請保留備份。")}}
  if(existsSync(inverseFile)&&inverseState.continuity===undefined){try{backupFile(inverseFile,"before-v26",clock())}catch{throw Error("無法建立月結升級前行情備份，停止以免覆寫")}}
  if(existsSync(regionalFile)){try{regions=validateRegionState(readJSON(regionalFile))}catch{throw Error("三區基準資料異常，停止避免覆寫。請保留備份。")}}
  // Verified US #481 (page 20) is only a search hint, never a quote.
  if(!regions.naHintV14){const t=regions.trackers.US;if(!t.last){t.hint=20;t.scanning=false}regions.naHintV14=true}
  try{if(!existsSync(holderSecretFile))writeFileSync(holderSecretFile,random(),{flag:"wx",mode:0o600});const saved=readFileSync(holderSecretFile,"utf8").trim();if(!/^[A-Za-z0-9_-]{43}$/.test(saved))throw Error("invalid");holderSecret=Buffer.from(saved,"base64url");if(holderSecret.length!==32)throw Error("invalid")}catch{holderSecret=null;warn("個人查詢碼密鑰暫不可用，行情與股東資料不受影響。")}
  try{const x=readFileSync(viewerClientFile,"utf8").trim();if(/^[A-Za-z0-9]{16,100}$/.test(x))viewerClientId=x}catch{}
  if(existsSync(publicKeyFile)){try{const k=readFileSync(publicKeyFile,"utf8").trim();if(/^[A-Za-z0-9_-]{43}$/.test(k))publicKey=k}catch{}}
  try{const files=readdirSync(dir).filter(x=>/^twitch-\d+-multi\.json$/.test(x));if(files.length>1)throw Error("多個頻道名冊，請先檢查備份");if(files.length===1){file=resolve(dir,files[0]);ledger=validateLedger(readJSON(file));if(files[0]!=="twitch-"+ledger.broadcasterId+"-multi.json")throw Error("名冊檔名與頻道不符");connection="已載入既有股東；尚未授權 Twitch"}}catch(e){throw Error("本機名冊無法安全載入："+e.message)}
  if(ensureInitialEpoch(ledger)&&file){backupLedger("before-v10-epoch");saveLedger(ledger)}
  return {inverseState,regions,ledger,holderSecret,viewerClientId,publicKey,connection};
 }
 function loadLedger(b,units,products){
  const p=resolve(dir,"twitch-"+b+"-multi.json");
  if(file&&file!==p)throw Error("本機股東名冊與授權頻道不符，停止避免清空");
  let l=newLedger();
  if(existsSync(p)){l=readJSON(p);if(l.version!==1||!l.events||typeof l.events!=="object"||Array.isArray(l.events)||l.broadcasterId!==b||!l.rewardUnits||typeof l.rewardUnits!=="object")throw Error("本機資料不符，停止避免覆寫")}
  else{l.broadcasterId=b;l.rewardUnits={};l.importedRewards=[]}
  l.rewardProducts??={};for(const [r,n] of Object.entries(units)){if(Object.hasOwn(l.rewardUnits,r)&&(l.rewardUnits[r]!==n||(l.rewardProducts[r]||"long")!==products[r]))throw Error("既有獎勵股數或商品不符，停止避免重算");l.rewardUnits[r]=n;l.rewardProducts[r]=products[r];if(!l.importedRewards?.includes(r)){const old=resolve(dir,"twitch-"+b+"-"+r+".json");if(existsSync(old)){if(products[r]!=="long")throw Error("反1獎勵不能移轉舊版多方紀錄");mergeLegacy(l,readJSON(old),r,n);}(l.importedRewards??=[]).push(r)}}
  ensureInitialEpoch(l);validateLedger(l);atomicWrite(p,JSON.stringify(l,null,2));file=p;return l;
 }
 return {dir,readInitialState,loadLedger,saveLedger,saveInverse,saveRegions,hasLedger:()=>!!file,
  backupLedger,
  savePublicKey:key=>atomicWrite(publicKeyFile,key),saveViewerClientId:id=>atomicWrite(viewerClientFile,id)};
}
