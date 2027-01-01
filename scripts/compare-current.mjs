import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
// Usage: node scripts/compare-current.mjs PATH_TO_V33_DESKTOP_CODE
// This imports trusted baseline source modules only. All ledgers are synthetic.
if(process.argv.length!==3)throw Error("Supply a V33 desktop source directory containing stream/.");
const relative=name=>import(new URL("../stream/"+name+".mjs",import.meta.url));
const baseline=name=>import(pathToFileURL(resolve(process.argv[2],"stream",name+".mjs")).href);
async function api(load){
 const modules=await Promise.all(["ledger","positions","sentiment","flow-v29","execution","market-tape","account-performance","inverse","support-ledger"].map(load));
 return Object.assign({},...modules);
}
const old=await api(baseline),v34=await api(relative);
const t=Date.parse("2027-01-03T23:59:30+08:00"),r="00000000-0000-0000-0000-000000000001";
let checks=0,seed=5892;
const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
for(let trial=0;trial<120;trial++){
 let now=t+trial*100,price=70+random(160),season=159,model=trial%2?"v22":"v29";
 const ids=[...Array(4)].map((_,i)=>String(1000+i));
 const states=[old,v34].map(a=>({a,l:a.newLedger(),s:a.newInverse(),q:null,support:a.newSupportLedger("123",r,now)}));
 const call=(f)=>{
  const values=states.map(item=>f(item,item.a));
  assert.deepEqual(values[1],values[0],"result trial "+trial+" check "+checks);checks++;
  for(const p of ["l","s","q","support"]){assert.deepEqual(states[1][p],states[0][p],p+" trial "+trial+" check "+checks);checks++}
 };
 const update=(ctx,projection)=>{
  if(projection){ctx.q=projection.quote;ctx.s=projection.state}
  return projection;
 };
 const quote=()=>call((ctx,a)=>update(ctx,a.projectMarket(ctx.l,{region:"GLOBAL",rank:20,primaryRegion:"AP",includedRegions:["AP","EU"],player:"Nagitololz",observedAt:now,season,fundamentalPrice:price},ctx.q,ctx.s,{model,support:ctx.support,now})));
 const marks=()=>call(({l,q,s},a)=>[a.directionalFlowV29(l,now),a.accountPerformances(l,q,now),a.accountPerformance(l,ids[trial%4],q,now),a.snapshot(l,q,{now}),a.snapshot(l,q,{instrument:"inverse",now}),a.activeLots(l),a.attribution(q,s.points),a.activitySummary(l,now)]);
 quote();
 for(let i=0;i<4;i++){
  now+=100;
  const units=100+random(9900),uid=ids[i],instrument=i%2===0?"long":"inverse",rewardId=r,key="r:abc"+i;
  call((ctx,a)=>{
   const event={redemptionId:"abc"+i,redeemedEventAt:now-50,fulfilledEventAt:now,user:{id:uid},reward:{id:rewardId},broadcaster:{id:"123"},status:"FULFILLED"};
   const result=a.ingest(ctx.l,event,{rewardUnits:{[r]:units},rewardProducts:{[r]:instrument},broadcasterId:"123"},null,now);
   const support=a.recordSupport(ctx.support,{...event,redemptionId:"support"+i,userInput:["NAGIL 看好","NAGI 看好","NAGIR 看淡","NAGI 看淡"][i]},now);
   ctx.support=support.ledger;
   return [result,support.result,update(ctx,a.completeClaim(ctx.l,key,ctx.q,ctx.s,now,model,ctx.support))];
  });
  marks();
 }
 const close=(uid,from,quantity)=>{
  now++;
  call(({l,q},a)=>{
   const cl=a.planClose(l,{id:"c:"+(l.closes?.length?"f":"b").repeat(16),uid,from,quantity,sourceQuote:a.quoteForInstrument(q,from,now),at:now});
   (l.closes??=[]).push({...cl,sentimentEpoch:a.sentimentEpoch(l,now).id});
  });
  marks();
 };
 close(ids[0],"long",10);
 model="v29";now+=333;price+=random(10);quote();
 const swqty=10+random(20);
 call((ctx,a)=>{
  const sw=a.planSwitch(ctx.l,{id:"s:"+"x".repeat(18),uid:ids[0],from:"long",quantity:swqty,reference:a.quoteForInstrument(ctx.q,"inverse",now),sourceQuote:a.quoteForInstrument(ctx.q,"long",now),at:now});
  return update(ctx,a.executeSwitch(ctx.l,sw,ctx.q,ctx.s,now,model,ctx.support));
 });
 close(ids[0],"inverse",5);
 now+=35000;price+=random(70)-30;quote();marks();
 season++;now+=36000;price+=random(69)-30;quote();marks();
 now+=90000;quote();marks();
}
console.log("PASS",checks,"observations over 120 V33–V34 seeded scenarios with migration, redemption, ranked prices, support, FIFO, season, midnight and weekly reset");
