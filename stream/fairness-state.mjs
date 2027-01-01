// Pure persisted rank-pricing state. No transactions, user identities or external I/O.
import {rankMove,qualificationPeriod} from './fairness-proposal.mjs';
const SERVERS=['AP','NA','EU'];
const valid=n=>Number.isSafeInteger(n)&&n>0;
const pos=n=>Number.isFinite(n)&&n>0;
const key=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const validObs=x=>x&&valid(x.rank)&&valid(x.season)&&Number.isSafeInteger(x.at)&&x.at>0;
const clamp=(x,c)=>Math.max(-c,Math.min(c,x));
const same=(a,b)=>a&&b&&a.season===b.season&&a.rank===b.rank&&a.at===b.at;
export function startFair({price,at,observations,eligible}){
 if(!pos(price)||!Number.isSafeInteger(at)||at<=0)throw Error('invalid pricing bridge');
 const obs=Object.fromEntries(SERVERS.filter(s=>validObs(observations[s])&&observations[s].at<=at+120000).map(s=>[s,{...observations[s]}]));
 const roster=SERVERS.filter(s=>eligible?eligible.includes(s)&&obs[s]:obs[s]);
 if(!roster.length)throw Error('missing starting rank');
 return {version:1,day:key(at),month:key(at).slice(0,7),at,value:price,base:price,eligible:roster,
  observations:obs,anchors:Object.fromEntries(roster.map(s=>[s,obs[s]])),appliedLogs:{},targets:{},referenceLogs:{},dailyAnchors:{},qualifyingByServer:{},moves:{},activatedAt:at};
}
export function stepFair(old,incoming,at,{rate=.001,cap=.03,premiumPoints=5}={}){
 if(old?.version!==1||!pos(old.value)||!Number.isSafeInteger(at)||at<old.at||!old.eligible?.length)throw Error('invalid fairness state');
 if(!pos(rate)||!pos(cap)||cap>=1||!Number.isFinite(premiumPoints)||premiumPoints<0)throw Error('invalid fairness parameters');
 let next=structuredClone(old);
 const day=key(at),month=day.slice(0,7);
 if(day!==old.day){
  next.day=day;next.base=old.value;next.moves={};next.dailyAnchors={...old.appliedLogs};
  // Newly observed regions join only at the following monthly rebalance, not immediately.
  if(month!==old.month){
   next.month=month;
   next.eligible=SERVERS.filter(s=>old.eligible.includes(s)||validObs(old.observations[s]));
   for(const s of next.eligible)if(!next.anchors[s])next.anchors[s]={...old.observations[s]};
  }
 }
 for(const s of SERVERS){
  const b=incoming[s],prior=next.observations[s];
  if(!validObs(b)||b.at>at+120000||at-b.at>12*60000)continue;
  if(prior&&(b.season<prior.season||b.at<prior.at||b.at===prior.at&&!same(prior,b)))continue;
  if(same(prior,b))continue;
  next.observations[s]={...b};
  if(!next.eligible.includes(s))continue;
  const anchor=next.anchors[s],applied=next.appliedLogs[s]??0;
  const year=+day.slice(0,4),monthNumber=+day.slice(5,7);
  const qualifying=b.season>158&&qualificationPeriod(year,monthNumber)!==null;
  if(!anchor||anchor.season!==b.season){
   // A new season has no comparable rank. Cancel any old-season unreflected
   // cap remainder and set an anchor at the already published value.
   next.referenceLogs[s]=applied;next.targets[s]=applied;
   next.anchors[s]={...b};next.qualifyingByServer[s]=qualifying;continue;
  }
  if(next.qualifyingByServer[s]!==undefined&&next.qualifyingByServer[s]!==qualifying){
   // Rule changes do not retroactively revalue a prior rank.
   next.referenceLogs[s]=next.targets[s]??applied;next.anchors[s]={...(prior??anchor)};
  }
  next.qualifyingByServer[s]=qualifying;
  const m=rankMove(next.anchors[s].rank,b.rank,{rate,cap,qualifying,premiumPoints});
  const target=(next.referenceLogs[s]??0)+(m?.raw??0);
  next.targets[s]=target;const dayAnchor=next.dailyAnchors[s]??0;
  // Symmetric log return and persistent target. A clipped move is not erased:
  // it may be reflected only on another day's independently verified snapshot.
  // Returning to the reference rank returns to its reference value without drift.
  next.appliedLogs[s]=dayAnchor+clamp(target-dayAnchor,Math.log1p(cap));
 }
 next.moves=Object.fromEntries(next.eligible.map(s=>[s,(next.appliedLogs[s]??0)-(next.dailyAnchors[s]??0)]));
 next.value=next.base*Math.exp(next.eligible.reduce((sum,s)=>sum+next.moves[s],0)/next.eligible.length);
 next.at=at;
 return next;
}
// Rebase an index divisor to preserve its level if the reference capitalization changes.
export function continuityDivisor(newCap,oldLevel){
 if(!pos(newCap)||!pos(oldLevel))throw Error('invalid index divisor bridge');
 return newCap/oldLevel;
}
