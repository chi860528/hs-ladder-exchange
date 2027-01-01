// Shared V29 engine based on PR #1. One clock per mutation, with reads after
// async boundaries so a vote during a ladder request cannot be rolled back.
import {markSeasonClose,continuityState,continuityView} from "./continuity.mjs";
import {searchRegional} from "./rank-search.mjs";
import {minimumSeason,ladderStatus} from "./ladder-health.mjs";
import {ingest} from "./ledger-core.mjs";
import {freshQuote as quoteWithinTTL,quoteForInstrument} from "./quote.mjs";
import {projectMarket} from "./market-projector.mjs";
import {completeClaim,executeSwitch} from "./order-execution.mjs";
import {planSwitch,SWITCH_COOLDOWN} from "./switch-planner.mjs";
import {validateLedger} from "./migration.mjs";
import {recordSupport} from "./support-ledger.mjs";
import {recordNagi2} from "./nagi2-ledger.mjs";
import {REGIONS,processRegional,composeRegional,composeRegionalFair} from "./regions.mjs";

export const freshQuote=(q,now=Date.now())=>quoteWithinTTL(q,now)&&(now<v29Start||q.season>=minimumSeason(now)&&minimumSeason(q.observedAt)===minimumSeason(now));
const v29Start=Date.parse("2027-01-01T00:00:00+08:00");

