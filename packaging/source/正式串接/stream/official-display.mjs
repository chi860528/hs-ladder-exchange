// Display only. No desktop prices or credentials enter the public read channel.
// Keep the original ledger and historical recognition references immutable.
import {cleanPublicFeed} from './public-feed.mjs';
import {GLOBAL_MARKET_ORIGIN} from './global-stock-sync.mjs';
import {minimumSeason} from './ladder-health.mjs';
import {snapshot} from './ledger.mjs';
import {priceBreadth} from './breadth.mjs';

export const SOURCE='official-ladder-v1';
export const DISPLAY_POLL_MS=15000;
const LEVER_TTL=480000;
const TTL=720000;
const int=n=>Number.isSafeInteger(n)&&n>0;
const positive=n=>Number.isFinite(n)&&n>0;
const current=(at,now)=>int(at)&&at<=now&&now-at<=TTL&&minimumSeason(at)===minimumSeason(now);
const base=s=>Number.isFinite(s.change)&&s.change>-100?s.price/(1+s.change/100):null;
const sides=['long','inverse'];
const near=(a,b)=>Math.abs(a-b)<=1e-6;
const taipeiDay=at=>Math.floor((at+28800000)/86400000);

// Only the official read channel has per-instrument support rates. The legacy
// publish sanitizer deliberately omits them, so validate the wire fields here.
function validReturns(f,wire){
 const {long,inverse}=f;
 if(!sides.some(s=>Object.hasOwn(wire[s],'supportAdjustment')))
  return near(long.change,-inverse.change);
 for(const s of sides){
  const rate=wire[s].supportAdjustment,{change,rankContribution:rank,crowdContribution:crowd}=f[s];
  if(!Number.isFinite(rate)||Math.abs(rate)>.02||!Number.isFinite(rank)||
     !Number.isFinite(crowd)||!near(change,rank+crowd))return false;
 }
 if(!near(long.rankContribution,-inverse.rankContribution))return false;
 // The inverse tracks the full long return. Its previous close includes the
 // previous premium, while the tracking base does not. At a cold start the
 // prior rate is not in the feed, but it must still be within the 2% cap.
 const tracking=1-long.change/100;
 const gross=tracking*(1+wire.inverse.supportAdjustment);
 const priorRate=gross/(1+inverse.change/100)-1;
 if(!positive(tracking)||Math.abs(priorRate)>.02+1e-10)return false;
 const issuedAt=Number(f.inverseSeriesId.split(':')[1]);
 if(!f.settlement&&taipeiDay(issuedAt)===taipeiDay(f.quoteAt))
  return near(inverse.change,(gross-1)*100);
 return true;
}

