import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceNative,repriceNative} from './native-quote.mjs';
import {advance,historyPoint,publicSummary,readIndices,withMinuteQuote} from './engine.mjs';
import {nativePublication} from './native-public.mjs';
import {overlaySnapshot} from './overlay.mjs';
import {minimumSeason} from './season.mjs';
import {SEED,INITIAL} from './generated.mjs';

const minute=60000,start=Date.parse('2027-01-01T23:40:03+08:00');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
const linkedIndex=SEED.members.findIndex(m=>m.type==='linked');
function votes(at,rates={}){
 const configured=Object.keys(rates);
 return {at,fresh:true,enabled:true,listening:true,configured,monitoring:configured,
  symbols:Object.fromEntries(configured.map(k=>[k,{priceAdjustment:rates[k],adjustment:0}]))};
}
function scan(prev=INITIAL,at=start,rank=1,support=null){
 const season=minimumSeason(at);
 // One observation precedes the five-minute boundary by two seconds.
 const row=(lag,n)=>({season,at:at-lag,rows:n?[{name:'Nagitololz',rank:n}]:[]});
 const raw={AP:row(5000,rank),NA:row(1000,3),EU:row(400,null)};
 const nativeQuote=advanceNative(prev.nativeQuote,raw,at,support);
 return {...advance(SEED,prev,raw,nativeQuote.linked,at,{fairness:true,formalOpen:true}),nativeQuote,ladderAt:at};
}
function reprice(state,at,support){
 const native=repriceNative(state.nativeQuote,at,support);
 return withMinuteQuote(SEED,state,native,at);
}

test('Only NAGI changes index levels. Derivative support is applied after tracking',()=>{
 const a=scan(),at=start+minute,indices=readIndices(SEED,a),before=structuredClone(a);
 for(const [rates,long,inverse,factor] of [
  [{NAGI:.01},101,99,1.02],
  [{NAGIR:.01},100,101,1],
  [{NAGIL:-.01},100,100,.99],
  [{NAGI:-.01,NAGIR:.01,NAGIL:.01},99,101*1.01,.98*1.01]
 ]){
  const b=reprice(a,at,votes(at,rates)),out=publicSummary(SEED,b);
  const v=overlaySnapshot(b,at),f=nativePublication(b,at).feed;
  assert.equal(f.fresh,true);
  assert.equal(v.nagi2.status,'fresh');
  assert.equal(v.nagi2.observedAt,at);
  close(f.long.price,long);close(f.inverse.price,inverse);
  close(out.linked.price,54.08*factor);close(v.nagi2.price,out.linked.price);
  assert.equal(out.linked.at,at);assert.equal(out.asOf,at);
  close(historyPoint(SEED,b).leveraged.v,v.nagi2.price);
  for(const [k,idx] of Object.entries(out.indices))close(idx.level,indices[k].level+(k==='THMI'?long-100:0));
  for(const [i,m] of a.members.entries())if(i!==linkedIndex)assert.equal(b.members[i],m);
  assert.equal(b.members[linkedIndex].linkedAt,at);
  assert.equal(b.members[linkedIndex].regions,a.members[linkedIndex].regions);
 }
 assert.deepEqual(a,before);
});

