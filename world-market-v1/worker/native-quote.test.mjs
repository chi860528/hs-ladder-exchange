import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceNative} from './native-quote.mjs';
import {cleanPublicFeed} from './public-feed.mjs';
import {minimumSeason} from './season.mjs';
import {advance,publicSummary} from './engine.mjs';
import {SEED,INITIAL} from './generated.mjs';

const t=Date.parse('2027-01-01T13:23:34+08:00'),tick=300000,day=86400000;
const snap=(at,rank=1)=>({season:minimumSeason(at),at,rows:rank?[{name:'Nagitololz',rank}]:[]});
const ap=(at,rank)=>({AP:snap(at,rank)});
const next=(previous,at,rank=1,support=null)=>advanceNative(previous,ap(at,rank),at,support);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const vote=(at,adjustment=.01)=>({at,fresh:true,listening:true,enabled:true,configured:['NAGI'],
 monitoring:['NAGI'],symbols:{NAGI:{adjustment},NAGIL:{adjustment:-.02},NAGIR:{adjustment:-.02}}});

test('S159 AP #1 lists NAGI and NAGIR without broker or other regions, and activates NAGIL',()=>{
 const raw={AP:snap(t),NA:snap(t+1,null),EU:snap(t+2,null)};
 const a=advanceNative(null,raw,t+3,vote(t));
 assert.deepEqual(a.linked,{price:100,at:t+3,season:159,fresh:true,ranks:{AP:1}});
 assert.deepEqual(a.feed,cleanPublicFeed(a.feed));
 assert.equal(a.feed.observedAt,t);
 assert.equal(a.feed.quoteAt,t+3);
 assert.equal(a.feed.inverse.price,100);
 assert.equal(a.feed.inverseSeriesId,'159:'+(t+3));
 assert.deepEqual(a.feed.regions.map(r=>[r.region,r.rank,r.status,r.weight]),
  [['AP',1,'found',1],['US',null,'notFound',0],['EU',null,'notFound',0]]);
 assert.equal(a.feed.long.volume,null);
 assert.equal(a.feed.total,null);
 const state=advance(SEED,INITIAL,raw,a.linked,t+3,{formalOpen:true,fairness:true});
 const summary=publicSummary(SEED,state);
 const member=summary.members.find(m=>m.id==='H037');
 assert.equal(member.status,'active');
 assert.equal(member.ranks.AP.rank,1);
 assert.equal(member.ranks.AP.season,159);
 assert.equal(summary.linked.status,'active');
 assert.equal(summary.linked.phase,'listed');
 assert.equal(summary.linked.price,54.08);
 assert.equal(summary.linked.quoteSeason,159);
});

test('invalid, stale or ambiguous results cannot list or extend quote history',()=>{
 const a=next(null,t),before=structuredClone(a),other={name:'Other',rank:1};
 for(const s of [null,snap(t,null),snap(t+1),snap(t-480001),snap(t,-1),snap(t,.5),
  {...snap(t),season:158},{...snap(t),season:160},{...snap(t),error:'network'},
  {...snap(t),oldSeasonProbe:true},{...snap(t),isFallback:true},
  {...snap(t),rows:[other]},{...snap(t),rows:[...snap(t).rows,...snap(t,2).rows]},
  {...snap(t),rows:[...snap(t).rows,other]}]){
  assert.equal(advanceNative(null,{AP:s},t),null);
 }
 for(const raw of [{},ap(t,2),ap(t-2000),ap(t),ap(t+tick,null),{AP:{...snap(t+tick),season:158}}]){
  const b=advanceNative(a,raw,t+tick);
  assert.equal(b.feed.fresh,false);assert.equal(b.linked.fresh,false);
  assert.equal(b.feed.observedAt,t);assert.equal(b.feed.quoteAt,t);
  assert.deepEqual(b.feed.points,a.feed.points);
  assert.deepEqual(b.feed.daily,a.feed.daily);
  assert.equal(next(b,t+2*tick,2).feed.points.length,2);
 }
 assert.deepEqual(a,before);
});

