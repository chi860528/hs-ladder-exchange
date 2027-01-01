import {validateSentiment} from "./sentiment-ledger.mjs";
import {activeLots} from "./lots.mjs";
import {isDeepStrictEqual} from "node:util";
import {newLedger,entryInstrument} from "./ledger-core.mjs";
const id=/^[A-Za-z0-9_-]{1,90}$/, numeric=/^\d+$/, keyPattern=/^r:[A-Za-z0-9_-]{1,90}$/;
const states=new Set(["pending","granted","canceled","awaiting_quote"]);
function requireOK(ok){if(!ok)throw Error("股東檔的頻道、獎勵、兌換或狀態互相衝突；已停止，不覆寫任何資料。")}
// This preview supports historical long/inverse ledgers through V26.
// V33 records closures separately. Dropping them would resurrect positions.
const incompatible=()=>Error("偵測到新版主播端資料。請保留原檔並改用獨立的預覽資料夾。");
export function assertPreviewLedger(value){
 for(const rows of [value?.closes,value?.recognitionReceipts]){
  if(rows!==undefined&&(!Array.isArray(rows)||rows.length))throw incompatible();
 }
 if(value?.product==="NAGI2"||Object.values(value?.rewardProducts??{}).includes("leveraged")||
    Object.values(value?.events??{}).some(e=>e?.instrument==="leveraged"))throw incompatible();
}
export function assertPreviewMarket({inverseState:s,regions}={}){
 // continuity.closes records season boundaries, not stock closures.
 if(s?.previewVersion!==34&&(s?.marketModel==="v29"||s?.modelV29At!=null||s?.marketV29Calibration!=null||
    s?.marketV29DailyBase!=null||
    (Array.isArray(s?.points)&&s.points.some(p=>p?.marketModel==="v29"))))throw incompatible();
 if(regions?.fairPricing!=null&&regions.previewVersion!==34)throw incompatible();
}
export function validateLedger(l){
 assertPreviewLedger(l);
 requireOK(l?.version===1&&numeric.test(l.broadcasterId||"")&&l.events&&typeof l.events==="object"&&!Array.isArray(l.events)&&l.rewardUnits&&typeof l.rewardUnits==="object"&&!Array.isArray(l.rewardUnits));
 for(const [r,n] of Object.entries(l.rewardUnits)){requireOK(id.test(r)&&Number.isSafeInteger(n)&&n>0&&n<=100000&&["long","inverse"].includes(l.rewardProducts?.[r]||"long"))}
 for(const [k,e] of Object.entries(l.events)){
  requireOK(keyPattern.test(k)&&e&&numeric.test(e.uid||"")&&id.test(e.rewardId||"")&&Object.hasOwn(l.rewardUnits,e.rewardId)&&Number.isSafeInteger(e.units)&&e.units===l.rewardUnits[e.rewardId]&&entryInstrument(e)===(l.rewardProducts?.[e.rewardId]||"long")&&states.has(e.state)&&Number.isFinite(e.seenAt));
  if(e.state==="granted")requireOK(e.reference&&Number.isFinite(e.reference.price)&&e.reference.price>0&&Number.isSafeInteger(e.reference.season));
 }
 activeLots(l);validateSentiment(l);return l;
}
export function mergeLedgers(ledgers){
 let out=null;
 for(const raw of ledgers){
  const l=validateLedger(raw);
  if(!out)out={...newLedger(),broadcasterId:l.broadcasterId,rewardUnits:{},rewardProducts:{},importedRewards:[],switches:[]};
  requireOK(out.broadcasterId===l.broadcasterId);
  for(const [r,n] of Object.entries(l.rewardUnits)){const p=l.rewardProducts?.[r]||"long";requireOK(!Object.hasOwn(out.rewardUnits,r)||(out.rewardUnits[r]===n&&out.rewardProducts[r]===p));out.rewardUnits[r]=n;out.rewardProducts[r]=p}
  out.importedRewards=[...new Set([...out.importedRewards,...(l.importedRewards||[])])];
  for(const field of ["sentimentResets","sentimentConfirmations"]){if(l[field]){out[field]??=[];for(const x of l[field]){const old=out[field].find(r=>r.id===x.id);if(old)requireOK(isDeepStrictEqual(old,x));else out[field].push(structuredClone(x))}out[field].sort((a,b)=>a.at-b.at)}}
  for(const sw of l.switches||[]){const old=out.switches.find(x=>x.id===sw.id);if(old)requireOK(isDeepStrictEqual(old,sw));else out.switches.push(structuredClone(sw))}
  for(const [k,rawEntry] of Object.entries(l.events)){
   const e={...structuredClone(rawEntry),instrument:entryInstrument(rawEntry)},a=out.events[k];
   if(!a){out.events[k]=e;continue}
   requireOK(a.uid===e.uid&&a.rewardId===e.rewardId&&a.units===e.units&&a.instrument===e.instrument);
   if(a.state==="canceled"||e.state==="canceled"){requireOK(!["granted","awaiting_quote"].includes(a.state)&&!["granted","awaiting_quote"].includes(e.state));out.events[k]=a.state==="canceled"?a:e;continue}
   const strength={pending:0,awaiting_quote:1,granted:2};
   // Keep the earliest original reference when the same redemption was separately observed.
   const chosen=strength[e.state]>strength[a.state]?e:strength[e.state]<strength[a.state]?a:e.seenAt<a.seenAt?e:a;
   out.events[k]={...chosen, ...(a.sentimentEligible===true||e.sentimentEligible===true?{sentimentEligible:true}:{})};
  }
 }
 if(!out)return null;
 // Preserve the earliest existing alias per user; collisions across versions receive fresh aliases.
 const names=new Map(),used=new Set();let next=1;
 for(const e of Object.values(out.events).sort((a,b)=>a.seenAt-b.seenAt)){
  if(!names.has(e.uid)){let alias=/^股東 \d+$/.test(e.alias||"")&&!used.has(e.alias)?e.alias:null;if(!alias){do{alias="股東 "+String(next++).padStart(3,"0")}while(used.has(alias))}used.add(alias);names.set(e.uid,alias)}
  e.alias=names.get(e.uid)
 }
 out.switches.sort((a,b)=>a.at-b.at);activeLots(out);validateSentiment(out);return out;
}
export function totals(l){const all=Object.values(l?.events||{}),granted=activeLots(l||{events:{}});return {holders:new Set(granted.map(e=>e.uid)).size,long:granted.filter(e=>entryInstrument(e)==="long").reduce((n,e)=>n+e.units,0),inverse:granted.filter(e=>entryInstrument(e)==="inverse").reduce((n,e)=>n+e.units,0),events:all.length}}
