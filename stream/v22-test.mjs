import assert from "node:assert/strict";
import {newLedger,ingest,quoteForInstrument,snapshot} from "./ledger.mjs";
import {newInverse} from "./inverse.mjs";
import {sentimentEpoch,appendReset,confirmStance} from "./sentiment.mjs";
import {directionalFlow,marketQuoteV22,calibratedPremium} from "./flow-v22.mjs";
import {planSwitch,activeLots,SWITCH_COOLDOWN} from "./positions.mjs";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {activitySummary,archiveDaily} from "./market-tape.mjs";
import {makePublicFeed} from "./public-feed.mjs";
const t=Date.parse("2026-12-31T12:00:00+08:00"),raw={region:"GLOBAL",player:"Nagitololz",rank:20,season:158,observedAt:t,isFallback:false,fundamentalPrice:150,primaryRegion:"AP",includedRegions:["AP","US","EU"]},cfg={broadcasterId:"1",rewardUnits:{l:1000,s:10,i:1000,ii:10},rewardProducts:{l:"long",s:"long",i:"inverse",ii:"inverse"},sentiment:true};
let l=newLedger(),p=projectMarket(l,raw,null,newInverse(),{now:t,model:"v22"}),q=p.quote,state=p.state;
let serial=0; const buy=(uid,reward,now=t)=>{
 const id="buy"+(++serial),data={redemptionId:id,user:{id:uid},reward:{id:reward},broadcaster:{id:"1"},status:"FULFILLED",fulfilledEventAt:now};
 const before=q;ingest(l,data,cfg,q,now);const e=l.events["r:"+id];e.state="awaiting_quote";e.reference=null;
 p=completeClaim(l,"r:"+id,q,state,now,"v22");assert(p);q=p.quote;state=p.state;
 const sign=cfg.rewardProducts[reward]==="long"?1:-1;
 assert((q.market.price-before.market.price)*sign>0);assert((q.inverse.price-before.inverse.price)*sign<0);
 assert.equal(e.reference.price,sign===1?q.market.price:q.inverse.price);assert.equal(e.executionBasis,"afterImpact");assert(e.impact.long.points*sign>0);assert(e.impact.inverse.points*sign<0);
 assert.equal(ingest(l,data,cfg,q,now).result,"duplicate");return {e,delta:Math.abs(q.market.price-before.market.price)};
};
const a=buy("1","l"),b=buy("1","l");assert(b.delta<a.delta);buy("2","i");buy("2","ii");buy("3","s");
const before=q,oldEntries=JSON.stringify(l.events),lots=activeLots(l).reduce((n,e)=>n+e.units,0);
const sw=planSwitch(l,{id:"s:transfer00000000000",uid:"1",from:"long",quantity:500,at:t,reference:quoteForInstrument(q,"inverse",t),sourceQuote:quoteForInstrument(q,"long",t),dailyLimit:true,cooldownMs:SWITCH_COOLDOWN});
p=executeSwitch(l,sw,q,state,t,"v22");q=p.quote;state=p.state;
assert(q.market.price<before.market.price&&q.inverse.price>before.inverse.price);assert.equal(sw.reference.price,q.inverse.price);assert.equal(snapshot(l,q,{now:t,instrument:"inverse"}).positions.find(x=>x.units===500).pct,0);assert.equal(JSON.stringify(l.events),oldEntries);assert.equal(lots,activeLots(l).reduce((n,e)=>n+e.units,0));assert.equal(directionalFlow(l,t).switchNet,-1000);
assert.throws(()=>planSwitch(l,{...sw,id:"s:again000000000000",quantity:1,at:t+1,dailyLimit:true}),/今天已成功/);
let summary=activitySummary(l,t);assert.equal(summary.total,3520);assert.equal(summary.sides.long.volume,2510);assert.equal(summary.sides.inverse.volume,1510);assert.equal(summary.sides.long.impactEvents,6);assert.equal(summary.sides.inverse.impactEvents,6);
const pending={...l.events["r:buy1"],uid:"4",state:"awaiting_quote"},cancel={...pending,state:"canceled"};l.events["r:pending"]=pending;l.events["r:canceled"]=cancel;assert.equal(directionalFlow(l,t).claims,5);
const prior=q.market.price;assert.equal(marketQuoteV22(l,raw,t+3600000).price,prior);archiveDaily(state);const oldBars=JSON.stringify(state.dailyBars);
const feed=makePublicFeed(q,state,[],summary,null,true);assert.equal(feed.long.price,q.market.price);assert.equal(feed.inverse.price,q.inverse.price);assert.equal(feed.total,3520);assert.equal(feed.inverse.volume,1510);
// Verify monotonicity for arbitrary pressures and calibrated anchor, including offsets.
for(let r=-5000;r<=5000;r+=100){const f={epochId:"e",pressure:r/(500+Math.abs(r))/3},g={...f,pressure:f.pressure+.001};for(const cal of [null,{epochId:"e",pressure:.1,adjustment:-.01}]){assert(calibratedPremium(g,cal)>calibratedPremium(f,cal));assert(Math.abs(calibratedPremium(f,cal))<.05)}}
// Actual next-day inverse-to-long switch cancels the first switch flow, without changing old buy records.
const next=t+86400000, nextRaw={...raw,observedAt:next};
const copy=structuredClone(l), projected=projectMarket(copy,nextRaw,q,state,{now:next,model:"v22"});
const back=planSwitch(copy,{id:"s:back00000000000000",uid:"1",from:"inverse",quantity:500,at:next,reference:quoteForInstrument(projected.quote,"long",next),sourceQuote:quoteForInstrument(projected.quote,"inverse",next),dailyLimit:true,cooldownMs:SWITCH_COOLDOWN});
const backResult=executeSwitch(copy,back,projected.quote,projected.state,next,"v22");
assert(backResult.quote.market.price>projected.quote.market.price);assert(backResult.quote.inverse.price<projected.quote.inverse.price);assert.equal(directionalFlow(copy,next).switchNet,0);
const monday=Date.parse("2027-01-04T00:00:00+08:00");assert.equal(marketQuoteV22(copy,{...raw,observedAt:monday},monday).crowd.adjustment,0);
const old=projectMarket(l,raw,null,newInverse(),{now:t,model:"v12"});let migrated=projectMarket(l,raw,old.quote,old.state,{now:t,model:"v22"});assert(Math.abs(migrated.quote.market.price-old.quote.market.price)<1e-9);assert.equal(migrated.state.points.length,old.state.points.length+1);assert.equal(migrated.state.points[0].long,old.state.points[0].long);
let migratedAgain=projectMarket(l,raw,migrated.quote,JSON.parse(JSON.stringify(migrated.state)),{now:t,model:"v22"});assert.equal(migratedAgain.quote.market.price,migrated.quote.market.price);
appendReset(l,{id:"reset00000000000000",reason:"test",at:t+10});assert.equal(marketQuoteV22(l,raw,t+10,migrated.state.marketV22Calibration).crowd.adjustment,0);confirmStance(l,{id:"confirm000000000000",uid:"1",now:t+11});assert.equal(marketQuoteV22(l,raw,t+11).price,150);assert.equal(lots,activeLots(l).reduce((n,e)=>n+e.units,0));assert.equal(JSON.stringify(state.dailyBars),oldBars);
console.log("PASS V22: monotonic paired pricing, opposite claim impact, diminishing account weight, net transfer once, no false volume or instant gain, duplicate/pending/canceled exclusion, weekly/manual reset, no-jump migration, immutable holdings and public feed");
