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
 return {symbol,asOf:v.asOf,bids,asks,trades,lastTrade,daily,...(trial?{trial}:{}),reference:price(v.reference?.priceCents)&&time(v.reference.at,now)&&now-v.reference.at<=720000?{priceCents:v.reference.priceCents,at:v.reference.at}:null};
}
const encode=(v,status)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':status===200?'public,max-age=20':'no-store','x-content-type-options':'nosniff'}});
export async function publicBookRoute(url,ctx,{fetcher=fetch,cache=globalThis.caches?.default,now=Date.now()}={}){
 const symbol=url.searchParams.get('symbol');if(!symbols.has(symbol))return encode({error:'invalid symbol'},400);
 const key=new Request(url.origin+'/api/public-book?symbol='+symbol);
 try{const cached=cache&&await cache.match(key);if(cached){const value=await cached.json();const x=sanitizePublicBook({...value,symbol:symbol==='NAGIL'?'NAGI2':symbol},symbol,now);return encode(x,200)}}catch{}
 try{
  const r=await fetcher(SITE+symbol,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('unavailable');
  const x=sanitizePublicBook(await boundedBody(r),symbol,now),res=encode(x,200);
  if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,res.clone()).catch(()=>{}));return res;
 }catch{return encode({symbol,status:'unavailable',asOf:null},503)}
}
