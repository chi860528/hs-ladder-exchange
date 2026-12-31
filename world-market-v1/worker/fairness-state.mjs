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
  observations:obs,anchors:Object.fromEntries(roster.map(s=>[s,obs[s]])),offsets:{},moves:{},activatedAt:at};
}
export function stepFair(old,incoming,at,{rate=.001,cap=.03,premiumPoints=5}={}){
 if(old?.version!==1||!pos(old.value)||!Number.isSafeInteger(at)||at<old.at||!old.eligible?.length)throw Error('invalid fairness state');
 if(!pos(rate)||!pos(cap)||cap>=1||!Number.isFinite(premiumPoints)||premiumPoints<0)throw Error('invalid fairness parameters');
 let next=structuredClone(old);
 const day=key(at),month=day.slice(0,7);
 if(day!==old.day){
  next.day=day;next.base=old.value;next.moves={};next.offsets={};
  // Newly observed regions join only at the following monthly rebalance, not immediately.
  if(month!==old.month){
   next.month=month;
   next.eligible=SERVERS.filter(s=>old.eligible.includes(s)||validObs(old.observations[s]));
  }
  next.anchors=Object.fromEntries(next.eligible.filter(s=>validObs(old.observations[s])).map(s=>[s,{...old.observations[s]}]));
 }
 for(const s of SERVERS){
  const b=incoming[s],prior=next.observations[s];
  if(!validObs(b)||b.at>at+120000||at-b.at>12*60000)continue;
  if(prior&&(b.season<prior.season||b.at<prior.at||b.at===prior.at&&!same(prior,b)))continue;
  if(same(prior,b))continue;
  next.observations[s]={...b};
  if(!next.eligible.includes(s))continue;
  const anchor=next.anchors[s];
  if(!anchor||anchor.season!==b.season){
   // An unranked/season-reset gap does not produce a gain or loss. Anchor the first rank.
   next.offsets[s]=next.moves[s]??0;
   next.anchors[s]={...b};next.moves[s]=next.offsets[s];continue;
  }
  const year=+day.slice(0,4),monthNumber=+day.slice(5,7);
  const qualifying=b.season>158&&qualificationPeriod(year,monthNumber)!==null;
  const m=rankMove(anchor.rank,b.rank,{rate,cap,qualifying,premiumPoints});
  next.moves[s]=clamp((next.offsets[s]??0)+(m?.raw??0),cap);
 }
 next.value=next.base*(1+next.eligible.reduce((sum,s)=>sum+(next.moves[s]??0),0)/next.eligible.length);
 next.at=at;
 return next;
}
// Rebase an index divisor to preserve its level if the reference capitalization changes.
export function continuityDivisor(newCap,oldLevel){
 if(!pos(newCap)||!pos(oldLevel))throw Error('invalid index divisor bridge');
 return newCap/oldLevel;
}
