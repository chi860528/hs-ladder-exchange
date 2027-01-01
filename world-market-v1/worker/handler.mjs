import {marketRules} from './market-rules.mjs'
import {releaseVersion,releaseInfo} from './version.mjs'
import {acceptBookSnapshot,readMirroredBook} from './receiver.mjs';
import {routeAccounts,scheduledMargin,scheduledMaker} from './account-router.mjs';
import {minimumSeason} from './season.mjs';
import {advance,publicSummary,historyPoint,linkedSummary,withMinuteQuote} from './engine.mjs';
import {discover,discoveryHealth} from './discovery.mjs';
import {loadMarketContext,revisionGuard,rosterStatements} from './roster-storage.mjs';
import {handleStudio} from './studio-admin.mjs';
import {PRODUCTS,readProducts,pollProducts,publicProduct,refreshProductQuotes} from './products.mjs';
import {collectAll,collectProductTargets} from './collector.mjs';
import {publishStock} from './stock-publish.mjs';
import {publishSupport,readSupport,supportRoute} from './support-publish.mjs';
import {readDirectMarket} from './linked-public.mjs';
import {advanceNative,repriceNative} from './native-quote.mjs';
import {OVERLAY,overlaySnapshot} from './overlay.mjs';
import {nativePublication,currentLeveraged} from './native-public.mjs';
import {publicBookRoute} from './public-book.mjs';
import {SEED,INITIAL,INITIAL_HISTORY,PRODUCT_INITIAL_RAW} from './generated.mjs';
import {PAGE,STOCK_PAGE,PRODUCT_PAGE} from './public-views.mjs';
// Match the existing 8 minute limit enforced by the order book and trade confirmation.
const LEVERAGED_MAX_AGE=marketRules.quoteAge('NAGI2');

const json=(x,status=200,cacheable=true)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':cacheable&&status===200?'public,max-age=60':'no-store','x-content-type-options':'nosniff'}});
const dkey=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const err=e=>String(e?.message||e).slice(0,100);
// An old successful poll still has real historical prices but cannot testify
// to currently live ranks, breadth, or market coverage.
export function markPublicStale(out){
 out.collector='stale';
 for(const v of Object.values(out.indices)){v.status='paused';v.activeCount=0;v.partialCount=0;v.coverage=0;v.up=0;v.down=0;v.flat=0}
 for(const m of out.members){if(['active','partial','baseline'].includes(m.status)){m.status='stale';m.delta=0}
  for(const r of Object.values(m.ranks||{}))if(['active','linked','baseline'].includes(r.status))r.status='stale';
 }
 for(const r of Object.values(out.regionObservations||{}))if(r.status==='observed')r.status='stale';
 out.linked.status='stale';return out;
}

function dailyPoint(p){return Object.fromEntries(Object.entries(p.points).map(([k,x])=>[k,{o:x.v,h:x.v,l:x.v,c:x.v}]))}
function mergeDay(old,p){const d=old||{};for(const [k,x] of Object.entries({...p.points,...(p.leveraged?{NAGI2:p.leveraged}:{})})){
 const v=x.v,listed=k==='NAGI2'&&x.phase==='listed';
 if(listed&&d[k]&&d[k].phase!=='listed'){d.NAGI2_PRE={...d[k],phase:'pre-ipo'};delete d[k]}
 if(k!=='NAGI2'&&x.seriesId&&d[k]&&d[k].seriesId!==x.seriesId){d[k+'_PRE']={...d[k]};delete d[k]}
 if(!d[k])d[k]={o:v,h:v,l:v,c:v,seriesId:x.seriesId??null,...(k==='NAGI2'?{phase:listed?'listed':'pre-ipo'}:{})};
 else{d[k].h=Math.max(d[k].h,v);d[k].l=Math.min(d[k].l,v);d[k].c=v}
 }return d}
