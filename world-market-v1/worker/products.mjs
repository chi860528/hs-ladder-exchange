import {supportTTL,clampSupport,supportSkew} from './support-contract.mjs';
import {marketRules} from './market-rules.mjs'
import {minimumSeason,supportCutoff} from './season.mjs';
import {startFair,stepFair} from './fairness-state.mjs';
export const PRODUCTS = Object.fromEntries(
  marketRules.catalog
    .filter(p => p.source === 'products')
    .map(({id, label, lookup, memberId, size}) => [
      id, size ? {name:label, type:'etf', size} :
        {name:label, type:'stock', lookup, ...(memberId ? {memberId} : {})}
    ])
)
const stockKeys=Object.keys(PRODUCTS).filter(key=>PRODUCTS[key].type==='stock');
const servers=['AP','NA','EU'],day=t=>new Date(t+marketRules.taipeiOffset).toISOString().slice(0,10),month=t=>day(t).slice(0,7);
const copy=x=>structuredClone(x),good=(x,at)=>x&&!x.error&&!x.oldSeasonProbe&&Number.isSafeInteger(x.season)
 &&x.season>=Math.max(marketRules.firstSeason,minimumSeason(at))&&Number.isSafeInteger(x.at)
 &&x.at<=at+10000&&at-x.at<=marketRules.ttl.normal&&Array.isArray(x.rows);
