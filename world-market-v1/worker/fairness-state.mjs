// Pure persisted rank-pricing state. No transactions, identities or I/O.
// Equal weight among servers verified in the current season. A fresh new
// server is a neutral anchor, never a synthetic rank or retroactive return.
import {rankMove,qualificationPeriod} from './fairness-proposal.mjs';
const SERVERS=['AP','NA','EU'];
const valid=n=>Number.isSafeInteger(n)&&n>0;
const pos=n=>Number.isFinite(n)&&n>0;
const key=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const validObs=x=>x&&valid(x.rank)&&valid(x.season)&&Number.isSafeInteger(x.at)&&x.at>0;
const clamp=(x,c)=>Math.max(-c,Math.min(c,x));
const same=(a,b)=>a&&b&&a.season===b.season&&a.rank===b.rank&&a.at===b.at;
const latestSeason=o=>Math.max(0,...Object.values(o).filter(validObs).map(x=>x.season));
const log=(o,s)=>o[s]??0;
const mean=(keys,fn)=>keys.length?keys.reduce((sum,s)=>sum+fn(s),0)/keys.length:0;

export function startFair({price,at,observations,eligible}){
 if(!pos(price)||!Number.isSafeInteger(at)||at<=0)throw Error('invalid pricing bridge');
 const validRows=Object.fromEntries(SERVERS.filter(s=>validObs(observations[s])&&observations[s].at<=at+120000).map(s=>[s,{...observations[s]}]));
 const season=latestSeason(validRows);
 const obs=Object.fromEntries(Object.entries(validRows).filter(([,r])=>r.season===season));
 const roster=SERVERS.filter(s=>eligible?eligible.includes(s)&&obs[s]:obs[s]);
 if(!roster.length)throw Error('missing starting rank');
 return {version:1,day:key(at),month:key(at).slice(0,7),at,value:price,base:price,eligible:roster,
  observations:obs,anchors:Object.fromEntries(roster.map(s=>[s,obs[s]])),appliedLogs:{},targets:{},referenceLogs:{},dailyAnchors:{},qualifyingByServer:{},moves:{},activatedAt:at};
}

// Accept only comparable, newer observations. A server that disappears from
// the current scan stays eligible for this season, with its last value held.
function acceptedRows(old,incoming,at){
 const rows={};
 for(const s of SERVERS){
  const b=incoming[s],prior=old.observations[s];
  if(!validObs(b)||b.at>at+120000||at-b.at>12*60000)continue;
  if(prior&&(b.season<prior.season||b.at<prior.at||b.at===prior.at&&!same(prior,b)))continue;
  if(!same(prior,b))rows[s]={...b};
 }
 const season=Math.max(latestSeason(old.observations),latestSeason(rows));
 return {season,rows:Object.fromEntries(Object.entries(rows).filter(([,r])=>r.season===season))};
}

function advanceExisting(next,s,b,{rate,cap,premiumPoints}){
 const anchor=next.anchors[s],applied=log(next.appliedLogs,s);
 const year=+next.day.slice(0,4),monthNumber=+next.day.slice(5,7);
 const qualifying=b.season>158&&qualificationPeriod(year,monthNumber)!==null;
 if(!anchor||anchor.season!==b.season){
  // New season and incomplete historical anchors have no comparable rank.
  next.referenceLogs[s]=applied;next.targets[s]=applied;
  next.anchors[s]={...b};next.qualifyingByServer[s]=qualifying;return;
 }
 if(next.qualifyingByServer[s]!==undefined&&next.qualifyingByServer[s]!==qualifying){
  // Rule changes never retroactively revalue a prior rank.
  next.referenceLogs[s]=next.targets[s]??applied;next.anchors[s]={...(next.observations[s]??anchor)};
 }
 next.qualifyingByServer[s]=qualifying;
 const move=rankMove(next.anchors[s].rank,b.rank,{rate,cap,qualifying,premiumPoints});
 const target=log(next.referenceLogs,s)+(move?.raw??0);
 next.targets[s]=target;
 const dayAnchor=log(next.dailyAnchors,s);
 next.appliedLogs[s]=dayAnchor+clamp(target-dayAnchor,Math.log1p(cap));
}

