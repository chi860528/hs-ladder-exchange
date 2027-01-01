import assert from "node:assert/strict";
import {createPositionReadModel} from "./position-read-model.mjs";
import {snapshot,snapshotPair} from "./ledger-snapshot.mjs";
import {adminRows,holderRows} from "./account-projection.mjs";
import {buildAdminViewModel} from "./admin-viewmodel.mjs";
import {sentimentAccounts} from "./sentiment-model.mjs";
import {sentimentEpoch} from "./sentiment-ledger.mjs";
import {planSwitch} from "./switch-planner.mjs";
import {quoteForInstrument} from "./quote.mjs";
import {accountPerformances} from "./account-performance.mjs";

const now=Date.parse("2027-01-01T12:00:00+08:00");
const q={rank:12,region:"AP",player:"Nagitololz",season:159,observedAt:now,market:{price:110},inverse:{price:90,seriesId:"159:new",season:159,observedAt:now}};
const ledger={events:{},switches:[]};
const epoch=sentimentEpoch(ledger,now).id;
for(const [id,uid,alias,units,instrument,state,offset] of [
 ["a","10","Z",100,"long","granted",-1000],["b","10","Z",40,"long","pending",-300],
 ["c","20","B",50,"inverse","granted",-2000],["d","30","C",90,"long","pending",-50],
 ["e","40","A",50,"long","granted",-500],["f","50","D",10,"inverse","canceled",-40]
]){
 const reference=quoteForInstrument(q,instrument,now);
 ledger.events["r:"+id]={uid,alias,state,instrument,units,reference,fulfilledAt:now+offset,seenAt:now+offset,sentimentEpoch:epoch};
}
ledger.switches.push(planSwitch(ledger,{id:"s:0123456789abcdef",uid:"10",from:"long",quantity:20,reference:quoteForInstrument(q,"inverse",now),sourceQuote:quoteForInstrument(q,"long",now),at:now,sentimentEpoch:epoch}));
const untouched=structuredClone(ledger);
// Count real enumerations of the events object, including historical performance
// and history/sentiment scans. No synthetic counter in the production code.
function measure(run){
 let scans=0;
 const tracked={...ledger,events:new Proxy(ledger.events,{ownKeys(target){scans++;return Reflect.ownKeys(target)}})};
 const result=run(tracked);
 return {result,scans};
}
for(const at of [now,now+120001]){
 const legacyPair=measure(l=>({long:snapshot(l,q,{instrument:"long",now:at}),inverse:snapshot(l,q,{instrument:"inverse",now:at})}));
 const sharedPair=measure(l=>snapshotPair(l,q,{now:at}));
 assert.deepEqual(sharedPair.result,legacyPair.result);
 assert.equal(legacyPair.scans,4);
 assert.equal(sharedPair.scans,3);
 assert.equal(sharedPair.result.long.fresh,at===now);
 assert.equal(sharedPair.result.long.recent?.alias,"A");
 const legacyAdmin=measure(l=>({rows:adminRows(l,q,at),sentiment:sentimentAccounts(l,at)}));
 const sharedAdmin=measure(l=>buildAdminViewModel(l,q,at));
 assert.deepEqual(sharedAdmin.result.rows,legacyAdmin.result.rows);
 const {activeCount,totalCount,...sentiment}=sharedAdmin.result.sentiment;
 assert.deepEqual(sentiment,legacyAdmin.result.sentiment);
 assert.equal(activeCount,3);assert.equal(totalCount,3);
 assert.equal(legacyAdmin.scans,5);assert.equal(sharedAdmin.scans,4);
 assert.deepEqual(sharedAdmin.result.rows.map(r=>r.uid),["10","40","20","30","50"]);
 const consumers=(l,readModel)=>({
  long:snapshot(l,q,{instrument:"long",now:at,readModel}),
  inverse:snapshot(l,q,{instrument:"inverse",now:at,readModel}),
  admin:adminRows(l,q,at,readModel),sentiment:sentimentAccounts(l,at,readModel),
  holder:holderRows(l,q,at,readModel)
 });
 const independent=measure(l=>consumers(l)),shared=measure(l=>consumers(l,createPositionReadModel(l)));
 assert.deepEqual(shared.result,independent.result);
 assert.deepEqual(shared.result.holder.map(r=>r.uid),["10","40","20"]);
 assert.equal(independent.scans,12);assert.equal(shared.scans,8);
}
assert.deepEqual(ledger,untouched);
const readModel=createPositionReadModel(ledger);
assert.strictEqual(readModel.getLots(ledger),readModel.getLots(ledger));
assert.throws(()=>readModel.getLots(structuredClone(ledger)),/different ledger/);
const next=structuredClone(ledger);delete next.events["r:e"];
assert.equal(snapshotPair(next,q,{now}).long.units,80);
assert.equal(snapshotPair(ledger,q,{now}).long.units,130);
// Strict position replay rejects malformed switch records; the historical
// performance evaluator is deliberately tolerant. The read model never
// substitutes the strict result for historical calculations.
const invalid={...ledger,switches:[{...ledger.switches[0],units:999}]};
assert.doesNotThrow(()=>accountPerformances(invalid,q,now));
assert.throws(()=>snapshotPair(invalid,q,{now}),/換邊紀錄不符或持股不足/);
assert.throws(()=>buildAdminViewModel(invalid,q,now),/換邊紀錄不符或持股不足/);
console.log("PASS query-scoped position replay: event enumerations snapshot pair 4→3, admin 5→4, five shared consumers 12→8; same ordering, stale behavior, pending visibility and strict replay");