const CREATE='CREATE TABLE IF NOT EXISTS gx_products(id INTEGER PRIMARY KEY CHECK(id=1),at INTEGER NOT NULL,payload TEXT NOT NULL)';
const minute=t=>Math.floor(t/60000),windowId=t=>Math.floor(t/300000);
// Six days of coverage: one day of actual minute quotes plus the last
// observation of each older 5-minute interval. Never fill a missing interval.
const HISTORY_LIMIT=1440+5*288;
function appendHistory(prior,point){
 const recent=point.at-86400000,oldest=point.at-6*86400000;
 const next=[];
 for(const p of prior){
  if(p.at<oldest)continue;
  const last=next.at(-1);
  if(p.at<recent&&last&&windowId(last.at)===windowId(p.at))next[next.length-1]=p;
  else next.push(p);
 }
 next.push(point);
 return next.slice(-HISTORY_LIMIT);
}
const prior=(seed,raw,k)=>{
 let rows={};const cfg=PRODUCTS[k];if(!cfg.lookup)return rows;
 for(const s of servers){const r=raw[s];const found=r?.rows?.filter(v=>v.name===cfg.lookup)||[];if(found.length===1)rows[s]={rank:found[0].rank,season:r.season,at:r.at,source:'official snapshot'};}
 return rows;
};
export function initializeProducts(seed,raw,shaxyEvidence=null){
 const products=Object.fromEntries(Object.keys(PRODUCTS).map(k=>[k,{symbol:k,price:null,prevClose:null,status:'pending-season',regions:{},references:prior(seed,raw,k),history:[],daily:[],listing:null}]));
 products.SHAXY.references.AP=shaxyEvidence??{rank:436,season:158,at:Date.parse('2026-12-31T16:59:40.394Z'),source:'官方 AP 第18頁'};
 return {at:0,products};
}
function observations(raw,lookup,at,extra={}){
 const out={};for(const s of servers){
   const snap=raw[s];if(!good(snap,at))continue;
   const extras=good(extra[s],at)&&extra[s].season===snap.season?extra[s]:null;
   const main=snap.rows.filter(x=>x.name===lookup);
   const more=extras?.rows.filter(x=>x.name===lookup)??[];
   const candidates=[...new Set([...main,...more].map(x=>x.rank))];
   // A new top-250 snapshot cannot refresh the time of an earlier deep-page match.
   const observedAt=Math.max(main.length?snap.at:0,more.length?extras.at:0);
   if(candidates.length===1&&Number.isSafeInteger(candidates[0])&&candidates[0]>0)out[s]={rank:candidates[0],season:snap.season,at:observedAt};
 }
 return out;
}
function append(p,at){
 if(!Number.isFinite(p.price)||p.status==='stale'||p.status==='pending-season')return;
 p.history=appendHistory(p.history,{at,v:p.price});
 const d=day(at),bars=p.daily,prev=bars.at(-1);
 if(prev?.day===d){prev.h=Math.max(prev.h,p.price);prev.l=Math.min(prev.l,p.price);prev.c=p.price}else bars.push({day:d,at,o:p.price,h:p.price,l:p.price,c:p.price});
 p.daily=bars.slice(-60);
}
// Only a fresh authenticated heartbeat supplies actual weights. During a
// disconnect the last adjustment is identified as held, without inventing
// votes. Every held value has a hard cutoff, including legacy aggregates.
function supportFor(s,k,at){
 const v=s?.symbols?.[k];
 if(!s?.fresh||!s.enabled||!s.configured?.includes(k)||!Number.isFinite(v?.adjustment))return null;
 if(s.at>at+supportSkew||at-s.at>supportTTL||at>=Math.min(supportCutoff(s.at),v.expiresAt??Infinity))return null;
 return v;
}
function expiry(p){
 return Math.min(supportCutoff(p.supportAppliedAt),p.supportExpiresAt??Infinity);
}
function appliedState(p,at,support){
 if(!p.listing||p.carryAt)return 'pending';
 if(!p.supportAppliedAt)return 'none';
 const live=!!supportFor(support,p.symbol,at);
 if(at>=expiry(p))return live?'pending':'expired';
 return !live&&at-p.supportAppliedAt>supportTTL?'held':'live';
}
function applySupport(p,fundamental,support,at,{first=false,carry=false}={}){
 p.fundamentalPrice=fundamental;
 // Crossing a season is a neutral anchor, even if old votes have expired.
 // Record it as a carry, not a new application of an expired premium.
 if(carry){
  p.carryAt=at;
  if(at>=expiry(p))p.supportAdjustment=0;
  return;
 }
 delete p.carryAt;
 const v=supportFor(support,p.symbol,at);
 if(first||at>=expiry(p))p.supportAdjustment=0;
 if(!first&&v&&support.at>=(p.supportAppliedAt??0)){
  p.supportAdjustment=clampSupport(v.adjustment);
  p.supportAppliedAt=support.at;
  p.supportExpiresAt=Math.min(supportCutoff(support.at),v.expiresAt??Infinity);
 }
 p.price=fundamental*(1+(p.supportAdjustment??0));
}
function stepStock(p,incoming,at,support){
 const regs=Object.fromEntries(Object.entries(p.regions).map(([s,r])=>[s,{...r,status:'unobserved'}]));
 for(const [s,o] of Object.entries(incoming)){
  const old=regs[s],prior=p.fair?.observations?.[s];
  if(old&&(o.at<=old.at||o.season<old.season))continue;
  if(prior&&(o.at<=prior.at||o.season<prior.season))continue;
  regs[s]={...o,status:'active'};
 }
 p.regions=regs;
 const accepted=Object.fromEntries(Object.entries(incoming).filter(([s])=>regs[s]?.status==='active'));
 if(!Object.keys(accepted).length){p.status=p.listing?'stale':'pending-season';return p}
 const first=!p.listing;
 if(first){
  p.listing={at,season:Math.min(...Object.values(accepted).map(r=>r.season)),initialPrice:100,seriesId:p.symbol+':'+at,price:100};
  p.prevClose=100;p.fair=startFair({price:100,at,observations:accepted});
 }else p.fair=stepFair(p.fair,accepted,at);
 // A newly seen region can be observed before it receives any monthly weight.
 // Its absence must not halt the actual pricing regions, nor can it trade alone.
 const active=p.fair.eligible.filter(s=>accepted[s]);
 if(!active.length){p.status='stale';return p}
 const last=p.history.at(-1)?.at??p.listing.at;
 if(day(at)!==day(last))p.prevClose=p.price;
 const carry=!first&&month(at)!==month(last);
 applySupport(p,p.fair.value,support,at,{first,carry});
 p.quoteSeason=Math.min(...active.map(s=>accepted[s].season));
 p.status=active.length<p.fair.eligible.length?'partial':'active';
 append(p,at);return p;
}
function eligible(seed,raw,at,season,extra){
 const result=[],seen=new Set;for(const m of seed.members.filter(x=>x.country==='TW'&&x.type==='rank'&&!x.identityPolicy)){
  if(seen.has(m.lookup))continue;seen.add(m.lookup);
  const target=Object.keys(PRODUCTS).find(k=>PRODUCTS[k].lookup===m.lookup);
  const obs=Object.fromEntries(Object.entries(observations(raw,m.lookup,at,target?extra[target]:undefined)).filter(([s,r])=>r.season===season&&(!m.verifiedServers||m.verifiedServers.includes(s))));if(Object.keys(obs).length)result.push({id:m.id,name:m.name,obs,best:Math.min(...Object.values(obs).map(r=>r.rank))});
 }
 return result.sort((a,b)=>a.best-b.best||a.id.localeCompare(b.id));
}
function stepETF(p,seed,raw,at,support,extra){
 const currentMonth=month(at);
 const latestSeason=Math.max(0,...servers.filter(s=>good(raw[s],at)).map(s=>raw[s].season));
 // Old stored versions had no selectionSeason. Preserve the selected season
 // from constituent observations (or their original fairness anchor/listing).
 if(p.listing&&!p.selectionSeason)p.selectionSeason=Math.max(p.listing.season??0,...(p.constituents??[]).flatMap(c=>Object.values(c.fair?.anchors??c.regions??{}).map(r=>r.season??0)));
 // Repair a pre-upgrade basket that used the preceding season for this month.
 // If a realm opened early and this basket already belongs to the
 // incoming season, carry that identical basket into its calendar month.
 if(p.listing&&p.selectionSeason===minimumSeason(at)&&p.selectionMonth!==currentMonth&&latestSeason===p.selectionSeason){
  p.selectionMonth=currentMonth;
 }
 const reselect=p.selectionMonth!==currentMonth||p.selectionSeason<minimumSeason(at);
 const targetSeason=reselect?latestSeason:p.selectionSeason;
 const candidates=eligible(seed,raw,at,targetSeason,extra),byId=new Map(candidates.map(x=>[x.id,x]));
 // Monthly fixed ten from approved Taiwan-only cohort. Never combine ranks
 // from different seasons or rebalance on a fresh snapshot of an OLD season.
 if(reselect){
   const newSeason=targetSeason>0&&(!p.selectionSeason||targetSeason>p.selectionSeason);
   if(!newSeason||candidates.length<PRODUCTS.TW10.size){
     p.status=p.listing?'stale':'pending-season';p.coverage=0;
     p.candidateCount=newSeason?candidates.length:0;p.candidateSeason=newSeason?targetSeason:null;p.selectionWaiting=true;
     // Candidate progress is a separate, read-only projection of this exact
     // selection set. Never expose unverified identities or treat them as holdings.
     p.selectionCandidates=newSeason?candidates.slice(0,PRODUCTS.TW10.size).map(c=>({
       name:c.name,best:c.best,regions:Object.fromEntries(Object.entries(c.obs).map(([region,r])=>[region,r.rank]))
     })):[];
     p.selectionBoards=newSeason?Object.fromEntries(servers.map(region=>{
       const board=raw[region];
       return [region,good(board,at)&&board.season===targetSeason?board.rows.length:null];
     })):{};
     for(const c of p.constituents??[])c.status='unobserved';
     return p;
   }
   const chosen=candidates.slice(0,PRODUCTS.TW10.size),price=p.fundamentalPrice??p.price??100,first=!p.listing;
   if(p.listing&&day(at)!==day(p.history.at(-1)?.at??p.listing.at))p.prevClose=p.price;
   p.constituents=chosen.map(x=>({id:x.id,name:x.name,best:x.best,regions:x.obs,fair:startFair({price:100,at,observations:x.obs}),price:100,status:'active'}));
   p.divisor=100*chosen.length/price;p.selectionMonth=currentMonth;p.selectionSeason=targetSeason;applySupport(p,price,support,at,{first,carry:!first});p.prevClose??=p.price;
   p.listing??={at,season:targetSeason,initialPrice:100,seriesId:p.symbol+':'+at,price:100};
 }else{
   let active=0;for(const c of p.constituents){const fresh=byId.get(c.id);if(!fresh||!Object.entries(fresh.obs).some(([s,r])=>r.at>(c.fair.observations[s]?.at??-1))){c.status='unobserved';continue}
    const prior=c.fair;
    c.fair=stepFair(prior,fresh.obs,at);
    if(!c.fair.eligible.some(s=>fresh.obs[s]&&fresh.obs[s].at>(prior.observations[s]?.at??-1))){
     c.status='unobserved';continue;
    }
    c.price=c.fair.value;c.regions=fresh.obs;c.best=fresh.best;c.status='active';active++;
   }
   if(!active){p.status='stale';p.coverage=0;return p}
   if(day(at)!==day(p.history.at(-1)?.at??p.listing.at))p.prevClose=p.price;
   applySupport(p,p.constituents.reduce((s,c)=>s+c.price,0)/p.divisor,support,at);
 }
 delete p.selectionCandidates;delete p.selectionBoards;
 p.quoteSeason=targetSeason;p.selectionWaiting=false;p.candidateSeason=targetSeason;p.coverage=p.constituents.filter(c=>c.status==='active').length;p.candidateCount=candidates.length;p.status=p.coverage===PRODUCTS.TW10.size?'active':'partial';append(p,at);return p;
}
export function advanceProducts(seed,state,raw,at,extra={},targetScan=null,support=null){
 if(at<=Math.max(state.at,state.quoteAt??0))return state;
 const next=copy(state);next.at=at;delete next.quoteAt;if(targetScan)next.targetScan=targetScan;
 const accepted={};
 next.regionSeasons??={};
 for(const s of servers){
  const floor=Math.max(next.regionSeasons[s]??0,...stockKeys.map(k=>next.products[k].regions?.[s]?.season??0));
  const r=raw[s];
  if(!good(r,at)||r.season<floor)continue;
  accepted[s]=r;next.regionSeasons[s]=r.season;
 }
 for(const k of stockKeys)next.products[k]=stepStock(next.products[k],observations(accepted,PRODUCTS[k].lookup,at,extra[k]),at,support);
 next.products.TW10=stepETF(next.products.TW10,seed,accepted,at,support,extra);return next;
}
export async function readProducts(env,seed,initialRaw){
 try{const row=await env.DB.prepare('SELECT payload FROM gx_products WHERE id=1').first();if(row)return JSON.parse(row.payload)}catch{}
 return initializeProducts(seed,initialRaw);
}
export async function pollProducts(env,seed,raw,at,extra,initial,targetScan=null,support=null){
 await env.DB.prepare(CREATE).run();
 // Both the ladder and the intervening quote can have changed since our read.
 // Retry a racing minute once, preserving its candle, never a newer ladder.
 let baseline;
 for(let attempt=0;attempt<2;attempt++){
  const old=await readProducts(env,seed,initial);
  if(attempt&&old.at!==baseline)return;
  baseline=old.at;
  if(at<=Math.max(old.at,old.quoteAt??0))return;
  const next=advanceProducts(seed,old,raw,at,extra,targetScan,support);
  const result=await env.DB.prepare(`INSERT INTO gx_products(id,at,payload) VALUES(1,?,?)
   ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload
   WHERE gx_products.at=? AND excluded.at>gx_products.at
   AND json_extract(gx_products.payload,'$.quoteAt') IS ?`).bind(at,JSON.stringify(next),old.at,old.quoteAt??null).run();
  if(result.meta?.changes!==0)return;
 }
}