export async function persist(env,context,next){
 if(next.lastAt<=context.state.lastAt)return false;
 const prev=context.state,revision=context.revision+(context.audit?1:0),point=historyPoint(context.seed,next);const day=dkey(next.lastAt),oldDaily=await env.DB.prepare('SELECT payload FROM gx_daily WHERE day=?').bind(day).first();
 let base=oldDaily?JSON.parse(oldDaily.payload):null;
 if(!base){for(const p of INITIAL_HISTORY)if(dkey(p.at)===day)base=mergeDay(base,p)}
 const daily=mergeDay(base,point);
 // state compare-and-swap: stale scheduled runs must not overwrite newer state. Use single atomic batch,
 // each history/day write conditional on matching current state marker after the first statement.
 // Only one CAS winner can publish a new roster, market state and audit.
 // Check the same commit marker on the history inserts when adding members.
 const commitId=context.audit?crypto.randomUUID():null;
 const guard=commitId?'(SELECT commit_id FROM gx_roster WHERE id=1)=?':revisionGuard;
 const writes=commitId?rosterStatements(env,context,{roster:context.roster,state:next},context.audit,next.lastAt,commitId):[
 env.DB.prepare(`INSERT INTO gx_state(id,at,payload) SELECT 1,?,? WHERE ${revisionGuard} AND COALESCE((SELECT at FROM gx_state WHERE id=1),-1)=? ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload WHERE gx_state.at=? AND excluded.at>gx_state.at`).bind(next.lastAt,JSON.stringify(next),revision,context.stateAt??-1,prev.lastAt)];
 const result=await env.DB.batch([...writes,
 env.DB.prepare(`INSERT OR IGNORE INTO gx_history(at,day,payload) SELECT ?,?,? WHERE (SELECT at FROM gx_state WHERE id=1)=? AND ${guard}`).bind(next.lastAt,day,JSON.stringify(point),next.lastAt,commitId??revision),
 env.DB.prepare(`INSERT INTO gx_daily(day,last_at,payload) SELECT ?,?,? WHERE (SELECT at FROM gx_state WHERE id=1)=? AND ${guard} ON CONFLICT(day) DO UPDATE SET last_at=excluded.last_at,payload=excluded.payload WHERE excluded.last_at>gx_daily.last_at`).bind(day,next.lastAt,JSON.stringify(daily),next.lastAt,commitId??revision)
 ]);
 return result[0]?.meta?.changes>0;
}
export async function poll(env,scheduledAt=null){
 const base=await loadMarketContext(env),prev=base.state;
 // A repeated or delayed cron delivery cannot re-observe the same ladder slot.
 if(scheduledAt!==null&&Math.floor((prev.ladderAt??prev.lastAt)/300000)>=Math.floor(scheduledAt/300000))return false;
 const live=await collectAll(fetch,env,{minSeason:minimumSeason(Date.now()),previousSeasons:prev.regionSeasons});
 if(live.at<=prev.lastAt)return false;
 // No third-party calls or credentials on the pricing path. A failure in
 // discovery never stops the market feed or deletes a manual decision.
 let context;
 try{context=discover(base,live.raw,live.at)}catch(e){
  console.error('discovery',err(e));
  const boards=Object.fromEntries(Object.entries(prev.discovery?.boards||{}).map(([k,v])=>[k,{...v,valid:false}]));
  context={...base,discovery:{at:live.at,boards,added:0}};
 }
 // Reuse the bounded deep-page sweep for all three named stocks. Extra
 // matches never count as top-250 constituents or discovery candidates.
 const previous=prev.nativeQuote??null;
 let targets={extras:{},scan:null};
 try{
  const p=await readProducts(env,context.seed,PRODUCT_INITIAL_RAW);
  targets=await collectProductTargets(live.raw,{...p,products:{...p.products,
   NAGI:{regions:previous?.fair?.observations??{}}}});
 }catch(e){console.error('target scan',err(e))}
 const priced={...live.raw};
 for(const [s,more] of Object.entries(targets.extras.NAGI??{})){
  const snap=live.raw[s];
  if(!snap||snap.error||snap.oldSeasonProbe||more.season!==snap.season)continue;
  const main=snap.rows.filter(r=>r.name==='Nagitololz');
  if(more.rows.length)priced[s]={...snap,at:Math.min(...[...(main.length?[snap.at]:[]),more.at]),rows:[...main,...more.rows]};
 }
 const support=await readSupport(env);
 live.at=Date.now();
 const native=advanceNative(previous,priced,live.at,support);
 live.linked=native?.linked??null;
 if(live.linked?.fresh){
  const direct=await readDirectMarket(env,live.at,true);
  if(direct?.feed?.season===live.linked.season&&direct.feed.fresh){
   live.linked={...live.linked,nagi2:direct.feed.nagi2,support:direct.feed.support};
  }
 }
 // Even when all sources fail, explicitly mark stale and keep previous price. Never manufacture movements.
 const next=advance(context.seed,context.state,live.raw,live.linked,live.at,{fairness:live.at>=Date.parse('2027-01-01T00:00:00+08:00'),formalOpen:true});
 next.nativeQuote=native;
 next.ladderAt=live.at;
 next.quoteTrigger='ladder';
 next.discovery=context.discovery;
 next.lastError=Object.fromEntries(Object.entries(live.raw).filter(([,x])=>x.error||x.oldSeasonProbe).map(([s,x])=>[s,x.error||'current season unavailable']));
 const health=sourceStatus(next,live.at);
 if(health.ok)next.lastSuccessAt=live.at;
 const persisted=await persist(env,context,next);
 // A rejected or superseded index snapshot cannot change product history.
 if(!persisted)return false;
 try{
  await pollProducts(env,context.seed,live.raw,live.at,targets.extras,PRODUCT_INITIAL_RAW,targets.scan,support);
 }catch(e){console.error('products poll',err(e))}
 return persisted;
}
// Between collections, use only the persisted rank observations and a
// single, validated popularity snapshot. No ladder, discovery or IPO calls.
export async function refreshMinute(env,scheduledAt=Date.now(),trigger='cron'){
 const [context,support]=await Promise.all([loadMarketContext(env),readSupport(env)]);
 const at=Date.now(),state=context.state;
 if(Math.floor(at/60000)!==Math.floor(scheduledAt/60000)||Math.floor(at/60000)%5===0)return false;
 const updateNative=async()=>{
  const previous=state.nativeQuote;
  if(!previous||!nativePublication(state,at).feed?.fresh)return false;
  const native=repriceNative(previous,at,support);
  if(native===previous)return false;
  const next=withMinuteQuote(context.seed,state,native,at);
  if(next===state)return false;
  next.quoteTrigger=trigger;
  return persist(env,context,next);
 };
 const results=await Promise.allSettled([updateNative(),refreshProductQuotes(env,at,support)]);
 for(const r of results)if(r.status==='rejected')console.error('minute quote',err(r.reason));
 return results.some(r=>r.value===true);
}

