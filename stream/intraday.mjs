// Aggregate observed quotes and actual recognition/switch volume into five-minute intervals.
import {DAY_MS as DAY,TAIPEI_OFFSET_MS as TW} from "./time.mjs";
const STEP=300000;
const bucket=t=>Math.floor(t/STEP)*STEP,dayStart=t=>Math.floor((t+TW)/DAY)*DAY-TW;
const finite=n=>typeof n==="number"&&Number.isFinite(n);
export function intradaySeries(q,state,activity){
 if(!q||!finite(q.quoteAt))return [];
 const start=dayStart(q.quoteAt)-4*DAY,map=new Map;
 const row=t=>{const k=bucket(t);let b=map.get(k);if(!b)map.set(k,b=[k,null,null,0,0]);return b};
 for(const p of state.points||[]){if(p.t<start||p.t>q.quoteAt||p.season!==q.season||!finite(p.long))continue;const b=row(p.t);b[1]=p.long;if(p.seriesId===q.inverse?.seriesId&&finite(p.inverse))b[2]=p.inverse}
 for(const p of activity?.volumes?.[5]||[]){if(p.t<start||p.t>q.quoteAt)continue;const b=row(p.t);b[3]=p.long?.volume||0;b[4]=p.inverse?.volume||0}
 return [...map.values()].sort((a,b)=>a[0]-b[0]).slice(-1440);
}
// Preserve each epoch's observations independently; reset never counts as a trade or an artificial jump.
export function breadthPoints(state,q){
 if(!q||!finite(q.quoteAt))return [];
 const start=dayStart(q.quoteAt)-4*DAY,map=new Map;
 for(const p of state.points||[]){const a=p.audienceBreadth;if(p.t<start||p.t>q.quoteAt||p.season!==q.season||!a||!finite(p.long))continue;const t=bucket(p.t),key=t+"|"+a.epochId,prev=map.get(key);map.set(key,{t,season:p.season,long:p.long,audienceBreadth:{epochId:a.epochId,bull:a.bull,bear:a.bear,neutral:a.neutral,active:a.active,all:a.all,advances:(prev?.audienceBreadth.advances||0)+(a.advances||0),declines:(prev?.audienceBreadth.declines||0)+(a.declines||0),line:a.line}})}
 return [...map.values()].sort((a,b)=>a.t-b.t);
}
