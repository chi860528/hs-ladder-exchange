// Standalone practice account: no reward claims, Twitch points, real money or recognition positions.
const PAPER_OPEN=Date.parse('2027-01-01T00:00:00+08:00');
// A reserved institutional wallet is never a Twitch subject.
const BROKER_ACCOUNT_ID='0'.repeat(64);
const PAPER_INITIAL=10000000;
const PAPER_SYMBOLS = marketRules.symbols
const PAPER_LABELS = marketRules.labels
const PAPER_CREDIT_SYMBOLS = marketRules.catalog.filter(p => p.credit).map(p => p.id)
const PAPER_NEW_SYMBOLS = marketRules.catalog.filter(p => p.source === 'products').map(p => p.id)
const paperTime=()=>Date.now();
const paperIssue=(message,status=400)=>Object.assign(Error(message),{paperStatus:status});
const paperReply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
const paperB64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const paperValidAccount=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const paperDay=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const paperSafe=(n,max=100000000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
async function paperSign(env,label,value){
 if(!hashOk(env.PUBLISH_KEY_SHA256))throw paperIssue('模擬服務尚未設定',503);
 return new Uint8Array(await hmacFor(env.PUBLISH_KEY_SHA256,'paper-v1:'+label+':',value));
}
// Browser logins have a fixed deadline. Keep V33.5 cookies valid only
// until their signed expiry and leave non-browser client lifetimes alone.
const holderWebTtlMs=24*60*60*1000;
const paperBearerTtlMs=15*60*1000;
const holderCookieName='__Host-hs-viewer';
const holderCookieAttrs='; Path=/; Secure; HttpOnly; SameSite=Strict';
const holderCookieToken=req=>(req.headers.get('cookie')||'').split(';').map(x=>x.trim())
 .find(x=>x.startsWith(holderCookieName+'='))?.slice(holderCookieName.length+1)||'';
function sameHolderOrigin(req){
 const origin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site');
 return (!site||site==='same-origin')&&((req.method==='GET'&&!origin)||origin===new URL(req.url).origin);
}
async function issuePaperSession(env,uid,now=paperTime(),web=null){
 const account=hex(await paperSign(env,'account',uid));
 const claims={v:1,account,iat:now,exp:now+(web?holderWebTtlMs:paperBearerTtlMs),nonce:paperB64(crypto.getRandomValues(new Uint8Array(16)))};
 if(web)Object.assign(claims,{web:true,legacy:!!web.expectLegacy});
 const payload=paperB64(encoder.encode(JSON.stringify(claims)));
 const sig=paperB64(await paperSign(env,'session',payload));
 if(web){
  // Confirm that session revocation is available before setting a cookie.
  try{
   if(await browserSessionRevoked(env.DB,claims,now))throw Error('Session already revoked');
  }catch{throw paperIssue('暫時無法建立登入狀態',503)}
  return {token:payload+'.'+sig,claims};
 }
 return {token:payload+'.'+sig,expiresAt:claims.exp};
}
async function paperClaims(h,env,now,web){
 const m=/^Bearer ([A-Za-z0-9_-]{20,512})\.([A-Za-z0-9_-]{43})$/.exec(h);
 if(!m)throw paperIssue('請使用 Twitch 重新登入',401);
 const sig=await paperSign(env,'session',m[1]),received=unb64(m[2]);let different=sig.length^received.length;
 for(let i=0;i<sig.length;i++)different|=sig[i]^(received[i]??0);
 if(different)throw paperIssue('登入驗證失敗',401);
 let q;try{q=JSON.parse(decoder.decode(unb64(m[1])))}catch{throw paperIssue('登入驗證失敗',401)}
 const ttl=q?.exp-q?.iat;
 const allowedLifetime=ttl===paperBearerTtlMs||(web&&ttl===holderWebTtlMs);
 if(q?.account===BROKER_ACCOUNT_ID)throw paperIssue("券商帳戶僅供發行管理",403);
 if(q?.v!==1||!paperValidAccount(q.account)||!Number.isSafeInteger(q.iat)||!Number.isSafeInteger(q.exp)||!allowedLifetime||q.iat>now||q.exp<=now)throw paperIssue('登入已過期，請重新登入',401);
 if((q.web===true)!==web||(web&&!b64(q.nonce,22,22)))throw paperIssue('登入驗證失敗',401);
 if(web){
  let revoked;
  try{revoked=await browserSessionRevoked(env.DB,q,now)}
  catch{throw paperIssue('暫時無法確認登入狀態',503)}
  if(revoked)throw paperIssue('請使用 Twitch 重新登入',401);
 }
 return q;
}
async function paperAuth(req,env,now){
 const nonce=req.headers.get('x-holder-session');
 if(nonce===null)return (await paperClaims(req.headers.get('authorization')||'',env,now,false)).account;
 // A cookie alone never authorizes an account request. A tab left open
 // across an account change must not send orders as the new account.
 if(!sameHolderOrigin(req)||req.headers.has('authorization'))throw paperIssue('請求來源不符',403);
 const q=await paperClaims('Bearer '+holderCookieToken(req),env,now,true);
 if(q.nonce!==nonce)throw paperIssue('登入狀態已變更，請重新整理',401);
 return q.account;
}
const paperCents=p=>{
 const n=Number.isFinite(p)&&p>0?Math.round(p*100):null;
 return Number.isSafeInteger(n)&&n>0&&n<=100000000?n:null;
};
const paperValidTime=(t,now,age)=>Number.isSafeInteger(t)&&t>=PAPER_OPEN&&t<=now&&now-t<=age;
// Taipei determines the lower boundary for a current observation. Listing
// dates and the original IPO season are historical and must not roll over.
const paperSeasonFloor = marketRules.seasonAt
function paperCurrentMark(t,season,now){
 const minimum=paperSeasonFloor(now);
 return Number.isSafeInteger(t)&&t<=now&&paperSeasonFloor(t)===minimum&&
   Number.isSafeInteger(season)&&season>=minimum;
}
// Existing global deployments may expose the quote's individual observations
// before adding quoteSeason. Only infer from the same live, verifiable inputs.
// Never fall back from an explicit quoteSeason or infer from an IPO date.
function paperSourceSeason(s,p,symbol,now){
 if(Object.hasOwn(p,'quoteSeason'))return p.quoteSeason;
 if(symbol==='TW10')return p.selectionSeason;
 const leveraged=symbol==='NAGI2',season=paperSeasonFloor(now);
 let ranks;
 if(leveraged){
  if(s.storage!=='connected'||!Array.isArray(s.members))return null;
  const m=s.members.filter(v=>v?.id==='H037'&&v.lookup==='Nagitololz');
  if(m.length!==1||m[0].status!=='active')return null;
  ranks=m[0].ranks;
 }else{
  if(p.lookup!==({JS5:'js5',SHAXY:'Shaxy'})[symbol]||p.asOf!==s.asOf||p.at!==s.asOf)return null;
  ranks=p.regions;
 }
 if(!ranks||typeof ranks!=='object'||Array.isArray(ranks))return null;
 let observed=0;
 for(const [region,r] of Object.entries(ranks)){
  if(!['AP','NA','EU'].includes(region)||!r)return null;
  if(leveraged&&r.status==='unobserved'&&r.rank===null&&r.at===null&&r.season===null)continue;
  if(r.status!==(leveraged?'linked':'active')||r.season!==season||
     !Number.isSafeInteger(r.rank)||r.rank<1||!paperCurrentMark(r.at,r.season,now)||
     !paperValidTime(r.at,now,marketRules.quoteAge(symbol))||(leveraged?r.at!==p.at:r.at>p.at))return null;
  observed++;
 }
 return observed?season:null;
}
// Only one shared product snapshot per account/roster response. Never reuse it
// between separate requests, including the order submitted after a preview.
const NATIVE_QUOTE_TTL = marketRules.ttl.normal
function paperQuoteExpiry(env, q) {
  if (q.validUntil != null) return q.validUntil
  const legacy = !paperNativeEnabled(env) && marketRules.products(q.symbol)?.source === 'market'
  return q.quoteAt + (legacy ? 120000 : marketRules.quoteAge(q.symbol))
}
const paperNativeEnabled=env=>env.NATIVE_MARKET===true||env.MARKET_FETCH!=null;
async function readGlobalQuoteData(env,endpoint){
 const url='https://hs-global-indices.chi860528.workers.dev/api/'+endpoint;
 const init={redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)};
 const r=env.MARKET_FETCH!=null?await env.MARKET_FETCH(url,init):await fetch(url,init);
 if(!r.ok)throw Error(endpoint+' unavailable');
 return r.json();
}
const readGlobalProducts=env=>readGlobalQuoteData(env,'products');
const readGlobalSummary=env=>readGlobalQuoteData(env,'summary');
// The ladder publishes a paired quote. Reject the pair together if a feed is
// stale or inconsistent. A desktop upload cannot substitute for a missed poll.
function paperNativeFeed(snapshot,now){
 const f=snapshot?.feed,season=paperSeasonFloor(now);
 const current=t=>paperValidTime(t,now,NATIVE_QUOTE_TTL)&&paperSeasonFloor(t)===season;
 if(snapshot?.source!=='official-ladder-v1'||f?.season!==season||f.fresh!==true||
    !current(snapshot.syncedAt)||!current(f.quoteAt)||!current(f.observedAt)||
    f.observedAt>f.quoteAt||f.quoteAt>snapshot.syncedAt||f.settlement?.openedAt===null||
    paperCents(f.long?.price)===null||paperCents(f.inverse?.price)===null)throw Error('invalid ladder quote');
 const series=typeof f.inverseSeriesId==='string'&&/^(\d{1,10}):([1-9]\d{0,15})$/.exec(f.inverseSeriesId);
 if(!series||series[1]!==String(season)||!Number.isSafeInteger(+series[2])||+series[2]>f.quoteAt)
  throw Error('invalid inverse series');
 if(!Array.isArray(f.regions)||!f.regions.length||f.regions.length>3)throw Error('missing regions');
 const seen=new Set();
 let latest=0,weighted=false;
 for(const r of f.regions){
  if(!['AP','US','EU'].includes(r?.region)||seen.has(r.region)||
     (r.season!==undefined&&r.season!==season))throw Error('invalid region');
  seen.add(r.region);
  if(r.status!=='found'){
   if(!['notFound','unavailable','waiting'].includes(r.status)||r.rank!=null||r.observedAt!=null)
    throw Error('invalid missing rank');
   continue;
  }
  if(!Number.isSafeInteger(r.rank)||r.rank<1||!current(r.observedAt)||r.observedAt>f.quoteAt||
     (r.weight!==undefined&&(!Number.isFinite(r.weight)||r.weight<0)))throw Error('invalid rank');
  latest=Math.max(latest,r.observedAt);
  if(r.weight===undefined||r.weight>0)weighted=true;
 }
 if(!weighted||latest!==f.observedAt)throw Error('unverified ladder observation');
 return f;
}
// A minute quote can be newer than its ladder snapshot. The original
// snapshot still limits its life. Legacy packets have only one clock.
function paperLadderAt(snapshot,product,now,ttl){
 if(!snapshot)return null;
 const hasLadder=Object.hasOwn(snapshot,'ladderAt');
 const at=hasLadder?snapshot.ladderAt:snapshot.asOf;
 const current=t=>paperValidTime(t,now,ttl)&&paperSeasonFloor(t)===paperSeasonFloor(now);
 if(!current(at)||!current(snapshot.asOf)||at>snapshot.asOf)return null;
 if(product&&(Object.hasOwn(product,'ladderAt')!==hasLadder||
    (hasLadder&&product.ladderAt!==at)))return null;
 return at;
}
function paperListedQuote(s,p,symbol,now){
 const cents=paperCents(p.price);
 if(cents===null)throw Error('invalid reference');
 const q={symbol,cents,quoteAt:p.at};
 const product=symbol==='NAGI2'?null:p;
 if(!Object.hasOwn(s,'ladderAt')&&(!product||!Object.hasOwn(product,'ladderAt')))return q;
 const ttl=marketRules.quoteAge(symbol),at=paperLadderAt(s,product,now,ttl);
 if(at===null||p.listing.at>at||at>p.at||
    (product&&p.asOf!==p.at))throw Error('invalid ladder clock');
 return {...q,validUntil:at+ttl};
}
// A currently observed subset of an admitted individual stock cohort still
// has a genuine quote. Only explicit season, priced roster, fresh rank and
// synchronized ladder-clock evidence qualify; an entirely missing book does not.
function paperVerifiedPartialStock(snapshot,p,now){
 if(p?.status!=='partial'||p.symbol==='TW10'||!Array.isArray(p.pricingServers)||
    p.pricingServers.length<2||p.pricingServers.length>3||
    new Set(p.pricingServers).size!==p.pricingServers.length||
    p.pricingServers.some(s=>!['AP','NA','EU'].includes(s))||
    p.quoteSeason!==paperSeasonFloor(now)||!p.regions||typeof p.regions!=='object'||Array.isArray(p.regions))return false;
 const ttl=marketRules.quoteAge(p.symbol),ladderAt=paperLadderAt(snapshot,p,now,ttl);
 if(ladderAt===null)return false;
 const live=p.pricingServers.map(s=>p.regions[s]).filter(r=>r?.status==='active');
 return live.length>0&&live.length<p.pricingServers.length&&live.every(r=>
   r.season===p.quoteSeason&&Number.isSafeInteger(r.rank)&&r.rank>0&&
   paperCurrentMark(r.at,r.season,now)&&paperValidTime(r.at,now,ttl)&&r.at<=ladderAt);
}
async function paperQuote(env,symbol,now,snapshot={}){
 if(!PAPER_SYMBOLS.includes(symbol))throw paperIssue('商品不在模擬清單');
 if(now<PAPER_OPEN)throw paperIssue('台北時間 1 月 1 日正式開市後才開放模擬交易',409);
 try{
  if(PAPER_NEW_SYMBOLS.includes(symbol)){
   snapshot.products??=readGlobalProducts(env);
   const s=await snapshot.products,p=s.products?.[symbol],l=p?.listing;
   if(p?.symbol!==symbol||!paperCurrentMark(p.at,paperSourceSeason(s,p,symbol,now),now)||p.phase!=='listed'||(p.status!=='active'&&!paperVerifiedPartialStock(s,p,now))||typeof l?.seriesId!=='string'||!l.seriesId.startsWith(symbol+':')||l.initialPrice!==marketRules.ipo[symbol]/100||!Number.isSafeInteger(l.season)||l.season<159||!paperValidTime(l.at,now,Number.MAX_SAFE_INTEGER)||!paperValidTime(s.asOf,now,marketRules.quoteAge(symbol))||!paperValidTime(p.at,now,marketRules.quoteAge(symbol))||p.at>s.asOf||l.at>p.at)throw Error();
   return paperListedQuote(s,p,symbol,now);
  }
  if(symbol==='NAGI2'){
   snapshot.summary??=readGlobalSummary(env);
   const s=await snapshot.summary,l=s?.linked;
   if(s?.collector!=='recent'||!l||!paperCurrentMark(l.at,paperSourceSeason(s,l,symbol,now),now)||!['NAGIL','NAGI2'].includes(l.symbol)||l.phase!=='listed'||l.status!=='active'||l.listing?.seriesId!=='NAGI2-IPO-2027'||l.listing.initialPrice!==marketRules.ipo[symbol]/100||l.listing.shareExposure!==2||l.listing.indexExposure!==0||!Number.isSafeInteger(l.listing.season)||l.listing.season<159||l.listing.at>s.asOf||l.stockExposure!==2||l.indexExposure!==0||!paperValidTime(l.listing.at,now,Number.MAX_SAFE_INTEGER)||!paperValidTime(s.asOf,now,marketRules.quoteAge(symbol))||!paperValidTime(l.at,now,marketRules.quoteAge(symbol))||l.at>s.asOf)throw Error();
   return paperListedQuote(s,l,symbol,now);
  }
  if(paperNativeEnabled(env)){
   snapshot.nativeMarket??=readGlobalQuoteData(env,'market').then(x=>paperNativeFeed(x,now));
   const f=await snapshot.nativeMarket;
   const oldest=Math.min(...f.regions.filter(r=>r.status==='found').map(r=>r.observedAt));
   return {symbol,cents:paperCents(f[symbol==='NAGI'?'long':'inverse'].price),quoteAt:f.quoteAt,validUntil:oldest+NATIVE_QUOTE_TTL};
  }
  snapshot.market??=env.DB.prepare('SELECT synced_at,payload FROM market_feed WHERE id=1').first();
  const row=await snapshot.market,f=JSON.parse(row?.payload||'null'),v=f?.[symbol==='NAGI'?'long':'inverse'];
  if(!paperValidTime(row?.synced_at,now,90000)||f?.fresh!==true||!paperCurrentMark(f.observedAt,f.season,now)||!paperCurrentMark(f.quoteAt,f.season,now)||!paperValidTime(f.observedAt,now,120000)||!paperValidTime(f.quoteAt,now,120000)||f.observedAt>f.quoteAt||f.quoteAt>row.synced_at||f.settlement?.openedAt===null)throw Error();
  if(symbol==='NAGIR'&&typeof f.inverseSeriesId!=='string')throw Error();
  const cents=paperCents(v?.price);if(cents===null)throw Error();
  return {symbol,cents,quoteAt:f.quoteAt};
 }catch(e){if(e.paperStatus)throw e;throw paperIssue('目前無法核對最新天梯報價，暫停新增委託。原有委託可撤銷，請稍後重新報價',409)}
}
function paperPositionMap(json){
 const x=JSON.parse(json);if(!x||typeof x!=='object'||Array.isArray(x))throw Error('invalid position state');
 for(const [k,v] of Object.entries(x)){
  if(!PAPER_SYMBOLS.includes(k)||!paperSafe(v?.quantity)||!paperSafe(v?.costCents)||(!v.quantity&&v.costCents)||!Array.isArray(v.lots))throw Error('invalid position state');
  let count=0,cost=0;for(const p of v.lots){if(!/^\d{4}-\d{2}-\d{2}$/.test(p.day)||!paperSafe(p.quantity)||!p.quantity||!paperSafe(p.costCents))throw Error('invalid lot');count+=p.quantity;cost+=p.costCents;}
  if(count!==v.quantity||cost!==v.costCents)throw Error('invalid lot totals');
 }
 return x;
}
async function paperAccount(env,k){const row=await env.DB.prepare('SELECT * FROM paper_accounts WHERE account_id=?').bind(k).first();if(!row)return null;if(!paperSafe(row.balance_cents)||!paperSafe(row.revision)||!Number.isSafeInteger(row.realized_cents))throw Error('invalid account');const positions=paperPositionMap(row.positions_json);
 for(const p of Object.values(positions)){
  if(p.lots.some(l=>(l.source==='issuance')!==(k===BROKER_ACCOUNT_ID)))throw paperIssue('券商庫存分帳待核對，請稍後再試',503);
 }
 return {...row,positions}}