export function createMarketEngine({
 store,read,accept,worker,origin,supportView,guardProduct,guardSupport,scheduleSupport,
 clock=Date.now,schedule=setTimeout,search=searchRegional
}){
 const marketModel=(raw,now=clock())=>read().inverseState.marketModel==="v29"||raw?.season>158&&now>=v29Start?"v29":"v22";
 // The store seals one complete durable transaction. Only then can the HTTP
 // handler, OBS and publishers observe the next frame.
 function commitMarket(draft){
  const frame=store.commit(draft);
  accept(frame);
 }
 function saveProduct(next){
  guardProduct(next);
  commitMarket({productLedger:next});
 }
 function saveSupport(next,projected=null){
  guardSupport(next);
  commitMarket({supportLedger:next,projected});
 }
 function validateSupportStart(next,now=clock()){
  const {q,ledger,inverseState}=read();
  if(!freshQuote(q,now)||marketModel(q,now)!=="v29")return;
  const options={event:true,now,model:"v29"};
  const before=projectMarket(ledger,q,q,inverseState,options);
  const after=projectMarket(ledger,q,q,inverseState,{...options,support:next});
  if(!before||!after||Math.abs(before.quote.market.price-after.quote.market.price)>1e-9||Math.abs(q.market.price-after.quote.market.price)>1e-7)
   throw Error("價格連續性尚未確認，請等下一筆行情再試");
 }
 function switchPosition({id,uid,from,quantity,at},beforeFirstSwitch){
  const {q,ledger,inverseState}=read();
  // The planner resolves already-committed IDs before checking a new quote.
  const active=freshQuote(q,at)?q:null;
  const to=from==="long"?"inverse":"long";
  const plan=planSwitch(ledger,{id,uid,from,quantity,reference:quoteForInstrument(active,to,at),sourceQuote:quoteForInstrument(active,from,at),
   sourceContinuity:q?.continuity,at,cooldownMs:SWITCH_COOLDOWN,dailyLimit:true});
  if(!plan)return;
  const next=structuredClone(ledger);
  const projected=executeSwitch(next,plan,q,inverseState,at,marketModel(q,at),supportView(at));
  validateLedger(next);
  if(!ledger.switches?.length)beforeFirstSwitch();
  commitMarket({ledger:next,projected});
 }
 function projectEvent(nextLedger,source=read().supportLedger,now=clock()){
  const {q,inverseState}=read();
  if(!freshQuote(q,now))return null;
  return projectMarket(nextLedger,q,q,inverseState,{event:true,now,model:marketModel(q,now),support:supportView(now,source)});
 }
 function recordEvent(data){
  const {config,supportUnsafe,gapUnsafe,supportLedger,productLedger,productMark,ledger,locked,q,inverseState}=read();
  if(!config)return;
  if(!store.isHealthy()){store.requireHealthy?.();return;}
  if((config?.supportRewardIds||[]).includes(data?.reward?.id)){
   if(supportUnsafe||gapUnsafe||!supportLedger)return;
   const now=clock(),result=recordSupport(supportLedger,data,now);
   if(result.ledger!==supportLedger){
    // Stage the updated vote rather than reading the previously counted total.
    const projected=result.result==="counted"?projectEvent(ledger,result.ledger,now):null;
    saveSupport(result.ledger,projected);
    if(result.result==="counted")scheduleSupport();
   }
   return;
  }
  if(locked)return;
  if(config?.rewardProducts?.[data?.reward?.id]==="leveraged"){
   if(!productLedger)return;const now=clock(),allowed=Object.fromEntries(Object.entries(config.rewardUnits).filter(([id])=>config.rewardProducts[id]==="leveraged")),aliases=new Map(Object.values(ledger.events).map(e=>[e.uid,e.alias]));
   const result=recordNagi2(productLedger,{data,allowed,mark:productMark,now,legacyAliases:aliases});
   if(result.ledger!==productLedger)saveProduct(result.ledger);
   return;
  }
  const now=clock(),key="r:"+data.redemptionId;
  // A fulfilled award waiting for a valid quote is already committed, not a new event.
  if(ledger.events[key]?.state==="awaiting_quote"&&data.status==="FULFILLED")return;
  const active=freshQuote(q,now)?q:null;
  const next=structuredClone(ledger),r=ingest(next,data,config,active,now);
  if(["ignored","duplicate","conflict"].includes(r.result))return;
  let projected=null;
  if(r.result==="granted"||r.result==="awaiting_quote"){const e=next.events[key];e.state="awaiting_quote";e.reference=null;if(active)projected=completeClaim(next,key,active,inverseState,now,marketModel(active,now),supportView(now))}
  commitMarket({ledger:next,projected});
 }
 function settlePending(){
  const {ledger,locked}=read();
  if(locked)return;
  const keys=Object.keys(ledger.events).filter(k=>ledger.events[k].state==="awaiting_quote")
   .sort((a,b)=>(ledger.events[a].fulfilledAt||0)-(ledger.events[b].fulfilledAt||0));
  // Each settlement changes the basis for the next claim.
  for(const key of keys){
   const {ledger,q,inverseState}=read(),now=clock();
   if(!freshQuote(q,now))break;
   const next=structuredClone(ledger);
   const projected=completeClaim(next,key,q,inverseState,now,marketModel(q,now),supportView(now));
   if(projected)commitMarket({ledger:next,projected});
  }
 }
 let busy=false;
 let lastLadderCheck={regions:[],at:null};
 const hintRevision=Object.fromEntries(REGIONS.map(r=>[r,0]));let repoll=false;
 async function poll(){if(busy||!store.isHealthy())return;busy=true;
  try{
   const observed=await Promise.all(REGIONS.map(async region=>{const t=structuredClone(read().regions.trackers[region]),rev=hintRevision[region];try{return [region,await search(worker,origin,region,t,{minSeason:minimumSeason(clock())}),rev]}catch{return [region,null,rev]}}));
   if(!store.isHealthy()||observed.some(([region,,rev])=>rev!==hintRevision[region]))return;
   const {regions,ledger,inverseState,q}=read();
   const at=clock(),floor=at<v29Start?0:minimumSeason(at);
   for(const row of observed)if(row[1]?.data?.seasonId<floor)row[1]=null;
   lastLadderCheck={at,floor,regions:observed.map(([region,r])=>ladderStatus(region,r,at))};
   const nextRegions=structuredClone(regions),verified={};for(const [region,r] of observed){const n=processRegional(nextRegions,region,r,at);if(n)verified[region]=n}
   const last=inverseState.points.at(-1);
   // Even a valid leaderboard with no matching player can establish the new season.
   // AP is the season selector when it is an existing constituent; never infer a
   // new season from a transport error or make an old season fresh again after closing it.
   const official=Object.fromEntries(observed.filter(([region,r])=>(verified[region]||nextRegions.trackers[region].status==="notFound")&&!r.data.isFallback&&Number.isSafeInteger(r.data.seasonId)).map(([region,r])=>[region,r.data.seasonId]));
   const pending=continuityState(inverseState).closes.find(c=>c.season===last?.season&&c.openedAt===null);
   const candidate=official.AP??(!regions.basket?.members?.includes("AP")?Math.max(0,...Object.values(official)):null);
   const seasonHint=Math.max(pending?.nextSeason??0,candidate??0)||null;
   let closedInverse,nextQuote=q;
   if(last&&seasonHint>last.season){
    const draft=structuredClone(inverseState);
    if(markSeasonClose(draft,seasonHint,at)){
     closedInverse=draft;
     if(q)nextQuote={...q,isFallback:true,continuity:continuityView(draft,q.season,q.inverse?.seriesId)};
    }
   }
   const sourceState=closedInverse??inverseState;
   const activateFair=!!nextRegions.fairPricing||at>=v29Start&&(seasonHint>158||Object.values(verified).some(x=>x.season>158));
   const cc=continuityState(sourceState),legacyScale=cc.scaleSeason===last?.season?cc.scale:1;
   const n=(activateFair?composeRegionalFair:composeRegional)(nextRegions,verified,{now:at,legacyFundamental:last?.fundamental,legacySeason:last?.season,legacyScale,seasonHint});
   const projected=n?projectMarket(ledger,n,nextQuote,sourceState,{now:at,model:marketModel(n,at),support:supportView(at)}):null;
   if(!projected){
    // A missing rank may advance the search hints. Never roll a newly composed
    // pricing basis forward without its matching, valid local quote.
    if(n){nextRegions.basket=regions.basket;nextRegions.fairPricing=regions.fairPricing}
    if(nextQuote)nextQuote={...nextQuote,isFallback:true,continuity:continuityView(sourceState,nextQuote.season,nextQuote.inverse?.seriesId)};
   }
   commitMarket({regions:nextRegions,inverseState:closedInverse,projected,quote:nextQuote});
   if(projected)settlePending();
  }catch{
   const {q}=read();
   if(q)accept({quote:{...q,isFallback:true}});
  }finally{
   busy=false;
   if(repoll){repoll=false;schedule(poll,0)}
  }
 }
 function setHint(region,rank){
  if(!REGIONS.includes(region)||!Number.isSafeInteger(rank)||rank<1||rank>125000)throw Error("無效排名提示");
  const next=structuredClone(read().regions);
  next.trackers[region].hint=Math.ceil(rank/25);
  next.trackers[region].scanning=false;
  commitMarket({regions:next});
  hintRevision[region]++;
  if(busy)repoll=true;
  else schedule(poll,0);
 }
 return {commitMarket,saveProduct,saveSupport,settlePending,marketModel,projectEvent,recordEvent,poll,setHint,
  validateSupportStart,switchPosition,get lastLadderCheck(){return lastLadderCheck}};
}
