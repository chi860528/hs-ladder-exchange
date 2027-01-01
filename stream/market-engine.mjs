// The preview and the Windows host run the same projection, poll and event code.
// This adapter owns only the preview's session, form validation and disk format.
import {restoreLastQuote} from "./continuity.mjs";
import {archiveDaily} from "./market-tape.mjs";
import {createMarketEngine as createCore} from "./market-core.mjs";
import {validateLedger} from "./migration.mjs";
import {appendReset,confirmStance} from "./sentiment-ledger.mjs";

export function createMarketEngine({store,initial,worker,origin,clock=Date.now,schedule=setTimeout,search}){
 let {inverseState,regions,ledger,connection}=initial;
 let q=restoreLastQuote(inverseState),config=null;
 const healthy=()=>store.isHealthy();
 function requireHealthy(){
  if(!healthy())throw Error("行情交易儲存已停止；請重新啟動完成復原。");
 }
 function commit({ledger,projected,inverseState,regions,quote}){
  requireHealthy();
  if(projected?.changed){inverseState=projected.state;archiveDaily(inverseState)}
  // Mark only images emitted by this preview, never imported desktop state.
  if(inverseState?.marketModel==="v29")inverseState={...inverseState,previewVersion:34};
  if(regions?.fairPricing)regions={...regions,previewVersion:34};
  store.commitMarket({ledger,inverseState,regions});
  return {ledger,inverseState,regions,quote:projected?projected.quote:quote};
 }
 function accept(frame){
  if(frame.ledger!==undefined)ledger=frame.ledger;
  if(frame.inverseState!==undefined)inverseState=frame.inverseState;
  if(frame.regions!==undefined)regions=frame.regions;
  if(frame.quote!==undefined)q=frame.quote;
 }
 const desktopOnly=()=>{throw Error("六檔獎勵需使用主播端的獨立帳本")};
 const core=createCore({
  store:{commit,isHealthy:healthy,requireHealthy},
  read:()=>({inverseState,regions,ledger,q,config}),accept,worker,origin,clock,schedule,search,
  supportView:()=>null,guardSupport:desktopOnly,guardProduct:desktopOnly,scheduleSupport:desktopOnly
 });
 function saveLedger(next,now){
  const projected=core.projectEvent(next,null,now);
  core.commitMarket({ledger:next,projected});
 }
 function load(b,units,products){
  requireHealthy();
  saveLedger(store.prepareLedger(b,units,products),clock());
 }
 function updateSentiment({confirmed,requestId,reason,uid,reset}){
  requireHealthy();
  const next=structuredClone(ledger),now=clock();
  if(confirmed!=="yes")throw Error("請確認操作。");
  const changed=reset?appendReset(next,{id:requestId,reason,at:now}):confirmStance(next,{id:requestId,uid,now});
  if(!changed)return;
  validateLedger(next);
  if(reset)store.backupLedger("before-sentiment-reset",now);
  saveLedger(next,now);
 }
 function switchPosition({confirmed,requestId,uid,from,quantity}){
  requireHealthy();
  if(confirmed!=="yes"||!/^\d+$/.test(quantity||""))throw Error("請確認觀眾本人要求並輸入正整數股數。");
  const at=clock();
  core.switchPosition({id:"s:"+requestId,uid,from,quantity:Number(quantity),at},
   ()=>store.backupLedger("before-v8-switches",at));
 }
 const {poll,recordEvent,settlePending,setHint}=core;
 return {poll,load,recordEvent,settlePending,setHint,updateSentiment,switchPosition,
  getConfig:()=>config,setConfig:next=>{config=next},setConnection:value=>{connection=value},
  isHealthy:healthy,
  getSnapshot:()=>({q:healthy()?q:q?{...q,isFallback:true}:q,inverseState,regions,ledger,connection:healthy()?connection:"行情交易儲存已停止；請重新啟動完成復原。"})};
}
