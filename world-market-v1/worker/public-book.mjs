// Public anonymous spot-book data only. Fixed upstream, no caller cookies/auth,
// no redirects, no identity/order ids, no inference from ladder observations.
import {boundedBody} from './linked-public.mjs';
import {minimumSeason} from './season.mjs';
const SITE='https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book?symbol=';
const symbols=new Set(['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10']);
const day=t=>new Date(t+28800000).toISOString().slice(0,10);
const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const time=(v,now)=>int(v,1,now+10000);
const price=v=>int(v,1,100000000);
const referenceAge=symbol=>symbol==='NAGIL'?480000:720000;
const level=v=>price(v?.priceCents)&&int(v.quantity,1)?{priceCents:v.priceCents,quantity:v.quantity}:null;
const trade=(v,now)=>price(v?.priceCents)&&int(v.quantity,1)&&time(v.at,now)?{priceCents:v.priceCents,quantity:v.quantity,at:v.at}:null;
// Never infer trading permission from an empty or stale reference alone.
function trialFor(v,symbol,now){
 const t=v.trial,season=minimumSeason(now),priceCents=symbol==='NAGIL'?5408:10000;
 if(v.reference!==null||t?.source!=='ipo'||season<159||t.season!==season||minimumSeason(v.asOf)!==season)return null;
 const minPriceCents=Math.ceil(priceCents*95/100),maxPriceCents=Math.floor(priceCents*105/100);
 if(t.priceCents!==priceCents||t.minPriceCents!==minPriceCents||t.maxPriceCents!==maxPriceCents)return null;
 return {source:'ipo',season,priceCents,minPriceCents,maxPriceCents};
}
export function sanitizePublicBook(v,symbol,now=Date.now()){
 if(!symbols.has(symbol)||v?.symbol!==(symbol==='NAGIL'?'NAGI2':symbol)||!time(v.asOf,now)||now-v.asOf>90000)throw Error('invalid or stale book');
 if(!Array.isArray(v.bids)||!Array.isArray(v.asks)||!Array.isArray(v.trades))throw Error('invalid book shape');
 const bits=(arr,fn,limit)=>{const set=arr.slice(0,limit).map(fn);if(set.some(x=>!x))throw Error('bad book row');return set};
 const bids=bits(v.bids,level,5),asks=bits(v.asks,level,5),trades=bits(v.trades,x=>trade(x,now),30);
 const lastTrade=trades[0]??null;
 const daily=v.daily&&v.daily.day===day(v.asOf)&&day(now)===day(v.asOf)&&int(v.daily.volume)&&int(v.daily.count)?{day:v.daily.day,volume:v.daily.volume,count:v.daily.count}:null;
 const trial=trialFor(v,symbol,now);
 const q=v.reference;
 const reference=price(q?.priceCents)&&time(q.at,now)&&now-q.at<=referenceAge(symbol)
  ?{priceCents:q.priceCents,at:q.at}:null;
 return {symbol,asOf:v.asOf,bids,asks,trades,lastTrade,daily,...(trial?{trial}:{}),reference};
}
// Only the Worker may reuse a book. Every read rechecks the reference clock
// after I/O, including cache hits written by an older version of the Worker.
const encode=(v,status,ttl=0)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':ttl>0?'public,max-age='+ttl:'no-store','x-content-type-options':'nosniff'}});
export async function publicBookRoute(url,ctx,{fetcher=fetch,cache=globalThis.caches?.default,now}={}){
 const symbol=url.searchParams.get('symbol');if(!symbols.has(symbol))return encode({error:'invalid symbol'},400);
 const key=new Request(url.origin+'/api/public-book?symbol='+symbol);
 try{const cached=cache&&await cache.match(key);if(cached){const value=await cached.json();const x=sanitizePublicBook({...value,symbol:symbol==='NAGIL'?'NAGI2':symbol},symbol,now??Date.now());return encode(x,200)}}catch{}
 try{
  const r=await fetcher(SITE+symbol,{headers:{accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('unavailable');
  const data=await boundedBody(r),stamp=now??Date.now();
  const x=sanitizePublicBook(data,symbol,stamp);
  if(cache&&ctx?.waitUntil){
   const until=Math.min(stamp+20000,x.asOf+90000,x.reference?x.reference.at+referenceAge(symbol):Infinity);
   const ttl=Math.floor((until-stamp)/1000);
   if(ttl>0)ctx.waitUntil(cache.put(key,encode(x,200,ttl)).catch(()=>{}));
  }
  return encode(x,200);
 }catch{return encode({symbol,status:'unavailable',asOf:null},503)}
}
