import assert from 'node:assert/strict';
import {officialDisplay,readSpot,readLeveraged,SOURCE} from './official-display.mjs';
const at=Date.parse('2027-01-01T00:10:00+08:00'),season=159,now=at+300001;
const data={source:SOURCE,syncedAt:at,feed:{season,quoteAt:at,observedAt:at-1,fresh:true,inverseSeriesId:season+':'+at,
 long:{price:100,change:0},inverse:{price:100,change:0},regions:[{region:'AP',status:'found',rank:1,weight:1,observedAt:at-1,price:100,change:0}],
 points:[{t:at,long:100,inverse:100}]}};
const summary={collector:'recent',storage:'connected',asOf:at,linked:{symbol:'NAGIL',phase:'listed',price:54.08,pct:0,status:'active',quoteSeason:season,at,listing:{seriesId:'NAGI2-IPO-2027',at,initialPrice:54.08,shareExposure:2,indexExposure:0}}};
const d=officialDisplay();
const load=async value=>d.poll(async(url,options)=>{
 assert.equal(url,'https://hs-global-indices.chi860528.workers.dev/api/market');
 assert.equal(options.headers,undefined);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
 return Response.json(value);
},()=>now);
assert.equal(d.view(now).quote,null);
await load(data);d.summary(summary,now);
assert.equal(d.view(now).quote.observedAt,at-1);
assert.equal(d.view(now).fresh,true);
assert.equal(d.view(at+480000).nagi2.status,'fresh');
assert.equal(d.view(at+480001).nagi2.status,'stale');
assert.equal(readLeveraged(summary,at+480001).status,'stale');
assert.equal(d.view(at+719999).fresh,true);
assert.equal(d.view(at+720001).fresh,false);
assert.equal(d.view(at+720001).nagi2.status,'stale');
assert.equal(d.view(Date.parse('2027-02-01T00:00:00+08:00')).quote,null);
assert.throws(()=>readSpot(data,at-1));
assert.throws(()=>readSpot({...data,feed:{...data.feed,long:{price:180,change:0}}},now));
assert.throws(()=>readSpot({...data,feed:{...data.feed,regions:[]}},now));
assert.throws(()=>readLeveraged({...summary,linked:{...summary.linked,quoteSeason:158}},now));
await load({...data,source:'desktop'});
assert.equal(d.view(now).fresh,false);
assert.equal(d.view(now).quote.market.price,100);
await load({...data,feed:{...data.feed,fresh:false}});
assert.equal(d.view(now).fresh,false);
await load(data);assert(d.view(now).fresh);
await d.poll(async()=>{throw Error('offline')});
assert(!d.view(now).fresh);
assert.equal(d.view(now).quote.observedAt,at-1);
console.log('PASS V33.1 Workers display, stale source, no old prices, real timestamps and month boundary');

// Regression: AP #2 was rejected when NAGIR first received its own premium.
const live=structuredClone(data);
const f=live.feed;
f.regions[0].rank=2;
f.regions.push({region:'US',status:'notFound',weight:0},{region:'EU',status:'notFound',weight:0});
f.long={price:98.363881800351,change:-1.636118199649006,rankContribution:-2.28721945473056,
 crowdContribution:.6511012550815543,supportAdjustment:.006663419579794914};
f.inverse={price:102.65110598475829,change:2.651105984758284,rankContribution:2.28721945473056,
 crowdContribution:.36388653002772386,supportAdjustment:.009986487117851817};
f.points=[{t:at,long:f.long.price,inverse:f.inverse.price}];
const cold=officialDisplay();
const check=async value=>{await cold.poll(async()=>Response.json(value),()=>now);return cold.view(now)};
assert.equal(cold.view(now).quoteIssue,'pending');
assert.equal((await check({source:SOURCE,feed:null})).quoteIssue,'empty');
const accepted=await check(live);
assert.equal(accepted.fresh,true);
assert.equal(accepted.quoteIssue,null);
assert.deepEqual(accepted.regions.map(x=>x.status),['found','notFound','notFound']);
assert.equal(accepted.quote.rank,2);
assert.equal(accepted.quote.inverse.price,f.inverse.price);
assert.equal(accepted.quote.market.price,f.long.price);
assert.equal(accepted.quote.inverse.dayChange,f.inverse.change);
assert.equal(cold.view(at+720001).quoteIssue,'stale');
for(const breakFeed of [
 x=>{delete x.inverse.supportAdjustment},
 x=>{delete x.inverse.supportAdjustment;delete x.long.supportAdjustment},
 x=>x.inverse.supportAdjustment=.020001,
 x=>x.long.supportAdjustment=-.021,
 x=>x.inverse.supportAdjustment='0.01',
 x=>x.inverse.supportAdjustment=0,
 x=>x.long.rankContribution+=.01,
 x=>x.inverse.crowdContribution=0,
 x=>x.inverse.price+=1,
 x=>x.regions[0].rank=0
]){
 const bad=structuredClone(live);breakFeed(bad.feed);
 assert.throws(()=>readSpot(bad,now));
 const held=await check(bad);
 assert.equal(held.quoteIssue,'validation');
 assert.equal(held.fresh,false);assert.equal(held.quote.inverse.price,f.inverse.price);
}
await cold.poll(async()=>{throw Error('offline')});
assert.equal(cold.view(now).quoteIssue,'connection');
assert.equal((await check(live)).fresh,true);
console.log('PASS NAGIR independent support, cold start, invalid / stale / offline and recovery');

