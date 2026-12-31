// Standalone practice account: no reward claims, Twitch points, real money or recognition positions.
const PAPER_OPEN=Date.parse('2027-01-01T00:00:00+08:00');
const PAPER_INITIAL=10000000;
const PAPER_SYMBOLS=['NAGI','NAGIR','NAGI2'];
const PAPER_LABELS={NAGI:'皓賢正股',NAGIR:'皓賢反1',NAGI2:'皓賢正2'};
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
async function issuePaperSession(env,uid,now=paperTime()){
 const account=hex(await paperSign(env,'account',uid));
 const claims={v:1,account,iat:now,exp:now+15*60000,nonce:paperB64(crypto.getRandomValues(new Uint8Array(16)))};
 const payload=paperB64(encoder.encode(JSON.stringify(claims)));
 const sig=paperB64(await paperSign(env,'session',payload));
 return {token:payload+'.'+sig,expiresAt:claims.exp};
}
async function paperAuth(req,env,now){
 const h=req.headers.get('authorization')||'',m=/^Bearer ([A-Za-z0-9_-]{20,512})\.([A-Za-z0-9_-]{43})$/.exec(h);
 if(!m)throw paperIssue('請使用 Twitch 重新登入',401);
 const sig=await paperSign(env,'session',m[1]),received=unb64(m[2]);let different=sig.length^received.length;
 for(let i=0;i<sig.length;i++)different|=sig[i]^(received[i]??0);
 if(different)throw paperIssue('登入驗證失敗',401);
 let q;try{q=JSON.parse(decoder.decode(unb64(m[1])))}catch{throw paperIssue('登入驗證失敗',401)}
 if(q?.v!==1||!paperValidAccount(q.account)||!Number.isSafeInteger(q.iat)||!Number.isSafeInteger(q.exp)||q.exp-q.iat!==15*60000||q.iat>now||q.exp<=now)throw paperIssue('登入已過期，請重新登入',401);
 return q.account;
}
const paperCents=p=>{
 const n=Number.isFinite(p)&&p>0?Math.round(p*100):null;
 return Number.isSafeInteger(n)&&n>0&&n<=100000000?n:null;
};
const paperValidTime=(t,now,age)=>Number.isSafeInteger(t)&&t>=PAPER_OPEN&&t<=now&&now-t<=age;
async function paperQuote(env,symbol,now){
 if(!PAPER_SYMBOLS.includes(symbol))throw paperIssue('商品不在模擬清單');
 if(now<PAPER_OPEN)throw paperIssue('台北時間 1 月 1 日正式開市後才開放模擬交易',409);
 try{
  if(symbol==='NAGI2'){
   const r=await fetch('https://hs-global-indices.chi860528.workers.dev/api/summary',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();
   const s=await r.json(),l=s?.linked;
   if(s?.collector!=='recent'||!l||!['NAGIL','NAGI2'].includes(l.symbol)||l.phase!=='listed'||l.status!=='active'||l.listing?.seriesId!=='NAGI2-IPO-2027'||l.listing.initialPrice!==54.08||l.listing.shareExposure!==2||l.listing.indexExposure!==0||!Number.isSafeInteger(l.listing.season)||l.listing.season<159||l.listing.at>s.asOf||l.stockExposure!==2||l.indexExposure!==0||!paperValidTime(l.listing.at,now,Number.MAX_SAFE_INTEGER)||!paperValidTime(s.asOf,now,8*60000)||!paperValidTime(l.at,now,8*60000)||l.at>s.asOf)throw Error();
   const cents=paperCents(l.price);if(cents===null)throw Error();
   return {symbol,cents,quoteAt:l.at};
  }
  const row=await env.DB.prepare('SELECT synced_at,payload FROM market_feed WHERE id=1').first(),f=JSON.parse(row?.payload||'null'),v=f?.[symbol==='NAGI'?'long':'inverse'];
  if(!paperValidTime(row?.synced_at,now,90000)||f?.fresh!==true||!Number.isSafeInteger(f.season)||f.season<159||!paperValidTime(f.observedAt,now,120000)||!paperValidTime(f.quoteAt,now,120000)||f.observedAt>f.quoteAt||f.quoteAt>row.synced_at||f.settlement?.openedAt===null)throw Error();
  if(symbol==='NAGIR'&&typeof f.inverseSeriesId!=='string')throw Error();
  const cents=paperCents(v?.price);if(cents===null)throw Error();
  return {symbol,cents,quoteAt:f.quoteAt};
 }catch(e){if(e.paperStatus)throw e;throw paperIssue('目前沒有正式上市的有效新行情，請稍後重新報價',409)}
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
async function paperAccount(env,k){const row=await env.DB.prepare('SELECT * FROM paper_accounts WHERE account_id=?').bind(k).first();if(!row)return null;if(!paperSafe(row.balance_cents)||!paperSafe(row.revision)||!Number.isSafeInteger(row.realized_cents))throw Error('invalid account');return {...row,positions:paperPositionMap(row.positions_json)}}
async function paperOrders(env,k){const r=await env.DB.prepare('SELECT order_id,symbol,side,quantity,price_cents,quote_at,executed_at,realized_cents,revision,intraday_qty,intraday_realized_cents,reverse_symbol,reverse_quantity,reverse_price_cents,reverse_quote_at FROM paper_orders WHERE account_id=? ORDER BY revision DESC LIMIT 50').bind(k).all();return r.results||[]}
async function paperAccountView(env,k,now){
 const a=await paperAccount(env,k);const quotes=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const products=quotes.map(q=>({...q,ticker:q.symbol==='NAGI2'?'NAGIL':q.symbol,label:PAPER_LABELS[q.symbol]}));
 if(!a)return {activated:false,initialCents:PAPER_INITIAL,open:now>=PAPER_OPEN,products};
 const day=paperDay(now),start=Date.parse(day+'T00:00:00+08:00');
 const intraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(intraday_realized_cents),0) AS realized_cents FROM paper_orders WHERE account_id=? AND executed_at>=?').bind(k,start).first();
 const positions=products.map(q=>{const p=a.positions[q.symbol]||{quantity:0,costCents:0};return {...q,...p,marketCents:!p.quantity?0:q.cents===null||!paperSafe(q.cents*p.quantity)?null:q.cents*p.quantity,unrealizedCents:!p.quantity?0:q.cents===null||!paperSafe(q.cents*p.quantity)?null:q.cents*p.quantity-p.costCents}});
 const daytrade=typeof daytradeAccountSummary==="function"?await daytradeAccountSummary(env,k,products,now):null;
 return {activated:true,...await paperMarginAssets(env,k,a.revision,quotes,now),open:now>=PAPER_OPEN,daytrade,balanceCents:a.balance_cents,realizedCents:a.realized_cents,revision:a.revision,intraday,positions,products,orders:await paperOrders(env,k)};
}
function paperOrderInput(x){
 if(x?.symbol==='NAGIL')x={...x,symbol:'NAGI2'};
 if(!PAPER_SYMBOLS.includes(x?.symbol)||!['buy','sell','close','reverse'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>100000000)throw paperIssue('請輸入有效商品、方向及整數股');
 return {symbol:x.symbol,side:x.side,quantity:x.quantity};
}
function paperEstimate(a,input,q,now){
 const p=a.positions[input.symbol]||{quantity:0,costCents:0,lots:[]},amount=input.quantity*q.cents,day=paperDay(now);
 if(!paperSafe(amount))throw paperIssue('數量超出範圍');
 if(input.side==='buy'){
  if(a.balance_cents<amount)throw paperIssue('可用模擬額度不足',409);
  if(!paperSafe(p.quantity+input.quantity,100000000)||!paperSafe(p.costCents+amount))throw paperIssue('持倉超出範圍');
  const lots=p.lots.map(v=>({...v})),last=lots.at(-1);
  if(last?.day===day){last.quantity+=input.quantity;last.costCents+=amount}else lots.push({day,quantity:input.quantity,costCents:amount});
  return {amountCents:amount,balanceCents:a.balance_cents-amount,position:{quantity:p.quantity+input.quantity,costCents:p.costCents+amount,lots},realizedCents:0,intradayQty:0,intradayRealizedCents:0};
 }
 if(p.quantity<input.quantity)throw paperIssue('持股不足，不能賣超或放空',409);
 if((input.side==='close'||input.side==='reverse')&&p.quantity!==input.quantity)throw paperIssue('全部持倉已更新，請重新報價',409);
 const lots=[];let remaining=input.quantity,cost=0,intradayQty=0,intradayRealizedCents=0;
 for(const lot of p.lots){
  const n=Math.min(remaining,lot.quantity),basis=n===lot.quantity?lot.costCents:Number(BigInt(lot.costCents)*BigInt(n)/BigInt(lot.quantity));
  cost+=basis;remaining-=n;if(lot.day===day){intradayQty+=n;intradayRealizedCents+=n*q.cents-basis}
  if(n<lot.quantity)lots.push({...lot,quantity:lot.quantity-n,costCents:lot.costCents-basis});
 }
 if(remaining!==0)throw Error('invalid lot sale');
 const realized=amount-cost;
 return {amountCents:amount,balanceCents:a.balance_cents+amount,position:{quantity:p.quantity-input.quantity,costCents:p.costCents-cost,lots},realizedCents:realized,intradayQty,intradayRealizedCents};
}
const paperOpposite=s=>s==='NAGIR'?'NAGI':'NAGIR';
async function paperPlan(env,a,input,q,now){
 if(input.side==='buy'||input.side==='reverse')await paperMarginGuard(env,a.account_id,now);
 if(['buy','reverse'].includes(input.side)&&typeof daytradeHasOverdue==='function'&&await daytradeHasOverdue(env,a.account_id,now))throw paperIssue('存在逾期當沖責任，請先回補',409);
 const result=paperEstimate(a,input,q,now),positions={...a.positions,[input.symbol]:result.position};
 let reverse=null;
 if(input.side==='reverse'){
  const rq=await paperQuote(env,paperOpposite(input.symbol),now),n=Math.floor(result.amountCents/rq.cents);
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
   const q=await paperQuote(env,input.symbol,now),{result,reverse}=await paperPlan(env,a,input,q,now);
   const preview={...input,priceCents:q.cents,quoteAt:q.quoteAt,revision:a.revision,...result,reverse,expiresAt:Math.min(now+30000,q.quoteAt+(input.symbol==='NAGI2'?480000:120000),reverse?reverse.quoteAt+120000:Infinity)};
   return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'confirm',paperConfirmation(k,preview)))});
  }
  if(typeof x.orderId!=='string'||!/^[a-f0-9-]{36}$/.test(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.priceCents)||x.priceCents===0||!Number.isSafeInteger(x.quoteAt))throw paperIssue('訂單確認格式有誤');
  let prior=await env.DB.prepare('SELECT * FROM paper_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(prior){if(!paperMatchOrder(prior,input,x))throw paperIssue('訂單識別碼已使用，請重新報價',409);return paperReply({ok:true,replayed:true,order:prior,account:await paperAccountView(env,k,now)})}
  if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||typeof x.confirmToken!=='string'||x.confirmToken!==paperB64(await paperSign(env,'confirm',paperConfirmation(k,x))))throw paperIssue('確認已過期或不符，請重新報價',409);
  if(a.revision!==x.revision)throw paperIssue('持倉已更新，請重新報價確認',409);
  const q=await paperQuote(env,input.symbol,now);if(q.cents!==x.priceCents||q.quoteAt!==x.quoteAt)throw paperIssue('行情已更新，請重新報價確認',409);
  const {result,positions,reverse}=await paperPlan(env,a,input,q,now);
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
