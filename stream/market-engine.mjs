import {markSeasonClose,continuityState,continuityView,restoreLastQuote} from "./continuity.mjs";
import {searchRegional} from "./rank-search.mjs";
import {archiveDaily} from "./market-tape.mjs";
import {freshQuote,quoteForInstrument} from "./quote.mjs";
import {ingest} from "./ledger-core.mjs";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {validateLedger} from "./migration.mjs";
import {planSwitch,SWITCH_COOLDOWN} from "./switch-planner.mjs";
import {appendReset,confirmStance} from "./sentiment-ledger.mjs";
import {REGIONS,processRegional,composeRegional} from "./regions.mjs";

export function createMarketEngine({store,initial,worker,origin,clock=Date.now,schedule=setTimeout,search=searchRegional}){
 let {inverseState,regions,ledger,connection}=initial;
 let q=restoreLastQuote(inverseState),config=null,busy=false,repoll=false;
 const hintRevision=Object.fromEntries(REGIONS.map(r=>[r,0]));
 // Preserve existing ledger-first and then inverse archival/write ordering.
 // Transaction durability across the two separate files is a separate change.
 function commitQuote(projected){if(!projected)return;if(projected.changed){archiveDaily(projected.state);store.saveInverse(projected.state);inverseState=projected.state}q=projected.quote}
 function publishMarket(n,event=false,now=clock()){commitQuote(projectMarket(ledger,n,q,inverseState,{event,now,model:"v22"}))}
 function commitLedger(next,projected){store.saveLedger(next);ledger=next;commitQuote(projected)}
 function load(b,units,products){ledger=store.loadLedger(b,units,products);const now=clock();if(freshQuote(q,now))publishMarket(q,true,now)}
 function recordEvent(data){
  if(!config)return;
  const now=clock(),key="r:"+data.redemptionId;
  if(ledger.events[key]?.state==="awaiting_quote"&&data.status==="FULFILLED")return;
  const next=structuredClone(ledger),r=ingest(next,data,config,q,now);
  if(["ignored","duplicate","conflict"].includes(r.result))return;
  let projected=null;
  if(r.result==="granted"||r.result==="awaiting_quote"){const e=next.events[key];e.state="awaiting_quote";e.reference=null;projected=completeClaim(next,key,q,inverseState,now,"v22")}
  commitLedger(next,projected);
 }
 function settlePending(){
  const keys=Object.keys(ledger.events).filter(k=>ledger.events[k].state==="awaiting_quote").sort((a,b)=>(ledger.events[a].fulfilledAt||0)-(ledger.events[b].fulfilledAt||0));
  for(const key of keys){const next=structuredClone(ledger),projected=completeClaim(next,key,q,inverseState,clock(),"v22");if(projected)commitLedger(next,projected)}
 }
 async function poll(){if(busy)return;busy=true;
  try{
   const observed=await Promise.all(REGIONS.map(async region=>{const t=structuredClone(regions.trackers[region]),rev=hintRevision[region];try{return [region,await search(worker,origin,region,t),rev]}catch{return [region,null,rev]}}));
   if(observed.some(([region,,rev])=>rev!==hintRevision[region]))return;
   const now=clock(),verified={};for(const [region,r] of observed){const n=processRegional(regions,region,r,now);if(n)verified[region]=n}
   const last=inverseState.points.at(-1);
   // A valid page without the named player may establish a season; a transport failure cannot.
   const official=Object.fromEntries(observed.filter(([region,r])=>(r?.ok||r?.status===404)&&r.data?.region===region&&Number.isSafeInteger(r.data.seasonId)).map(([region,r])=>[region,r.data.seasonId]));
   const pending=continuityState(inverseState).closes.find(c=>c.season===last?.season&&c.openedAt===null);
   const candidate=official.AP??(!regions.basket?.members?.includes("AP")?Math.max(0,...Object.values(official)):null);
   const seasonHint=Math.max(pending?.nextSeason??0,candidate??0)||null;
   if(last&&seasonHint>last.season&&markSeasonClose(inverseState,seasonHint,now)){store.saveInverse(inverseState);if(q)q={...q,isFallback:true,continuity:continuityView(inverseState,q.season,q.inverse?.seriesId)}}
   const n=composeRegional(regions,verified,{now,legacyFundamental:last?.fundamental,legacySeason:last?.season,seasonHint});
   store.saveRegions(regions);
   if(n){publishMarket(n,false,now);settlePending()}else if(q)q={...q,isFallback:true,continuity:continuityView(inverseState,q.season,q.inverse?.seriesId)}
  }catch{if(q)q={...q,isFallback:true}}finally{busy=false;if(repoll){repoll=false;schedule(poll,0)}}
 }
 function setHint(region,rank){
  if(!REGIONS.includes(region)||!Number.isSafeInteger(rank)||rank<1||rank>125000)throw Error("無效排名提示");
  regions.trackers[region].hint=Math.ceil(rank/25);regions.trackers[region].scanning=false;hintRevision[region]++;store.saveRegions(regions);
  if(busy)repoll=true;else schedule(poll,0);
 }
 function updateSentiment({confirmed,requestId,reason,uid,reset}){
  const next=structuredClone(ledger),now=clock();
  if(confirmed!=="yes")throw Error("請確認操作。");
  const changed=reset?appendReset(next,{id:requestId,reason,at:now}):confirmStance(next,{id:requestId,uid,now});
  if(changed){validateLedger(next);if(reset)store.backupLedger("before-sentiment-reset",now);commitLedger(next,null);if(freshQuote(q,now))publishMarket(q,true,now)}
 }
 function switchPosition({confirmed,requestId,uid,from,quantity}){
  const to=from==="long"?"inverse":"long",quantityText=quantity||"";
  if(confirmed!=="yes"||!/^\d+$/.test(quantityText))throw Error("請確認觀眾本人要求並輸入正整數股數。");
  const operationAt=clock(),sw=planSwitch(ledger,{id:"s:"+requestId,uid,from,quantity:Number(quantityText),reference:quoteForInstrument(q,to,operationAt),sourceQuote:quoteForInstrument(q,from,operationAt),sourceContinuity:q?.continuity,at:operationAt,cooldownMs:SWITCH_COOLDOWN,dailyLimit:true});
  if(sw){const next=structuredClone(ledger),projected=executeSwitch(next,sw,q,inverseState,operationAt,"v22");validateLedger(next);if(!ledger.switches?.length)store.backupLedger("before-v8-switches",operationAt);commitLedger(next,projected)}
 }
 return {poll,load,recordEvent,settlePending,setHint,updateSentiment,switchPosition,
  getConfig:()=>config,setConfig:next=>{config=next},setConnection:value=>{connection=value},
  getSnapshot:()=>({q,inverseState,regions,ledger,connection})};
}
