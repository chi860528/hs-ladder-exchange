import {GLOBAL_MARKET_ORIGIN} from "./site-links.mjs";

const SYMBOLS=["JS5","SHAXY","TW10"];
const CACHE_MS=10000;
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const positive=x=>Number.isFinite(x)&&x>0;
const stamp=x=>Number.isSafeInteger(x)&&x>0;
const count=x=>Number.isSafeInteger(x)&&x>=0;
const flag=x=>typeof x==="boolean";
function check(valid){if(!valid)throw Error("Invalid public products")}
function optional(x,test){
 if(x==null)return null;
 check(test(x));
 return x;
}

// A listed product can be on a minute quote while a pending one still
// carries the ladder scan time. Never substitute one timestamp for the other.
function projectProduct(p,symbol,asOf,ladderAt){
 check(record(p)&&p.symbol===symbol&&p.ladderAt===ladderAt&&stamp(p.asOf)&&
       p.asOf>=ladderAt&&p.asOf<=asOf&&Array.isArray(p.history));
 const etf=symbol==="TW10";
 check(etf?p.size===10:p.lookup===(symbol==="JS5"?"js5":"Shaxy"));
 let listing=null;
 if(p.phase==="pre-ipo"){
  check(p.status==="pending"&&p.listing===null&&p.at===null&&p.price===null&&
        p.quoteSeason==null&&p.history.length===0);
 }else{
  const l=p.listing;
  check(p.phase==="listed"&&["active","partial","stale"].includes(p.status)&&
        stamp(p.at)&&p.at<=p.asOf&&positive(p.price)&&stamp(p.quoteSeason)&&
        record(l)&&stamp(l.at)&&l.at<=p.at&&l.initialPrice===100&&stamp(l.season)&&
        l.seriesId===symbol+":"+l.at);
  listing={at:l.at,initialPrice:l.initialPrice,seriesId:l.seriesId,season:l.season};
 }
 const history=p.history.slice(-120).map(({at,v})=>{
  check(stamp(at)&&at<=p.at&&positive(v));
  return {at,v};
 });
 // OBS only needs proof of an empty region map for pending stocks.
 const regions=record(p.regions)&&Object.keys(p.regions).length===0?{}:null;
 return {
  symbol,lookup:etf?null:p.lookup,at:p.at,asOf:p.asOf,ladderAt:p.ladderAt,
  phase:p.phase,status:p.status,price:p.price,pct:optional(p.pct,Number.isFinite),
  prevClose:optional(p.prevClose,positive),listing,quoteSeason:p.quoteSeason??null,
  size:etf?p.size:null,candidateSeason:optional(p.candidateSeason,stamp),
  candidateCount:optional(p.candidateCount,count),selectionWaiting:optional(p.selectionWaiting,flag),
  candidatesCurrent:optional(p.candidatesCurrent,flag),coverage:optional(p.coverage,count),
  regions,history
 };
}

export function projectObsProducts(data){
 const {asOf,ladderAt,products}=data;
 check(stamp(asOf)&&stamp(ladderAt)&&ladderAt<=asOf&&record(products));
 const out={};
 for(const symbol of SYMBOLS)out[symbol]=projectProduct(products[symbol],symbol,asOf,ladderAt);
 return {asOf,ladderAt,products:out};
}

// On demand only. Concurrent OBS sources share a single public read. A
// failure is never cached and cannot affect the separate /api/ticker view.
export function createObsProductReader(fetcher=fetch,clock=Date.now){
 let pending=null,cached=null,savedAt=0;
 async function read(){
  const r=await fetcher(GLOBAL_MARKET_ORIGIN+"/api/products",{
   method:"GET",credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)
  });
  if(!r.ok||Number(r.headers?.get("content-length"))>1000000)throw Error("Public products unavailable");
  const data=projectObsProducts(await r.json());
  cached=data;savedAt=clock();
  return data;
 }
 return async function products(){
  const age=clock()-savedAt;
  if(cached&&age>=0&&age<CACHE_MS)return cached;
  if(!pending)pending=read().finally(()=>{pending=null});
  return pending;
 };
}
