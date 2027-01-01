import assert from "node:assert/strict";
import {taipeiDayIndex,taipeiWeekStart,localDay} from "./time.mjs";
import {weekStart,sentimentEpoch,appendReset,confirmStance,sentimentAccounts,marketQuoteV10,V10_PARAMS} from "./sentiment.mjs";
import {projectBreadth,priceBreadth} from "./breadth.mjs";
import {projectMarket} from "./execution.mjs";
import {newInverse} from "./inverse.mjs";
import {EPS} from "./quote.mjs";
const monday=Date.parse("2027-01-04T00:00:00+08:00"),now=monday+100;
assert.equal(taipeiWeekStart(monday),monday);
assert.equal(taipeiWeekStart(monday-1),monday-7*86400000);
assert.equal(weekStart(monday-1),taipeiWeekStart(monday-1));
assert.equal(taipeiDayIndex(monday)-localDay(monday-1),1);
assert(Object.isFrozen(V10_PARAMS));assert.deepEqual(V10_PARAMS,{switchWeight:.5,maxAdjustment:.05,smoothingAccounts:4});
const ledger={events:{"r:user":{uid:"1",alias:"one",units:100,instrument:"long",state:"granted",reference:{season:159,price:100,observedAt:now},fulfilledAt:now,seenAt:now}},switches:[]};
const reset="reset_test_000000001",stance="stance_test_00000001";
assert(appendReset(ledger,{id:reset,reason:"test",at:now}));
assert(confirmStance(ledger,{id:stance,uid:"1",now:now+1}));
assert(!confirmStance(ledger,{id:stance,uid:"1",now:now+1}));
const view=sentimentAccounts(ledger,now+1);
assert.equal(view.epoch.id,sentimentEpoch(ledger,now+1).id);
assert.equal(view.accounts.get("1").net,1);
const raw={region:"AP",player:"Nagitololz",rank:20,season:159,observedAt:now+1,isFallback:false};
const noRecompute={get events(){throw Error("recomputed sentiment read model")}};
assert.deepEqual(projectBreadth(noRecompute,{},now+1,view),projectBreadth(ledger,{},now+1));
assert.deepEqual(marketQuoteV10(noRecompute,raw,now+1,view),marketQuoteV10(ledger,raw,now+1));
for(const model of ["v10","v11","v12","v22"]){
 let reads=0;const instrumented={...ledger,get events(){reads++;return ledger.events}};
 const projected=projectMarket(instrumented,raw,null,newInverse(),{model,now:now+1});
 assert(projected);
 // Two reads in shared activation/Lot snapshot. V11/V12 or V22 may read
 // once more for their distinct flow collectors, but breadth never replays lots.
 assert.equal(reads,model==="v10"?2:3,model);
 assert.equal(projected.quote.market.breadth.bull,1);
}
const prev={marketModel:"v22",season:159,seriesId:"i",long:0,inverse:0};
assert.deepEqual(priceBreadth({...prev,long:EPS,inverse:-EPS},prev),{line:0,advances:0,declines:0,unchanged:2,comparable:true});
assert.deepEqual(priceBreadth({...prev,long:2*EPS,inverse:-2*EPS},prev),{line:0,advances:1,declines:1,unchanged:0,comparable:true});
console.log("PASS sentiment read/write split: Taipei weekly boundary, frozen model constants, one sentiment snapshot per projection, EPS edges");
