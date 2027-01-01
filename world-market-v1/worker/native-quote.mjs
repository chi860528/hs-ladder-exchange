import {supportTTL,clampSupport} from './support-contract.mjs';
import {startFair,stepFair} from './fairness-state.mjs';
import {cleanPublicFeed} from './public-feed.mjs';
import {minimumSeason,supportCutoff} from './season.mjs';

const SERVERS=['AP','NA','EU'];
const TAIPEI=8*3600000,DAY=86400000;
const dayStart=t=>Math.floor((t+TAIPEI)/DAY)*DAY-TAIPEI;
const positiveInteger=n=>Number.isSafeInteger(n)&&n>0;
const pct=(p,base)=>100*(p/base-1);

// The collector validates Blizzard's pages. Require one exact match per region
// and a new source timestamp, never the date of a previous scan or a proxy hit.
function readRanks(previous,raw,at,season){
 const observations={},statuses={};
 for(const server of SERVERS){
  const snap=raw?.[server];
  statuses[server]='unavailable';
  if(!snap||snap.error||snap.oldSeasonProbe||snap.isFallback||snap.season!==season||
     !positiveInteger(snap.at)||snap.at>at||at-snap.at>480000||
     minimumSeason(snap.at)!==season||!Array.isArray(snap.rows)||
     snap.at<=Math.max(previous?.feed.observedAt??0,previous?.fair.observations[server]?.at??0))continue;
  const hits=snap.rows.filter(r=>r?.name==='Nagitololz');
  if(!hits.length){statuses[server]='notFound';continue}
  if(hits.length!==1||!positiveInteger(hits[0].rank)||
     snap.rows.some(r=>r!==hits[0]&&r?.rank===hits[0].rank))continue;
  observations[server]={rank:hits[0].rank,season,at:snap.at};
  statuses[server]='found';
 }
 return {observations,statuses};
}

// Only readSupport's authenticated, validated server-side snapshot is an input.
// No other product, order volume or prior heartbeat contributes a premium.
function adjustment(s,at,priorAt,symbol){
 const v=s?.symbols?.[symbol],rate=v?.priceAdjustment??v?.adjustment;
 if(s?.fresh!==true||s.enabled!==true||s.listening===false||!s.configured?.includes(symbol)||
    (s.monitoring&&!s.monitoring.includes(symbol))||!positiveInteger(s.at)||
    s.at<priorAt||s.at>at||at-s.at>supportTTL||minimumSeason(s.at)!==minimumSeason(at)||
    !Number.isFinite(rate)||at>=supportCutoff(s.at)||
    (v.expiresAt!=null&&(!positiveInteger(v.expiresAt)||v.expiresAt<=at)))return null;
 return clampSupport(rate);
}

function dailyBars(previous,point,season,seriesId){
 const bars=[...(previous?.daily??[])],t=dayStart(point.t);
 for(const side of ['long','inverse']){
  const id=side==='long'?'long':seriesId,p=point[side];
  const i=bars.findIndex(b=>b.t===t&&b.side===side&&b.seriesId===id&&b.season===season);
  if(i<0)bars.push({side,season,seriesId:id,t,o:p,h:p,l:p,c:p,n:1});
  else{
   const b=bars[i];
   bars[i]={...b,h:Math.max(b.h,p),l:Math.min(b.l,p),c:p,n:b.n+1};
  }
 }
 return bars.slice(-360);
}

function stale(previous){
 if(!previous)return null;
 return {...previous,feed:{...previous.feed,fresh:false},linked:{...previous.linked,fresh:false}};
}

// Persist this result atomically with the indices. Only the cleaned feed and
// the linked quote are public. Missing observations cannot advance any clock.
export function advanceNative(previous,raw,at,support=null){
 const prior=previous?.feed;
 if(!positiveInteger(at)||at<=(prior?.quoteAt??0))return stale(previous);
 const season=minimumSeason(at);
 if(season<159||season<(prior?.season??0))return stale(previous);
 const {observations,statuses}=readRanks(previous,raw,at,season);
 const observed=Object.keys(observations);
 if(!observed.length)return stale(previous);

 // The first genuine rank fixes both issue prices. Monthly rebalance includes
 // monitored regions, but only current observations can price the new season.
 const transition=!!prior&&season!==prior.season;
 const reset=!prior||transition;
 const fair=reset
  ?startFair({price:previous?.fair.value??100,at,observations:{...previous?.fair.observations,...observations}})
  :stepFair(previous.fair,observations,at);
 const priced=fair.eligible.filter(s=>observations[s]?.at>(prior?.observedAt??0));
 if(!priced.length){
  // Remember new monitored regions without turning them into current prices.
  const held=stale(previous);
  if(held)held.fair={...previous.fair,observations:fair.observations};
  return held;
 }
 const observedAt=Math.max(...observed.map(s=>observations[s].at));
 const regions=SERVERS.map(s=>{
  const obs=observations[s],weight=fair.eligible.includes(s)?1/fair.eligible.length:0;
  const index=obs&&weight?100*Math.exp(fair.appliedLogs[s]??0):null;
  return {region:s==='NA'?'US':s,status:statuses[s],weight,rank:obs?.rank,
   observedAt:obs?.at,price:index,change:index===null?null:index-100};
 });
 const ranks=Object.fromEntries(observed.map(s=>[s,observations[s].rank]));
 return priceNative(previous,at,support,{season,fair,observedAt,regions,ranks,reset,transition});
}

