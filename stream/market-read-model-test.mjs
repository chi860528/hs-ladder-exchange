import assert from "node:assert/strict";
import {createDecipheriv} from "node:crypto";
import {performance} from "node:perf_hooks";
import {tape,activitySummary,attribution} from "./market-tape.mjs";
import {chartSeries,intradaySeries,breadthPoints} from "./intraday.mjs";
import {marketReadModel} from "./market-read-model.mjs";
import {newRegions,regionalStatus} from "./regions.mjs";
import {freshQuote,quoteForInstrument} from "./quote.mjs";
import {makePublicFeed} from "./public-feed.mjs";
import {holderCode,holderKey,lookupHash} from "./holder-crypto.mjs";
import {createPublicSync} from "./public-sync.mjs";
import {DAY_MS as DAY,TAIPEI_OFFSET_MS as TW} from "./time.mjs";
// Frozen old aggregation and chart loops, used only as exact behavior oracles.
const bucket=(t,m)=>Math.floor((t+TW)/(m*60000))*m*60000-TW;
const finite=n=>Number.isFinite(n),positive=n=>finite(n)&&n>0,qty=e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:0;
const empty=()=>({claim:0,buy:0,sell:0,volume:0,events:0,claimImpact:0,switchImpact:0,impactEvents:0,claimImpactEvents:0,switchImpactEvents:0});
function add(s,r,side){
 if(r.to===side){s.buy+=r.qty;s.volume+=r.qty;s.events++;if(r.kind==="claim")s.claim+=r.qty}
 else if(r.from===side){s.sell+=r.qty;s.volume+=r.qty;s.events++}
 if(finite(r.impact?.[side]?.points)){s.impactEvents++;const k=r.kind==="claim"?"claimImpact":"switchImpact";s[k]+=r.impact[side].points;s[k+"Events"]++}
}
function legacyActivity(ledger,now=Date.now()){
 const rows=tape(ledger,now),today=bucket(now,1440),day=rows.filter(r=>r.at>=today),sides={long:empty(),inverse:empty()};
 let total=0;for(const r of day){total+=r.qty;for(const side of ["long","inverse"])add(sides[side],r,side)}
 const volumes={};
 for(const m of [5,15,60,1440]){
  const map=new Map(),start=bucket(now,m)-(m===5?1439:399)*m*60000;
  for(const r of rows){const t=bucket(r.at,m);if(t<start)continue;let v=map.get(t);if(!v)map.set(t,v={t,long:empty(),inverse:empty()});for(const side of ["long","inverse"])add(v[side],r,side)}
  volumes[m]=[...map.values()];
 }
 // Public output deliberately has no UID, alias, reward ID, redemption ID or switch ID.
 return {today,sides,total,events:day.length,volumes,recent:rows.slice(-40).reverse()};
}
const STEP=300000;
const chartBucket=t=>Math.floor(t/STEP)*STEP,dayStart=t=>Math.floor((t+TW)/DAY)*DAY-TW;

function legacyIntraday(q,state,activity){
 if(!q||!finite(q.quoteAt))return [];
 const start=dayStart(q.quoteAt)-4*DAY,map=new Map;
 const row=t=>{const k=chartBucket(t);let b=map.get(k);if(!b)map.set(k,b=[k,null,null,0,0]);return b};
 for(const p of state.points||[]){if(p.t<start||p.t>q.quoteAt||p.season!==q.season||!finite(p.long))continue;const b=row(p.t);b[1]=p.long;if(p.seriesId===q.inverse?.seriesId&&finite(p.inverse))b[2]=p.inverse}
 for(const p of activity?.volumes?.[5]||[]){if(p.t<start||p.t>q.quoteAt)continue;const b=row(p.t);b[3]=p.long?.volume||0;b[4]=p.inverse?.volume||0}
 return [...map.values()].sort((a,b)=>a[0]-b[0]).slice(-1440);
}
// Preserve each epoch's observations independently; reset never counts as a trade or an artificial jump.
function legacyBreadth(state,q){
 if(!q||!finite(q.quoteAt))return [];
 const start=dayStart(q.quoteAt)-4*DAY,map=new Map;
 for(const p of state.points||[]){const a=p.audienceBreadth;if(p.t<start||p.t>q.quoteAt||p.season!==q.season||!a||!finite(p.long))continue;const t=chartBucket(p.t),key=t+"|"+a.epochId,prev=map.get(key);map.set(key,{t,season:p.season,long:p.long,audienceBreadth:{epochId:a.epochId,bull:a.bull,bear:a.bear,neutral:a.neutral,active:a.active,all:a.all,advances:(prev?.audienceBreadth.advances||0)+(a.advances||0),declines:(prev?.audienceBreadth.declines||0)+(a.declines||0),line:a.line}})}
 return [...map.values()].sort((a,b)=>a.t-b.t);
}

const now=Date.parse("2026-12-31T00:00:00+08:00"),t=now-60000,season=158,seriesId=season+":"+t;
const q={region:"AP",player:"Nagitololz",rank:19,season,observedAt:t,quoteAt:t,isFallback:false,market:{price:110,fundamental:105},inverse:{price:90,seriesId,season,observedAt:t,baseAt:t,baseLong:110}};
const ledger={events:{},switches:[]};
const row=(at,units,instrument,more={})=>({state:"granted",reference:{price:100,season},fulfilledAt:at,units,instrument,impact:{long:{points:.123},inverse:{points:-.08}},...more});
for(const [i,at] of [now,now-1,now+1,now-120000,now-1439*300000,now-1439*300000-1,now-399*15*60000,now-400*15*60000,now-399*DAY,now-400*DAY,now].entries())
 ledger.events["a"+i]=row(at,i+1,i%2?"long":"inverse");
