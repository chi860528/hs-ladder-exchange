// A strict, aggregate-only feed. It never contains viewer identifiers, names, credentials, or administration links.
const day=86400000, finite=n=>typeof n==="number"&&Number.isFinite(n), num=n=>finite(n)?n:null, pos=n=>finite(n)&&n>0?n:null, int=n=>Number.isSafeInteger(n)&&n>=0?n:null, ts=n=>finite(n)&&n>0?n:null;
const array=(a,max)=>Array.isArray(a)?a.slice(-max):[];
const side=(x)=>({price:pos(x?.price),change:num(x?.change),rankContribution:num(x?.rankContribution),crowdContribution:num(x?.crowdContribution),volume:int(x?.volume),buy:int(x?.buy),sell:int(x?.sell)});
export function cleanPublicFeed(x){
 if(!x||!Number.isSafeInteger(x.season)||x.season<1||!ts(x.observedAt)||!ts(x.quoteAt)||!pos(x.long?.price))throw Error("invalid market feed");
 const allowed=["AP","US","EU"];
 return {season:x.season,observedAt:x.observedAt,quoteAt:x.quoteAt,fresh:x.fresh===true,long:side(x.long),inverse:side(x.inverse),
 regions:allowed.map(region=>{const r=array(x.regions,3).find(r=>r?.region===region);return {region,rank:pos(r?.rank),observedAt:ts(r?.observedAt),weight:num(r?.weight),price:pos(r?.price),change:num(r?.change),status:["found","notFound","unavailable","waiting"].includes(r?.status)?r.status:"waiting"}}),
 points:array(x.points,720).filter(p=>ts(p?.t)&&p.t<=x.quoteAt&&pos(p.long)).map(p=>({t:p.t,long:p.long,inverse:pos(p.inverse)})),
 intraday:array(x.intraday,1440).filter(p=>Array.isArray(p)&&ts(p[0])&&p[0]<=x.quoteAt).map(p=>[p[0],pos(p[1]),pos(p[2]),int(p[3]),int(p[4])]),
 daily:array(x.daily,360).filter(p=>ts(p?.t)&&["long","inverse"].includes(p.side)&&[p.o,p.h,p.l,p.c].every(pos)).map(p=>({t:p.t,side:p.side,o:p.o,h:p.h,l:p.l,c:p.c})),
 total:int(x.total)};
}
export function makePublicFeed(q,state,regions,activity,attr,fresh,intraday=[]){
 if(!q)return null;
 const P=r=>100*Math.pow(100/r,.25),sides={};
 for(const id of ["long","inverse"]){const a=activity?.sides?.[id],v=attr?.[id];sides[id]={price:id==="long"?q.market?.price:q.inverse?.price,change:id==="long"?q.inverse?.longDayChange:q.inverse?.dayChange,rankContribution:v?.rank,crowdContribution:v?.crowd,volume:a?.volume,buy:a?.buy,sell:a?.sell}}
 const points=state.points.filter(p=>p.season===q.season).slice(-1000).map(p=>({t:p.t,long:p.long,inverse:p.seriesId===q.inverse?.seriesId?p.inverse:null}));
 const daily=(state.dailyBars||[]).filter(p=>p.season===q.season&&(p.side==="long"||p.seriesId===q.inverse?.seriesId));
 return cleanPublicFeed({season:q.season,observedAt:q.observedAt,quoteAt:q.quoteAt,fresh,...sides,points,daily,intraday,total:activity?.total,regions:regions.map(r=>({region:r.region,status:r.status,rank:r.last?.rank,observedAt:r.last?.observedAt,weight:r.weight,price:r.last?.rank?P(r.last.rank):null,change:r.last?.rank&&r.baseRank?(P(r.last.rank)/P(r.baseRank)-1)*100:null}))})
}
