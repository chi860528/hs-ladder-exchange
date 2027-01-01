import {sessionSchemaReady} from './session-readiness.mjs'
import {marketRules} from './market-rules.mjs'
import {releaseVersion} from './version.mjs'
import {splitBroker,brokerStatus} from './broker-split.mjs';
import {fundedAt,fundLegacy} from './book-margin.mjs';
import {readMirroredCapital,cleanCapital} from './receiver.mjs';
import {boundedBody} from './linked-public.mjs';
import {actionPath} from './channel.mjs';
import {destinationState,verificationPage,handleTransfer} from './destination.mjs';
// Account operations always have one ledger. No proxy, data import or
// account creation is performed by this router. Staging fails closed.
import trading,{verifyInstitutionReads,runMarketMaker,purgeExpiredSessions} from './account-runtime.mjs';
import {publicBookRoute} from './public-book.mjs';
const origin='https://hs-global-indices.chi860528.workers.dev';
const original='https://nagi-market-live.bloomycocoa1024.chatgpt.site';
const routes=new Set(['/holders','/book','/practice','/api/publish','/api/publish-holders']);
const accountPath=p=>routes.has(p)||/^\/api\/(?:exchange\/|holder-|paper\/|recognition\/)/.test(p);
const unavailable=()=>Response.json({error:'帳務尚未切換，請勿重複下單。'},{status:503,headers:{'cache-control':'no-store'}});
async function ready(env){
 if(!env.TRADE_DB||!env.TRADE_SWITCH||!/^[a-f0-9]{64}$/.test(env.PUBLISH_KEY_SHA256??''))return false;
 try{
  const r=await env.TRADE_DB.prepare(`SELECT source_id,key_check,account_count,receipt_count,confirmed_at,(SELECT count(*) FROM paper_accounts) AS accounts,(SELECT count(*) FROM paper_legacy_receipts) AS receipts,(SELECT count(*) FROM holder_feed WHERE id=1 AND length(json_extract(payload,'$.clientId')) BETWEEN 16 AND 100 AND json_extract(payload,'$.clientId') NOT GLOB '*[^a-zA-Z0-9]*') AS synced FROM exchange_cutover WHERE id=1`).first();
  if(!r||env.TRADE_SWITCH!=='active:'+r.source_id||!(r.confirmed_at>0&&r.confirmed_at<=Date.now())||
     !(r.account_count>0&&r.accounts>=r.account_count&&r.receipt_count>0&&r.receipts>=r.receipt_count&&r.synced===1))return false;
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hs-transfer-v1:'+r.source_id+':'+env.PUBLISH_KEY_SHA256));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')===r.key_check;
 }catch{return false}
}
export async function scheduledMargin(env){
 if(!env.TRADE_DB||env.TRADE_DB===env.DB)return;
 const state=await destinationState(env);
 if(state.mode!=='native')return;
 const active=env.TRADE_SWITCH??('active:'+state.id);
 if(active!=='active:'+state.id||!await ready({...env,TRADE_SWITCH:active}))return;
 await fundLegacy(env.TRADE_DB,state.id,Date.now());
 const split=await splitBroker(env.TRADE_DB,Date.now());
 // Expiry cleanup is optional and must not interrupt the ordinary maker cycle.
 if(split.checked===1&&new Date(Date.now()).getUTCMinutes()<5){
  try{await purgeExpiredSessions(env.TRADE_DB,Date.now())}
  catch{console.error('Expired session cleanup deferred')}
 }
 if(!split.checked){
  const valid=await verifyInstitutionReads(env.TRADE_DB,split.owner);
  if(valid)await env.TRADE_DB.prepare('UPDATE exchange_broker_split SET checked=1 WHERE id=1 AND owner=? AND at=?').bind(split.owner,split.at).run();
 }
}
// Even an older cached mirror is re-projected through the same four counters.
function minimalCapital({products,asOf}){
 return {version:marketRules.capitalSchema,asOf,products:products.map(({symbol,issued,treasury,outstanding,circulating,asOf,listingStatus})=>({symbol,issued,treasury,outstanding,circulating,asOf,listingStatus}))};
}
const pages=/^\/(?:stocks|stock\/[A-Z0-9]+)?$/;
const allowed=new Set(['/api/market','/api/summary','/api/products']);
function ledgerEnv(env,ctx,market,marginAt,split){
 return {REFILL_AFTER_ORDER:true,DEFER_MAKER:ctx?.waitUntil?p=>ctx.waitUntil(p):null,
  AUTO_MAKER:!!marginAt&&split?.checked===1&&env.AUTO_MAKER!=='off',NATIVE_MARKET:true,DB:env.TRADE_DB,BROKER_OWNER:split?.owner,BOOK_MARGIN:marginAt?'active':'pending',PUBLISH_KEY_SHA256:env.PUBLISH_KEY_SHA256,
  MARKET_FETCH:async target=>{
   const u=new URL(target);
   if(u.origin!==origin||!allowed.has(u.pathname)||u.search||u.hash||u.username||u.password)throw Error('bad market read');
   return market.fetch(new Request(origin+u.pathname),env,ctx);
  }};
}
// Run after the final market write so orders and the book use the same source
// (including the paired stock/inverse series and verified pre-IPO sessions).
export async function scheduledMaker(env,ctx,market){
 if(!env.TRADE_DB||env.TRADE_DB===env.DB)return;
 const state=await destinationState(env);
 if(state.mode!=='native')return;
 const active=env.TRADE_SWITCH??('active:'+state.id);
 if(active!=='active:'+state.id||!await ready({...env,TRADE_SWITCH:active}))return;
 const split=await brokerStatus(env.TRADE_DB),marginAt=await fundedAt(env.TRADE_DB);
 if(!marginAt||split?.checked!==1)return;
 return runMarketMaker(ledgerEnv(env,ctx,market,marginAt,split));
}
export async function routeAccounts(req,env,ctx,market){
 const url=new URL(req.url),p=url.pathname;
 if(url.origin!==origin)return market.fetch(req,env,ctx);
 if(p===actionPath)return handleTransfer(req,env);
 if(p==='/practice'&&req.method==='GET')return trading.fetch(req,{});
 if(!accountPath(p)&&p!=='/api/public-book'&&p!=='/api/account-status'&&!pages.test(p))return market.fetch(req,env,ctx);
 let staged=false;
 if(env.TRADE_DB&&!env.TRADE_SWITCH){
  try{
   const state=await destinationState(env);
   if(state.mode==='native')env={...env,TRADE_SWITCH:'active:'+state.id};
   if(state.mode==='staged'){
    staged=true;
    if((p==='/holders'&&['verify','code','error','state'].some(k=>url.searchParams.has(k)))||p==='/api/holder-verify')return verificationPage(req,env,state);
   }
  }catch{env={...env,TRADE_SWITCH:'maintenance'}}
 }
 const active=await ready(env);
 if(p==='/api/public-book'&&env.TRADE_SWITCH&&!active)return unavailable();
 const needMargin=active&&(p==='/api/account-status'||p==='/api/public-book'||p.startsWith('/api/exchange/')||p.startsWith('/api/paper/'));
 const marginAt=needMargin?await fundedAt(env.TRADE_DB):null;
 const split=needMargin?await brokerStatus(env.TRADE_DB):null;
 if(p==='/api/account-status')return Response.json({mode:active?'native':env.TRADE_SWITCH?'maintenance':'original',
  access:active,version:releaseVersion,sessionSchemaReady:active&&await sessionSchemaReady(env.TRADE_DB),autoMaker:!!marginAt&&split?.checked===1&&env.AUTO_MAKER!=='off',brokerSeparated:!!split,brokerReadCheck:split?.checked===1,shortMarginPct:marginAt?100:null,shortMarginSince:marginAt,callback:origin+'/holders',...(env.TRADE_DB&&!env.TRADE_SWITCH?{transfer:staged?'staged':'standby'}:{})},{headers:{'cache-control':'no-store'}});
 const ledger=ledgerEnv(env,ctx,market,marginAt,split);
 const go=async request=>trading.fetch(request,ledger);
 if(accountPath(p)){
  if(active){
   if(!split&&marginAt&&(/^\/api\/exchange\/(?:order|cancel|issuer|capital)$/.test(p)||p==='/api/paper/portfolio/broker'))
    return Response.json({error:'券商分帳待核對，請稍後再試',code:'BROKER_SPLIT_PENDING'},{status:503,headers:{'cache-control':'no-store'}});
   const result=await go(req);
   if(result.ok&&req.method==='POST'&&ctx?.waitUntil&&ledger.AUTO_MAKER&&
      /^\/api\/exchange\/(cancel|capital|issuer)$/.test(p)){
    ctx.waitUntil(runMarketMaker(ledger).catch(()=>console.error('market maker refill deferred')));
   }
   return result;
  }
  if(!env.TRADE_SWITCH&&p==='/api/exchange/capital'&&req.method==='GET'){
   // Fetch only public totals, never a visitor's query, credentials or private positions.
   try{
    const mirrored=await readMirroredCapital(env,true);
    if(mirrored)return Response.json(minimalCapital(mirrored),{headers:{'cache-control':'no-store'}});
    const source=await fetch(original+'/api/exchange/capital',{redirect:'manual',signal:AbortSignal.timeout(6500),headers:{accept:'application/json'}});
    if(!source.ok||!source.headers.get('content-type')?.includes('application/json'))throw Error();
    const data=await boundedBody(source);
    if(!['V33.2','V33.3'].includes(data.version))throw Error();
    const products=cleanCapital(data.products,{strict:false,extended:data.version==='V33.3'});
    if(!products)throw Error();
    return Response.json(minimalCapital({products,asOf:products[0].asOf}),{headers:{'cache-control':'no-store'}});
   }catch{return Response.json({error:'股本資料暫時無法讀取'},{status:503,headers:{'cache-control':'no-store'}})}
  }
  if(!env.TRADE_SWITCH&&req.method==='GET'&&(p==='/holders'||p==='/book')){
   const suffix=new URLSearchParams();
   for(const [key,values] of Object.entries({symbol:[...marketRules.symbols,...marketRules.tickers],view:['trade','reports','credit'],side:['buy','sell','short','cover']})){
    const v=url.searchParams.get(key);if(values.includes(v))suffix.set(key,v);
   }
   // No redirect of credentials or callback parameters across origins.
   const link=original+p+(suffix.size?'?'+suffix.toString().replaceAll('&','&amp;'):'');
   return new Response(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>爐石全球交易所｜帳戶入口</title><style>body{margin:0;padding:10vh 6vw;background:#0a1321;color:#edf5ff;font:17px/1.8 system-ui}main{max-width:32rem;margin:auto}strong{color:#efc982}h1{font-size:1.6rem}p{color:#c6d2e2}a{display:block;text-decoration:none;padding:.75rem 1rem;border-radius:8px;color:#102036;background:#edc981;margin-top:12px;font-weight:700}a+a{background:#172a41;color:#cbe5ff}</style><main><strong>爐石全球交易所</strong><h1>行情已開放，帳戶仍在原站</h1><p>目前可在這裡查看六檔行情與三服排名。登入、查詢持股和下單仍使用原交易站。如果原站顯示封鎖訊息，可以先回到行情頁。</p><a href="${link}" rel="noreferrer">前往原交易站</a>${staged?'<a href="/holders?verify=1">測試 Twitch 登入</a>':''}<a href="/stocks">查看六檔行情</a></main></html>`,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
  }
  return unavailable();
 }
 if(p==='/api/public-book'&&req.method==='GET'&&active){
  return publicBookRoute(url,ctx,{cache:null,fetcher:async()=>{
   const symbol=url.searchParams.get('symbol');
   return go(new Request(origin+'/api/exchange/book?symbol='+encodeURIComponent(symbol)));
  }});
 }
 const response=await market.fetch(req,env,ctx);
 if(!pages.test(p)||!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response;
 // All regions enter through this Worker. Before cutover, only the
 // account landing page explains how to reach the current writer. After
 // cutover even old /stocks tabs keep resolving links on this origin.
 const h=new Headers(response.headers);h.set('cache-control','private,no-store');h.delete('content-length');
 let html=(await response.text()).replaceAll(original,origin);
 if(!active)html=html.replace("b=await readBook(true);","throw Error('撮合簿暫時無法讀取');");
 h.set('content-security-policy',h.get('content-security-policy').replace(' '+original+'/api/exchange/book',''));
 return new Response(html,{headers:h});
}
