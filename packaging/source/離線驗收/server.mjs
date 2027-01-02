import {createServer} from 'node:http';
import {createHash,createHmac,randomBytes,createCipheriv} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker,{runMarketMaker} from './worker/index.mjs';
import assert from 'node:assert/strict';
const realNow=Date.now,base=Date.parse('2027-01-01T00:05:00+08:00'),started=realNow();
let clockOffset=0,db,key,hash,env,quoteAt,mark={NAGI:100,NAGIR:100,NAGI2:54.08,JS5:100,SHAXY:100,TW10:100},fresh=true,fullDemo=false,trialDemo=false;
const origin='http://127.0.0.1:8790',uid='900000001',client='D'.repeat(30),open=base-300000;
Date.now=()=>base+realNow()-started+clockOffset;
function demoSeason(t){
 const d=new Date(t+8*3600000);
 return 159+12*(d.getUTCFullYear()-2027)+d.getUTCMonth();
}
globalThis.fetch=async(url)=>{
 const u=String(url);
 // The unlisted fixture gives the actual matching engine the same evidence as
 // a valid current-season board. No ladder prices are fabricated.
 if(trialDemo){
  const season=demoSeason(quoteAt),asOf=quoteAt;
  if(u.endsWith('/api/summary'))return Response.json({storage:'connected',collector:'recent',asOf,
   linked:{symbol:'NAGIL',phase:'pre-ipo',listing:null,ipoPrice:54.08,quoteSeason:null,status:'stale'},
   members:[{id:'H037',lookup:'Nagitololz',status:'pending-season',ranks:{}}],
   regionObservations:{AP:{season,status:'observed',rows:30,at:asOf}}});
  if(u.endsWith('/api/products')){
   const pending=(symbol,more)=>({symbol,asOf,phase:'pre-ipo',status:'pending',listing:null,price:null,at:null,regions:{},...more});
   return Response.json({asOf,products:{JS5:pending('JS5',{lookup:'js5'}),SHAXY:pending('SHAXY',{lookup:'Shaxy'}),
    TW10:pending('TW10',{size:10,candidateSeason:season,selectionWaiting:true,coverage:0,candidateCount:3})}});
  }
 }
 if(u.endsWith('/api/summary'))return Response.json({collector:'recent',asOf:quoteAt,linked:{quoteSeason:demoSeason(quoteAt),symbol:'NAGIL',phase:'listed',status:'active',listing:{seriesId:'NAGI2-IPO-2027',initialPrice:54.08,shareExposure:2,indexExposure:0,season:159,at:open+1000},stockExposure:2,indexExposure:0,at:quoteAt,price:mark.NAGI2}});
 if(u.endsWith('/api/products'))return Response.json({asOf:quoteAt,products:Object.fromEntries(['JS5','SHAXY','TW10'].map(symbol=>[symbol,fullDemo?{symbol,quoteSeason:demoSeason(quoteAt),phase:'listed',status:'active',price:mark[symbol],at:quoteAt,listing:{seriesId:symbol+':DEMO',initialPrice:100,season:159,at:open}}:{symbol,phase:'pre-ipo',status:'pending',price:null}]))});
 if(u.endsWith('/oauth2/token'))return Response.json({access_token:'DEMO-ONLY-NOT-TWITCH-TOKEN'});
 if(u.endsWith('/oauth2/validate'))return Response.json({client_id:client,user_id:uid,login:'demo_viewer',expires_in:3600});
 throw Error('Offline demo: external network denied');
};
function stmt(sql,args=[]){return {bind(...a){return stmt(sql,a)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}
let batchTail=Promise.resolve();
function batch(xs){const run=async()=>{db.exec('BEGIN');try{const rs=[];for(const x of xs)rs.push(await x.run());db.exec('COMMIT');return rs}catch(e){db.exec('ROLLBACK');throw e}};const p=batchTail.then(run);batchTail=p.catch(()=>{});return p}
const hmac=(label,value)=>createHmac('sha256',hash).update(label+value).digest();
function getFixture(){const n=Date.now(),p=(units,price)=>({units,valuedUnits:units,cost:units*price,marketValue:units*price,unrealized:0,pct:0});return {fresh:true,observedAt:n,leveragedFresh:true,leveragedObservedAt:n,total:p(30,100),combined:p(30,100),long:p(20,100),inverse:p(10,100),leveraged:p(0,54.08),positions:[{instrument:'long',season:159,shares:20,avg:100,cost:2000,current:mark.NAGI,marketValue:20*mark.NAGI,change:20*(mark.NAGI-100),pct:mark.NAGI-100},{instrument:'inverse',season:159,shares:10,avg:100,cost:1000,current:mark.NAGIR,marketValue:10*mark.NAGIR,change:10*(mark.NAGIR-100),pct:mark.NAGIR-100}],transactions:[],transactionCount:0}}
function sync(){
 const n=Date.now();
 // Stable 30-second demo quote interval allows confirm preview before a new mark.
 quoteAt=Math.floor(n/30000)*30000;
 // Expire the remote-style quote fixtures too, including linked and ETF marks.
 if(env.AUTO_MAKER&&!fresh)quoteAt-=15*60000;
 const q={fresh,season:demoSeason(quoteAt),observedAt:quoteAt,quoteAt,inverseSeriesId:'inverse-2027',settlement:{openedAt:open+1000},long:{price:mark.NAGI},inverse:{price:mark.NAGIR}};
 if(trialDemo)db.exec('DELETE FROM market_feed');
 else db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(quoteAt,n,JSON.stringify(q));
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',hmac('twitch-encryption:',uid),iv),encrypted=Buffer.concat([c.update(JSON.stringify(getFixture()),'utf8'),c.final(),c.getAuthTag()]);
 const feed={version:1,clientId:client,records:[{twitchHash:hmac('twitch-lookup:',uid).toString('hex'),twitchIv:iv.toString('base64url'),twitchData:encrypted.toString('base64url')}]};
 db.prepare('INSERT OR REPLACE INTO holder_feed VALUES(1,?,?)').run(n,JSON.stringify(feed));
}
function reset(){
 db?.close();db=new DatabaseSync(':memory:');
 const migrations=new URL('./drizzle/',import.meta.url);
 for(const f of readdirSync(migrations).filter(n=>/^\d{4}_[a-z0-9_]+\.sql$/.test(n)).sort())
  db.exec(readFileSync(new URL(f,migrations),'utf8'));
 db.exec(`CREATE TABLE IF NOT EXISTS exchange_short_margin_events(
  trade_id TEXT NOT NULL,intent TEXT NOT NULL CHECK(intent IN ('short','cover')),
  account_id TEXT NOT NULL,symbol TEXT NOT NULL,delta_cents INTEGER NOT NULL,
  created_at INTEGER NOT NULL,PRIMARY KEY(trade_id,intent),
  CHECK((intent='short' AND delta_cents>0) OR (intent='cover' AND delta_cents<0)));
  CREATE INDEX IF NOT EXISTS exchange_short_margin_owner ON exchange_short_margin_events(account_id,symbol)`);
 key=randomBytes(32).toString('base64url');hash=createHash('sha256').update(key).digest('hex');env={LEGACY_DIRECT_SPOT_TEST_ONLY:'1',PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,batch}};clockOffset=0;mark={NAGI:100,NAGIR:100,NAGI2:54.08,JS5:100,SHAXY:100,TW10:100};fresh=true;fullDemo=false;trialDemo=false;sync();
}
reset();
const call=(path,method='GET',data,auth)=>worker.fetch(new Request(origin+path,{method,headers:{'content-type':'application/json',origin,...(auth?{authorization:'Bearer '+auth}:{})},...(method==='POST'?{body:JSON.stringify(data??{})}:{})}),env);
const login=()=>call('/api/holder-login','POST',{code:'synthetic-code',verifier:'d'.repeat(43)});
const brokerPaths={'/demo/broker/credits':'/api/paper/credits/broker','/demo/broker/grant':'/api/paper/credits/broker/grant','/demo/broker/margin':'/api/paper/margin/policy','/demo/broker/approval':'/api/paper/margin/approval/broker','/demo/broker/daytrade':'/api/paper/daytrade/broker','/demo/broker/daytrade-policy':'/api/paper/daytrade/broker/policy'};
const json=(x,status=200)=>Response.json(x,{status,headers:{'cache-control':'no-store'}});
const viewerAccount=()=>hmac('paper-v1:account:',uid).toString('hex');
const coreSymbols=['NAGI','NAGIR','NAGI2'],allSymbols=[...coreSymbols,'JS5','SHAXY','TW10'];
// Only the in-process fixture can authorize capital operations. The HTTP
// adapter never exposes the broker credential or the private issuer endpoint.
const operator='a'.repeat(64),buyer='b'.repeat(64);
async function demoIssuer(){
 const response=await call('/api/exchange/issuer','GET',undefined,key);
 const data=await response.json();
 if(!response.ok||!data.brokerSeparated||!data.issuer||data.issuer.accountId===operator)
  throw Error('尚未確認沙盒券商與個人分帳');
 return data;
}
async function refreshMaker(){
 if(!env.AUTO_MAKER)return;
 const result=await runMarketMaker(env);
 if(result.conflict)throw Error('造市帳本已更新，請重新查詢撮合簿。');
}
async function seedLiquidity(symbols){
 const n=Date.now();
 const newA=k=>db.prepare("INSERT OR IGNORE INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) VALUES(?,0,10000000,'{}',0,?)").run(k,n);
 newA(operator);newA(buyer);
 db.prepare('INSERT OR REPLACE INTO paper_identity VALUES(?,?,?)').run(operator,'linheng0310',n);
 const raw=Buffer.from(JSON.stringify({v:1,account:buyer,iat:n,exp:n+900000,nonce:'synthetic'})).toString('base64url');
 const buyerSession=raw+'.'+createHmac('sha256',hash).update('paper-v1:session:'+raw).digest('base64url');
 const inventoryOrder=async(action,symbol,quantity,priceCents)=>{
  const {issuer}=await demoIssuer();
  return call('/api/exchange/capital','POST',{action,symbol,quantity,priceCents,
   issueId:crypto.randomUUID(),revision:issuer.revision,confirmed:true},key);
 };
 const {issuer}=await demoIssuer();
 for(const symbol of symbols){
  if(db.prepare("SELECT count(*) n FROM exchange_orders WHERE account_id IN(?,?) AND symbol=?").get(issuer.accountId,buyer,symbol).n!==0)continue;
  if(!db.prepare('SELECT 1 FROM exchange_issuance WHERE symbol=?').get(symbol)){
   const receipt=await inventoryOrder('ipo',symbol,env.AUTO_MAKER?100000:150,symbol==='NAGI2'?5408:10000);
   if(!receipt.ok)return receipt;
  }
  if(env.AUTO_MAKER)continue;
  // Keep every broker ask inside the 5% band even for the leveraged product.
  const p=Math.round(mark[symbol]*100),step=Math.min(symbol==='NAGI2'?50:100,Math.floor(p/60));
  for(const [quantity,price] of [[40,p+step],[60,p+2*step],[50,p+3*step]]){
   const result=await inventoryOrder('sell',symbol,quantity,price);
   if(!result.ok)return result;
  }
  for(const [quantity,priceCents] of [[30,p-step],[50,p-2*step]]){
   const result=await call('/api/exchange/order','POST',{symbol,side:'buy',quantity,priceCents,...(trialDemo?{trialSeason:demoSeason(n)}:{}),orderId:crypto.randomUUID()},buyerSession);
   if(!result.ok)return result;
  }
 }
 if(env.AUTO_MAKER){
  // Only a new scenario can bootstrap. The broker starts with no cash.
  // A second investor buys from actual maker asks, never from viewer funds.
  await refreshMaker();
  for(const symbol of symbols){
   const order=await call('/api/exchange/order','POST',{symbol,side:'buy',quantity:100,
    priceCents:Math.round(mark[symbol]*100),orderId:crypto.randomUUID()},buyerSession);
   if(!order.ok)return order;
   if((await order.json()).order.filled!==100)throw Error('測試股東未能取得造市現股。');
  }
  await refreshMaker();
  return json({ok:true,notice:'已建立六檔自動造市。測試股東擁有 50 萬符文石，造市資金來自另一位虛構股東的現股買進。'});
 }
 return json({ok:true,notice:'已透過沙盒券商掛賣並建立測試買單。券商庫存與個人帳戶分開記帳。'});
}
async function prepareFullDemo(trial=false,maker=false){
 reset();fullDemo=true;trialDemo=trial;
 if(maker){
  Object.assign(env,{AUTO_MAKER:true,BROKER_OWNER:operator,BOOK_MARGIN:'active'});
  mark.NAGI2=51.61;
 }
 sync();
 const must=async r=>{const x=await r.json();if(!r.ok)throw Error(x.error||'完整驗收初始化失敗');return x};
 const t=(await must(await login())).paperSession.token;await must(await call('/api/paper/start','POST',{},t));
 if(maker){
  let account=(await must(await call('/api/paper/credits/broker','GET',undefined,key))).accounts.find(a=>a.account_id===viewerAccount());
  for(let i=0;i<4;i++){
   const grant=await must(await call('/api/paper/credits/broker/grant','POST',{account:account.account_id,
    revision:account.revision,grantId:crypto.randomUUID(),amountPoints:100000,reason:'離線大額委託測試'},key));
   account=grant.account;
  }
  return json(await must(await seedLiquidity(allSymbols)));
 }
 if(trial){
  await must(await seedLiquidity(allSymbols));
  return json({ok:true,notice:'已建立六檔試撮。測試股東零持股，未申請授信。試撮僅限現股買賣、回補與撤單，套用有效測試行情後才開放開空。'});
 }
 for(const symbol of coreSymbols){
  await must(await call('/api/paper/margin/policy','POST',{symbol,revision:0,financing:true,margin_short:true,borrow:true},key));
  await must(await call('/api/paper/daytrade/broker/policy','POST',{symbol,revision:0,enabled:true},key));
 }
 await must(await call('/api/paper/margin/approval','POST',{revision:0,confirmed:true},t));
 await must(await call('/api/paper/margin/approval/broker','POST',{account:viewerAccount(),revision:1,status:'approved',financing_cents:10000000,short_cents:10000000,borrow_cents:10000000,reason:'完整功能離線驗收'},key));
 await must(await seedLiquidity(allSymbols));
 // Actual worker matching populates a small sellable holding on every product.
 for(const symbol of allSymbols)await must(await call('/api/exchange/order','POST',{symbol,side:'buy',quantity:5,priceCents:Math.round(mark[symbol]*100)+100,orderId:crypto.randomUUID()},t));
 return json({ok:true,notice:'六檔撮合行情、三檔信用與當沖、測試授信及庫存已備妥。資料僅存在記憶體。'});
}
async function processRequest(path,method,body,auth,source,query=''){
 if(method==='POST'&&source!==origin) return json({error:'本地同源操作才允許'},403);
 if(path==='/demo/reset'&&method==='POST'){reset();return json({ok:true})}
 if(path==='/demo/login'&&method==='POST')return login();
 if(path==='/demo/mark'&&method==='POST'){
  const x=body;
  if(trialDemo&&x.stale===true)return json({error:'試撮尚無天梯價格。請先套用有效測試行情，再模擬行情暫停。'},409);
  if(x.advance===true)clockOffset+=86400000;
  else if(x.stale===true)fresh=false;
  else {
   for(const s of allSymbols)if(Number.isFinite(x[s])&&x[s]>0&&x[s]<=10000)mark[s]=x[s];
   fresh=true;trialDemo=false;
  }
  sync();await refreshMaker();
  return json({mark,fresh,now:Date.now()});
 }
 if(path==='/demo/maker'&&method==='POST')return prepareFullDemo(false,true);
 if(path==='/demo/trial'&&method==='POST')return prepareFullDemo(true);
 if(path==='/demo/full'&&method==='POST')return prepareFullDemo();
 if(path==='/demo/liquidity'&&method==='POST'){
  if(env.AUTO_MAKER){await refreshMaker();return json({ok:true,notice:'已按目前行情核對造市五檔。'})}
  return seedLiquidity(fullDemo?allSymbols:['NAGI']);
 }
 if(path==='/demo/mark'&&method==='GET')return json({mark,fresh,now:Date.now(),fullDemo,trialDemo,makerDemo:!!env.AUTO_MAKER,viewerAccount:viewerAccount()});
 if(brokerPaths[path])return call(brokerPaths[path],method,body,key);
 if(path==='/'&&method==='GET')return new Response(readFileSync(new URL('./broker.html',import.meta.url),'utf8'),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 if(path==='/book'&&method==='GET'){
  const source=await (await call('/book'+query)).text();
  const page=source.replace('<script>','<script>const start=Date.now(),clockBase='+Date.now()+',original=Date.now;Date.now=()=>clockBase+original()-start;</script><script>').replaceAll('https://hs-global-indices.chi860528.workers.dev/stock/','/demo/disabled?symbol=')
   .replaceAll('https://hs-global-indices.chi860528.workers.dev/','/')
   .replace('<body>','<body><aside style="padding:12px;background:#824e05;color:white">本機試驗撮合簿　<a href="/" style="color:white">返回驗收控制台</a></aside>');
  return new Response(page,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 }
 if(path==='/holders'&&method==='GET'){
  const resp=await call('/holders');let html=(await resp.text())
   .replace('西陵珩 · 正式帳戶','本機沙盒 · 虛構測試帳戶')
   .replace('正式交易所帳戶 · VIRTUAL EXCHANGE','離線驗收 · VIRTUAL EXCHANGE')
   .replace(/使用 Twitch 登入正式交易所帳戶。[^<]*/,'這是本機驗收環境，只會登入虛構測試股東。')
   .replace('href="https://hs-global-indices.chi860528.workers.dev/" title="返回交易所大廳"','href="/" title="返回驗收控制台"');
  // Preserve actual viewer DOM, JS and API calls. Disable all externally navigable links/OAuth UI.
  html=html.replace(/https?:\/\/[^"'\s<>)]+/g,'/demo/disabled');
  html=html.replace('<body>','<body><aside style="background:#824e05;color:white;padding:12px;border-radius:8px;margin-bottom:18px;font-weight:bold">本機驗收沙盒 · 全部使用虛構測試帳戶及報價 · 不會連線正式服務。 <a href="/" style="color:white">券商測試控制台</a></aside>');
  const injected='<script>const demoStart=Date.now();const demoClock='+Date.now()+';const originalClock=Date.now;Date.now=()=>demoClock+originalClock()-demoStart;</script>';
  html=html.replace('<script>',injected+'<script>');
  html=html.replace('</body>', '<script>async function demoLogin(){clear();status("使用虛構測試帳戶登入…");try{const q=new URLSearchParams(location.search);const r=await post("/demo/login",{});await openPaperSession(r.paperSession,false);enterAccountView({view:q.get("view"),symbol:q.get("symbol"),side:q.get("side")});}catch(e){status(e.message)}} $("login").onclick=demoLogin;$("login").textContent="登入虛構測試股東";setTimeout(()=>{$("login").disabled=false;demoLogin()},100);</script></body>');
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 }
 if(path==='/practice'&&method==='GET')return call('/practice');
 if(path==='/api/exchange/capital'&&method==='GET')return call(path);
 if(/^\/api\/exchange\/(book|orders|order|cancel)$/.test(path)){
  const response=await call(path+(path.endsWith('/book')?(query||'?symbol=NAGI'):''),method,body,auth);
  // An accepted order stays accepted even if a subsequent quote refresh fails.
  if(response.ok&&method==='POST'&&env.AUTO_MAKER)try{
   await refreshMaker();
   if(path==='/api/exchange/order'){
    // A second fill may have matched the residual during replenishment.
    // Read the caller's order without resubmitting the original request.
    const ack=await response.clone().json();
    if(ack.order?.remaining){
     const history=await call('/api/exchange/orders','GET',undefined,auth);
     const latest=history.ok&&(await history.json()).orders.find(o=>o.orderId===ack.order.orderId);
     if(latest)return json({...ack,order:latest});
    }
   }
  }catch(e){console.error('離線造市核對失敗',e.message)}
  return response;
 }
 if(path==='/demo/disabled')return new Response('正式連結已阻擋（本機驗收）',{status:403});
 // Viewer routes only, publisher and recognition broker endpoints are deliberately unavailable.
 if(path==='/api/holder-session'&&method==='POST')return json({paperSession:null});
 if(path==='/api/holder-config'&&method==='GET')return json({clientId:client,syncedAt:Date.now(),redirectUri:origin+'/holders'});
 if(/^\/api\/paper\/(?:account|start|preview|order|credits\/history|margin\/(?:account|preview|order|risk-check|approval)|daytrade\/(?:account|preview|order))$/.test(path)||/^\/api\/recognition\/(account|request|cancel)$/.test(path))return call(path,method,body,auth);
 return json({error:'本機沙盒不允許此路徑'},404);
}
const execute=async(path,method='GET',data,auth)=>{sync();const r=await processRequest(path,method,data,auth,method==='POST'?origin:undefined);return {status:r.status,data:await r.json()}};
if(process.argv.includes('--self-test')){
 const ok=async(...a)=>{const r=await execute(...a);assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
 const token=(await ok('/demo/login','POST',{})).paperSession.token;
 const start=await ok('/api/paper/start','POST',{},token);assert.equal(start.balanceCents,10000000);
 assert.equal((await execute('/api/paper/daytrade/preview','POST',{symbol:'NAGI',side:'sell_first',quantity:1},token)).status,409);
 await ok('/demo/broker/daytrade-policy','POST',{symbol:'NAGI',enabled:true,revision:0});
 assert.equal((await execute('/api/paper/daytrade/preview','POST',{symbol:'NAGI',side:'sell_first',quantity:1},token)).status,409);
 await ok('/demo/broker/margin','POST',{symbol:'NAGI',revision:0,financing:true,margin_short:true,borrow:true});
 const account=(await ok('/demo/broker/credits')).accounts[0];
 assert.equal((await execute('/api/paper/margin/preview','POST',{symbol:'NAGI',action:'finance_buy',quantity:1},token)).status,409);
 await ok('/api/paper/margin/approval','POST',{revision:0,confirmed:true},token);
 assert.equal((await ok('/demo/broker/approval')).items.length,1);
 await ok('/demo/broker/approval','POST',{account:account.account_id,revision:1,status:'approved',financing_cents:10000000,short_cents:10000000,borrow_cents:10000000,reason:'沙盒驗收'});
 const grant=await ok('/demo/broker/grant','POST',{account:account.account_id,revision:account.revision,grantId:crypto.randomUUID(),amountPoints:500,reason:'本機驗收'});assert.equal(grant.account.balance_cents,10050000);
 const p=await ok('/api/paper/daytrade/preview','POST',{symbol:'NAGI',side:'sell_first',quantity:2},token);
 const d=await ok('/api/paper/daytrade/order','POST',{...p,orderId:crypto.randomUUID()},token);assert.equal(d.account.positions[0].quantity,2);
 const m=await ok('/api/paper/margin/preview','POST',{symbol:'NAGI',action:'finance_buy',quantity:2},token);
 const mo=await ok('/api/paper/margin/order','POST',{...m,orderId:crypto.randomUUID()},token);assert.equal(mo.ok,true);
 assert.equal((await execute('/api/publish','POST',{})).status,404);
 await ok('/demo/reset','POST',{});assert.equal((await execute('/api/paper/account','GET',undefined,token)).status,401);
 const t=(await ok('/demo/login','POST',{})).paperSession.token;await ok('/api/paper/start','POST',{},t);await ok('/demo/liquidity','POST',{});const b=await ok('/api/exchange/order','POST',{symbol:'NAGI',side:'buy',quantity:10,priceCents:10100,orderId:crypto.randomUUID()},t);assert.equal(b.order.status,'filled');assert.equal((await ok('/api/paper/account','GET',undefined,t)).balanceCents,9899000);const own=await ok('/api/exchange/orders','GET',undefined,t);assert.equal(own.fills.length,1);
 // Formal release regression: separate empty database; 40 shares match, 10 remain, cancellation, then 15 shares sell.
 await ok('/demo/reset','POST',{});const replayToken=(await ok('/demo/login','POST',{})).paperSession.token;
 await ok('/api/paper/start','POST',{},replayToken);await ok('/demo/liquidity','POST',{});
 const replayOrder=(side,quantity,priceCents)=>ok('/api/exchange/order','POST',{symbol:'NAGI',side,quantity,priceCents,orderId:crypto.randomUUID()},replayToken);
 const partial=await replayOrder('buy',50,10100);assert.equal(partial.order.filled,40);assert.equal(partial.order.remaining,10);assert.equal(partial.order.reservedCashCents,101000);
 const canceled=await ok('/api/exchange/cancel','POST',{orderId:partial.order.orderId},replayToken);assert.equal(canceled.order.reservedCashCents,0);
 assert.equal((await ok('/api/paper/account','GET',undefined,replayToken)).balanceCents,9596000);
 const sold=await replayOrder('sell',15,9900);assert.equal(sold.order.filled,15);
 const ledger=await ok('/api/paper/account','GET',undefined,replayToken);assert.equal(ledger.balanceCents,9744500);assert.equal(ledger.realizedCents,-3000);assert.equal(ledger.positions.find(p=>p.symbol==='NAGI').quantity,25);assert.equal(ledger.balanceSheet.netEquityCents,9994500);assert.equal(ledger.balanceSheet.unrealizedCents,-2500);
 await ok('/demo/mark','POST',{stale:true});assert.equal((await execute('/api/exchange/order','POST',{symbol:'NAGI',side:'buy',quantity:1,priceCents:10000,orderId:crypto.randomUUID()},replayToken)).status,409);
 const staleAccount=await ok('/api/paper/account','GET',undefined,replayToken);assert.equal(staleAccount.balanceSheet.netEquityCents,null);assert.equal(staleAccount.balanceSheet.knownAssetsCents,9744500);
 await ok('/demo/reset','POST',{});assert.equal((await execute('/api/paper/account','GET',undefined,replayToken)).status,401);
 console.log('PASS offline actual worker: fake OAuth, paper activation, default off, enable policy, credit, sell-first, margin, blocked publish, reset invalidates session');
 console.log('PASS release replay: 50-share buy, 40 filled, cancel 10, sell 15, realized -30, unrealized -25, cash 97,445, equity 99,945, stale net equity unknown, reset invalidates session');await prepareFullDemo();
 const ft=(await ok('/demo/login','POST',{})).paperSession.token,fa=await ok('/api/paper/account','GET',undefined,ft);
 assert.equal(fa.products.length,6);assert(fa.products.every(p=>p.cents>0));assert(fa.positions.every(p=>p.quantity===5));
 const fp=await ok('/demo/broker/margin');assert(Object.values(fp.policy).every(p=>p.financing&&p.margin_short&&p.borrow));
 const fd=await ok('/demo/broker/daytrade');assert(fd.policies.every(p=>p.enabled));
 const fq=await ok('/demo/broker/approval');assert.equal(fq.items[0].status,'approved');assert.equal(fq.items[0].accountRef,viewerAccount());
 for(const symbol of allSymbols){const b=await call('/api/exchange/book?symbol='+symbol);const j=await b.json();assert(b.ok&&j.reference&&j.bids.length&&j.asks.length)}
 console.log('PASS full demo: six prices and orderbooks, six sellable positions, three eligible credit/daytrade policies, verified test approval, no external access');
 await ok('/demo/trial','POST',{});
 const trialToken=(await ok('/demo/login','POST',{})).paperSession.token;
 const trialAccount=()=>ok('/api/paper/account','GET',undefined,trialToken);
 assert.equal((await trialAccount()).balanceCents,10000000);
 assert.equal((await ok('/demo/broker/approval')).items.length,0);
 assert.ok((await trialAccount()).positions.every(p=>!p.quantity));
 const marginAck=side=>['short','cover'].includes(side)?{shortMarginPct:100}:{};
 const trialPlace=(symbol,side,quantity,priceCents)=>execute('/api/exchange/order','POST',{symbol,side,quantity,priceCents,...marginAck(side),trialSeason:159,orderId:crypto.randomUUID()},trialToken);
 for(const symbol of allSymbols){
  const b=await (await call('/api/exchange/book?symbol='+symbol)).json();
  const center=symbol==='NAGI2'?5408:10000,step=symbol==='NAGI2'?50:100;
  assert.equal(b.reference,null);
  assert.deepEqual(b.trial,{source:'ipo',season:159,priceCents:center,minPriceCents:Math.ceil(center*.95),maxPriceCents:Math.floor(center*1.05)});
  assert.equal((await trialPlace(symbol,'short',1,b.trial.maxPriceCents+1)).status,409);
  assert.equal(b.shortAllowed,false);
  const sell=await trialPlace(symbol,'short',2,center-step);
  assert.equal(sell.status,409);assert.equal(sell.data.code,'SHORT_UNAVAILABLE');
  assert.equal((await trialPlace(symbol,'sell',1,center-step)).status,409);
  assert.equal((await trialPlace(symbol,'cover',1,center+step)).status,409);
  assert.equal((await trialPlace(symbol,'buy',1,center+step)).data.order.filled,1);
  assert.equal((await trialPlace(symbol,'sell',1,center-step)).data.order.filled,1);
 }
 assert.equal((await trialAccount()).balanceCents,9998900);
 assert.equal((await trialAccount()).orderbook.shorts.length,0);
 const capital=async()=>{
  const privateView=await demoIssuer();
  const publicView=await ok('/api/exchange/capital');
  assert.equal(privateView.products.length,6);
  assert.equal(publicView.products.length,6);
  for(const p of publicView.products){
   const audit=privateView.products.find(v=>v.symbol===p.symbol).capital;
   for(const field of ['issued','treasury','outstanding','circulating'])assert.equal(p[field],audit[field]);
   for(const field of ['inventory','shortDebt','sellReserved','accountId','netShares'])assert.ok(!(field in p));
  }
  return privateView.products.map(p=>({symbol:p.symbol,...p.capital}));
 };
 const personal=()=>db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').get(operator);
 const moneyBefore=personal();
 assert.equal(moneyBefore.positions_json,'{}');assert.equal(moneyBefore.balance_cents,10000000);
 assert.equal(moneyBefore.realized_cents,0);assert.equal(moneyBefore.revision,0);
 assert.equal((await demoIssuer()).issuer.balanceCents,5*10100+5458);
 assert.ok(!(await ok('/demo/broker/credits')).accounts.some(a=>a.account_id==='0'.repeat(64)));
 assert.equal((await execute('/api/exchange/issuer')).status,404);
 await ok('/demo/liquidity','POST',{});
 assert.ok((await capital()).every(p=>p.issued===150&&p.netShares===150&&p.reconciled&&p.listingStatus==='trial'&&p.shortSold===0&&p.tradeVolume===2));
 assert.equal((await execute('/api/exchange/capital','POST',{})).status,404);
 await ok('/demo/mark','POST',{NAGI:102});
 const quoted=await (await call('/api/exchange/book?symbol=NAGI')).json();
 assert.equal(quoted.reference.priceCents,10200);assert.equal(quoted.trial,undefined);
 assert.equal((await trialPlace('NAGI','buy',1,10000)).status,409);
 const cancelOrder=order=>ok('/api/exchange/cancel','POST',{orderId:order.orderId},trialToken);
 // No other positions are held in this scenario. Check each cash bucket separately
 // so that a duplicated pledge or a missing share liability cannot net out unnoticed.
 function checkShort(a,symbol,pledge,pending,liability,equity){
  const b=a.orderbook,p=b.shorts.find(v=>v.symbol===symbol),sheet=a.balanceSheet;
  assert.equal(b.shortCollateralCents,pledge);assert.equal(b.pendingShortCollateralCents,pending);
  assert.equal(sheet.assets.bookShortCollateralCents,pledge);assert.equal(sheet.assets.bookShortProceedsCents,pledge);
  assert.equal(sheet.assets.orderShortEscrowCents,pending);assert.equal(sheet.assets.orderBuyEscrowCents,0);
  assert.equal(sheet.liabilities.bookShortCoverCents,liability);
  assert.equal(sheet.netEquityCents,equity);
  assert.equal(a.balanceCents+2*pledge+pending-liability,equity);
  if(pledge||pending){
   assert.equal(p.collateralCents,pledge);assert.equal(p.proceedsCents,pledge);
   assert.equal(p.pendingCollateralCents,pending);
  }else assert.equal(b.shorts.length,0);
 }
 const listedPlace=(symbol,side,quantity,priceCents)=>ok('/api/exchange/order','POST',{symbol,side,quantity,priceCents,...marginAck(side),orderId:crypto.randomUUID()},trialToken);
 for(const symbol of allSymbols){
  const b=await (await call('/api/exchange/book?symbol='+symbol)).json();
  assert.equal(b.shortAllowed,true);
  const center=symbol==='NAGI2'?5408:10000,step=symbol==='NAGI2'?50:100;
  const before=(await trialAccount()).balanceCents;
  const pending=await listedPlace(symbol,'short',2,center);
  assert.equal(pending.order.remaining,2);
  checkShort(await trialAccount(),symbol,0,2*center,0,before);
  await cancelOrder(pending.order);
  checkShort(await trialAccount(),symbol,0,0,0,before);
  // The best standing bid exceeds the ask. The actual fill, including price
  // improvement, must be matched by an equal amount of the seller's own cash.
  const sell=await listedPlace(symbol,'short',2,center-2*step);
  assert.equal(sell.order.filled,2);
  const after=await trialAccount(),short=after.orderbook.shorts.find(p=>p.symbol===symbol);
  const proceeds=(center-step)*2,debt=2*b.reference.priceCents;
  assert.equal(short.quantity,2);assert.equal(short.liabilityCents,debt);
  assert.equal(after.balanceCents,before-proceeds);
  checkShort(after,symbol,proceeds,0,debt,before+proceeds-debt);
  const p=(await capital()).find(p=>p.symbol===symbol);
  assert.ok(p.reconciled&&p.netShares===150&&p.shortDebt===2&&p.longHoldings+p.sellReserved===152);
  const held=await listedPlace(symbol,'cover',2,center);
  assert.equal(held.order.filled,0);assert.equal(held.order.reservedCashCents,0);
  const waiting=await trialAccount();
  assert.equal(waiting.orderbook.shorts[0].reservedQuantity,2);
  checkShort(waiting,symbol,proceeds,0,debt,before+proceeds-debt);
  await cancelOrder(held.order);
  checkShort(await trialAccount(),symbol,proceeds,0,debt,before+proceeds-debt);
  const cover=await listedPlace(symbol,'cover',2,center+step);
  assert.equal(cover.order.filled,2);
  const flat=await trialAccount();
  checkShort(flat,symbol,0,0,0,before-4*step);
  assert.equal(flat.balanceCents,after.balanceCents+proceeds-4*step);
 }
 assert.equal((await trialAccount()).balanceCents,9996700);
 assert.deepEqual(personal(),moneyBefore);
 assert.equal((await demoIssuer()).issuer.balanceCents,3*(5*10100+5458));
 assert.ok((await capital()).every(p=>p.issued===150&&p.reconciled&&p.netShares===150&&p.shortDebt===0&&p.covered===2&&p.listingStatus==='listed'));
 console.log('PASS 六檔發行收據與股本對帳、試撮拒絕開空、現股買賣、上市後開空預扣、撤單、價差補繳、回補與 100% 保證金守恆');
 await ok('/demo/maker','POST',{});
 const makerToken=(await ok('/demo/login','POST',{})).paperSession.token;
 const makerOrder=(side,quantity,priceCents)=>ok('/api/exchange/order','POST',{symbol:'NAGI2',side,quantity,priceCents,orderId:crypto.randomUUID()},makerToken);
 const makerHistory=()=>ok('/api/exchange/orders','GET',undefined,makerToken);
 const makerBook=async symbol=>(await call('/api/exchange/book?symbol='+symbol)).json();
 assert.equal((await makerHistory()).balanceCents,50000000);
 const initialIssuer=await demoIssuer();
 assert.ok(initialIssuer.maker.enabled&&initialIssuer.sellOrders.length===0);
 assert.ok(initialIssuer.products.every(p=>p.capital.issued===100000&&p.capital.reconciled));
 let brokerCash=initialIssuer.issuer.balanceCents;
 for(const symbol of allSymbols){
  const b=await makerBook(symbol),price=b.reference.priceCents;
  assert.equal(b.daily.volume,100);
  assert.deepEqual(b.asks.map(o=>o.priceCents),[0,1,2,3,4].map(i=>price+i));
  assert.deepEqual(b.bids.map(o=>o.priceCents),[1,2,3,4,5].map(i=>price-i));
  brokerCash+=b.bids.reduce((sum,o)=>sum+o.quantity*o.priceCents,0);
 }
 assert.equal(brokerCash,allSymbols.reduce((sum,s)=>sum+100*Math.round(mark[s]*100),0));
 await ok('/demo/liquidity','POST',{});
 assert.equal((await makerBook('NAGI2')).daily.volume,100,'refresh cannot bootstrap again');
 const large=(await makerOrder('buy',9500,5161)).order;
 assert.equal(large.filled,9500);assert.equal(large.remaining,0);
 const result=await makerHistory(),fills=result.fills.filter(f=>f.orderId===large.orderId);
 assert.equal(result.orders.find(o=>o.orderId===large.orderId).filled,9500);
 assert.equal(result.openCount,0);assert.equal(result.reservedCashCents,0);
 assert.equal(result.balanceCents,50000000-9500*5161);
 assert.ok(fills.every(f=>f.priceCents===5161));assert.equal(fills.reduce((sum,f)=>sum+f.quantity,0),9500);
 assert.equal((await makerBook('NAGI2')).daily.volume,9600);
 assert.equal((await makerOrder('sell',5,5160)).order.filled,5);
 const waiting=(await makerOrder('buy',1,5150)).order;
 assert.equal(waiting.filled,0);
 await ok('/demo/mark','POST',{NAGI2:51.50});
 assert.equal((await makerHistory()).orders.find(o=>o.orderId===waiting.orderId).filled,1);
 const moved=await makerBook('NAGI2');
 assert.equal(moved.asks[0].priceCents,5150);assert.equal(moved.bids[0].priceCents,5149);
 await ok('/demo/mark','POST',{stale:true});
 for(const symbol of allSymbols){
  const b=await makerBook(symbol);
  assert.equal(b.reference,null);assert.equal(b.bids.length+b.asks.length,0);
 }
 assert.equal((await execute('/api/exchange/order','POST',{symbol:'NAGI2',side:'buy',quantity:1,priceCents:5150,orderId:crypto.randomUUID()},makerToken)).status,409);
 await ok('/demo/mark','POST',{NAGI2:51.61});
 assert.equal((await makerBook('NAGI2')).asks[0].priceCents,5161);
 assert.ok((await capital()).every(p=>p.issued===100000&&p.netShares===100000&&p.reconciled));
 assert.equal((await execute('/api/exchange/issuer')).status,404);
 await ok('/demo/reset','POST',{});
 assert.equal((await execute('/api/exchange/orders','GET',undefined,makerToken)).status,401);
 console.log('PASS V33.8 六檔自動造市、券商資金來源、51.61 買進 9,500 股、回售、重掛、過期撤單、行情恢復與股本核對');
 db.close();process.exit(0);
}
await prepareFullDemo(false,true);
const server=createServer(async(req,res)=>{
 try{if(req.headers.host!=='127.0.0.1:8790'&&req.headers.host!=='localhost:8790'){res.writeHead(403);return res.end('local host only')}let body;const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>65536){res.writeHead(413);return res.end()}chunks.push(c)}if(bytes)body=JSON.parse(Buffer.concat(chunks).toString());
 sync();const url=new URL(req.url,origin),path=url.pathname,source=req.headers.origin==='http://localhost:8790'?origin:req.headers.origin;
 const r=await processRequest(path,req.method,body,(req.headers.authorization||'').replace(/^Bearer /,''),source,url.search);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:'本機測試暫時失敗：'+String(e.message).slice(0,100)}))}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'8790 已被使用，請關閉舊的驗收視窗。':e.message);process.exitCode=1});
server.listen(8790,'127.0.0.1',()=>{
 console.log('OFFLINE demo only: http://127.0.0.1:8790/  — Ctrl+C stops and destroys all simulated data.')
 if(process.platform==='win32'&&process.argv.includes('--open')){
  const url='http://127.0.0.1:8790/';
  import('node:child_process').then(({spawn})=>{
   const child=spawn('explorer.exe',[url],{detached:true,stdio:'ignore'});
   child.on('error',()=>console.log('請手動開啟 '+url));
   child.unref();
  }).catch(()=>console.log('請手動開啟 '+url));
 }
});
