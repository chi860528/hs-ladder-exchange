import assert from "node:assert/strict";
import {createMarketEngine} from "./market-engine.mjs";
import {newRegions} from "./regions.mjs";
import {newInverse} from "./inverse.mjs";
import {newLedger} from "./ledger-core.mjs";
import {PLAYER} from "../worker/leaderboard-page.mjs";

const config={broadcasterId:"111",rewardUnits:{test:100},rewardProducts:{test:"long"}};
function setup(){
 let now=Date.parse("2027-01-31T23:58:00+08:00"),responses;
 const engine=createMarketEngine({
  store:{isHealthy:()=>true,commitMarket(){}},clock:()=>now,
  initial:{ledger:{...newLedger(),...config},regions:newRegions(),inverseState:newInverse()},
  search:async(_worker,_origin,region)=>{
   const value=responses[region];
   if(!value)return {ok:false,status:503,data:{region}};
   if(typeof value!=="number")return value;
   return {ok:true,status:200,data:{region,seasonId:value,totalPages:1,observedAt:now,rows:[{accountid:PLAYER,rank:2}]}};
  }
 });
 engine.setConfig(config);
 async function poll(AP,US){
  now+=60_000;
  responses={AP,US};
  await engine.poll();
  return engine.getSnapshot();
 }
 return {poll,redeem:()=>engine.recordEvent({redemptionId:"offline",status:"FULFILLED",broadcaster:{id:"111"},
  reward:{id:"test"},user:{id:"222"},fulfilledEventAt:now}),snapshot:engine.getSnapshot};
}
const {poll,redeem,snapshot}=setup();
const first=await poll(159,159);
assert.deepEqual(first.regions.basket.members,["AP","US"]);
assert.equal(first.q.season,159);
await poll(null,160);
redeem();
const missing={ok:false,status:404,data:{region:"AP",seasonId:160,totalPages:1,checkedPages:[1]}};
for(const state of [
 snapshot(),await poll(159,160),
 await poll({ok:true,data:{region:"AP",seasonId:160,observedAt:0,rows:[{accountid:PLAYER,rank:1}]}},160),
 await poll({...missing,data:{...missing.data,checkedPages:[]}},160)
]){
 assert.deepEqual(state.regions.basket,first.regions.basket);
 assert.equal(state.q.season,159);
 assert.equal(state.q.isFallback,true);
 assert.equal(state.inverseState.continuity.closes.length,0);
 assert.equal(state.ledger.events["r:offline"].state,"awaiting_quote");
 assert.equal(state.ledger.events["r:offline"].reference,null);
}
const live=await poll(160,160);
assert.equal(live.q.isFallback,false);
assert.equal(live.inverseState.continuity.closes.length,1);
assert.equal(live.ledger.events["r:offline"].state,"granted");
assert.equal(live.ledger.events["r:offline"].reference.season,160);

// A valid AP page is authoritative even without a rank. If US isn't ready,
// the durable close still authorizes a later opening during an AP outage.
for(const delay of [false,true]){
 const {poll}=setup();
 await poll(159,159);
 if(delay){
  const closed=await poll(missing,159);
  assert.equal(closed.q.isFallback,true);
  assert.equal(closed.inverseState.continuity.closes[0].openedAt,null);
 }
 const open=await poll(delay?null:missing,160);
 assert.equal(open.q.season,160);
 assert.equal(open.q.isFallback,false);
 assert.equal(open.q.primaryRegion,"US");
 assert.deepEqual(open.regions.basket.members,["AP","US"],"retain fixed monthly weights even when only US has a valid observation");
 assert.equal(open.inverseState.continuity.closes.length,1);
 assert.ok(open.inverseState.continuity.closes[0].openedAt);
 assert.equal((await poll(null,161)).q.season,160,"AP must confirm the next month while it is still a constituent");
 assert.equal((await poll(161,161)).q.season,161);
}
console.log("PASS AP outage defers rollover and claims, verified no-rank page permits immediate or delayed US opening");
