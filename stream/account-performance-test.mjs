import assert from "node:assert/strict";
import {accountPerformance,accountPerformances} from "./account-performance.mjs";
import {createAccumulator} from "./account-performance/valuation.mjs";
import {buildContinuity} from "./account-performance/continuity.mjs";
import {extractAllOperations,extractUserOperations} from "./account-performance/ledger-adapter.mjs";
import {currentPolicy,statementPolicy,lifetimePolicy,evaluate} from "./account-performance/evaluator.mjs";

const close=(season,nextSeason,closeAt,extra={})=>({season,nextSeason,closeAt,observedAt:closeAt,long:120,inverse:80,seriesId:"i"+season,nextSeriesId:"i"+nextSeason,openedAt:closeAt+1,...extra});
const ref=(season,price,observedAt,seriesId)=>({season,price,observedAt,seriesId});
const q={region:"AP",player:"Nagitololz",rank:10,season:3,observedAt:300,market:{price:140},inverse:{season:3,price:70,seriesId:"i3",observedAt:300},continuity:{closes:[close(1,2,100),close(2,3,200)]}};
const ctx=buildContinuity(q,300);
assert(ctx.isComparable(ref(1,100,1,"i1"),ref(3,70,300,"i3"),"inverse"));
assert(!ctx.isComparable(ref(1,100,1,"i1"),ref(3,70,300,"bad"),"inverse"));
assert(Object.isFrozen(ctx.getPreviousClose(2)));
assert(Object.isFrozen(ctx.getArchivedCloses(36)));
assert.equal(buildContinuity(q,99).closeCount,0);
assert(!buildContinuity({...q,continuity:{closes:[close(1,2,100,{openedAt:null}),close(2,3,200)]}},300).isComparable(ref(1,100,1),ref(3,70,300),"long"));
const acc=createAccumulator();
assert.equal(acc.result().gain,0);
assert.equal(acc.result().pct,null);
acc.add("realized",2,100,101);
acc.add("unrealized",3,100,null);
acc.add("realized",-3,100,101);
assert.deepEqual(acc.result(),{gain:2,realized:2,unrealized:null,pct:1,basis:200,comparableUnits:2,unvaluedUnits:3,partial:true,realizedUnits:2,realizedMissing:0,unrealizedUnits:0,unrealizedMissing:3});
const tiny=createAccumulator();tiny.add("unrealized",1,1,1+1e-10);assert.equal(tiny.result().gain,0);
const missing=createAccumulator();missing.add("realized",1,null,5);assert.equal(missing.result().gain,null);
const grant=(uid,reference,at,extra={})=>({uid,state:"granted",reference,referenceAt:at,units:1,...extra});
const ledger={events:{
 a:grant("a",ref(1,100,10),10),
 b:grant("b",ref(2,120,150),150),
 late:grant("a",ref(3,130,250),250,{fulfilledAt:50}),
 undated:grant("a",ref(3,130,250),null),
 pending:grant("p",ref(3,130,250),250,{state:"pending"}),
 future:grant("b",ref(3,130,301),301)
},switches:[{uid:"a",id:"a-sw",at:200,from:"long",to:"inverse",units:1,reference:ref(2,80,200,"i2"),sourceQuote:ref(2,120,200),consumed:[{lotId:"a",units:1},{lotId:"a",units:1}]}]};
const before=structuredClone(ledger),all=accountPerformances(ledger,q,300);
assert.deepEqual([...all.keys()],["a","b"]);
for(const [uid,p] of all)assert.deepEqual(accountPerformance(ledger,uid,q,300),p);
for(const uid of ["missing","p",null,1])assert.equal(accountPerformance(ledger,uid,q,300),null);
assert.deepEqual(ledger,before);
assert.deepEqual(extractUserOperations(ledger,"a").map(o=>o.id),extractAllOperations(ledger).get("a").map(o=>o.id));
assert.equal(all.get("a").lifetime.unrealizedMissing,1);
assert.equal(all.get("a").current.unrealizedMissing,1);
assert.equal(all.get("a").statements[1].unrealizedMissing,0);
assert.equal(all.get("a").statements[1].realizedUnits,1);
assert.equal(all.get("a").current.realizedUnits,0); // boundary switch: replay, not realized twice.
const ops=extractUserOperations(ledger,"a");
assert.equal(evaluate(ops,{end:300,marks:{long:null,inverse:null},continuity:ctx,policy:lifetimePolicy()}).partial,true);
assert.equal(statementPolicy(3,ctx.getPreviousClose(3),ctx).includes({at:200}),false);
assert.equal(currentPolicy(3,ctx.getPreviousClose(3),ctx).includes({at:201}),true);
// A single-user query scans IDs but must not read another user's payload or evaluate their lots.
const unrelated={uid:"b",state:"granted",get reference(){throw Error("unrelated payload must not be read")}};
const scoped={events:{a:ledger.events.a,b:unrelated},switches:[{uid:"b",get consumed(){throw Error("unrelated switch must not be read")}}]};
assert.deepEqual(accountPerformance(scoped,"a",q,300),accountPerformance({events:{a:ledger.events.a}}, "a",q,300));
const many={...q,season:41,continuity:{closes:Array.from({length:40},(_,i)=>close(i+1,i+2,i+1))}};
const archived=accountPerformance(ledger,"a",many,300);
assert.equal(archived.statements.length,36);assert.equal(archived.omittedStatements,4);assert.equal(archived.statements[0].season,5);
console.log("PASS account-performance modules: accumulator, certified continuity, period boundaries, scope isolation and history cap");