async function paperOrders(env,k){const r=await env.DB.prepare('SELECT order_id,symbol,side,quantity,price_cents,quote_at,executed_at,realized_cents,revision,intraday_qty,intraday_realized_cents,reverse_symbol,reverse_quantity,reverse_price_cents,reverse_quote_at FROM paper_orders WHERE account_id=? ORDER BY revision DESC LIMIT 50').bind(k).all();return r.results||[]}
async function paperAccountView(env,k,now){
 const a=await paperAccount(env,k),snapshot={};const quotes=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now,snapshot)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const products=quotes.map(q=>({...q,ticker:marketRules.toPublic(q.symbol),label:PAPER_LABELS[q.symbol]}));
 if(!a)return {activated:false,initialCents:PAPER_INITIAL,open:now>=PAPER_OPEN,products};
 const day=paperDay(now),start=Date.parse(day+'T00:00:00+08:00');
 const legacyIntraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(intraday_realized_cents),0) AS realized_cents FROM paper_orders WHERE account_id=? AND executed_at>=?').bind(k,start).first();
 const peerIntraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(intraday_realized_cents),0) AS realized_cents FROM exchange_trades WHERE sell_account=? AND at>=?').bind(k,start).first();
 const intraday={quantity:legacyIntraday.quantity+peerIntraday.quantity,realized_cents:legacyIntraday.realized_cents+peerIntraday.realized_cents};
 const positions=products.map(q=>{const p=a.positions[q.symbol]||{quantity:0,costCents:0};return {...q,...p,marketCents:!p.quantity?0:q.cents===null||!paperSafe(q.cents*p.quantity)?null:q.cents*p.quantity,unrealizedCents:!p.quantity?0:q.cents===null||!paperSafe(q.cents*p.quantity)?null:q.cents*p.quantity-p.costCents}});
 const daytrade=typeof daytradeAccountSummary==="function"?await daytradeAccountSummary(env,k,products,now):null;
 const view={activated:true,orderbook:await orderbookAccountSummary(env,k,quotes,now),legacyMigration:await lmReceipt(env,k),...await paperMarginAssets(env,k,a.revision,quotes,now),open:now>=PAPER_OPEN,daytrade,balanceCents:a.balance_cents,realizedCents:a.realized_cents,revision:a.revision,intraday,positions,products,orders:await paperOrders(env,k)};
 if(view.orderbook.reservedShares.some(p=>p.issuanceQuantity))throw paperIssue('券商掛單分帳待核對，請稍後再試',503);
 if(k===env.BROKER_OWNER)view.brokerSeparated=true;
 if(typeof balanceSheetSnapshot==="function")view.balanceSheet=await balanceSheetSnapshot(env,k,a,quotes,now,snapshot);
 return view;
}
function paperOrderInput(x){
 if(marketRules.toLedger(x?.symbol))x={...x,symbol:marketRules.toLedger(x.symbol)};
 if(!PAPER_SYMBOLS.includes(x?.symbol)||!['buy','sell','close','reverse'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>100000000)throw paperIssue('請輸入有效商品、方向及整數股');
 if(x.side==='reverse'&&!['NAGI','NAGIR'].includes(x.symbol))throw paperIssue('此商品沒有反向轉倉對應商品，請使用一般賣出',409);return {symbol:x.symbol,side:x.side,quantity:x.quantity};
}
function paperEstimate(a,input,q,now){
 const p=a.positions[input.symbol]||{quantity:0,costCents:0,lots:[]},amount=input.quantity*q.cents,day=paperDay(now);
 if(!paperSafe(amount))throw paperIssue('數量超出範圍');
 if(input.side==='buy'){
  if(a.balance_cents<amount)throw paperIssue('可用模擬額度不足',409);
  if(!paperSafe(p.quantity+input.quantity,100000000)||!paperSafe(p.costCents+amount))throw paperIssue('持倉超出範圍');
  const lots=p.lots.map(v=>({...v})),last=lots.at(-1);
  if(last?.day===day&&last.source!=='issuance'){last.quantity+=input.quantity;last.costCents+=amount}else lots.push({day,quantity:input.quantity,costCents:amount});
  return {amountCents:amount,balanceCents:a.balance_cents-amount,position:{quantity:p.quantity+input.quantity,costCents:p.costCents+amount,lots},realizedCents:0,intradayQty:0,intradayRealizedCents:0};
 }
 if(p.quantity<input.quantity)throw paperIssue('持股不足，不能賣超或放空',409);
 if((input.side==='close'||input.side==='reverse')&&p.quantity!==input.quantity)throw paperIssue('全部持倉已更新，請重新報價',409);
 const lots=[];let remaining=input.quantity,cost=0,intradayQty=0,intradayRealizedCents=0;
 for(const lot of p.lots){
  const n=Math.min(remaining,lot.quantity),basis=n===lot.quantity?lot.costCents:Number(BigInt(lot.costCents)*BigInt(n)/BigInt(lot.quantity));
  cost+=basis;remaining-=n;if(lot.day===day&&lot.source!=='issuance'){intradayQty+=n;intradayRealizedCents+=n*q.cents-basis}
  if(n<lot.quantity)lots.push({...lot,quantity:lot.quantity-n,costCents:lot.costCents-basis});
 }
 if(remaining!==0)throw Error('invalid lot sale');
 const realized=amount-cost;
 return {amountCents:amount,balanceCents:a.balance_cents+amount,position:{quantity:p.quantity-input.quantity,costCents:p.costCents-cost,lots},realizedCents:realized,intradayQty,intradayRealizedCents};
}
const paperOpposite=s=>s==='NAGIR'?'NAGI':'NAGIR';
async function paperPlan(env,a,input,q,now,snapshot){
 if(input.side==='buy'||input.side==='reverse')await paperMarginGuard(env,a.account_id,now);
 if(['buy','reverse'].includes(input.side)&&typeof daytradeHasOverdue==='function'&&await daytradeHasOverdue(env,a.account_id,now))throw paperIssue('存在逾期當沖責任，請先回補',409);
 const result=paperEstimate(a,input,q,now),positions={...a.positions,[input.symbol]:result.position};
 let reverse=null;
 if(input.side==='reverse'){
  const rq=await paperQuote(env,paperOpposite(input.symbol),now,snapshot),n=Math.floor(result.amountCents/rq.cents);
  if(!n)throw paperIssue('平倉所得不足以買入一股相反商品，改用一般平倉',409);
  const purchase=paperEstimate({...a,balance_cents:result.balanceCents,positions},{symbol:rq.symbol,side:'buy',quantity:n},rq,now);
  positions[rq.symbol]=purchase.position;result.balanceCents=purchase.balanceCents;reverse={symbol:rq.symbol,quantity:n,priceCents:rq.cents,quoteAt:rq.quoteAt};
 }
 return {result,positions,reverse};
}
function paperMatchOrder(row,input,x){return row.symbol===input.symbol&&row.side===(input.side==='buy'?'buy':'sell')&&row.quantity===input.quantity&&row.price_cents===x.priceCents&&row.quote_at===x.quoteAt&&row.revision===x.revision+1&&((input.side==='reverse'&&row.reverse_symbol===x.reverse?.symbol&&row.reverse_quantity===x.reverse?.quantity&&row.reverse_price_cents===x.reverse?.priceCents&&row.reverse_quote_at===x.reverse?.quoteAt)||(input.side!=='reverse'&&row.reverse_symbol===null))}
const paperConfirmation=(k,x)=>JSON.stringify({k,symbol:x.symbol,side:x.side,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,reverse:x.reverse??null,expiresAt:x.expiresAt});
async function paperRoutes(req,env,path){
 if(!path.startsWith('/api/paper/'))return null;
 try{
  const now=paperTime(),origin=new URL(req.url).origin;
  if(req.method==='POST'&&req.headers.get('origin')!==origin)throw paperIssue('拒絕跨站操作',403);
  const k=await paperAuth(req,env,now);
  if(path==='/api/paper/account'&&req.method==='GET')return paperReply(await paperAccountView(env,k,now));
  if(path==='/api/paper/start'&&req.method==='POST'){
   await env.DB.prepare('INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) VALUES(?,0,?,?,0,?) ON CONFLICT(account_id) DO NOTHING').bind(k,PAPER_INITIAL,'{}',now).run();
   return paperReply(await paperAccountView(env,k,now));
  }
  if(req.method!=='POST'||!['/api/paper/preview','/api/paper/order'].includes(path))throw paperIssue('無此操作',404);
  let x;try{x=await readLimited(req,1800)}catch{throw paperIssue('訂單格式有誤')}
  const input=paperOrderInput(x),a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',409);
  if(path==='/api/paper/preview'){
   if(env.LEGACY_DIRECT_SPOT_TEST_ONLY!=='1')throw paperIssue('正式現股已改為股東限價撮合，請使用正式交易委託頁',409);
   const snapshot={},q=await paperQuote(env,input.symbol,now,snapshot),{result,reverse}=await paperPlan(env,a,input,q,now,snapshot);
   const preview={...input,priceCents:q.cents,quoteAt:q.quoteAt,revision:a.revision,...result,reverse,expiresAt:Math.min(now+30000,paperQuoteExpiry(env,q),reverse?paperQuoteExpiry(env,reverse):Infinity)};
   return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'confirm',paperConfirmation(k,preview)))});
  }
  if(typeof x.orderId!=='string'||!/^[a-f0-9-]{36}$/.test(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.priceCents)||x.priceCents===0||!Number.isSafeInteger(x.quoteAt))throw paperIssue('訂單確認格式有誤');
  let prior=await env.DB.prepare('SELECT * FROM paper_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(prior){if(!paperMatchOrder(prior,input,x))throw paperIssue('訂單識別碼已使用，請重新報價',409);return paperReply({ok:true,replayed:true,order:prior,account:await paperAccountView(env,k,now)})}
  if(env.LEGACY_DIRECT_SPOT_TEST_ONLY!=='1')throw paperIssue('正式現股已改為股東限價撮合，請使用正式交易委託頁',409);
  if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||typeof x.confirmToken!=='string'||x.confirmToken!==paperB64(await paperSign(env,'confirm',paperConfirmation(k,x))))throw paperIssue('確認已過期或不符，請重新報價',409);
  if(a.revision!==x.revision)throw paperIssue('持倉已更新，請重新報價確認',409);
  const snapshot={},q=await paperQuote(env,input.symbol,now,snapshot);if(q.cents!==x.priceCents||q.quoteAt!==x.quoteAt)throw paperIssue('行情已更新，請重新報價確認',409);
  const {result,positions,reverse}=await paperPlan(env,a,input,q,now,snapshot);
  if(JSON.stringify(reverse)!==JSON.stringify(x.reverse??null))throw paperIssue('反向行情已更新，請重新報價確認',409);
  const after=a.revision+1,realized=a.realized_cents+result.realizedCents;
  if(!paperSafe(result.balanceCents)||!paperSafe(after)||!Number.isSafeInteger(realized)||Math.abs(realized)>100000000000000)throw paperIssue('模擬額度超出範圍');
  // In the same atomic D1 batch, insert only if this exact CAS updated the account.
  const updated=await env.DB.batch([
   env.DB.prepare('UPDATE paper_accounts SET revision=?,balance_cents=?,positions_json=?,realized_cents=?,last_order_id=? WHERE account_id=? AND revision=? AND NOT EXISTS (SELECT 1 FROM paper_orders WHERE account_id=? AND order_id=?)').bind(after,result.balanceCents,JSON.stringify(positions),realized,x.orderId,k,a.revision,k,x.orderId),
   env.DB.prepare('INSERT INTO paper_orders(account_id,order_id,symbol,side,quantity,price_cents,quote_at,executed_at,realized_cents,revision,intraday_qty,intraday_realized_cents,reverse_symbol,reverse_quantity,reverse_price_cents,reverse_quote_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id,order_id) DO NOTHING').bind(k,x.orderId,input.symbol,input.side==='buy'?'buy':'sell',input.quantity,q.cents,q.quoteAt,now,result.realizedCents,after,result.intradayQty,result.intradayRealizedCents,reverse?.symbol??null,reverse?.quantity??null,reverse?.priceCents??null,reverse?.quoteAt??null,k,after,x.orderId)
  ]);
  prior=await env.DB.prepare('SELECT * FROM paper_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(!prior||!paperMatchOrder(prior,input,x))throw paperIssue('持倉已更新，請重新報價確認',409);
  return paperReply({ok:true,replayed:updated[0]?.meta?.changes!==1,order:prior,account:await paperAccountView(env,k,paperTime())});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'模擬交易暫不可用，請稍後重新查詢',},e.paperStatus||503)}
}