export function readSpot(data,now=Date.now()){
 if(data?.source!==SOURCE)throw Error('source');
 const f=cleanPublicFeed(data.feed,{officialDisplay:true}),p=f.points.at(-1);
 if(!int(f.quoteAt)||!int(f.observedAt)||f.observedAt>f.quoteAt||f.quoteAt>now||
    f.season!==minimumSeason(f.quoteAt)||f.season<159||data.syncedAt!==f.quoteAt||
    !f.inverseSeriesId||!positive(f.inverse.price)||p?.t!==f.quoteAt||
    !sides.every(s=>p[s]===f[s].price&&positive(base(f[s])))||
    !validReturns(f,data.feed))throw Error('quote');
 const valid=f.regions.filter(r=>r.status==='found');
 if(!valid.length||!valid.some(r=>r.weight>0)||Math.max(...valid.map(r=>r.observedAt))!==f.observedAt||
    !valid.every(r=>int(r.rank)&&current(r.observedAt,f.quoteAt)&&Number.isFinite(r.weight)&&r.weight>=0&&r.weight<=1))throw Error('rank');
 return f;
}
export function readLeveraged(d,now=Date.now()){
 const q=d?.linked,l=q?.listing;
 if(q?.phase==='pre-ipo'&&d?.collector==='recent'&&current(d.asOf,now))return {phase:'pre-ipo',status:'pending',price:null};
 if(q?.phase!=='listed'||q.symbol!=='NAGIL'||l?.seriesId!=='NAGI2-IPO-2027'||
    l.initialPrice!==54.08||l.shareExposure!==2||l.indexExposure!==0||
    !int(l.at)||!int(q.at)||!int(d.asOf)||l.at>q.at||q.at>d.asOf||d.asOf>now||
    q.quoteSeason!==minimumSeason(q.at)||!positive(q.price))throw Error('NAGIL');
 return {phase:'listed',seriesId:l.seriesId,status:d.storage==='connected'&&d.collector==='recent'&&q.status==='active'&&now-q.at<=LEVER_TTL?'fresh':'stale',
  price:q.price,observedAt:q.at,pct:Number.isFinite(q.pct)?q.pct:null,source:SOURCE};
}
const unavailableLever=()=>({phase:'unknown',status:'unavailable',price:null});
// The combined endpoint owns the entire OBS tick. Invalid linked metadata
// must not hide an independently verified spot or trigger a mixed snapshot.
function pairedLeveraged(payload,feed,now){
 if(!Object.hasOwn(payload,'leveragedSummary'))return undefined;
 try{
  const summary=payload.leveragedSummary,m=readLeveraged(summary,now),q=summary.linked;
  if(m.phase==='listed'&&(m.observedAt!==feed.quoteAt||
      (Object.hasOwn(q,'underlying')&&q.underlying!==feed.long.price)||
      (Object.hasOwn(q,'supportAdjustment')&&(!Number.isFinite(q.supportAdjustment)||Math.abs(q.supportAdjustment)>.02))))
   return unavailableLever();
  return m;
 }catch{return unavailableLever()}
}
export function officialDisplay(){
 let spot=null,paired,legacyLever=null,busy=false,issue='pending';
 function summary(d,now=Date.now()){
  // The separate /api/summary request also serves the legacy ledger.
  // Keep its result isolated even if it resolves after a newer /api/market.
  try{
   const m=readLeveraged(d,now);
   if(legacyLever?.observedAt&&(!m.observedAt||m.observedAt<legacyLever.observedAt))return;
   legacyLever=m;
  }catch{if(legacyLever)legacyLever={...legacyLever,status:'stale'};}
 }
 async function poll(fetcher=fetch,clock=Date.now){
  if(busy)return;
  busy=true;
  let failure='connection';
  try{
   const response=await fetcher(GLOBAL_MARKET_ORIGIN+'/api/market',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!response.ok||Number(response.headers?.get('content-length'))>1000000)throw Error('unavailable');
   failure='validation';
   const payload=await response.json();
   if(!payload?.feed){failure='empty';throw Error('empty')}
   const now=clock(),feed=readSpot(payload,now);
   if(spot&&feed.quoteAt<spot.quoteAt)throw Error('older');
   paired=pairedLeveraged(payload,feed,now);
   spot=feed;issue=null;
  }catch{issue=failure}finally{busy=false}
 }
 function view(now=Date.now()){
  const f=spot?.season===minimumSeason(now)?spot:null;
  const oldest=f&&Math.min(...f.regions.filter(r=>r.status==='found').map(r=>r.observedAt));
  const fresh=!!(f&&!issue&&f.fresh&&current(oldest,now)&&current(f.observedAt,now)&&current(f.quoteAt,now));
  const quoteIssue=fresh?null:issue??'stale';
  const lever=paired??legacyLever;
  let nagi2=lever??unavailableLever();
  if(lever?.phase==='listed'&&(!fresh||lever.observedAt!==f.quoteAt||!current(lever.observedAt,now)||
     now-lever.observedAt>LEVER_TTL||(paired&&now-oldest>LEVER_TTL)))
   nagi2={...lever,status:'stale'};
  const empty={source:SOURCE,quoteIssue,fresh:false,quote:null,nagi2,regions:['AP','US','EU'].map(region=>({region,status:'unavailable'})),points:[],intraday:[],dailyBars:[]};
  if(!f)return empty;
  const weighted=f.regions.filter(r=>r.weight>0);
  const main=weighted.filter(r=>r.status==='found').sort((a,b)=>b.weight-a.weight||a.rank-b.rank)[0];
  const regions=f.regions.map(r=>({region:r.region,status:r.status,included:r.weight>0,weight:r.weight,
    last:r.status==='found'?{rank:r.rank,observedAt:r.observedAt}:null,fairPrice:r.price,fairChange:r.change}));
  const stamp={season:f.season,observedAt:f.observedAt};
  const quote={...stamp,source:SOURCE,quoteAt:f.quoteAt,player:'Nagitololz',region:'GLOBAL',primaryRegion:main.region,rank:main.rank,
   includedRegions:weighted.map(x=>x.region),regionBaseReason:'全球站官方天梯觀測',market:{price:f.long.price},
   inverse:{...stamp,seriesId:f.inverseSeriesId,price:f.inverse.price,basePrice:base(f.inverse),baseLong:base(f.long),
    longDayChange:f.long.change,dayChange:f.inverse.change,newBase:f.points.length===1,reason:'反向追蹤正股單日報酬後，計入反1自身應援'}};
  const points=[];
  for(const p of f.points){
   const pt={...p,season:f.season,seriesId:f.inverseSeriesId},prev=points.at(-1);
   pt.priceBreadth=priceBreadth(pt,prev,prev?.priceBreadth.line??0);
   points.push(pt);
  }
  quote.market.priceBreadth=points.at(-1).priceBreadth;
  const attribution=Object.fromEntries(sides.map(s=>[s,{rank:f[s].rankContribution,crowd:f[s].crowdContribution,total:f[s].change}]));
  return {source:SOURCE,quoteIssue,fresh,quote,regions,nagi2,points,minuteQuotes:paired!==undefined,intraday:f.intraday,dailyBars:f.daily,attribution:fresh?attribution:null};
 }
 return {summary,poll,view};
}
export function historyView(ledger,d,connection,instrument){
 // Local legacy holdings and the new IPO are on different bases.
 const old=snapshot(ledger,null,{mode:'live',connection,instrument}),q=d.quote;
 const price=instrument==='inverse'?q?.inverse.price:q?.market.price;
 return {...old,source:SOURCE,fresh:d.fresh,quote:q?{price,rank:q.rank,season:q.season,primaryRegion:q.primaryRegion,observedAt:q.observedAt,quoteAt:q.quoteAt}:null};
}
