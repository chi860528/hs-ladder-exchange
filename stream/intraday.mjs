// Aggregate observed quotes and actual recognition/switch volume into five-minute intervals.
import {DAY_MS as DAY,TAIPEI_OFFSET_MS as TW} from "./time.mjs";
const STEP=300000;
const bucket=t=>Math.floor(t/STEP)*STEP,dayStart=t=>Math.floor((t+TW)/DAY)*DAY-TW;
const finite=n=>typeof n==="number"&&Number.isFinite(n);
// Calculate requested chart views from one point traversal. Separate public
// wrappers retain the original return shapes and avoid unrequested work.
export function chartSeries(q,state,activity,{includeIntraday=true,includeBreadth=true}={}){
 if(!q||!finite(q.quoteAt))return {intraday:[],breadthPoints:[]};
 const start=dayStart(q.quoteAt)-4*DAY,rows=new Map(),breadth=new Map();
 const row=t=>{const k=bucket(t);let b=rows.get(k);if(!b)rows.set(k,b=[k,null,null,0,0]);return b};
 for(const p of state.points||[]){
  if(p.t<start||p.t>q.quoteAt||p.season!==q.season||!finite(p.long))continue;
  if(includeIntraday){const b=row(p.t);b[1]=p.long;if(p.seriesId===q.inverse?.seriesId&&finite(p.inverse))b[2]=p.inverse}
  // Preserve each epoch independently; reset never counts as a trade.
  if(includeBreadth&&p.audienceBreadth){
   const a=p.audienceBreadth,t=bucket(p.t),key=t+"|"+a.epochId,prev=breadth.get(key);
   breadth.set(key,{t,season:p.season,long:p.long,audienceBreadth:{epochId:a.epochId,bull:a.bull,bear:a.bear,neutral:a.neutral,active:a.active,all:a.all,advances:(prev?.audienceBreadth.advances||0)+(a.advances||0),declines:(prev?.audienceBreadth.declines||0)+(a.declines||0),line:a.line}});
  }
 }
 if(includeIntraday)for(const p of activity?.volumes?.[5]||[]){if(p.t<start||p.t>q.quoteAt)continue;const b=row(p.t);b[3]=p.long?.volume||0;b[4]=p.inverse?.volume||0}
 return {intraday:[...rows.values()].sort((a,b)=>a[0]-b[0]).slice(-1440),breadthPoints:[...breadth.values()].sort((a,b)=>a.t-b.t)};
}
export function intradaySeries(q,state,activity){return chartSeries(q,state,activity,{includeBreadth:false}).intraday}
export function breadthPoints(state,q){return chartSeries(q,state,null,{includeIntraday:false}).breadthPoints}
