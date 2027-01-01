import assert from "node:assert/strict";
import {limitDailyPopularity,marketQuoteV29,DAILY_POPULARITY_LIMIT} from "./flow-v29.mjs";
import {projectMarket,completeClaim} from "./execution.mjs";
import {advanceInverse,newInverse,taipeiDay} from "./inverse.mjs";
import {attribution} from "./market-tape.mjs";
import {newLedger} from "./ledger.mjs";
import {sentimentEpoch} from "./sentiment.mjs";
const t=Date.parse("2027-01-05T10:00:00+08:00"),y=Date.parse("2027-01-04T23:48:00+08:00"),D=86400000,season=159;
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const market=(F,A)=>({model:"v29",fundamental:F,price:F*(1+A),crowd:{adjustment:A}});
const fixture=(baseF,baseP,now=y,currentSeason=season)=>{
 const state=newInverse(),raw={region:"GLOBAL",player:"Nagitololz",rank:20,season:currentSeason,observedAt:now,quoteAt:now,isFallback:false,fundamentalPrice:baseF,market:{fundamental:baseF,price:baseP,model:"v29"}};
 raw.inverse=advanceInverse(state,raw,now);state.marketModel="v29";
 return {state,raw};
};
const low=fixture(100,95),high=fixture(100,105);
const u=limitDailyPopularity(market(120,.05),low.state,season,t),d=limitDailyPopularity(market(80,-.05),high.state,season,t);
near(u.market.price,118.75);near(u.market.crowd.popularityLimit.dailyContribution,.05);assert.equal(u.market.crowd.popularityLimit.status,"upper");
near(d.market.price,78.75);near(d.market.crowd.popularityLimit.dailyContribution,-.05);assert.equal(d.market.crowd.popularityLimit.status,"lower");
assert.equal(limitDailyPopularity(market(100,-.0025),low.state,season,t).market.crowd.popularityLimit.status,"upper","an exact limit is a limit even before an excess order");
assert.equal(u.dailyBase.at,y);assert.equal(d.dailyBase.price,105);
const rankOnly=limitDailyPopularity(market(140,0),fixture(100,100).state,season,t);near(rankOnly.market.price,140);near(rankOnly.market.crowd.popularityLimit.dailyContribution,0);
const noAbsoluteOvershoot=limitDailyPopularity(market(100,.4),fixture(100,100).state,season,t);assert(noAbsoluteOvershoot.market.price<=105+1e-9);
// Actual projectMarket path: prior close premium is -5%, today's accepted buying attempts push to the cap.
const l=newLedger(),epoch=sentimentEpoch(l,t).id;
for(let i=0;i<100;i++)l.events["r:"+i]={uid:String(i+1),alias:"test",instrument:"long",units:100000,state:"granted",reference:{season,price:100,observedAt:y},referenceAt:t-100,fulfilledAt:t-100,seenAt:t-100,sentimentEpoch:epoch};
const q={...low.raw,observedAt:t,fundamentalPrice:120};
let r=projectMarket(l,q,low.raw,low.state,{now:t,model:"v29"});assert(r);near(r.quote.market.price,118.75);near(attribution(r.quote,r.state.points).long.crowd,5);near(attribution(r.quote,r.state.points).inverse.crowd,-5);near(attribution(r.quote,r.state.points).long.rank,20);
assert.equal(r.state.marketV29DailyBase.at,y);
const oldLedgerBytes=JSON.stringify(l),oldPrice=r.quote.market.price;
for(let i=1;i<=100;i++){
 const tick=t+i*1000,latest={...q,observedAt:tick};
 r=projectMarket(l,latest,r.quote,r.state,{now:tick,model:"v29"});
 assert(r);near(r.quote.market.price,oldPrice);near(attribution(r.quote,r.state.points).long.crowd,5);assert.equal(r.state.marketV29DailyBase.at,y);
}
assert.equal(JSON.stringify(l),oldLedgerBytes,"pricing never mutates original ledger or invents trades");
// At the cap, genuine new recognition remains recorded but cannot move price farther.
const when=t+101000;l.events["r:new"]={uid:"999",alias:"new",instrument:"long",units:1000,state:"awaiting_quote",reference:null,fulfilledAt:when,seenAt:when};
const claim=completeClaim(l,"r:new",r.quote,r.state,when,"v29");assert(claim);assert.equal(l.events["r:new"].state,"granted");near(claim.quote.market.price,oldPrice);near(l.events["r:new"].impact.long.points,0);near(attribution(claim.quote,claim.state.points).long.crowd,5);
// Persisted base is enough when intraday points have been pruned.
const reduced={...claim.state,points:claim.state.points.filter(p=>p.t!==y)};
const tick=t+102000,again=projectMarket(l,{...q,observedAt:tick},claim.quote,reduced,{now:tick,model:"v29"});assert(again);near(attribution(again.quote,again.state.points).long.crowd,5);assert.equal(again.state.marketV29DailyBase.at,y);
const missing={...reduced,marketV29DailyBase:null},frozen=limitDailyPopularity(market(150,-.04),missing,season,tick);
assert.equal(frozen.market.crowd.popularityLimit.status,"anchor-missing");assert.equal(frozen.market.crowd.popularityLimit.dailyContribution,null);
near(frozen.market.price/150,reduced.points.at(-1).long/reduced.points.at(-1).fundamental);
// Next observed day uses the last actual day's close, not the old daily limit anchor.
const tomorrow=t+D,next=projectMarket(l,{...q,observedAt:tomorrow},again.quote,again.state,{now:tomorrow,model:"v29"});
assert(next);assert.equal(next.state.marketV29DailyBase.at,again.quote.quoteAt);assert.equal(next.state.marketV29DailyBase.day,taipeiDay(tomorrow));assert(Math.abs(attribution(next.quote,next.state.points).long.crowd)<=5+1e-9);
// No fictitious midnight, no cross-season rank jump: new series first actual observation establishes its basis.
const first=projectMarket(newLedger(),{...q,observedAt:t},null,newInverse(),{now:t,model:"v29"});
assert.equal(first.state.marketV29DailyBase.at,t);near(first.quote.market.crowd.popularityLimit.dailyContribution,0);
const midnight=Date.parse("2027-01-06T00:00:00+08:00"),lastDay=projectMarket(newLedger(),{...q,observedAt:midnight-1},null,newInverse(),{now:midnight-1,model:"v29"});
const unchanged=projectMarket(newLedger(),lastDay.quote,lastDay.quote,lastDay.state,{now:midnight+1,event:true,model:"v29"});
assert.equal(unchanged.changed,false);assert.equal(unchanged.quote.quoteAt,lastDay.quote.quoteAt);assert.equal(unchanged.quote.market.crowd.popularityLimit.day,lastDay.quote.market.crowd.popularityLimit.day);
const bridged=projectMarket(l,{...q,season:160,observedAt:tomorrow},again.quote,again.state,{now:tomorrow,model:"v29"});
assert(bridged);assert.equal(bridged.state.marketV29DailyBase.season,160);assert.equal(bridged.state.marketV29DailyBase.at,bridged.quote.quoteAt);near(bridged.quote.market.price,again.quote.market.price);near(bridged.quote.market.crowd.popularityLimit.dailyContribution,0);
console.log("PASS popularity daily +/-5 percentage points, absolute premium cap, rank-only unbounded, repeated updates non-compounding, zero additional impact at limit, retained actual baseline, next day/season reset, no fabricated trades");