async function runCycle(event,env,ctx){
 const scheduledAt=Number.isSafeInteger(event?.scheduledTime)?event.scheduledTime:null;
 const slot=Math.floor((scheduledAt??Date.now())/60000);
 if(slot!==Math.floor(Date.now()/60000))return;
 const collect=slot%5===0;
 const prices=collect?poll(env,scheduledAt):refreshMinute(env,scheduledAt);
 // Credit maintenance stays on the old cadence. Wait for both price groups
 // before repricing the real book, including unchanged pre-listing trials.
 const [changed]=await Promise.all([prices.catch(e=>console.error('market update',err(e))),
  collect&&env.TRADE_DB?scheduledMargin(env).catch(e=>console.error('ledger maintenance',err(e))):null]);
 // If the retry already published this minute it also checked the book.
 if(env.TRADE_DB&&(changed||!await alreadyPriced(env,slot)))await scheduledMaker(env,ctx,marketWorker);
}
async function alreadyPriced(env,slot){
 const row=await env.DB.prepare('SELECT at FROM gx_state WHERE id=1').first();
 return Number.isSafeInteger(row?.at)&&Math.floor(row.at/60000)>=slot;
}
// Only an authenticated publisher may rescue a missing non-collection tick.
// A pending request, an ordinary read, or a replay cannot trigger pricing.
// CAS in both stores is the last line of defence against delayed deliveries.
async function recoverMinute(env,ctx,now){
 const slot=Math.floor(now/60000);
 if(slot%5===0||now%60000<12000||await alreadyPriced(env,slot))return;
 if(await refreshMinute(env,now,'support-retry')&&env.TRADE_DB)await scheduledMaker(env,ctx,marketWorker);
}