// One-minute quotes, five-minute rank collection. A late, failed, or newer
// legacy summary cannot tear an already paired market/leveraged snapshot.
const minute=officialDisplay(),nextAt=at+60000;
const paired={
 ...data,syncedAt:nextAt,
 feed:{...data.feed,quoteAt:nextAt,points:[...data.feed.points,{t:nextAt,long:100,inverse:100}]},
 leveragedSummary:{...summary,asOf:nextAt,linked:{...summary.linked,at:nextAt,underlying:100,price:54.6208,pct:1,supportAdjustment:.01}}
};
const replay=async value=>{await minute.poll(async()=>Response.json(value),()=>now);return minute.view(now)};
minute.summary(summary,now);
const tick=await replay(paired);
assert.equal(tick.fresh,true);
assert.equal(tick.quote.observedAt,at-1);assert.equal(tick.quote.quoteAt,nextAt);
assert.equal(tick.nagi2.observedAt,nextAt);assert.equal(tick.nagi2.status,'fresh');
assert.equal(tick.nagi2.price,54.6208);
for(const independent of [summary,null,{...summary,asOf:now,linked:{...summary.linked,at:now}}]){
 minute.summary(independent,now);
 assert.deepEqual(minute.view(now).nagi2,tick.nagi2);
}
assert.equal(minute.view(at-1+480000).nagi2.status,'fresh');
assert.equal(minute.view(at-1+480001).nagi2.status,'stale');
assert.equal(minute.view(at-1+480001).fresh,true);
const mixed=structuredClone(paired);
mixed.feed.regions.push({...mixed.feed.regions[0],region:'US',observedAt:at-90000,weight:0});
await replay(mixed);
assert.equal(minute.view(at-90000+480001).nagi2.status,'stale');
assert.equal(minute.view(at-90000+720001).fresh,false);
for(const patch of [{at},{underlying:99},{quoteSeason:158},{supportAdjustment:'0.01'},{supportAdjustment:-.021},{listing:null}]){
 const bad=structuredClone(paired);Object.assign(bad.leveragedSummary.linked,patch);
 const v=await replay(bad);
 assert.equal(v.fresh,true);assert.equal(v.nagi2.price,null);
}
const paused=structuredClone(paired);paused.leveragedSummary.linked.status='stale';
assert.equal((await replay(paused)).nagi2.status,'stale');
assert.equal((await replay(paired)).nagi2.status,'fresh');
assert.equal((await replay(data)).fresh,false);
assert.equal(minute.view(now).nagi2.status,'stale');
const full=structuredClone(paired);
full.feed.points=Array.from({length:1450},(_,i)=>({t:nextAt-(1449-i)*60000,long:100,inverse:100}));
full.feed.intraday=full.feed.points.map(p=>[p.t,100,100,null,null]);
const fullTick=await replay(full);
assert.equal(fullTick.points.length,1440);assert.equal(fullTick.intraday.length,1440);
assert.equal(fullTick.points.at(-1).t,nextAt);
const fallback=structuredClone(paired);delete fallback.leveragedSummary;
const legacy=officialDisplay();
await legacy.poll(async()=>Response.json(fallback),()=>now);
legacy.summary(paired.leveragedSummary,now);
assert.equal(legacy.view(now).nagi2.status,'fresh');
assert.equal(legacy.view(now).nagi2.price,54.6208);
console.log('PASS paired minute OBS quotes, same timestamp, late summaries, rank expiry, 1440 samples and legacy fallback');