test('Four persisted ticks preserve rank clocks, daily bases and calendar bars, then require a fresh scan',()=>{
 const a=scan(),rates={NAGI:.01,NAGIR:-.01,NAGIL:.01};
 delete a.ladderAt;
 let state=a;
 for(let i=1;i<=4;i++){
  const at=start+i*minute;
  state=reprice(JSON.parse(JSON.stringify(state)),at,votes(at,rates));
  const n=state.nativeQuote,f=n.feed;
  assert.equal(state.lastAt,at);assert.equal(state.ladderAt,start);
  assert.equal(f.quoteAt,at);assert.equal(f.observedAt,start-1000);
  assert.deepEqual(f.regions,a.nativeQuote.feed.regions);
  assert.deepEqual(n.fair,a.nativeQuote.fair);assert.deepEqual(n.base,a.nativeQuote.base);
  assert.deepEqual(state.regionObservations,a.regionObservations);
  assert.deepEqual(state.members[linkedIndex].regions,a.members[linkedIndex].regions);
  assert.equal(n.linked.at,at);
  assert.equal(f.points.length,i+1);assert.equal(f.intraday.length,i+1);
  for(const side of ['long','inverse']){
   const bar=f.daily.find(b=>b.side===side);
   assert.equal(bar.n,i+1);assert.equal(bar.c,f[side].price);
   assert.equal(f.points.at(-1)[side],bar.c);
  }
  close(f.long.price,101);close(f.inverse.price,99*.99);close(state.leveraged.price,54.08*1.02*1.01);
  assert.equal(reprice(state,at+500,undefined),state);
 }
 const end=start+5*minute;
 assert.equal(reprice(state,end-3000,votes(end-3000,rates)),state);
 const full=scan(state,end,2,votes(end,rates)),direct=scan(a,end,2,votes(end,rates));
 assert.deepEqual(full.nativeQuote.fair,direct.nativeQuote.fair);
 assert.equal(full.nativeQuote.feed.points.length,6);
 assert.equal(full.nativeQuote.feed.observedAt,end-1000);
 close(full.nativeQuote.feed.long.price,direct.nativeQuote.feed.long.price);
 close(full.nativeQuote.feed.inverse.price,direct.nativeQuote.feed.inverse.price);
 close(full.leveraged.price,direct.leveraged.price);
});

test('No new quote from a repeated minute, stale collection, old season, or midnight',()=>{
 const state=scan(),prev=state.nativeQuote,at=start+minute,s=votes(at,{NAGI:.01});
 assert.equal(repriceNative(null,at,s),null);
 for(const time of [NaN,start-1,start,start+100,start+5*minute,Date.parse('2027-01-02T00:00:00+08:00')]){
  assert.equal(repriceNative(prev,time,s),prev);
  assert.equal(reprice(state,time,s),state);
 }
 for(const mutate of [
  x=>x.feed.fresh=false,x=>x.linked.fresh=false,x=>x.feed.season--,
  x=>x.feed.observedAt++,x=>x.feed.regions[0].observedAt++,x=>x.linked.at--,
  x=>{x.feed.regions[0].observedAt=x.fair.observations.AP.at=start-8*minute}
 ]){
  const prior=structuredClone(prev);mutate(prior);
  assert.equal(repriceNative(prior,at,s),prior);
 }
 const n=repriceNative(prev,at,s);
 const wrong={...state,lastAt:at};
 assert.equal(withMinuteQuote(SEED,wrong,n,at),wrong);
 assert.equal(withMinuteQuote(SEED,state,{...n,feed:{...n.feed,observedAt:at}},at),state);
 const failed=advanceNative(prev,{},at);
 assert.equal(repriceNative(failed,at+minute,s),failed);
 const late=scan(INITIAL,Date.parse('2027-01-01T23:59:50+08:00'));
 assert.equal(reprice(late,late.lastAt+minute,s),late);
});

test('Expired, stopped or missing support removes only the premium, with no change to the latest rank',()=>{
 const a=scan(),at=start+minute,all={NAGI:.01,NAGIR:.01,NAGIL:.01};
 const b=reprice(a,at,votes(at,all));
 for(const payload of [null,votes(at-60001,all),{...votes(at,all),listening:false},{...votes(at,all),fresh:false}]){
  const c=reprice(b,at+minute,payload);
  assert.equal(c.lastAt,at+minute);
  close(c.nativeQuote.feed.long.price,100);close(c.nativeQuote.feed.inverse.price,100);
  close(c.leveraged.price,54.08);
  assert.equal(c.nativeQuote.feed.observedAt,a.nativeQuote.feed.observedAt);
 }
 const expiring=votes(at,all);
 expiring.symbols.NAGIL.expiresAt=at+minute;
 const c=reprice(b,at+minute,expiring);
 close(c.nativeQuote.feed.long.price,101);
 close(c.nativeQuote.feed.inverse.price,99*1.01);
 close(c.leveraged.price,54.08*1.02);
});