function liveLinked(state,linked,now){
 return linked.status==='active'&&linked.quoteSeason===minimumSeason(now)&&currentLeveraged(state,now);
}
function publicMarket(state,now){
 const out=nativePublication(state,now);
 if(!state?.leveraged||!out.feed)return out;
 const linked=linkedSummary(state);
 const fresh=out.feed.fresh&&liveLinked(state,linked,now)&&linked.at===out.feed.quoteAt&&linked.underlying===out.feed.long.price;
 if(!fresh)linked.status='stale';
 // Emit only the desktop's public quote fields. Never expose raw membership.
 const {symbol,phase,quoteSeason,listing,price,at,status,pct,supportAdjustment,underlying,stockExposure,indexExposure}=linked;
 const ladderAt=state.ladderAt??state.lastAt;
 return {...out,ladderAt,leveragedSummary:{storage:'connected',collector:fresh?'recent':'stale',asOf:state.lastAt,ladderAt,
  linked:{symbol,phase,quoteSeason,listing,price,at,status,pct,supportAdjustment,underlying,stockExposure,indexExposure}}};
}
async function history(env,range=1){
 const now=Date.now(),start=dkey(now),since=now-45*86400000;let points=[],days=[];
 try{
 // Retain a full session at minute resolution. For the five-day chart
 // preserve the original five-minute sampling plus the newest live point.
 const sql=range===5?
  'SELECT payload FROM gx_history WHERE day>=? AND ((at/60000)%5=0 OR at=(SELECT MAX(at) FROM gx_history)) ORDER BY at DESC LIMIT 1536':
  'SELECT payload FROM gx_history WHERE day>=? ORDER BY at DESC LIMIT 1536';
 const p=await env.DB.prepare(sql).bind(dkey(now-(range===5?4:0)*86400000)).all();
 const d=await env.DB.prepare('SELECT day,payload FROM gx_daily WHERE day>=? ORDER BY day DESC LIMIT 30').bind(dkey(since)).all();
 points=p.results.map(x=>JSON.parse(x.payload)).reverse();days=d.results.map(x=>({day:x.day,values:JSON.parse(x.payload)})).reverse();
 }catch{}
 const combined=new Map(INITIAL_HISTORY.filter(p=>dkey(p.at)>=dkey(now-(range===5?4:0)*86400000)||!points.length).map(p=>[p.at,p]));
 for(const p of points)combined.set(p.at,p);
 points=[...combined.values()].sort((a,b)=>a.at-b.at);
 const initialDays=new Map;for(const p of INITIAL_HISTORY)initialDays.set(dkey(p.at),mergeDay(initialDays.get(dkey(p.at)),p));
 for(const d of days)initialDays.set(d.day,d.values);
 for(const p of points)if(p.points)delete p.points.GLOBAL;for(const v of initialDays.values())delete v.GLOBAL;
 return {points,days:[...initialDays.entries()].map(([day,values])=>({day,values})).sort((a,b)=>a.day.localeCompare(b.day)).slice(-30)};
}
// Distinguish a reachable service from successful collection. A verified
// empty board is healthy even when none of the products can be priced.
export function sourceStatus(state,now=Date.now()){
 const minimum=minimumSeason(now),sources={};
 for(const k of ['AP','NA','EU']){
  const r=state.regionObservations?.[k];
  const valid=r?.status==='observed'&&!r.oldSeasonProbe&&r.season>=minimum&&
   Number.isSafeInteger(r.at)&&r.at<=now+10000&&now-r.at<720000;
  sources[k]={valid,season:r?.season??null,at:r?.at??null,rows:valid?r.rows:null};
 }
 const count=Object.values(sources).filter(r=>r.valid).length;
 return {ok:count===3,collector:count===3?'recent':count?'partial':'stale',minimumSeason:minimum,sources};
}
// Use the routed instrument for the initial browser title and links even
// before the client script runs. NAGI2 is an internal alias only.
const productTitles=marketRules.publicLabels;
function pageResponse(body,path){
 const book=path.startsWith('/stock/')?' https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book':'';
 const img=body===STOCK_PAGE?" img-src 'self' data:;":'';
 const symbol=marketRules.toPublic(path.split('/')[2]);
 if(path==='/stocks')body=body.replace(/<title>[^<]*<\/title>/,'<title>個股行情｜爐石全球交易所</title>');
 if(book&&Object.hasOwn(productTitles,symbol)){
  const label=productTitles[symbol]+'｜'+symbol;
  const host='https://hs-global-indices.chi860528.workers.dev';
  body=body.replace(/<title>[^<]*<\/title>/,'<title>'+label+' - 爐石全球交易所</title>')
   .replace(/id="marketTitle">[^<]*/,'id="marketTitle">'+label)
   .replace('id="pbDirect"','id="pbDirect" href="'+host+'/book?symbol='+symbol+'"');
  if(symbol==='NAGIR')body=body.replace('皓賢股與反1公開直播行情','皓賢反1｜NAGIR 公開行情')
   .replace('id="mobileQuote" href="/stock/NAGI"','id="mobileQuote" href="/stock/NAGIR"')
   .replace('id="mobileKline" href="/stock/NAGI?','id="mobileKline" href="/stock/NAGIR?');
  for(const side of ['buy','sell']){
   const id=side==='buy'?'tradeBuy':'tradeSell';
   body=body.replace('id="'+id+'"  referrerpolicy=', 'id="'+id+'" href="'+host+'/holders?view=trade&amp;symbol='+symbol+'&amp;side='+side+'" referrerpolicy=');
  }
 }
 return new Response(body,{headers:{
  'content-type':'text/html;charset=utf-8','cache-control':'public,max-age=60','x-content-type-options':'nosniff',
  'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'"+book+";"+img+" base-uri 'none'; frame-ancestors 'none'"
 }});
}
const marketWorker={
 async fetch(req,env,ctx){
  const url=new URL(req.url),path=url.pathname;
  if(path==='/studio'||path.startsWith('/api/studio/'))return handleStudio(req,env,ctx);
  if(path==='/api/book-snapshot')return acceptBookSnapshot(req,env);
  if(path==='/api/stock-publish')return publishStock(req,env);
  if(path==='/api/support-publish')return publishSupport(req,env);
  if(req.method!=='GET')return json({error:'read only'},405);
  if(path==='/api/release')return json(releaseInfo,200,false);
  if(path==='/api/support')return supportRoute(env);
  const stockKey=/^\/stock\/([A-Z0-9]+)$/.exec(path)?.[1];
  const product=marketRules.products(stockKey);
  if(product){
   const views={products:PRODUCT_PAGE,market:STOCK_PAGE,summary:PAGE};
   return pageResponse(views[product.source],path);
  }
  const k=/^\/api\/products\/([A-Z0-9]+)$/.exec(path)?.[1];
  if(path==='/api/products'||Object.hasOwn(PRODUCTS,k)){
   const support=await readSupport(env),now=Date.now();
   const state=await readProducts(env,SEED,PRODUCT_INITIAL_RAW);
   const one=symbol=>publicProduct(state,symbol,now,support);
   return json(k?one(k):{asOf:state.quoteAt??(state.at||null),ladderAt:state.at||null,products:Object.fromEntries(Object.keys(PRODUCTS).map(key=>[key,one(key)]))},200,false);
  }
  if(path==='/overlay')return new Response(OVERLAY,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',
    'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
  if(path==='/api/market'||path==='/api/ticker'){
   try{
    const row=await env.DB.prepare('SELECT payload FROM gx_state WHERE id=1').first();
    const state=row&&JSON.parse(row.payload);
    return json(path==='/api/ticker'?overlaySnapshot(state,Date.now()):publicMarket(state,Date.now()),200,false);
   }catch{return json({error:'market unavailable'},503,false)}
  }
  if(path==='/api/public-book')return await readMirroredBook(url,env)??publicBookRoute(url,ctx);
  if(path==='/'||path==='/stocks')return pageResponse(PAGE,path);
  if(path==='/api/summary'){
   // Account quotes and public prices must share the same committed snapshot.
   try{
    const c=await loadMarketContext(env),state=c.state,out=publicSummary(c.seed,state),now=Date.now();
    const health=sourceStatus(state,now);
    out.storage='connected';out.rankCollector=health.collector;
    const linkedLive=liveLinked(state,out.linked,now);
    if(!linkedLive)out.linked.status='stale';
    out.collector=health.collector!=='stale'||linkedLive?'recent':'stale';
    if(out.collector==='stale')markPublicStale(out);
    return json(out,200,false);
   }
   catch(e){const out=publicSummary(SEED,INITIAL);out.storage='fallback';return json(markPublicStale(out))}
  }
  if(path==='/api/history'){
   const range=url.searchParams.get('range')==='5'?5:1;
   // Cache by committed quote, not by the visitor's first fetch time.
   const row=await env.DB.prepare('SELECT at FROM gx_state WHERE id=1').first();
   const key=new Request(url.origin+'/api/history?range='+range+'&at='+(row?.at??0)+'&day='+dkey(Date.now()));
   const cache=globalThis.caches?.default,hit=cache?await cache.match(key):null;
   const response=hit??json(await history(env,range));
   if(!hit&&cache&&ctx)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
   const h=new Headers(response.headers);h.set('cache-control','no-store');
   return new Response(response.body,{headers:h});
  }
  if(path==='/health')try{
   const c=await loadMarketContext(env),s=c.state,now=Date.now(),health=sourceStatus(s,now);
   const p=await readProducts(env,c.seed,PRODUCT_INITIAL_RAW);
   const products=Object.fromEntries(Object.keys(PRODUCTS).map(k=>{
    const x=publicProduct(p,k,now);return [k,{status:x.status,at:x.at,season:x.quoteSeason??null}];
   }));
   const publication=nativePublication(s,now);
   const listing={leveragedMaxAgeMs:LEVERAGED_MAX_AGE,source:publication.source,season:publication.feed?.season??null,quoteAt:publication.feed?.quoteAt??null,
    spot:publication.feed?.fresh?'active':publication.feed?'stale':'pending',
    leveraged:publication.feed?.fresh&&s.leveraged?.listing&&s.leveraged.at===publication.feed.quoteAt&&currentLeveraged(s,now)?s.leveraged.status:s.leveraged?.listing?'stale':'pending'};
   return json({...health,version:releaseVersion,listing,discovery:discoveryHealth(s,c.roster,now),service:'up',asOf:s.ladderAt??s.lastAt,quoteAt:publication.feed?.quoteAt??null,quoteTrigger:s.quoteTrigger??null,ladderIntervalSec:300,quoteIntervalSec:60,lastSuccessAt:s.lastSuccessAt??null,
    regionSeasons:s.regionSeasons,memberCount:s.members.length,rosterRevision:c.revision,lastError:s.lastError,
    productsAt:p.at||null,productsQuoteAt:p.quoteAt??(p.at||null),products},health.ok?200:503,false);
  }catch{return json({ok:false,service:'up',storage:'unavailable'},503)}
  return json({error:'not found'},404)
 }
};

export default {
 async scheduled(event,env,ctx){
  ctx.waitUntil(runCycle(event,env,ctx).catch(e=>console.error('scheduled market cycle',err(e))));
 },
 async fetch(req,env,ctx){
  const response=await routeAccounts(req,env,ctx,marketWorker);
  if(req.method==='POST'&&new URL(req.url).pathname==='/api/support-publish'&&response.ok&&ctx?.waitUntil){
   const receipt=await response.clone().json();
   if(receipt.ok&&!receipt.duplicate)
    ctx.waitUntil(recoverMinute(env,ctx,Date.now()).catch(e=>console.error('minute retry',err(e))));
  }
  return response;
 }
};