test('regional weights expand immediately, partial observations do not invent a rank or remove last verified eligibility',()=>{
 const a=advanceNative(null,{AP:snap(t,40),NA:snap(t+1,80)},t+2);
 assert.equal(a.feed.observedAt,t+1);
 assert.deepEqual(a.linked.ranks,{AP:40,NA:80});
 assert.deepEqual(a.feed.regions.map(x=>x.weight),[.5,.5,0]);
 const b0=advanceNative(a,{AP:snap(t+tick,30)},t+tick+2);
 const b=advanceNative(a,{AP:snap(t+tick,30),EU:snap(t+tick+1)},t+tick+2);
 near(b.feed.long.price,b0.feed.long.price);
 assert.deepEqual(b.feed.regions.map(x=>x.weight),[1/3,1/3,1/3]);
 assert.deepEqual(b.linked.ranks,{AP:30,EU:1});
 assert.equal(b.feed.regions[1].rank,null);
 assert.equal(b.feed.observedAt,t+tick+1);
 const c=advanceNative(b,{EU:snap(t+2*tick)},t+2*tick);
 assert.equal(c.feed.fresh,true);near(c.feed.long.price,b.feed.long.price);
 assert.deepEqual(c.feed.regions.map(x=>x.weight),[1/3,1/3,1/3]);
});
test('replays the observed AP #6 and NA #24 situation, anchors NA without altering historical points',()=>{
 const a=next(null,t,6);
 const before=structuredClone(a.feed.points);
 const b=advanceNative(a,{AP:snap(t+tick,6),NA:snap(t+tick+1,24)},t+tick+2);
 near(b.feed.long.price,a.feed.long.price);near(b.feed.inverse.price,a.feed.inverse.price);
 assert.deepEqual(b.feed.regions.map(x=>x.weight),[.5,.5,0]);
 assert.deepEqual(b.feed.points.slice(0,-1),before);
 const c=advanceNative(b,{NA:snap(t+2*tick,20)},t+2*tick);
 assert.ok(c.feed.long.price>b.feed.long.price);assert.ok(c.feed.inverse.price<b.feed.inverse.price);
 assert.deepEqual(c.feed.points.slice(0,-1),b.feed.points);
});
test('daily inverse resets against the last observed close, with daily and intraday bars',()=>{
 const a=next(null,t,12),b=next(a,t+tick,10),c=next(b,t+tick*2,11);
 assert.ok(b.feed.long.price>100&&b.feed.inverse.price<100);
 near(c.feed.long.price+c.feed.inverse.price,200);
 assert.equal(c.feed.daily.length,2);
 assert.equal(c.feed.daily[0].h,b.feed.long.price);
 assert.equal(c.feed.daily[0].n,3);
 const d=next(JSON.parse(JSON.stringify(c)),t+day,12);
 near(d.feed.inverse.price,c.feed.inverse.price*(2-d.feed.long.price/c.feed.long.price));
 near(d.feed.inverse.change,-d.feed.long.change);
 assert.equal(d.feed.daily.length,4);
 assert.equal(d.feed.points.length,4);
 assert.equal(d.feed.intraday.length,1);
 assert.equal(d.feed.inverseSeriesId,c.feed.inverseSeriesId);
 const e=next(d,t+3*day,13);
 assert.equal(e.feed.daily.length,6);
 assert.equal(e.feed.points.length,5);
});

test('only a timely enabled NAGI heartbeat can affect price, capped and never compounded',()=>{
 const a=next(null,t);
 for(const v of [null,{...vote(t),fresh:false},{...vote(t),enabled:false},
  {...vote(t),configured:['JS5']},{...vote(t),listening:false},{...vote(t),monitoring:[]},
  vote(t+2001),vote(t-120001),{...vote(t),symbols:{NAGI:{adjustment:.02,expiresAt:t+1}}}]){
  assert.equal(next(a,t+2000,1,v).feed.long.price,100);
 }
 const b=next(a,t+tick,1,vote(t+tick,.9));
 assert.equal(b.feed.long.price,102);
 near(b.feed.long.crowdContribution,2);
 near(b.feed.inverse.price,98);
 const c=next(b,t+2*tick,1,vote(t+2*tick,.02));
 assert.equal(c.feed.long.price,102);
 assert.equal(next(c,t+3*tick,1,vote(t+3*tick,-.8)).feed.long.price,98);
 assert.equal(next(c,t+3*tick,1,vote(t+2*tick)).feed.long.price,100);
 const sun=Date.parse('2027-01-03T23:59:55+08:00');
 assert.equal(next(c,sun+6000,1,vote(sun)).feed.long.price,100);
});

