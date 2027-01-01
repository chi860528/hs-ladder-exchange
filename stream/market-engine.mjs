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
 const healthy=()=>store.isHealthy(),requireHealthy=()=>{if(!healthy())throw Error("行情交易儲存已停止；請重新啟動完成復原。")};
 // Stage every changed image before durable intent, publish only after the
 // transaction finishes. An ambiguous write freezes the old view until restart.
 function commit({nextLedger,projected,nextRegions,closedInverse,nextQuote}={}){
  const nextInverse=projected?.changed?projected.state:closedInverse;
  if(projected?.changed)archiveDaily(nextInverse);
  store.commitMarket({ledger:nextLedger,inverseState:nextInverse,regions:nextRegions});
  if(nextLedger!==undefined)ledger=nextLedger;
  if(nextInverse!==undefined)inverseState=nextInverse;
  if(nextRegions!==undefined)regions=nextRegions;
  if(projected)q=projected.quote;else if(nextQuote!==undefined)q=nextQuote;
 }
 function load(b,units,products){
  requireHealthy();
  const nextLedger=store.prepareLedger(b,units,products),now=clock();
  const projected=freshQuote(q,now)?projectMarket(nextLedger,q,q,inverseState,{event:true,now,model:"v22"}):null;
  commit({nextLedger,projected});
 }
 function recordEvent(data){
  if(!config)return;
  requireHealthy();
  const now=clock(),key="r:"+data.redemptionId;
  if(ledger.events[key]?.state==="awaiting_quote"&&data.status==="FULFILLED")return;
  const next=structuredClone(ledger),r=ingest(next,data,config,q,now);
  if(["ignored","duplicate","conflict"].includes(r.result))return;
  let projected=null;
  if(r.result==="granted"||r.result==="awaiting_quote"){const e=next.events[key];e.state="awaiting_quote";e.reference=null;projected=completeClaim(next,key,q,inverseState,now,"v22")}
  commit({nextLedger:next,projected});
 }
 function settlePending(){
  requireHealthy();
  const keys=Object.keys(ledger.events).filter(k=>ledger.events[k].state==="awaiting_quote").sort((a,b)=>(ledger.events[a].fulfilledAt||0)-(ledger.events[b].fulfilledAt||0));
  for(const key of keys){const next=structuredClone(ledger),projected=completeClaim(next,key,q,inverseState,clock(),"v22");if(projected)commit({nextLedger:next,projected})}
 }
 async function poll(){if(busy||!healthy())return;busy=true;
  try{
   const observed=await Promise.all(REGIONS.map(async region=>{const t=structuredClone(regions.trackers[region]),rev=hintRevision[region];try{return [region,await search(worker,origin,region,t),rev]}catch{return [region,null,rev]}}));
   if(observed.some(([region,,rev])=>rev!==hintRevision[region]))return;
   if(!healthy())return;
   const now=clock(),nextRegions=structuredClone(regions),verified={};
   for(const [region,r] of observed){const n=processRegional(nextRegions,region,r,now);if(n)verified[region]=n}
   const last=inverseState.points.at(-1);
   // A valid page without the named player may establish a season; a transport failure cannot.
   const official=Object.fromEntries(observed.filter(([region,r])=>(verified[region]||nextRegions.trackers[region].status==="notFound")&&!r.data.isFallback&&Number.isSafeInteger(r.data.seasonId)).map(([region,r])=>[region,r.data.seasonId]));
   const pending=continuityState(inverseState).closes.find(c=>c.season===last?.season&&c.openedAt===null);
   const candidate=official.AP??(!nextRegions.basket?.members?.includes("AP")?Math.max(0,...Object.values(official)):null);
   const seasonHint=Math.max(pending?.nextSeason??0,candidate??0)||null;
   let closedInverse,nextQuote=q;
   if(last&&seasonHint>last.season){
    const draft=structuredClone(inverseState);
    if(markSeasonClose(draft,seasonHint,now)){closedInverse=draft;if(q)nextQuote={...q,isFallback:true,continuity:continuityView(draft,q.season,q.inverse?.seriesId)}}
   }
   const draft=closedInverse??inverseState;
   const n=composeRegional(nextRegions,verified,{now,legacyFundamental:last?.fundamental,legacySeason:last?.season,seasonHint});
   const projected=n?projectMarket(ledger,n,nextQuote,draft,{now,model:"v22"}):null;
   if(!projected){
    // Never commit a newly composed basket without its corresponding quote.
    nextRegions.basket=regions.basket;
    if(nextQuote)nextQuote={...nextQuote,isFallback:true,continuity:continuityView(draft,nextQuote.season,nextQuote.inverse?.seriesId)};
   }
   commit({projected,nextRegions,closedInverse,nextQuote});
   // Each settlement owns its durable claim + price impact. Pending claims
   // remain durable and may be settled on the next valid poll after restart.
   if(projected)settlePending();

  }catch{if(q)q={...q,isFallback:true}}finally{busy=false;if(repoll){repoll=false;schedule(poll,0)}}
 }
 function setHint(region,rank){
  if(!REGIONS.includes(region)||!Number.isSafeInteger(rank)||rank<1||rank>125000)throw Error("無效排名提示");
  requireHealthy();const nextRegions=structuredClone(regions);
  nextRegions.trackers[region].hint=Math.ceil(rank/25);nextRegions.trackers[region].scanning=false;commit({nextRegions});hintRevision[region]++;
  if(busy)repoll=true;else schedule(poll,0);
 }
 function updateSentiment({confirmed,requestId,reason,uid,reset}){
  requireHealthy();
  const next=structuredClone(ledger),now=clock();
  if(confirmed!=="yes")throw Error("請確認操作。");
  const changed=reset?appendReset(next,{id:requestId,reason,at:now}):confirmStance(next,{id:requestId,uid,now});
  if(changed){validateLedger(next);if(reset)store.backupLedger("before-sentiment-reset",now);const projected=freshQuote(q,now)?projectMarket(next,q,q,inverseState,{event:true,now,model:"v22"}):null;commit({nextLedger:next,projected})}
 }
 function switchPosition({confirmed,requestId,uid,from,quantity}){
  requireHealthy();
  const to=from==="long"?"inverse":"long",quantityText=quantity||"";
  if(confirmed!=="yes"||!/^\d+$/.test(quantityText))throw Error("請確認觀眾本人要求並輸入正整數股數。");
  const operationAt=clock(),sw=planSwitch(ledger,{id:"s:"+requestId,uid,from,quantity:Number(quantityText),reference:quoteForInstrument(q,to,operationAt),sourceQuote:quoteForInstrument(q,from,operationAt),sourceContinuity:q?.continuity,at:operationAt,cooldownMs:SWITCH_COOLDOWN,dailyLimit:true});
  if(sw){const next=structuredClone(ledger),projected=executeSwitch(next,sw,q,inverseState,operationAt,"v22");validateLedger(next);if(!ledger.switches?.length)store.backupLedger("before-v8-switches",operationAt);commit({nextLedger:next,projected})}
 }
 return {poll,load,recordEvent,settlePending,setHint,updateSentiment,switchPosition,
  getConfig:()=>config,setConfig:next=>{config=next},setConnection:value=>{connection=value},
  isHealthy:healthy,
  getSnapshot:()=>({q:healthy()?q:q?{...q,isFallback:true}:q,inverseState,regions,ledger,connection:healthy()?connection:"行情交易儲存已停止；請重新啟動完成復原。"})};
}