// A support-only quote cannot promote a pending issue, advance the rank
// clock, or reuse a prior observation after a missed five-minute collection.
function currentRanks(p,at,ladderAt){
 // The completed scan identifies the five-minute window. Regional fetches
 // may precede this boundary, but their original expiry remains binding.
 const etf=p.symbol==='TW10';
 const members=etf?p.constituents?.filter(c=>c.status==='active'):[p];
 return !p.selectionWaiting&&members?.length>0&&members.every(({fair,regions})=>{
  if(fair?.at!==ladderAt)return false;
  const live=fair.eligible.filter(s=>etf?regions?.[s]:regions?.[s]?.status==='active');
  return live.length>0&&live.every(s=>{
   const r=regions[s],obs=fair.observations?.[s];
   return Number.isSafeInteger(r.at)&&r.at>0&&r.at<=ladderAt&&day(r.at)===day(at)&&
    at-r.at<=marketRules.ttl.normal&&r.season===p.quoteSeason&&Number.isSafeInteger(r.rank)&&r.rank>0&&
    obs?.at===r.at&&obs.rank===r.rank&&obs.season===r.season;
  });
 });
}
export async function refreshProductQuotes(env,at,support){
 if(!Number.isSafeInteger(at)||at<=0||minute(at)%5===0)return false;
 let row;
 try{row=await env.DB.prepare('SELECT at,payload FROM gx_products WHERE id=1').first()}
 catch(e){if(/no such table: (?:main[.])?gx_products/i.test(String(e?.message)))return false;throw e}
 if(!row)return false;
 const state=JSON.parse(row.payload),last=state.quoteAt??state.at;
 if(!Number.isSafeInteger(state.at)||row.at!==state.at||!Number.isSafeInteger(last)||last<state.at||
    windowId(at)!==windowId(state.at)||day(at)!==day(state.at)||minute(at)<=minute(last))return false;
 let changed=false;
 for(const k of Object.keys(PRODUCTS)){
  const p=state.products?.[k];
  if(!p?.listing||p.symbol!==k||!['active','partial'].includes(p.status)||
     !Number.isFinite(p.fundamentalPrice)||p.fundamentalPrice<=0||
     p.history?.at(-1)?.at!==last||p.quoteSeason!==minimumSeason(at)||!currentRanks(p,at,state.at))continue;
  applySupport(p,p.fundamentalPrice,support,at);
  append(p,at);
  changed=true;
 }
 if(!changed)return false;
 const previous=state.quoteAt??null;
 state.quoteAt=at;
 const result=await env.DB.prepare(`UPDATE gx_products SET payload=?
  WHERE id=1 AND at=? AND json_extract(payload,'$.quoteAt') IS ?`)
  .bind(JSON.stringify(state),state.at,previous).run();
 return result.meta?.changes===1;
}
export function publicProduct(state,k,now=Date.now(),support=null){
 const p=state.products[k];if(!p)return null;
 const {fair,divisor,history,daily,constituents,...out}=p;
 const last=history.at(-1)?.at;
 const stale=now-state.at>marketRules.ttl.normal||p.status==='stale'||!last||now-last>marketRules.ttl.normal||
  (state.quoteAt&&last===state.quoteAt&&!currentRanks(p,now,state.at))||
  minimumSeason(now)>(p.quoteSeason??p.selectionSeason??minimumSeason(last));
 if(stale){
  out.regions=Object.fromEntries(Object.entries(p.regions).map(([s,r])=>[s,{...r,status:'unobserved'}]));
  if(constituents)out.coverage=0;
 }
 if(k==='TW10'&&p.selectionWaiting){
  out.candidatesCurrent=Number.isSafeInteger(state.at)&&state.at<=now+10000&&now-state.at<=720000&&
   Number.isSafeInteger(p.candidateSeason)&&p.candidateSeason>=minimumSeason(now)&&Array.isArray(p.selectionCandidates);
  if(!out.candidatesCurrent){delete out.selectionCandidates;delete out.selectionBoards}
 }
 out.supportState=appliedState(p,now,support);
 out.ladderAt=state.at||null;
 out.supportExpiresAt=expiry(p)||null;
 out.pricingServers=fair?.eligible??null;
 const cheer=support?.symbols?.[k],popularity=cheer&&support?.configured?.includes(k)?{...cheer,at:support.at,fresh:!!supportFor(support,k,now),listening:support.monitoring?.includes(k)??support.listening,enabled:support.enabled}:null;
 const asOf=p.listing&&last&&last===state.quoteAt?last:state.at;
 return {...PRODUCTS[k],...out,popularity,phase:p.listing?'listed':'pre-ipo',status:!p.listing?'pending':stale?'stale':p.status,asOf:asOf||null,at:last??null,change:p.price!=null&&p.prevClose!=null?p.price-p.prevClose:null,pct:p.price!=null&&p.prevClose?p.price/p.prevClose*100-100:null,
   constituents:constituents?.map(({fair,...v})=>stale?{...v,status:'unobserved'}:v)??[],history,daily};
}