test('month rollover keeps the last valid close once and starts a new inverse series',()=>{
 const a=next(null,t),b=next(a,t+tick,1,vote(t+tick));
 const feb=Date.parse('2027-02-01T00:00:00+08:00');
 assert.equal(advanceNative(b,ap(feb-1),feb).feed.fresh,false);
 const c=next(b,feb,120);
 assert.equal(c.feed.long.price,b.feed.long.price);
 assert.equal(c.feed.inverse.price,b.feed.inverse.price);
 assert.equal(c.feed.season,160);
 assert.equal(c.feed.points.length,1);
 assert.equal(c.feed.daily.length,4);
 assert.deepEqual(c.feed.settlement,{season:159,nextSeason:160,closeAt:b.feed.quoteAt,openedAt:feb});
 assert.equal(c.feed.inverseSeriesId,'160:'+feb);
 const d=next(c,feb+tick,120);
 assert.equal(d.feed.long.price,100);
 assert.ok(next(d,feb+2*tick,90).feed.long.price>100);
});

test('spot expires with the earliest reported region, absent regions never create a false timeout',async()=>{
 const {nativePublication}=await import('./native-public.mjs');
 for(const multi of [true,false]){
  const raw={AP:snap(t),NA:snap(t+5000,null),EU:snap(t+15000,multi?6:null)};
  const n=advanceNative(null,raw,t+16000);
  const state={...advance(SEED,INITIAL,raw,n.linked,t+16000,{formalOpen:true,fairness:true}),nativeQuote:n};
  assert.equal(nativePublication(state,t+720000).feed.fresh,true);
  assert.equal(nativePublication(state,t+720001).feed.fresh,false);
  assert.equal(nativePublication(state,t+720001).feed.quoteAt,t+16000);
  assert.equal(n.feed.fresh,true);
 }
});

test('public price trace distinguishes the first AP #1 from a subsequent change and a recovery',async()=>{
 const {nativePublication}=await import('./native-public.mjs');
 const first=next(null,t),still=next(first,t+tick),loss=next(still,t+tick*2,2),back=next(loss,t+tick*3,1);
 const at=back.feed.quoteAt;
 const out=nativePublication({nativeQuote:back,lastAt:at,members:[{id:'H037',status:'active',linkedAt:at,linkedSeason:159,linkedPrice:back.feed.long.price}]},at);
 assert.deepEqual(out.anchors,[{region:'AP',rank:1,at:t}]);assert.equal(out.feed.fresh,true);
 assert.equal(still.feed.long.price,100);assert.ok(loss.feed.long.price<100);assert.ok(loss.feed.inverse.price>100);
 near(out.feed.long.price,100);near(out.feed.inverse.price,100);
});

