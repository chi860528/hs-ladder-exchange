import assert from "node:assert/strict";
import * as legacyLedger from "./ledger.mjs";
import * as legacyPositions from "./positions.mjs";
import {newLedger,entryUnits,entryInstrument,ingest,settleAwaiting} from "./ledger-core.mjs";
import {snapshot} from "./ledger-snapshot.mjs";
import {freshQuote,quoteForInstrument,comparableReference,fallbackQuote,isSameSeries,isSwitchSourceComparable,isValidReference} from "./quote.mjs";
import {validRef as certifiedRef} from "./continuity-schema.mjs";
import {activeLots} from "./lots.mjs";
import {planSwitch,switchable,switchedToday,SWITCH_COOLDOWN} from "./switch-planner.mjs";
import {localDay,TAIPEI_OFFSET_MS,DAY_MS} from "./time.mjs";

assert.strictEqual(legacyLedger.snapshot,snapshot);
assert.strictEqual(legacyLedger.ingest,ingest);
assert.strictEqual(legacyLedger.entryUnits,entryUnits);
assert.strictEqual(legacyLedger.quoteForInstrument,quoteForInstrument);
assert.strictEqual(legacyPositions.activeLots,activeLots);
assert.strictEqual(legacyPositions.planSwitch,planSwitch);
assert.strictEqual(legacyPositions.localDay,localDay);
assert.deepEqual([entryUnits({units:0}),entryUnits({units:1.2}),entryUnits({units:7}),entryInstrument({instrument:"unknown"})],[1,1,7,"long"]);

const now=Date.parse("2026-12-31T15:59:59Z"),q={rank:12,region:"AP",player:"Nagitololz",season:159,observedAt:now,isFallback:false,market:{price:110},inverse:{season:159,observedAt:now,price:125,seriesId:"new"}};
const current=quoteForInstrument(q,"inverse",now);
const old={season:159,price:100,observedAt:now-50,seriesId:"old"};
const historicalContinuity={seasons:[158],inverseSeriesIds:["old"]};
// Preserve the two historical comparability contracts; do not accidentally use
// snapshot's paired continuity test for the switch source-average computation.
assert.equal(isSameSeries(old,current,"inverse",historicalContinuity),false);
assert.equal(isSwitchSourceComparable(old,current,"inverse",historicalContinuity),true);
assert.equal(comparableReference(old,{...q,continuity:historicalContinuity},"inverse",now),null);
assert.deepEqual(comparableReference(old,{...q,continuity:{seasons:[159],inverseSeriesIds:["old"]}},"inverse",now),current);
assert.equal(isSameSeries({...old,season:158,seriesId:"new"},current,"inverse",{seasons:[158],inverseSeriesIds:[]}),false);
assert.equal(isSwitchSourceComparable({...old,season:158,seriesId:"new"},current,"inverse",{seasons:[158],inverseSeriesIds:[]}),true);
assert.equal(isSameSeries({...old,season:158},current,"long",historicalContinuity),true);
assert.equal(isSwitchSourceComparable({...old,season:157},current,"inverse",historicalContinuity),false);
// Ledger position validation historically accepts legacy timestamp/sign and empty
// series values; monthly certified evaluation uses a stricter contract.
const legacyRef={season:159,price:100,observedAt:-1,seriesId:""};
assert.equal(isValidReference(legacyRef,"inverse"),true);
assert.equal(certifiedRef(legacyRef,"inverse"),false);
assert.equal(isValidReference({...legacyRef,price:0},"inverse"),false);
assert.equal(isValidReference({...legacyRef,seriesId:null},"inverse"),false);

assert(freshQuote(q,now+120000));
assert(!freshQuote(q,now+120001));
assert(!freshQuote(q,now-2001));
assert(!freshQuote({...q,isFallback:true},now));
assert.equal(quoteForInstrument(q,"inverse",now+120001),null);
assert.deepEqual(fallbackQuote(q,"inverse"),{rank:12,season:159,observedAt:now,price:125});
assert.equal(fallbackQuote(null),null);
const cfg={broadcasterId:"123",rewardUnits:{a:5},rewardProducts:{a:"inverse"}};
const claim={redemptionId:"pending",broadcaster:{id:"123"},reward:{id:"a"},user:{id:"1"},status:"FULFILLED"};
const ledger=newLedger();
assert.deepEqual(ingest(ledger,claim,cfg,{...q,isFallback:true},now),{result:"awaiting_quote"});
assert.equal(snapshot(ledger,q,{instrument:"inverse",now}).pending,1);
assert.equal(settleAwaiting(ledger,{...q,isFallback:true},now),0);
assert.equal(settleAwaiting(ledger,q,now),1);
assert.equal(snapshot(ledger,q,{instrument:"inverse",now}).portfolio.marketValue,625);
const stale=snapshot(ledger,q,{instrument:"inverse",now:now+120001});
assert.equal(stale.fresh,false);assert.equal(stale.portfolio.marketValue,null);assert.deepEqual(stale.quote,fallbackQuote(q,"inverse"));

const replay={events:{"r:b":{uid:"1",state:"granted",alias:"A",instrument:"inverse",units:2,reference:old,seenAt:now}, "r:a":{uid:"1",state:"granted",alias:"A",instrument:"inverse",units:4,reference:old,seenAt:now-1}, "r:c":{uid:"2",state:"granted",alias:"B",reference:old,seenAt:now}},switches:[]};
const before=structuredClone(replay),ref=quoteForInstrument(q,"long",now);
const args={id:"s:aaaabbbbccccdddd",uid:"1",from:"inverse",quantity:5,reference:ref,sourceQuote:current,sourceContinuity:historicalContinuity,at:now};
const sw=planSwitch(replay,args);
assert.deepEqual(sw.consumed.map(({lotId,units})=>({lotId,units})),[{lotId:"r:a",units:4},{lotId:"r:b",units:1}]);
assert.equal(sw.sourceAverage,100);assert.equal(sw.sourcePct,25);
assert.deepEqual(replay,before);
replay.switches.push(sw);
const lots=activeLots(replay);
assert.deepEqual(lots.map(({lotId,units})=>[lotId,units]),[["r:b",1],["r:c",1],[sw.id,5]]);
assert.deepEqual(replay.events,before.events);
assert.equal(planSwitch(replay,args),null);
assert.throws(()=>activeLots({...replay,switches:[sw,{...sw,id:"s:eeeeffffgggghhhh",consumed:[{lotId:"r:b",units:2}]}]}),/換邊紀錄不符或持股不足/);
assert.throws(()=>activeLots({...replay,switches:[sw,sw]}),/換邊紀錄不符或持股不足/);
assert.equal(switchedToday(replay,"1",now),true);
assert.equal(switchedToday(replay,"1",now+1000),false);
assert.equal(localDay(now+1000),localDay(now)+1);
assert.equal(TAIPEI_OFFSET_MS,28800000);assert.equal(DAY_MS,86400000);
assert(!switchable(lots.at(-1),now+SWITCH_COOLDOWN-1));
assert(switchable(lots.at(-1),now+SWITCH_COOLDOWN));
console.log("PASS ledger/positions refactor: compatibility exports, distinct legacy/certified references and series policy, stale and awaiting quotes, FIFO integrity and Taipei time boundaries");
