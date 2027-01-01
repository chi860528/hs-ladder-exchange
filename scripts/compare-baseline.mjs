import assert from "node:assert/strict";
import * as current from "../stream/execution.mjs";

import {newInverse} from "../stream/inverse.mjs";
import {newLedger,quoteForInstrument} from "../stream/ledger.mjs";
import {planSwitch} from "../stream/positions.mjs";
import {appendReset} from "../stream/sentiment.mjs";
import * as newFlow from "../stream/flow.mjs";

import * as newV22 from "../stream/flow-v22.mjs";

import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
if(process.argv.length!==3)throw Error("Usage: node scripts/compare-baseline.mjs /path/to/upstream-checkout");
const baseline=resolve(process.argv[2],"stream");
const original=await import(pathToFileURL(resolve(baseline,"execution.mjs")).href);
const oldFlow=await import(pathToFileURL(resolve(baseline,"flow.mjs")).href);
const oldV22=await import(pathToFileURL(resolve(baseline,"flow-v22.mjs")).href);
const t=Date.parse("2027-01-01T09:00:00+08:00");
const raw=(at,rank,season,global)=>({region:global?"GLOBAL":"AP",player:"Nagitololz",season,rank,observedAt:at,isFallback:false,...(global?{fundamentalPrice:100+(25-rank)*2,primaryRegion:"AP",includedRegions:["AP","US"],regionBaseAt:t,regionBaseReason:"test"}:{})});
let comparisons=0,seed=9822;
const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
for(let trial=0;trial<120;trial++){
 let now=t+trial*10000,season=159,model=["v9","v10","v11","v12","v22","unknown"][trial%6],q1=null,q2=null,s1=newInverse(),s2=newInverse(),l1=newLedger(),l2=newLedger();
 const check=(a,b)=>{assert.deepEqual(a,b,"trial "+trial+" comparison "+comparisons);comparisons++};
 function project(r,opts){
  const a=original.projectMarket(l1,r,q1,s1,opts),b=current.projectMarket(l2,r,q2,s2,opts);
  check(a,b);if(a){q1=a.quote;q2=b.quote;s1=a.state;s2=b.state}
 }
 project(raw(now,20,season,trial%2),{now,model});
 project(raw(now,20,season,trial%2),{now:now+1,model});
 for(let i=0;i<4;i++){
  now+=10;
  const key="r:"+i,e={uid:String(i+1),instrument:i%2?"inverse":"long",alias:"owner"+i,units:50+rnd(2000),state:"awaiting_quote",reference:null,fulfilledAt:now};
  l1.events[key]=structuredClone(e);l2.events[key]=structuredClone(e);
  const a=original.completeClaim(l1,key,q1,s1,now,model),b=current.completeClaim(l2,key,q2,s2,now,model);
  check(a,b);check(l1,l2);if(a){q1=a.quote;q2=b.quote;s1=a.state;s2=b.state}
 }
 const sw=planSwitch(l1,{id:"s:diff_switch_000001",uid:"1",from:"long",quantity:10,sourceQuote:quoteForInstrument(q1,"long",now),reference:quoteForInstrument(q1,"inverse",now),at:now+1});
 now+=1;
 const a=original.executeSwitch(l1,structuredClone(sw),q1,s1,now,model),b=current.executeSwitch(l2,structuredClone(sw),q2,s2,now,model);
 check(a,b);check(l1,l2);q1=a.quote;q2=b.quote;s1=a.state;s2=b.state;
 check(newFlow.purchaseFlow(l2,now),oldFlow.purchaseFlow(l1,now));check(newFlow.switchFlow(l2,now),oldFlow.switchFlow(l1,now));check(newV22.directionalFlow(l2,now),oldV22.directionalFlow(l1,now));
 model="v22";now+=50;project(raw(now,18,season,trial%2),{now,model});
 appendReset(l1,{id:"reset_diff_000000001",reason:"test",at:now+1});appendReset(l2,{id:"reset_diff_000000001",reason:"test",at:now+1});now+=1;
 project(raw(now,18,season,trial%2),{now,model});
 now+=2000;season+=trial%3+1;project(raw(now,30,season,trial%2),{now,model});
 project(raw(now+1,30,season-1,trial%2),{now:now+1,model});
}
console.log("PASS "+comparisons+" exact differential comparisons over 120 sequences across historical models, reset, migration and rollover");
