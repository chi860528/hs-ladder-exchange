// Anonymous observation ledger summaries. No transfer, cash, point balance, or fictitious trades.
import {TAIPEI_OFFSET_MS as TW} from "./time.mjs";
const bucket=(t,m)=>Math.floor((t+TW)/(m*60000))*m*60000-TW;
const finite=n=>Number.isFinite(n),positive=n=>finite(n)&&n>0,qty=e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:0;
const clean=n=>finite(n)?Math.abs(n)<1e-10?0:n:null;
export function eventImpact(before,after){
 const a=before?.price,b=after?.market?.price,inv=after?.inverse;
 const rev=positive(a)&&positive(inv?.baseLong)&&positive(inv?.basePrice)?inv.basePrice*(2-a/inv.baseLong):null;
 const calc=(x,y)=>positive(x)&&positive(y)?{points:clean(y-x),pct:clean((y/x-1)*100)}:null;
 return {long:calc(a,b),inverse:calc(rev,inv?.price)};
}
export function tape(ledger,now=Date.now()){
 const rows=[];
 for(const e of Object.values(ledger.events||{})){
  const at=e.referenceAt??e.fulfilledAt;
  if(e.state!=="granted"||!e.reference||!finite(at)||at>now||!qty(e))continue;
  rows.push({at,kind:"claim",to:e.instrument==="inverse"?"inverse":"long",qty:qty(e),price:positive(e.reference.price)?e.reference.price:null,impact:e.impact??null,season:e.reference.season});
 }
 for(const s of ledger.switches||[])if(finite(s.at)&&s.at<=now&&qty(s))
  rows.push({at:s.at,kind:"switch",from:s.from,to:s.to,qty:qty(s),price:positive(s.reference?.price)?s.reference.price:null,impact:s.impact??null,season:s.reference?.season});
 return rows.sort((a,b)=>a.at-b.at);
}
const empty=()=>({claim:0,buy:0,sell:0,volume:0,events:0,claimImpact:0,switchImpact:0,impactEvents:0,claimImpactEvents:0,switchImpactEvents:0});
function add(s,r,side){
 if(r.to===side){s.buy+=r.qty;s.volume+=r.qty;s.events++;if(r.kind==="claim")s.claim+=r.qty}
 else if(r.from===side){s.sell+=r.qty;s.volume+=r.qty;s.events++}
 if(finite(r.impact?.[side]?.points)){s.impactEvents++;const k=r.kind==="claim"?"claimImpact":"switchImpact";s[k]+=r.impact[side].points;s[k+"Events"]++}
}
export function activitySummary(ledger,now=Date.now()){
 const rows=tape(ledger,now),today=bucket(now,1440),sides={long:empty(),inverse:empty()};
 let total=0,events=0;
 const periods=[5,15,60,1440].map(m=>({m,start:bucket(now,m)-(m===5?1439:399)*m*60000,map:new Map()}));
 // One chronological pass retains floating-point accumulation and stable tie order.
 for(const r of rows){
  if(r.at>=today){total+=r.qty;events++;for(const side of ["long","inverse"])add(sides[side],r,side)}
  for(const {m,start,map} of periods){
   if(r.at<start)continue;
   const t=bucket(r.at,m);let v=map.get(t);
   if(!v)map.set(t,v={t,long:empty(),inverse:empty()});
   for(const side of ["long","inverse"])add(v[side],r,side);
  }
 }
 const volumes=Object.fromEntries(periods.map(({m,map})=>[m,[...map.values()]]));
 // Public output deliberately has no UID, alias, reward ID, redemption ID or switch ID.
 return {today,sides,total,events,volumes,recent:rows.slice(-40).reverse()};
}
// Use precisely the same previous observation reference as the displayed day return.
// Difference is assigned to crowd (including interaction, decay, resets/model revisions).
export function attribution(q,points){
 const inv=q?.inverse,F=q?.market?.fundamental,P=q?.market?.price,B=inv?.baseLong;
 if(!positive(F)||!positive(P)||!positive(B))return null;
 const base=points.find(x=>x.t===inv.baseAt&&x.season===q.season&&positive(x.fundamental));
 const retained=q.market?.crowd?.popularityLimit;
 const retainedFundamental=retained?.baseAt===inv.baseAt&&retained.season===q.season&&positive(retained.baseFundamental)&&positive(retained.basePrice)&&Math.abs(retained.basePrice-B)<=1e-9*Math.max(1,B)?retained.baseFundamental:null;
 // The historical seed is a known pure rank-price baseline, not a fabricated quote.
 const F0=base?.fundamental??retainedFundamental??(inv.baseAt===Date.parse("2026-12-29T23:50:17+08:00")&&q.season===158&&inv.baseRank===21?B:null);
 if(!positive(F0))return null;
 const rank=(F/F0-1)*100,total=(P/B-1)*100,crowd=total-rank;
 // For additive contributions, hold baseline crowd premium fixed when varying rank.
 const make=f=>({rank:clean(rank*f),crowd:clean(crowd*f),total:clean(total*f)});
 return {baseAt:inv.baseAt,long:make(1),inverse:positive(inv.price)?make(-1):null};
}
export function barsFor(points,minutes,side){
 const map=new Map();
 for(const p of points){const v=p[side];if(!positive(v)||!finite(p.t))continue;const t=bucket(p.t,minutes);let b=map.get(t);if(!b)map.set(t,b={t,o:v,h:v,l:v,c:v,n:1});else{b.h=Math.max(b.h,v);b.l=Math.min(b.l,v);b.c=v;b.n++}}
 return [...map.values()];
}
// A daily archive survives pruning of minute snapshots. Each side/series is isolated.
export function archiveDaily(state){
 const all=state.dailyBars??[],map=new Map(all.map(b=>[b.season+"|"+b.side+"|"+b.seriesId+"|"+b.t,b]));
 const after=state.dailyThrough??-Infinity;
 for(const p of state.points.filter(p=>p.t>after)){
  for(const side of ["long","inverse"]){const v=p[side];if(!positive(v))continue;
   const t=bucket(p.t,1440),seriesId=side==="inverse"?p.seriesId:"long",key=p.season+"|"+side+"|"+seriesId+"|"+t;let b=map.get(key);
   if(!b)map.set(key,b={t,season:p.season,side,seriesId,o:v,h:v,l:v,c:v,n:1});
   else{b.h=Math.max(b.h,v);b.l=Math.min(b.l,v);b.c=v;b.n++}
  }
 }
 state.dailyThrough=state.points.at(-1)?.t??state.dailyThrough;state.dailyBars=[...map.values()].sort((a,b)=>a.t-b.t).slice(-1000);
 return state.dailyBars;
}
