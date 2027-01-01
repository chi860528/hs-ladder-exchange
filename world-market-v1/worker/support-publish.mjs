import {supportCutoff} from './season.mjs';
// Independent anonymous popularity, available even when the ladder has no quote.
// Existing publisher authorization; no redemption IDs, Twitch identities, or balances.
import {authenticated} from './stock-publish.mjs';
import {boundedBody} from './linked-public.mjs';
const tickers=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
const pricing=new Set(['NAGI','JS5','SHAXY','TW10']);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const CREATE='CREATE TABLE IF NOT EXISTS gx_support_feed(id INTEGER PRIMARY KEY CHECK(id=1),at INTEGER NOT NULL,payload TEXT NOT NULL)';
export function sanitizeSupport(s,now=Date.now(),maxAge=86400000){
 if(!s||typeof s.enabled!=='boolean'||typeof s.listening!=='boolean'||!nonnegative(s.at)||s.at>now+10000||now-s.at>maxAge||!Array.isArray(s.configured)||s.configured.some(k=>!tickers.includes(k))||new Set(s.configured).size!==s.configured.length)throw Error('invalid popularity');
 const monitored=s.monitoring??(s.listening?s.configured:[]);
 if(!Array.isArray(monitored)||monitored.some(k=>!s.configured.includes(k))||new Set(monitored).size!==monitored.length)throw Error('invalid monitored symbols');
 const symbols={};
 for(const k of tickers){const v=s.symbols?.[k];if(!v||![v.up,v.down,v.accounts].every(nonnegative)||v.accounts!==v.up+v.down||![v.weightedUp,v.weightedDown,v.pressure,v.adjustment].every(finite)||v.weightedUp<0||v.weightedDown<0||v.weightedUp>v.up+1e-9||v.weightedDown>v.down+1e-9)throw Error('invalid popularity row');
  const pressure=(v.weightedUp-v.weightedDown)/(2+v.weightedUp+v.weightedDown),adjustment=pricing.has(k)?.02*pressure:0;
  if(Math.abs(v.pressure-pressure)>1e-8||Math.abs(v.adjustment-adjustment)>1e-8)throw Error('invalid contribution');
  if(v.expiresAt!=null&&(!v.accounts||!Number.isSafeInteger(v.expiresAt)||v.expiresAt<=s.at||v.expiresAt>supportCutoff(s.at)))throw Error('invalid popularity expiry');
  symbols[k]={...(v.expiresAt!=null?{expiresAt:v.expiresAt}:{}),up:v.up,down:v.down,accounts:v.accounts,weightedUp:v.weightedUp,weightedDown:v.weightedDown,pressure,adjustment};
 }
 return {enabled:s.enabled,listening:s.listening,at:s.at,monitoring:[...monitored],configured:s.configured.filter(k=>tickers.includes(k)),symbols};
}
const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function publishSupport(req,env,now=Date.now()){
 if(req.method!=='POST')return response({error:'method not allowed'},405);
 if(!await authenticated(req,env))return response({error:'unauthorized'},401);
 if(req.headers.has('origin'))return response({error:'browser origins not accepted'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return response({error:'JSON required'},415);
 let v;try{v=sanitizeSupport(await boundedBody(req),now,120000)}catch{return response({error:'invalid support'},400)}
 try{await env.DB.prepare(CREATE).run();const r=await env.DB.prepare('INSERT INTO gx_support_feed(id,at,payload) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload WHERE excluded.at>gx_support_feed.at').bind(v.at,JSON.stringify(v)).run();
 if(r?.meta?.changes>0)return response({ok:true,at:v.at});const old=await env.DB.prepare('SELECT at,payload FROM gx_support_feed WHERE id=1').first();if(old?.at===v.at&&old.payload===JSON.stringify(v))return response({ok:true,duplicate:true,at:v.at});return response({error:'stale or conflicting support'},409)}catch{return response({error:'support storage unavailable'},503)}
}
export async function readSupport(env,now=Date.now()){
 try{const row=await env.DB.prepare('SELECT at,payload FROM gx_support_feed WHERE id=1').first();if(!row)return null;const v=sanitizeSupport(JSON.parse(row.payload),now);return row.at===v.at?{...v,fresh:now-v.at<=120000&&now<supportCutoff(v.at)}:null}catch{return null}
}
export function supportRoute(env,now=Date.now()){return readSupport(env,now).then(s=>response({support:s}))}