// Only log increments actually earned within the pre-existing weight set
// affect price. Log differences telescope under an unchanged roster; this
// prevents tick compounding or revaluing earlier gains when weights change.
// Preserve the original daily budget too, so a new server cannot reset it.
function applyPortfolioDelta(old,next,servers,cap){
 const delta=mean(servers,s=>log(next.appliedLogs,s)-log(old.appliedLogs,s));
 if(delta===0)return old.value;
 const limit=Math.log1p(cap),used=Math.log(old.value/next.base);
 const budgeted=Math.max(Math.min(0,-limit-used),Math.min(Math.max(0,limit-used),delta));
 if(budgeted!==delta){
  // Preserve unreflected targets for a future verified observation; never
  // silently throw away the part blocked by the aggregate daily cap.
  const fraction=budgeted/delta;
  for(const s of servers){
   const prior=log(old.appliedLogs,s);
   next.appliedLogs[s]=prior+(log(next.appliedLogs,s)-prior)*fraction;
  }
 }
 return old.value*Math.exp(budgeted);
}

export function stepFair(old,incoming,at,{rate=.001,cap=.03,premiumPoints=5}={}){
 if(old?.version!==1||!pos(old.value)||!Number.isSafeInteger(at)||at<old.at||!old.eligible?.length)throw Error('invalid fairness state');
 if(!pos(rate)||!pos(cap)||cap>=1||!Number.isFinite(premiumPoints)||premiumPoints<0)throw Error('invalid fairness parameters');
 const {season,rows}=acceptedRows(old,incoming,at);
 // First genuine observations in the next season establish a new cohort at
 // the existing price. No old-season ranks dilute current-season weight.
 if(season>latestSeason(old.observations))return startFair({price:old.value,at,observations:rows});
 const next=structuredClone(old),day=key(at),month=day.slice(0,7);
 if(day!==old.day){
  next.day=day;next.month=month;next.base=old.value;next.moves={};next.dailyAnchors={...old.appliedLogs};
 }
 // Migrate previously persisted mixed-season eligibility without rewriting
 // any historical price, and process old participants before new admission.
 const priced=SERVERS.filter(s=>old.eligible.includes(s)&&old.observations[s]?.season===season);
 if(!priced.length&&Object.keys(rows).length)return startFair({price:old.value,at,observations:rows});
 for(const s of priced)if(rows[s])advanceExisting(next,s,rows[s],{rate,cap,premiumPoints});
 next.value=applyPortfolioDelta(old,next,priced,cap);
 const joined=SERVERS.filter(s=>rows[s]&&!priced.includes(s));
 for(const s of joined){
  // First valid rank is a zero-return anchor, with no historical premium
  // or discarded previous-season cap balance carried to the new server.
  next.anchors[s]={...rows[s]};next.appliedLogs[s]=0;next.referenceLogs[s]=0;
  next.targets[s]=0;next.dailyAnchors[s]=0;
  delete next.qualifyingByServer[s];
 }
 Object.assign(next.observations,rows);
 next.eligible=SERVERS.filter(s=>priced.includes(s)||joined.includes(s));
 if(!next.eligible.length)next.eligible=old.eligible;
 next.moves=Object.fromEntries(next.eligible.map(s=>[s,log(next.appliedLogs,s)-log(next.dailyAnchors,s)]));
 next.at=at;
 return next;
}
// Rebase an index divisor to preserve its level if reference capitalization changes.
export function continuityDivisor(newCap,oldLevel){
 if(!pos(newCap)||!pos(oldLevel))throw Error('invalid index divisor bridge');
 return newCap/oldLevel;
}