import {sanitizeSupport} from './support-publish.mjs';
import {overlaySnapshot} from './overlay.mjs';
import {historyPoint} from './engine.mjs';
const allSymbols=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
function votes(at,boosted,legacy=false){
 const symbols=Object.fromEntries(allSymbols.map(k=>{
  const up=boosted.includes(k)?2:0, pressure=up/(2+up);
  return [k,{up,down:0,accounts:up,weightedUp:up,weightedDown:0,pressure,
   adjustment:legacy&&['NAGIL','NAGIR'].includes(k)?0:pressure*.02}];
 }));
 return {at,enabled:true,listening:true,configured:allSymbols,monitoring:allSymbols,symbols};
}
function run(prev,at,payload,rank=1){
 const support=payload?{...sanitizeSupport(payload,at),fresh:true}:null;
 const raw=ap(at,rank),n=advanceNative(prev?.nativeQuote,raw,at,support);
 return {...advance(SEED,prev??INITIAL,raw,n.linked,at,{fairness:true,formalOpen:true}),nativeQuote:n};
}
test('derivative rates come from verified weights, including legacy zero echoes, never arbitrary premiums',()=>{
 for(const symbol of ['NAGIR','NAGIL']){
  const q=votes(t,[symbol],true);
  q.symbols[symbol].priceAdjustment=.019;
  const row=sanitizeSupport(q,t).symbols[symbol];
  assert.equal(row.priceAdjustment,.01);
  assert.equal(row.adjustment,0);
  for(const bad of [-.01,.001,.015,.03]){
   q.symbols[symbol].adjustment=bad;
   assert.throws(()=>sanitizeSupport(q,t),/contribution/);
  }
 }
});
test('own support lifts only the chosen product, after leverage or inversion. Bars and overlay agree',()=>{
 const a=run(null,t),at=t+tick;
 for(const legacy of [false,true])for(const symbols of [['NAGIR'],['NAGIL'],['NAGI','NAGIL','NAGIR']]){
  const s=run(a,at,votes(at,symbols,legacy)),feed=s.nativeQuote.feed;
  const lever=publicSummary(SEED,s).linked,overlay=overlaySnapshot(s,at);
  const own=k=>symbols.includes(k)?.01:0;
  const expected=54.08*(1+2*own('NAGI'))*(1+own('NAGIL'));
  near(feed.long.price,100*(1+own('NAGI')));
  near(feed.inverse.price,100*(1-own('NAGI'))*(1+own('NAGIR')));
  near(feed.inverse.change,feed.inverse.crowdContribution+feed.inverse.rankContribution);
  near(feed.inverse.supportAdjustment,own('NAGIR'));
  near(lever.price,expected);near(lever.supportAdjustment,own('NAGIL'));
  near(overlay.nagi2.price,expected);near(overlay.quote.inverse.price,feed.inverse.price);
  near(historyPoint(SEED,s).leveraged.v,expected);
  near(feed.daily.find(r=>r.side==='inverse').c,feed.inverse.price);
  near(feed.points.at(-1).inverse,feed.inverse.price);near(feed.intraday.at(-1)[2],feed.inverse.price);
  assert.equal(feed.inverse.volume,null);
 }
});
test('own premiums do not compound at midnight or after restart, and expire without changing the tracking NAV',()=>{
 const a=run(null,t),both=['NAGIL','NAGIR'];
 let state=a,baseline=a;
 for(const [at,rank] of [[t+tick,2],[t+tick*2,2],[t+day,2],[t+day+tick,3]]){
  baseline=run(baseline,at,null,rank);
  state=run(JSON.parse(JSON.stringify(state)),at,votes(at,both),rank);
  near(state.leveraged.price,baseline.leveraged.price*1.01);
  near(state.nativeQuote.feed.inverse.price,baseline.nativeQuote.feed.inverse.price*1.01);
 }
 const now=t+day+tick*2;
 for(const mode of ['absent','unmonitored','stale','expired','paused']){
  let payload=votes(mode==='stale'?now-120001:now-1,both);
  if(mode==='absent')payload=null;
  if(mode==='unmonitored')payload.monitoring=['NAGI'];
  if(mode==='paused')payload.listening=false;
  if(mode==='expired')for(const k of both)payload.symbols[k].expiresAt=now;
  const c=run(state,now,payload,3);
  near(c.leveraged.price,baseline.leveraged.price);
  near(c.nativeQuote.feed.inverse.price,baseline.nativeQuote.feed.inverse.price);
 }
});

test('legacy monthly-locked NA observation joins through native publication at its next verified timestamp',()=>{
 const a=next(null,t,200),b=next(a,t+tick,6);
 near(b.feed.long.price,103);
 // Recreate the exact V34.1.2 persisted state: NA already observed, weight 0.
 const legacy=structuredClone(b),naAt=t+tick+1000;
 legacy.fair.observations.NA={rank:24,season:159,at:naAt};
 legacy.fair.at=naAt+1;legacy.feed.quoteAt=naAt+1;legacy.feed.observedAt=naAt;
 legacy.feed.regions[1]={region:'US',rank:24,status:'found',observedAt:naAt,weight:0,price:null,change:null};
 legacy.linked.at=naAt+1;legacy.linked.ranks.NA=24;
 const same=advanceNative(legacy,{NA:snap(naAt,24)},naAt+500);
 assert.equal(same.feed.fresh,false);
 const c=advanceNative(legacy,{NA:snap(t+2*tick,24)},t+2*tick);
 assert.equal(c.feed.fresh,true);
 near(c.feed.long.price,legacy.feed.long.price);near(c.feed.inverse.price,legacy.feed.inverse.price);
 assert.deepEqual(c.feed.regions.map(x=>x.weight),[.5,.5,0]);
 assert.equal(c.feed.regions[1].price,100);
 assert.deepEqual(c.feed.points.slice(0,-1),legacy.feed.points);
 const d=advanceNative(c,{NA:snap(t+3*tick,20)},t+3*tick);
 near(d.feed.long.price,c.feed.long.price); // earlier AP gain already exhausted daily cap
 assert.ok(d.fair.targets.NA>d.fair.appliedLogs.NA);
});
