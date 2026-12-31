// Read-only simulated performance. No balance, payout, action or ledger mutation.
// Periods follow explicitly accepted ladder-season close quotes, never synthesized
// month-end marks. A carried lot starts each subsequent period at the last
// certified close; switch source legs are realized at their recorded quote.
import {quoteForInstrument} from "./ledger.mjs";
const positive=n=>Number.isFinite(n)&&n>0;
const seasonOk=n=>Number.isSafeInteger(n)&&n>0;
const timestamp=n=>Number.isFinite(n)&&n>=0;
const validRef=(r,side)=>!!r&&positive(r.price)&&seasonOk(r.season)&&timestamp(r.observedAt)&&(side!=="inverse"||typeof r.seriesId==="string"&&r.seriesId.length>0);
const sideOf=e=>e.instrument==="inverse"?"inverse":"long";
const units=e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
const zero=n=>Math.abs(n)<1e-8?0:n;
const refAt=e=>[e.referenceAt,e.fulfilledAt,e.seenAt].find(timestamp)??null;
const empty=()=>({realized:0,unrealized:0,comparableUnits:0,unvaluedUnits:0,basis:0,realizedUnits:0,realizedMissing:0,unrealizedUnits:0,unrealizedMissing:0});
function include(sum,kind,n,basis,mark){
 if(!Number.isSafeInteger(n)||n<=0)return;
 if(!positive(basis)||!positive(mark)){
  sum.unvaluedUnits+=n;sum[kind+"Missing"]+=n;return;
 }
 sum.comparableUnits+=n;sum[kind+"Units"]+=n;sum.basis+=basis*n;sum[kind]+=(mark-basis)*n;
}
function finish(sum){
 const {comparableUnits,unvaluedUnits}=sum,partial=unvaluedUnits>0,has=!!comparableUnits||!partial,
       realized=sum.realizedUnits||!sum.realizedMissing?zero(sum.realized):null,
       unrealized=sum.unrealizedUnits||!sum.unrealizedMissing?zero(sum.unrealized):null,
       gain=has?zero(sum.realized+sum.unrealized):null,basis=has?sum.basis:null;
 return {gain,realized,unrealized,pct:has&&positive(basis)?gain/basis*100:null,basis,comparableUnits,unvaluedUnits,partial,
  realizedUnits:sum.realizedUnits,realizedMissing:sum.realizedMissing,unrealizedUnits:sum.unrealizedUnits,unrealizedMissing:sum.unrealizedMissing};
}
function normalizeCloses(raw){
 const used=new Set(),dest=new Set(),out=[];
 for(const c of Array.isArray(raw)?raw:[]){
  if(!c||!seasonOk(c.season)||!seasonOk(c.nextSeason)||c.nextSeason<=c.season||!timestamp(c.closeAt)||!timestamp(c.observedAt)||c.observedAt>c.closeAt+2000||!positive(c.long)||used.has(c.season)||dest.has(c.nextSeason))continue;
  const openedAt=timestamp(c.openedAt)&&c.openedAt>=c.closeAt?c.openedAt:null;
  const inverse=positive(c.inverse)?c.inverse:null,seriesId=typeof c.seriesId==="string"&&c.seriesId.length?c.seriesId:null,nextSeriesId=openedAt!==null&&typeof c.nextSeriesId==="string"&&c.nextSeriesId.length?c.nextSeriesId:null;
  out.push({season:c.season,nextSeason:c.nextSeason,closeAt:c.closeAt,observedAt:c.observedAt,long:c.long,inverse,seriesId,nextSeriesId,openedAt});
  used.add(c.season);dest.add(c.nextSeason);
 }
 return out.sort((a,b)=>a.closeAt-b.closeAt||a.season-b.season);
}
function closeRef(c,side){if(!c)return null;return side==="inverse"?c.inverse&&c.seriesId?{season:c.season,price:c.inverse,seriesId:c.seriesId,observedAt:c.observedAt}:null:{season:c.season,price:c.long,observedAt:c.observedAt}}
function comparable(a,b,side,edges){
 if(!validRef(a,side)||!validRef(b,side)||a.season>b.season)return false;
 if(a.season===b.season)return side!=="inverse"||a.seriesId===b.seriesId;
 let season=a.season,id=a.seriesId,n=0;
 while(season<b.season&&n++<=edges.size){
  const edge=edges.get(season);
  if(!edge||edge.openedAt===null||edge.nextSeason>b.season)return false;
  if(side==="inverse"){
   if(!edge.inverse||edge.seriesId!==id||!edge.nextSeriesId)return false;
   id=edge.nextSeriesId;
  }
  season=edge.nextSeason;
 }
 return season===b.season&&(side!=="inverse"||id===b.seriesId);
}
function operations(ledger){
 const by=new Map();
 const add=(uid,op)=>{if(typeof uid!=="string")return;const a=by.get(uid)||[];a.push(op);by.set(uid,a)};
 let index=0;
 for(const [id,e] of Object.entries(ledger.events||{}))if(e?.state==="granted"&&e.reference){
  // A delayed fulfillment cannot be backdated across a statement: recognize it
  // only when a valid acquisition reference was actually applied.
  const at=refAt(e),side=sideOf(e);
  add(e.uid,{kind:"grant",id,at,side,units:units(e),ref:e.reference,index:index++});
 }
 for(const sw of Array.isArray(ledger.switches)?ledger.switches:[]){
  if(!sw)continue;
  add(sw.uid,{kind:"switch",id:sw.id,at:timestamp(sw.at)?sw.at:null,side:sw.to,units:sw.units,ref:sw.reference,source:sw.sourceQuote,from:sw.from,consumed:sw.consumed,index:index++});
 }
 for(const cl of Array.isArray(ledger.closes)?ledger.closes:[]){if(!cl)continue;add(cl.uid,{kind:"close",id:cl.id,at:cl.at,units:cl.units,source:cl.sourceQuote,from:cl.from,consumed:cl.consumed,index:index++})}
 for(const a of by.values())a.sort((x,y)=>(x.at??Infinity)-(y.at??Infinity)||x.index-y.index);
 return by;
}
function evaluate(ops,{season=null,start=null,end,marks,edges,lifetime=false,current=false}){
 const lots=new Map(),sum=empty();
 const startAt=start?.closeAt??null;
 // A carried lot uses the previous explicit close mark. In the first
 // recorded month only acquisitions positively identified in that season count.
 const baseline=(lot,op)=>{
  if(lifetime)return validRef(lot.ref,lot.side)?lot.ref:null;
  if(startAt!==null&&lot.at<=startAt){
   const r=closeRef(start,lot.side);
   return comparable(lot.ref,r,lot.side,edges)?r:null;
  }
  if(startAt===null&&lot.ref?.season!==season)return null;
  return validRef(lot.ref,lot.side)?lot.ref:null;
 };
 const inPeriod=op=>lifetime||startAt!==null?lifetime||op.at>startAt:op.ref?.season===season||op.source?.season===season;
 const value=(kind,lot,n,mark)=>{
  const r=baseline(lot);
  include(sum,kind,n,r?.price,comparable(r,mark,lot.side,edges)?mark.price:null);
 };
 for(const op of ops){
  if(!timestamp(op.at)){if((lifetime||current)&&Number.isSafeInteger(op.units)&&op.units>0)include(sum,"unrealized",op.units,null,null);continue}
  if(op.at>end)break;
  if(op.kind==="switch"||op.kind==="close"){
   const count=Number.isSafeInteger(op.units)&&op.units>0?op.units:0;
   let consumed=0;
   const seen=new Set();
   for(const c of Array.isArray(op.consumed)?op.consumed:[]){
    if(!c||seen.has(c.lotId)||!Number.isSafeInteger(c.units)||c.units<=0)continue;
    seen.add(c.lotId);
    const lot=lots.get(c.lotId);
    if(!lot||lot.side!==op.from||lot.left<c.units||consumed+c.units>count)continue;
    // The authoritative acquisition ref is the consumed lot, not an aggregate
    // sourceAverage, which can be unavailable for a mixed-basis switch.
    if(inPeriod(op))value("realized",lot,c.units,op.source);
    lot.left-=c.units;consumed+=c.units;
   }
   if(inPeriod(op)&&consumed<count)include(sum,"realized",count-consumed,null,null);
  }
  if((op.side==="long"||op.side==="inverse")&&Number.isSafeInteger(op.units)&&op.units>0&&typeof op.id==="string"&&!lots.has(op.id)){
   lots.set(op.id,{side:op.side,ref:op.ref,left:op.units,at:op.at});
  }
 }
 for(const lot of lots.values())if(lot.left>0)value("unrealized",lot,lot.left,marks[lot.side]);
 return finish(sum);
}
const MAX_STATEMENTS=36;
export function accountPerformances(ledger,q,now=Date.now()){
 const closes=normalizeCloses(q?.continuity?.closes).filter(c=>c.closeAt<=now),edges=new Map(closes.map(c=>[c.season,c])),previous=new Map(closes.filter(c=>c.openedAt!==null).map(c=>[c.nextSeason,c]));
 const marks={long:quoteForInstrument(q,"long",now),inverse:quoteForInstrument(q,"inverse",now)};
 const season=seasonOk(q?.season)?q.season:null,closedCurrent=season!==null&&edges.has(season);
 const liveSeason=closedCurrent?edges.get(season).nextSeason:season;
 const out=new Map();
 for(const [uid,ops] of operations(ledger)){
  const lifetime=evaluate(ops,{end:now,marks:closedCurrent?{long:null,inverse:null}:marks,edges,lifetime:true});
  const archived=closes.slice(-MAX_STATEMENTS),statements=archived.map(c=>{
   const start=previous.get(c.season)??null;
   return {season:c.season,nextSeason:c.nextSeason,closeAt:c.closeAt,openedAt:c.openedAt,observedAt:c.observedAt,startAt:start?.closeAt??null,...evaluate(ops,{season:c.season,start,end:c.closeAt,marks:{long:closeRef(c,"long"),inverse:closeRef(c,"inverse")},edges})};
  });
  let current=null;
  if(liveSeason!==null){
   const start=previous.get(liveSeason)??(closedCurrent?edges.get(season):null),m=closedCurrent?{long:null,inverse:null}:marks;
   current={season:liveSeason,startAt:start?.closeAt??null,endAt:now,observedAt:closedCurrent?null:q?.observedAt??null,...evaluate(ops,{season:liveSeason,start,end:now,marks:m,edges,current:true})};
  }
  out.set(uid,{version:1,lifetime,current,statements,omittedStatements:Math.max(0,closes.length-archived.length)});
 }
 return out;
}
export function accountPerformance(ledger,uid,q,now=Date.now()){
 return accountPerformances(ledger,q,now).get(uid)??null;
}
