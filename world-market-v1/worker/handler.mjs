import {initialize,advance,publicSummary,historyPoint} from './engine.mjs';
import {collectAll} from './collector.mjs';
import {SEED,INITIAL,INITIAL_HISTORY,PAGE} from './generated.mjs';
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public,max-age=60':'no-store','x-content-type-options':'nosniff'}});
const dkey=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const err=e=>String(e?.message||e).slice(0,100);
function dailyPoint(p){return Object.fromEntries(Object.entries(p.points).map(([k,x])=>[k,{o:x.v,h:x.v,l:x.v,c:x.v}]))}
function mergeDay(old,p){const d=old||{};for(const [k,x] of Object.entries(p.points)){const v=x.v;if(!d[k])d[k]={o:v,h:v,l:v,c:v};else{d[k].h=Math.max(d[k].h,v);d[k].l=Math.min(d[k].l,v);d[k].c=v}}return d}
async function loadState(env){const row=await env.DB.prepare('SELECT at,payload FROM gx_state WHERE id=1').first();return row?JSON.parse(row.payload):INITIAL}
async function persist(env,prev,next){
 const point=historyPoint(SEED,next);const day=dkey(next.lastAt),oldDaily=await env.DB.prepare('SELECT payload FROM gx_daily WHERE day=?').bind(day).first();
 let base=oldDaily?JSON.parse(oldDaily.payload):null;
 if(!base){for(const p of INITIAL_HISTORY)if(dkey(p.at)===day)base=mergeDay(base,p)}
 const daily=mergeDay(base,point);
 // state compare-and-swap: stale scheduled runs must not overwrite newer state. Use single atomic batch,
 // each history/day write conditional on matching current state marker after the first statement.
 const payload=JSON.stringify(next);
 const result=await env.DB.batch([
 env.DB.prepare('INSERT INTO gx_state(id,at,payload) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload WHERE gx_state.at=? AND excluded.at>gx_state.at').bind(next.lastAt,payload,prev.lastAt),
 env.DB.prepare('INSERT OR IGNORE INTO gx_history(at,day,payload) SELECT ?,?,? WHERE (SELECT at FROM gx_state WHERE id=1)=?').bind(next.lastAt,day,JSON.stringify(point),next.lastAt),
 env.DB.prepare('INSERT INTO gx_daily(day,last_at,payload) SELECT ?,?,? WHERE (SELECT at FROM gx_state WHERE id=1)=? ON CONFLICT(day) DO UPDATE SET last_at=excluded.last_at,payload=excluded.payload WHERE excluded.last_at>gx_daily.last_at').bind(day,next.lastAt,JSON.stringify(daily),next.lastAt)
 ]);
 return result[0]?.meta?.changes>0;
}
async function poll(env){
 const prev=await loadState(env),live=await collectAll();
 if(live.at<=prev.lastAt)return false;
 // Even when all sources fail, explicitly mark stale and keep previous price. Never manufacture movements.
 const next=advance(SEED,prev,live.raw,live.linked,live.at);
 next.lastError=Object.fromEntries(Object.entries(live.raw).filter(([,x])=>x.error).map(([s,x])=>[s,x.error])); 
 return persist(env,prev,next);
}
async function history(env){
 const now=Date.now(),start=dkey(now),since=now-45*86400000;let points=[],days=[];
 try{
 const p=await env.DB.prepare('SELECT payload FROM gx_history WHERE day=? ORDER BY at DESC LIMIT 320').bind(start).all();
 const d=await env.DB.prepare('SELECT day,payload FROM gx_daily WHERE day>=? ORDER BY day DESC LIMIT 30').bind(dkey(since)).all();
 points=p.results.map(x=>JSON.parse(x.payload)).reverse();days=d.results.map(x=>({day:x.day,values:JSON.parse(x.payload)})).reverse();
 }catch{}
 const combined=new Map(INITIAL_HISTORY.filter(p=>dkey(p.at)===start||!points.length).map(p=>[p.at,p]));
 for(const p of points)combined.set(p.at,p);
 points=[...combined.values()].sort((a,b)=>a.at-b.at);
 const initialDays=new Map;for(const p of INITIAL_HISTORY)initialDays.set(dkey(p.at),mergeDay(initialDays.get(dkey(p.at)),p));
 for(const d of days)initialDays.set(d.day,d.values);
 for(const p of points)if(p.points)delete p.points.GLOBAL;for(const v of initialDays.values())delete v.GLOBAL;
 return {points,days:[...initialDays.entries()].map(([day,values])=>({day,values})).sort((a,b)=>a.day.localeCompare(b.day)).slice(-30)};
}
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(poll(env).catch(e=>console.error('global index poll',err(e))))},
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(req.method!=='GET')return json({error:'read only'},405);
  if(path==='/')return new Response(PAGE,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'public,max-age=60','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
  if(path==='/api/summary'){
   try{const state=await loadState(env),out=publicSummary(SEED,state);out.storage='connected';out.collector=Date.now()-state.lastAt<12*60000?'recent':'stale';return json(out)}
   catch(e){const out=publicSummary(SEED,INITIAL);out.storage='fallback';out.collector='stale';return json(out)}
  }
  if(path==='/api/history')return json(await history(env));
  if(path==='/health')try{const s=await loadState(env);return json({ok:true,asOf:s.lastAt,regionSeasons:s.regionSeasons,memberCount:s.members.length,lastError:s.lastError})}catch{return json({ok:false},503)}
  return json({error:'not found'},404)
 }
};