ledger.events.invalid=row(now,0,"long");
ledger.events.pending=row(now,2,"long",{state:"pending"});
ledger.events.referenceAtWins=row(now+1000,10,"long",{referenceAt:now});
ledger.switches.push({at:now,units:9,from:"long",to:"inverse",reference:{price:100,season},impact:{long:{points:0},inverse:{points:.001}}},{at:now+1,units:4,from:"inverse",to:"long"});
assert.deepEqual(tape(ledger,now).filter(r=>r.at===now).map(r=>r.kind),["claim","claim","claim","switch"]);
assert.deepEqual(activitySummary(ledger,now),legacyActivity(ledger,now));
assert.deepEqual(activitySummary(ledger,now+1),legacyActivity(ledger,now+1));
assert.equal(activitySummary(ledger,now+1).total,activitySummary(ledger,now).total+7);
const orig=activitySummary(ledger,now);
ledger.events.later=row(now,1,"long");
assert.equal(activitySummary(ledger,now).total,orig.total+1,"same identity must not cache stale rows");
const p=(t,extra={})=>({t,season,long:110,inverse:90,seriesId,audienceBreadth:{epochId:"one",bull:1,advances:2,declines:1,line:2},...extra});
const points=[p(t-5*DAY),p(t-10),p(t-600000,{seriesId:"old"}),p(t-10,{long:111,audienceBreadth:{epochId:"two",bull:2,advances:3}}),p(t-5,{long:112}),p(t+1),p(t,{season:157}),p(t,{long:null})];
const state={points,dailyBars:[]},regions=newRegions(),snapshot={ledger,q,inverseState:state,regions};
const activity=legacyActivity(ledger,now);
const charts=chartSeries(q,state,activity);
assert.deepEqual(charts,{intraday:legacyIntraday(q,state,activity),breadthPoints:legacyBreadth(state,q)});
assert.deepEqual(intradaySeries(q,state,activity),charts.intraday);
assert.deepEqual(breadthPoints(state,q),charts.breadthPoints);
const expected={activity,fresh:freshQuote(q,now),regions:regionalStatus(regions),attribution:attribution(q,state.points),...charts};
assert.deepEqual(marketReadModel(snapshot,now,{includeBreadth:true}),expected);
assert.equal(marketReadModel(snapshot,t+120001).fresh,false);
assert.equal(marketReadModel(snapshot,t+120001).attribution,null);
assert.deepEqual(marketReadModel({...snapshot,q:null},now).intraday,[]);
assert.deepEqual(marketReadModel({...snapshot,q:null},now,{includeBreadth:true}).breadthPoints,[]);
const payload=makePublicFeed(q,state,expected.regions,expected.activity,expected.attribution,expected.fresh,expected.intraday);
assert(!JSON.stringify(payload).includes("referenceAtWins"));
// Fixed snapshot across a delayed public response: holder and market share
// query time/ledger/quote even if the engine publishes a new quote meanwhile.
const oldLedger={events:{first:{uid:"123",alias:"private-name",state:"granted",instrument:"long",units:10,reference:quoteForInstrument(q,"long",now),fulfilledAt:t,seenAt:t,referenceAt:t}}};
let current={...snapshot,ledger:oldLedger},time=now,reads=0,finish;
const requests=[],secret=Buffer.alloc(32,1),key="A".repeat(43);
const sync=createPublicSync({store:{},initial:{publicKey:key,holderSecret:secret,viewerClientId:"B".repeat(16)},
 engine:{getSnapshot(){reads++;return current}},clock:()=>time,
 fetchFn:async(url,opts)=>{requests.push({url,body:JSON.parse(opts.body)});if(requests.length===1)return new Promise(r=>finish=r);return {ok:true}}});
const pending=sync.publish();
assert.equal(reads,1);assert.equal(requests.length,1);
assert.equal(requests[0].body.fresh,true);assert.equal(requests[0].body.observedAt,t);
time=now+600000;current={...snapshot,ledger:{events:{}},q:{...q,observedAt:time,quoteAt:time}};
finish({ok:true});await pending;
assert.equal(reads,1);assert.equal(requests.length,2);
const code=holderCode(secret,"123"),r=requests[1].body.records.find(x=>x.hash===lookupHash(code));
assert(r);const raw=Buffer.from(r.data,"base64url"),dec=createDecipheriv("aes-256-gcm",holderKey(code),Buffer.from(r.iv,"base64url"));dec.setAuthTag(raw.subarray(-16));
const privatePayload=JSON.parse(Buffer.concat([dec.update(raw.subarray(0,-16)),dec.final()]).toString());
assert.equal(privatePayload.observedAt,t);assert.equal(privatePayload.fresh,true);assert.equal(privatePayload.total.units,10);
assert(!JSON.stringify(requests.map(x=>x.body)).includes("private-name"));
// Differential regression on a large deterministic history, including out-of-order timestamps.
const big={events:{},switches:[]};
for(let i=0;i<50000;i++){const at=now-((i*719383)% (510*DAY));big.events["id"+i]=row(at,i%100+1,i%2?"inverse":"long")}
const oldStart=performance.now(),old=legacyActivity(big,now),oldMs=performance.now()-oldStart;
const start=performance.now(),next=activitySummary(big,now),ms=performance.now()-start;
assert.deepEqual(next,old);
const count=tape(big,now).length;
console.log(`PASS Market read model: exact old tape and charts, temporal boundaries, stable ordering, mutation, fallback and coherent encrypted holder sync; ${count} rows: ${count*5+old.events} → ${count} row-loop iterations after sorting; sampled old/new ms ${oldMs.toFixed(1)}/${ms.toFixed(1)} (not a performance threshold)`);
