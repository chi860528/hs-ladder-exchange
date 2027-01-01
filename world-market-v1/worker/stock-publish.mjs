import {sanitizeLinkedMarket,boundedBody} from './linked-public.mjs';
const encoder=new TextEncoder();
const configured=env=>typeof env.STOCK_PUBLISH_HASH==='string'&&/^[0-9a-f]{64}$/i.test(env.STOCK_PUBLISH_HASH);
export async function authenticated(req,env){
 if(!configured(env))return false;
 const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get('authorization')||'');if(!token)return false;
 const actual=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(token[1]))),expected=env.STOCK_PUBLISH_HASH.toLowerCase();
 let diff=0;for(let i=0;i<32;i++)diff|=actual[i]^parseInt(expected.slice(i*2,i*2+2),16);return diff===0;
}
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const CREATE='CREATE TABLE IF NOT EXISTS gx_public_stock_feed (id INTEGER PRIMARY KEY CHECK(id=1), synced_at INTEGER NOT NULL, quote_at INTEGER NOT NULL, observed_at INTEGER NOT NULL, payload TEXT NOT NULL)';
export async function publishStock(req,env,now=Date.now()){
 if(req.method!=='POST')return response({error:'method not allowed'},405);
 if(!await authenticated(req,env))return response({error:'unauthorized'},401);
 // Native publisher endpoint only; never permit browser-origin credentialed calls.
 if(req.headers.has('origin'))return response({error:'browser origins not accepted'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return response({error:'JSON required'},415);
 let verified;
 try{verified=sanitizeLinkedMarket(await boundedBody(req),now,true);if(verified.syncedAt<verified.feed.quoteAt||verified.syncedAt<verified.feed.observedAt)throw Error('timestamp order')}
 catch{return response({error:'invalid or expired aggregate feed'},400)}
 const f=verified.feed,payload=JSON.stringify(f);
 try{
  // Lazy initialization only after authentication and full input validation. Additive and idempotent.
  await env.DB.prepare(CREATE).run();
  const r=await env.DB.prepare(`INSERT INTO gx_public_stock_feed(id,synced_at,quote_at,observed_at,payload) VALUES(1,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET synced_at=excluded.synced_at, quote_at=excluded.quote_at, observed_at=excluded.observed_at,payload=excluded.payload
    WHERE excluded.synced_at>gx_public_stock_feed.synced_at AND excluded.quote_at>=gx_public_stock_feed.quote_at AND excluded.observed_at>=gx_public_stock_feed.observed_at`).bind(verified.syncedAt,f.quoteAt,f.observedAt,payload).run();
  if(r?.meta?.changes>0)return response({ok:true,syncedAt:verified.syncedAt,quoteAt:f.quoteAt,observedAt:f.observedAt});
  const old=await env.DB.prepare('SELECT synced_at,quote_at,observed_at,payload FROM gx_public_stock_feed WHERE id=1').first();
  // Duplicate same timestamp and sanitized payload is idempotent; conflicting payload cannot rewrite the same observation.
  if(old&&old.synced_at===verified.syncedAt&&old.quote_at===f.quoteAt&&old.observed_at===f.observedAt&&old.payload===payload)return response({ok:true,duplicate:true,syncedAt:old.synced_at,quoteAt:old.quote_at,observedAt:old.observed_at});
  return response({error:'non-monotonic or conflicting source timestamps'},409);
 }catch{return response({error:'storage unavailable'},503)}
}
