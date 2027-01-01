import {minimumSeason} from './season.mjs';
import {cleanPublicFeed} from './public-feed.mjs';
const SOURCE='https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/market';
const MAX_BYTES=512000,MAX_AGE=24*3600000,FUTURE_TOLERANCE=10000;
const validTime=(v,now)=>Number.isSafeInteger(v)&&v>0&&v<=now+FUTURE_TOLERANCE;
export function sanitizeLinkedMarket(body,now=Date.now(),collector=false,archive=false){
 if(!body||!validTime(body.syncedAt,now)||!body.feed||!validTime(body.feed.observedAt,now)||!validTime(body.feed.quoteAt,now))throw Error('invalid source timestamps');
 if(!archive&&(now-body.syncedAt>MAX_AGE||now-body.feed.quoteAt>MAX_AGE))throw Error('expired source');
 const feed=cleanPublicFeed(body.feed);
 // Source timestamps are preserved, and only the freshness flag can be demoted.
 feed.fresh=feed.fresh&&feed.season>=minimumSeason(now)&&feed.settlement?.openedAt!==null&&(collector?now-body.syncedAt<=720000&&now-feed.quoteAt<=720000&&now-feed.observedAt<=720000:now-body.syncedAt<90000&&now-feed.observedAt<=120000&&now-feed.quoteAt<=120000);
 return {syncedAt:body.syncedAt,feed};
}
export async function boundedBody(res){
 if(!res.body||Number(res.headers.get('content-length'))>MAX_BYTES)throw Error('invalid source response');
 let size=0;const parts=[],reader=res.body.getReader();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES){await reader.cancel();throw Error('source too large')}parts.push(value)}
 const b=new Uint8Array(size);let i=0;for(const a of parts){b.set(a,i);i+=a.length}return JSON.parse(new TextDecoder().decode(b));
}
export async function readLinkedMarket(fetcher=fetch,now=Date.now(),collector=false){
 // No credentials, no incoming cookies, no user input in destination. Never follow redirects.
 const r=await fetcher(SOURCE,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('source unavailable');
 return sanitizeLinkedMarket(await boundedBody(r),now,collector);
}
export async function readDirectMarket(env,now=Date.now(),collector=false){
 try{
   const row=await env?.DB?.prepare('SELECT synced_at,quote_at,observed_at,payload FROM gx_public_stock_feed WHERE id=1').first();
   if(!row)return null;
   const out=sanitizeLinkedMarket({syncedAt:row.synced_at,feed:JSON.parse(row.payload)},now,collector,true);
   if(out.feed.quoteAt!==row.quote_at||out.feed.observedAt!==row.observed_at)return null;
   return out;
 }catch{return null}
}
const older=(a,b)=>a.syncedAt<b.syncedAt||a.feed.quoteAt<b.feed.quoteAt||a.feed.observedAt<b.feed.observedAt;
export async function linkedMarketRoute(url,ctx,{fetcher=fetch,cache=globalThis.caches?.default,now=Date.now(),env}={}){
 const direct=await readDirectMarket(env,now);
 if(direct?.feed.fresh)return publicJson(direct);
 const key=new Request(url.origin+'/_cache/linked-public-v1');
 let prior=null;
 try{const hit=cache&&await cache.match(key);if(hit)prior=sanitizeLinkedMarket(await hit.json(),now)}catch{}
 let result=null;
 try{result=await readLinkedMarket(fetcher,now)}catch{}
 // Do not regress cached timestamps if the upstream is temporarily behind.
 if(prior&&(!result||result.syncedAt<prior.syncedAt||result.feed.quoteAt<prior.feed.quoteAt||result.feed.observedAt<prior.feed.observedAt)){
   result=prior;result.feed.fresh=false;
 }else if(result&&cache&&(!prior||result.syncedAt>prior.syncedAt||result.feed.quoteAt>prior.feed.quoteAt)){
   const stored=new Response(JSON.stringify(result),{headers:{'content-type':'application/json','cache-control':'public,max-age=86400'}});
   const pending=cache.put(key,stored).catch(()=>{});if(ctx?.waitUntil)ctx.waitUntil(pending);else await pending;
 }
 if(direct&&(!result||older(result,direct)||(!result.feed.fresh&&result.feed.quoteAt===direct.feed.quoteAt&&result.feed.observedAt===direct.feed.observedAt)))result=direct;
 return publicJson(result||{syncedAt:null,feed:null});
}

const publicJson=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
