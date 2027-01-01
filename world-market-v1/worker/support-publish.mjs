import {supportCutoff} from './season.mjs';
// Independent anonymous popularity, available even when the ladder has no quote.
// Existing publisher authorization; no redemption IDs, Twitch identities, or balances.
import {authenticated} from './stock-publish.mjs';
import {boundedBody} from './linked-public.mjs';
import {supportSymbols as tickers, supportTTL} from './support-contract.mjs';
import {sanitizeSupport} from './support-snapshot.mjs';
export {sanitizeSupport};
const CREATE='CREATE TABLE IF NOT EXISTS gx_support_feed(id INTEGER PRIMARY KEY CHECK(id=1),at INTEGER NOT NULL,payload TEXT NOT NULL)';
const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function publishSupport(req,env,now=Date.now()){
 if(req.method!=='POST')return response({error:'method not allowed'},405);
 if(!await authenticated(req,env))return response({error:'unauthorized'},401);
 if(req.headers.has('origin'))return response({error:'browser origins not accepted'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return response({error:'JSON required'},415);
 let v;try{v=sanitizeSupport(await boundedBody(req),now,supportTTL)}catch{return response({error:'invalid support'},400)}
 try{await env.DB.prepare(CREATE).run();const r=await env.DB.prepare('INSERT INTO gx_support_feed(id,at,payload) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload WHERE excluded.at>gx_support_feed.at').bind(v.at,JSON.stringify(v)).run();
 if(r?.meta?.changes>0)return response({ok:true,at:v.at});const old=await env.DB.prepare('SELECT at,payload FROM gx_support_feed WHERE id=1').first();if(old?.at===v.at&&old.payload===JSON.stringify(v))return response({ok:true,duplicate:true,at:v.at});return response({error:'stale or conflicting support'},409)}catch{return response({error:'support storage unavailable'},503)}
}
// Distinguish absent/stale data from an actual zero. No storage error text or identities leave the worker.
async function inspectSupport(env,now){
 let row;
 try{row=await env.DB.prepare('SELECT at,payload FROM gx_support_feed WHERE id=1').first()}
 catch(e){return {support:null,status:/no such table: (?:main[.])?gx_support_feed/i.test(String(e?.message))?'not_received':'storage_unavailable'}}
 if(!row)return {support:null,status:'not_received'};
 try{
  const v=sanitizeSupport(JSON.parse(row.payload),now,Number.MAX_SAFE_INTEGER);
  if(row.at!==v.at)throw Error('timestamp mismatch');
  if(now-v.at>86400000)return {support:null,status:'expired',lastAt:v.at};
  const fresh=now-v.at<=supportTTL&&now<supportCutoff(v.at);
  const a=v.audit;
  const auditCurrent=!!(fresh&&a?.checkedAt&&a.signalAt&&now-a.checkedAt<=supportTTL&&now-a.signalAt<=supportTTL);
  // A fresh heartbeat alone is insufficient. Connection, exact pairing and
  // one counted redemption per product on this socket must all be present.
  const verified=auditCurrent?tickers.filter(k=>v.monitoring.includes(k)&&a.redeemable.includes(k)&&a.counted[k]>0):[];
  return {support:{...v,fresh},status:fresh?'fresh':'stale',lastAt:v.at,
   auditCurrent,verified};
 }catch{return {support:null,status:'invalid'}}
}
export async function readSupport(env,now=Date.now()){return (await inspectSupport(env,now)).support}
export function supportRoute(env,now=Date.now()){return inspectSupport(env,now).then(data=>response(data))}