// Minute ticks can reuse a successful ladder collection, never a previous
// minute as evidence of a newer rank. fair.at records the original quote
// time; regional snapshots can precede the collection by a few seconds.
export function canRepriceNative(previous,at){
 const f=previous?.feed,linked=previous?.linked,fair=previous?.fair;
 if(!positiveInteger(at)||f?.fresh!==true||linked?.fresh!==true||!positiveInteger(f.quoteAt)||
    !Array.isArray(f.regions)||!fair?.observations||!linked.ranks||!f.long||
    !positiveInteger(fair?.at)||fair.at>f.quoteAt||!previous.base||
    Math.floor(at/60000)<=Math.floor(f.quoteAt/60000)||
    Math.floor(at/300000)!==Math.floor(fair.at/300000)||
    dayStart(at)!==dayStart(f.quoteAt)||f.season!==minimumSeason(at)||
    linked.at!==f.quoteAt||linked.season!==f.season||linked.price!==f.long.price)return false;
 const found=f.regions.filter(r=>r.status==='found');
 return found.some(r=>r.weight>0)&&Math.max(...found.map(r=>r.observedAt))===f.observedAt&&
  found.every(r=>{
   const server=r.region==='US'?'NA':r.region,obs=fair.observations[server];
   return positiveInteger(r.rank)&&positiveInteger(r.observedAt)&&r.observedAt<=fair.at&&
    dayStart(at)===dayStart(r.observedAt)&&at-r.observedAt<=480000&&
    obs?.at===r.observedAt&&obs.rank===r.rank&&obs.season===f.season&&linked.ranks[server]===r.rank;
  });
}

export function repriceNative(previous,at,support=null){
 if(!canRepriceNative(previous,at))return previous;
 const {season,observedAt,regions}=previous.feed;
 const next=priceNative(previous,at,support,{season,observedAt,regions,
  ranks:previous.linked.ranks,fair:previous.fair,reset:false,transition:false});
 return next?.feed.fresh?next:previous;
}

// Both clocks use the same unadjusted fundamentals and daily tracking bases.
function priceNative(previous,at,support,{season,fair,observedAt,regions,ranks,reset,transition}){
 const prior=previous?.feed;
 const base=reset||dayStart(prior.quoteAt)!==dayStart(at)
  ?{long:prior?.long.price??100,inverse:prior?.inverse.price??100,
    inverseTracking:previous?.inverseTracking??prior?.inverse.price??100,
    fundamental:reset?fair.value:previous.fair.value}
  :previous.base;
 const own=symbol=>reset?null:adjustment(support,at,previous.supportAt??0,symbol);
 const premium=own('NAGI'),inverseRate=own('NAGIR'),leverRate=own('NAGIL');
 // Carry the actual close once. An expired premium never becomes part of
 // the ranking fundamental and never gets applied a second time.
 const price=transition?prior.long.price:fair.value*(1+(premium??0));
 const change=pct(price,base.long),rank=pct(fair.value,base.fundamental),crowd=change-rank;
 // Track the underlying first. Apply the instrument's own support once,
 // after inversion. A daily reset must not bake yesterday's premium into NAV.
 const inverseTracking=(base.inverseTracking??base.inverse)*(1-change/100);
 const inverse=transition?prior.inverse.price:inverseTracking*(1+(inverseRate??0));
 const inverseChange=pct(inverse,base.inverse);
 if(![price,inverse].every(v=>Number.isFinite(v)&&v>0))return stale(previous);
 const inverseSeriesId=reset?season+':'+at:prior.inverseSeriesId;
 const point={t:at,long:price,inverse};
 const settlement=transition
  ?{season:prior.season,nextSeason:season,closeAt:prior.quoteAt,openedAt:at}
  :prior?.settlement;
 const points=reset?[]:prior.points;
 const intraday=reset||dayStart(prior.quoteAt)!==dayStart(at)?[]:prior.intraday;
 const feed=cleanPublicFeed({
  season,observedAt,quoteAt:at,fresh:true,inverseSeriesId,regions,settlement,
  long:{price,change,rankContribution:rank,crowdContribution:crowd,supportAdjustment:transition?(prior.long.supportAdjustment??0):(premium??0)},
  inverse:{price:inverse,change:inverseChange,rankContribution:-rank,crowdContribution:inverseChange+rank,supportAdjustment:transition?(prior.inverse.supportAdjustment??0):(inverseRate??0)},
  points:[...points,point],daily:dailyBars(prior,point,season,inverseSeriesId),
  intraday:[...intraday,[at,price,inverse,null,null]]
 });
 const leveragedRate=transition?(previous.linked.leveragedRate??0):(leverRate??0);
 return {feed,linked:{price,at,season,fresh:true,ranks,...(leveragedRate?{leveragedRate}:{})},fair,base,inverseTracking,
  supportAt:[premium,inverseRate,leverRate].some(v=>v!==null)?support.at:(previous?.supportAt??0)};
}
