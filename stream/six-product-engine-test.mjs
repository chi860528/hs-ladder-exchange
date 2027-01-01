import assert from "node:assert/strict";
import {newRegions,composeRegional,composeRegionalFair} from "./regions.mjs";

const start=Date.parse("2027-01-31T23:59:00+08:00"),now=start+60_000;
const rank=(region,season,observedAt=now)=>({region,season,observedAt,rank:region==="AP"?27:2});
for(const compose of [composeRegional,composeRegionalFair]){
 const state=newRegions();
 const initial=compose(state,{AP:rank("AP",159,start),US:rank("US",159,start)},{now:start});
 assert.equal(initial.season,159);
 assert.deepEqual(initial.includedRegions,["AP","US"]);
 const before=structuredClone(state);
 const US=rank("US",160);
 assert.equal(compose(state,{US},{now}),null);
 assert.equal(compose(state,{US,AP:rank("AP",160,now-121_000)},{now}),null);
 assert.deepEqual(state,before);
 const confirmed=compose(structuredClone(state),{AP:rank("AP",160),US},{now});
 assert.equal(confirmed.season,160);
 assert.deepEqual(confirmed.includedRegions,["AP","US"]);

 // A verified AP page without this player's rank still supplies seasonHint.
 // Fixed monthly weights remain intact in fair pricing, with US as the source.
 const noRank=compose(state,{US},{now,seasonHint:160});
 assert.equal(noRank.season,160);
 assert.equal(noRank.primaryRegion,"US");
 assert.deepEqual(noRank.includedRegions,compose===composeRegional?["US"]:["AP","US"]);
 assert.equal(noRank.isFallback,false);

 const usOnly=newRegions();
 compose(usOnly,{US:rank("US",159,start)},{now:start});
 assert.equal(compose(usOnly,{US},{now}).season,160);
}
const fair=newRegions();
composeRegionalFair(fair,{AP:rank("AP",159,start),US:rank("US",159,start)},{now:start});
assert.equal(composeRegionalFair(fair,{US:rank("US",159)},{now}).season,159);
console.log("PASS legacy and fair pricing require AP confirmation for rollover, preserving verified unranked AP and US quotes");

// Exercise the same desktop engine the host instantiates, with no account,
// timer, HTTP server or disk. The fake store represents committed frames.
import {createMarketEngine} from "./market-core.mjs";
import {newLedger} from "./ledger-core.mjs";
import {newInverse} from "./inverse.mjs";
import {newProductSupportLedger,supportSummary} from "./support-ledger.mjs";
import {supportSymbols} from "./support-contract.mjs";
{
 let clock=start,submitted=0,accepted=0,published=0,fail=false;
 const ids=Object.fromEntries(supportSymbols.map((s,i)=>[s,String(i+1).repeat(36)]));
 const state={ledger:newLedger(),regions:newRegions(),inverseState:newInverse(),q:null,
  config:{broadcasterId:"1",supportRewardIds:Object.values(ids)},supportLedger:newProductSupportLedger("1",ids,start-100)};
 const seasonByRegion={AP:159,US:159};
 const engine=createMarketEngine({
  store:{isHealthy:()=>true,commit(draft){
   if(fail)throw Error("EIO");
   submitted++;
   const {projected,...frame}=draft;
   if(projected?.changed)frame.inverseState=projected.state;
   if(projected)frame.quote=projected.quote;
   return frame;
  }},
  read:()=>state,accept:frame=>{
   accepted++;
   for(const [k,v] of Object.entries(frame))if(v!==undefined)state[k==="quote"?"q":k]=v;
  },
  clock:()=>clock,supportView:(at,next=state.supportLedger)=>next,guardSupport:()=>{},
  scheduleSupport:()=>{assert.equal(accepted,submitted);published++},
  search:async(_,__,region)=>seasonByRegion[region]?{ok:true,data:{region,seasonId:seasonByRegion[region],
   observedAt:clock,rows:[{rank:10,accountid:"Nagitololz"}],totalPages:1}}:null
 });
 await engine.poll();
 assert.equal(state.q.season,159);
 assert.equal(state.inverseState.marketModel,"v29");
 const vote=s=>({redemptionId:"test_"+s,user:{id:"2"},reward:{id:ids[s]},broadcaster:{id:"1"},
  status:"FULFILLED",redeemedEventAt:start,fulfilledEventAt:start});
 const original=state.supportLedger;
 fail=true;assert.throws(()=>engine.recordEvent(vote("NAGIL")),/EIO/);fail=false;
 assert.equal(state.supportLedger,original);assert.equal(published,0);
 const before=state.q.market.price;
 const inFlight=engine.poll();
 for(const symbol of ["NAGIL",...supportSymbols.filter(s=>s!=="NAGIL")]){
  engine.recordEvent(vote(symbol));engine.recordEvent(vote(symbol));
  if(symbol==="NAGIL")assert.equal(state.q.market.price,before);
 }
 await inFlight;
 assert.equal(published,6);
 const summary=supportSummary(state.supportLedger,clock);
 for(const symbol of supportSymbols)assert.equal(summary.symbols[symbol].up,1);
 assert(state.q.market.price>before);
 // The previous minute can still be inside the TTL, but not inside this season.
 clock=now;
 state.config.rewardUnits={stock:10};
 state.config.rewardProducts={stock:"long"};
 engine.recordEvent({...vote("rollover"),reward:{id:"stock"},redeemedEventAt:clock,fulfilledEventAt:clock});
 const claim=()=>state.ledger.events["r:test_rollover"];
 assert.equal(claim().state,"awaiting_quote");
 assert.equal(claim().reference,null);
 assert.throws(()=>engine.switchPosition({id:"s:rollover_replay_test",uid:"2",from:"long",quantity:1,at:clock}),/有效報價/);
 seasonByRegion.US=160;seasonByRegion.AP=null;
 await engine.poll();
 assert.equal(state.q.season,159);
 assert.equal(state.q.isFallback,true);
 seasonByRegion.AP=160;
 await engine.poll();
 assert.equal(state.q.season,160);
 assert.equal(state.q.isFallback,false);
 assert.equal(claim().state,"granted");
 assert.equal(claim().reference.season,160);
 assert.equal(accepted,submitted);
 console.log("PASS desktop V29 host engine: durable publication, six votes during poll, replay, AP outage and rollover");
}
