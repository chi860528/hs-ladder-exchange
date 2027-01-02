// Offline only. Run with Node 24 after building the trading Worker.
// No dependency on local credentials, external quotes or a running service.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,createHmac,randomUUID} from 'node:crypto';

const {default:worker}=await import(process.env.CAPITAL_TEST_WORKER||new URL('../dist/server/index.js',import.meta.url));
const dir=new URL('../drizzle/',import.meta.url);
const ddl=readdirSync(dir).filter(n=>n.endsWith('.sql')).sort().map(n=>readFileSync(new URL(n,dir),'utf8'));
const origin='https://dummy.invalid',capital='/api/exchange/capital',issuer='/api/exchange/issuer';
const W='0'.repeat(64);
const A='1'.repeat(64),B='2'.repeat(64),C='3'.repeat(64),D='4'.repeat(64);
const owner='Q'.repeat(43),hash=createHash('sha256').update(owner).digest('hex');
const now=Date.parse('2027-01-02T01:00:00+08:00'),open=Date.parse('2027-01-01T00:00:00+08:00');
const symbols=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'];
function session(account){
 const payload=Buffer.from(JSON.stringify({v:1,account,iat:now-1000,exp:now+899000,nonce:'fixture'})).toString('base64url');
 return payload+'.'+createHmac('sha256',hash).update('paper-v1:session:'+payload).digest('base64url');
}
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
function setup(t,{cash=10000000,initial=0,shortCash=10000000}={}){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const sql of ddl)db.exec(sql);
 const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
 const state={hook:null,trial:false,at:now};
 t.mock.method(Date,'now',()=>state.at);
 t.mock.method(globalThis,'fetch',async url=>{
  const at=now-1000,path=new URL(url).pathname;
  if(path==='/api/summary')return Response.json({collector:'recent',asOf:now,
   linked:{symbol:'NAGIL',phase:'listed',status:'active',quoteSeason:159,at,price:54.08,
    stockExposure:2,indexExposure:0,listing:{seriesId:'NAGI2-IPO-2027',season:159,at:open,
     initialPrice:54.08,shareExposure:2,indexExposure:0}}});
  if(path==='/api/products'){
   const products=Object.fromEntries(symbols.slice(3).map(symbol=>[symbol,{symbol,at,price:100,
    phase:'listed',status:'active',quoteSeason:159,listing:{seriesId:symbol+':IPO',season:159,at:open,initialPrice:100}}]));
   if(state.trial)products.JS5={symbol:'JS5',lookup:'js5',asOf:now,at:null,price:null,phase:'pre-ipo',
    status:'pending',regions:{},listing:null};
   if(state.fullTrial)products.SHAXY={symbol:'SHAXY',lookup:'Shaxy',asOf:now,at:null,price:null,phase:'pre-ipo',status:'pending',regions:{},listing:null};
   if(state.trial)products.TW10={symbol:'TW10',size:10,candidateSeason:159,selectionWaiting:true,
    candidateCount:8,coverage:0,asOf:now,at:null,price:null,phase:'pre-ipo',status:'pending',listing:null};
   if(state.badTrial)products.TW10.selectionWaiting=false;
   return Response.json({products,asOf:now});
  }
  throw Error('Unexpected non-fixture request');
 });
 function prepare(sql,args=[]){
  return {bind(...params){return prepare(sql,params)},
   run(){const result=run(sql,...args);return {success:true,meta:{changes:Number(result.changes)}}},
   first(){return one(sql,...args)??null},all(){return {success:true,results:all(sql,...args)}}};
 }
 // Execute the entire batch synchronously between BEGIN and COMMIT so a second
 // request may race its preconditions but never observe a partially applied fill.
 const env={PUBLISH_KEY_SHA256:hash,DB:{prepare,async batch(statements){
  const hook=state.hook;state.hook=null;hook?.();
  db.exec('BEGIN');
  try{const rows=statements.map(s=>s.run());db.exec('COMMIT');return rows}
  catch(e){db.exec('ROLLBACK');throw e}
 }}};
 for(const account of [A,B,C,D]){
  const positions=account===A&&initial?{NAGI:{quantity:initial,costCents:initial*8000,
   lots:[{day:'2027-01-01',quantity:initial,costCents:initial*8000}]}}:{};
  run('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,realized_cents,created_at) VALUES(?,?,?,0,?)',
   account,account===A?cash:account===C?shortCash:10000000,JSON.stringify(positions),now-1000);
 }
 run('INSERT INTO paper_identity VALUES(?,?,?)',A,'linheng0310',now-100);
 function quote(fresh=true,price=100){
  run('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)',now-1000,now,JSON.stringify({fresh,season:159,
   observedAt:now-1000,quoteAt:now-1000,inverseSeriesId:'159:'+open,settlement:{openedAt:open},
   long:{price},inverse:{price:100}}));
 }
 quote();
 const account=(k=A)=>one('SELECT * FROM paper_accounts WHERE account_id=?',k);
 const pos=(k=A,s='NAGI')=>JSON.parse(account(k).positions_json)[s]??{quantity:0,costCents:0,lots:[]};
 const bookOrder=id=>one('SELECT * FROM exchange_orders WHERE order_id=?',id);
 const tables=all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
 const snapshot=()=>Object.fromEntries(tables.map(({name})=>[name,all('SELECT * FROM '+name)]));
 async function request(path,body,auth,source=origin){
  const headers={'content-type':'application/json'};
  if(source)headers.origin=source;
  if(auth)headers.authorization='Bearer '+auth;
  const r=await worker.fetch(new Request(origin+path,{headers,...(body===undefined?{}:
   {method:'POST',body:JSON.stringify(body)})}),env);
  return {status:r.status,body:await r.json()};
 }
 async function good(...args){
  const {status,body}=await request(...args);
  assert.equal(status,200,args[0]+' '+(args[1]?.action??'')+' '+JSON.stringify(body));
  return body;
 }
 const get=()=>good(issuer,undefined,owner);
 const cmd=(action,quantity=1,priceCents=10000,extra={})=>({action,symbol:'NAGI',quantity,
  priceCents,issueId:randomUUID(),confirmed:true,revision:account(W)?.revision??0,...extra});
 async function reject(body,code,auth=owner,source=origin,path=capital){
  const before=snapshot(),r=await request(path,body,auth,source);
  if(code)assert.equal(r.status,code,JSON.stringify(r.body));
  else assert.ok(r.status>=400&&r.status<500,'Expected client error: '+JSON.stringify(r));
  assert.ok(typeof r.body.error==='string'&&r.body.error.length);
  assert.deepEqual(snapshot(),before,'Rejected operation changed ledger');
 }
 async function post(body,expected={},replay=false){
  const before=replay?snapshot():null;
  const result=await good(capital,body,owner),r=result.record;
  assert.equal(result.ok,true);
  assert.equal(result.replayed,replay);
  const {action,issueId,symbol,quantity,priceCents}=body;
  for(const [k,v] of Object.entries({action,issueId,symbol,quantity,requested:quantity,priceCents,...expected}))
   assert.equal(r[k],v,action+' receipt '+k);
  assert.ok(Number.isSafeInteger(r.at)&&r.at>0);
  assert.ok(Number.isSafeInteger(r.costCents)&&r.costCents>=0);
  if(replay)assert.deepEqual(snapshot(),before,'Repeated click changed the ledger');
  return r;
 }
 const order=(k,side,quantity,priceCents,options={})=>good('/api/exchange/order',
  {side,quantity,priceCents,symbol:'NAGI',orderId:randomUUID(),...(['short','cover'].includes(side)?{shortMarginPct:100}:{}),...options},session(k));
 async function check(expected={},symbol='NAGI'){
  const data=await get(),pub=await good(capital);
  assert.equal(data.capitalVersion,2);
  assert.deepEqual(Object.keys(pub).sort(),['asOf','products','version']);
  assert.equal(data.brokerSeparated,true);
  assert.equal(pub.asOf,state.at);
  assert.equal(pub.version,'V33.8');
  assert.deepEqual(pub.products.map(p=>p.symbol).sort(),[...symbols].sort());
  for(const p of data.products){
   const c=p.capital;
   for(const k of ['issued','increased','treasury','treasuryCostCents','outstanding','circulating','inventory','available','reserved','untracked'])
    assert.ok(Number.isSafeInteger(c[k])&&c[k]>=0,'Invalid '+p.symbol+' '+k);
   assert.equal(c.issued,(p.issued?.quantity??0)+c.increased);
   assert.equal(c.outstanding,c.issued-c.treasury);
   assert.equal(c.inventory,c.available+c.reserved);
   assert.equal(c.circulating,Math.max(0,c.outstanding-c.inventory));
   assert.equal(c.untracked,Math.max(0,c.inventory-c.outstanding));
   const disclosed=Object.fromEntries(['issued','treasury','outstanding','circulating','listingStatus','asOf'].map(k=>[k,c[k]]));
   assert.deepEqual(pub.products.find(v=>v.symbol===p.symbol),{symbol:p.symbol,...disclosed});
   assert.equal(c.netShares,c.longHoldings+c.sellReserved+c.treasury-c.shortDebt);
   assert.equal(c.difference,c.netShares-c.issued);
   assert.equal(c.shortDifference,c.shortSold-c.covered-c.shortDebt);
   assert.equal(c.shortCollateralCents,c.shortProceedsCents);
   const pending=one("SELECT COALESCE(SUM(o.price_cents*o.remaining),0) AS amount FROM exchange_orders o JOIN exchange_short_orders h USING(order_id) WHERE o.symbol=? AND o.status='open' AND h.intent='short'",p.symbol);
   assert.equal(c.pendingShortCollateralCents,pending.amount);
   assert.equal(c.asOf,state.at);
   assert.equal(c.listingStatus,!p.reference?'unavailable':p.reference.trialSeason?'trial':'listed');
   if(p.symbol===symbol)for(const [k,v] of Object.entries(expected))assert.equal(c[k],v,symbol+' '+k);
  }
  const publicText=JSON.stringify(pub);
  for(const v of [A,B,C,D,'linheng0310',...data.events.map(e=>e.issueId),...data.sellOrders.map(o=>o.orderId)])
   assert.ok(!publicText.includes(v),'Private identifier in public supply');
  return data;
 }
 // Compare external resources against the underlying ledgers, not just the API.
 function conserve(total,symbol='NAGI'){
  const accounts=all('SELECT * FROM paper_accounts'),orders=all('SELECT * FROM exchange_orders');
  const positions=all('SELECT * FROM exchange_short_positions');
  const locked=sum(positions,'proceeds_cents')+sum(all('SELECT * FROM exchange_short_orders'),'held_cents');
  // The buyer funds the proceeds. The seller posts an equal amount from
  // their own wallet. Open short orders already appear in reserved_cash.
  assert.equal(sum(accounts,'balance_cents')+sum(orders,'reserved_cash')+2*locked,
   cash+shortCash+20000000,'available cash, pending orders, locked proceeds and own collateral');
  const events=all('SELECT * FROM exchange_capital_events WHERE symbol=?',symbol);
  const treasury=sum(events.filter(e=>e.action==='buyback'),'quantity')-sum(events.filter(e=>e.action==='release'),'quantity');
  const held=accounts.reduce((n,a)=>n+pos(a.account_id,symbol).quantity,0);
  const reserved=orders.filter(o=>o.symbol===symbol).reduce((n,o)=>n+sum(JSON.parse(o.reserved_lots),'quantity'),0);
  const short=sum(positions.filter(o=>o.symbol===symbol),'quantity')+
   one("SELECT COALESCE(SUM(o.remaining),0) qty FROM exchange_orders o JOIN exchange_short_orders h USING(order_id) WHERE o.symbol=? AND o.status='open' AND h.intent='cover'",symbol).qty;
  assert.equal(held+reserved+treasury-short,total+(symbol==='NAGI'?initial:0),'shares including escrow and treasury');
  assert.equal(one('SELECT COUNT(*) n FROM paper_credit_grants').n,0);
  assert.equal(one('SELECT COUNT(*) n FROM exchange_trades WHERE buy_account=sell_account').n,0);
 }
 return {db,state,run,one,all,account,pos,bookOrder,snapshot,request,good,get,cmd,reject,post,order,check,conserve,quote};
}

test('Access, confirmation, issuer identity, numeric limits and quote freshness',async t=>{
 const f=setup(t),x=f.cmd('ipo');
 await f.reject(x,401,null);
 await f.reject(x,401,session(A));
 await f.reject(x,403,owner,'https://other.invalid');
 await f.reject(x,403,owner,null);
 assert.equal((await f.request(issuer,undefined,session(A))).status,401);
 for(const patch of [{confirmed:false},{action:'invalid'},{symbol:'XYZ'},{quantity:0},{quantity:-1},
  {quantity:'1000'},{quantity:1.1},{quantity:100001},{issueId:'bad'},{priceCents:9999},{priceCents:10000.1},
  {revision:undefined},{revision:-1},{revision:3}])await f.reject({...x,...patch});
 await f.reject(f.cmd('increase'));
 f.run('UPDATE paper_identity SET verified_at=?',now-86400001);
 assert.equal((await f.get()).issuer,null);
 await f.reject(x);
 f.run('UPDATE paper_identity SET verified_at=?',now-100);
 f.run('INSERT INTO paper_identity VALUES(?,?,?)',B,'LINHENG0310',now-10);
 await f.reject(x);
 f.run('DELETE FROM paper_identity WHERE account_id=?',B);
 f.quote(false);
 await f.reject(x);
 f.quote();
 await f.check({issued:0,inventory:0,outstanding:0,treasury:0});
 f.conserve(0);
});

test('True IPO, repeated increases, duplicate clicks, stale revisions and private/public separation',async t=>{
 const f=setup(t),ipo=f.cmd('ipo',1000),stale=f.cmd('increase',10);
 await f.post(ipo,{costCents:10000000});
 await f.post(ipo,{},true);
 await f.reject({...ipo,quantity:2000});
 await f.reject(f.cmd('ipo',1));
 await f.reject(stale);
 const inc=f.cmd('increase',500);
 await f.post(inc,{costCents:5000000});
 await f.post(inc,{},true);
 await f.reject({...inc,quantity:501});
 for(const patch of [{quantity:100001},{quantity:0},{quantity:2.4},{priceCents:9999}])
  await f.reject(f.cmd('increase',1,10000,patch));
 await f.post(f.cmd('increase',100000),{costCents:1000000000});
 await f.post(f.cmd('increase',1),{costCents:10000});
 const d=await f.check({issued:101501,increased:100501,available:101501,reserved:0,untracked:0,circulating:0});
 assert.equal(d.records.length,1);
 assert.equal(d.records[0].issueId,ipo.issueId);
 assert.equal(d.products.find(p=>p.symbol==='NAGI').issued.quantity,1000);
 assert.equal(d.events.length,4);
 assert.deepEqual(d.events.map(e=>e.action).sort(),['increase','increase','increase','ipo']);
 assert.equal(f.pos(W).costCents,1015010000);
 assert.equal(f.account(W).balance_cents,0);
 assert.equal(f.account(W).realized_cents,0);
 assert.equal(f.one('SELECT COUNT(*) n FROM exchange_orders').n,0);
 assert.equal(f.one('SELECT COUNT(*) n FROM exchange_trades').n,0);
 f.conserve(101501);
});

test('Legacy one-time issue and pre-existing holdings survive, with no re-issuance on the old endpoint',async t=>{
 const f=setup(t,{initial:2}),original={symbol:'NAGI',issueId:randomUUID(),quantity:10,confirmed:true,priceCents:10000};
 const result=await f.good(issuer,original,owner);
 assert.equal(result.record.ipoPriceCents,10000);
 assert.equal((await f.good(issuer,original,owner)).replayed,true);
 await f.reject({...original,issueId:randomUUID()},409,owner,origin,issuer);
 await f.reject(f.cmd('ipo'));
 await f.post(f.cmd('increase',3));
 const d=await f.check({issued:13,inventory:13,untracked:0,circulating:0});
 assert.equal(d.records.length,1);
 assert.equal(d.products.find(p=>p.symbol==='NAGI').issued.issueId,original.issueId);
 assert.equal(f.pos(W).costCents,130000);
 assert.equal(f.pos(A).lots[0].quantity,2);
 f.conserve(13);
});

test('Independent products, fractional inward price bounds and pending-season trial orders',async t=>{
 const f=setup(t);
 f.state.trial=true;
 for(const symbol of symbols){
  const price=symbol==='NAGI2'?5408:10000;
  if(symbol==='NAGI2')await f.reject(f.cmd('ipo',1,10000,{symbol}));
  await f.post(f.cmd('ipo',2,price,{symbol}),{costCents:2*price});
  await f.post(f.cmd('increase',1,price,{symbol}),{costCents:price});
  f.conserve(3,symbol);
 }
 const d=await f.check({issued:3,increased:1},'NAGI2');
 assert.equal(d.records.length,6);
 assert.equal(d.products.find(p=>p.symbol==='JS5').reference.trialSeason,159);
 for(const price of [5137,5679])await f.reject(f.cmd('sell',1,price,{symbol:'NAGI2'}));
 for(const price of [5138,5678])await f.post(f.cmd('sell',1,price,{symbol:'NAGI2'}),{remaining:1});
 await f.post(f.cmd('sell',1,9500,{symbol:'JS5'}),{remaining:1});
 await f.order(B,'buy',1,9500,{symbol:'JS5',trialSeason:159});
 await f.check({issued:3,available:2,circulating:1},'JS5');
 f.conserve(3,'JS5');
});

test('Real sell inventory, partial fill, cancellation, full crossing and no phantom trades',async t=>{
 const f=setup(t);
 await f.post(f.cmd('ipo',20));
 for(const p of [9499,10501])await f.reject(f.cmd('sell',1,p));
 await f.reject(f.cmd('sell',21));
 const sale=f.cmd('sell',10,10200);
 await f.post(sale,{costCents:102000,remaining:10});
 await f.post(sale,{remaining:10},true);
 await f.reject({...sale,quantity:9});
 let d=await f.check({available:10,reserved:10,inventory:20,circulating:0});
 assert.equal(d.sellOrders.length,1);
 assert.equal(d.sellOrders[0].orderId,sale.issueId);
 assert.equal(d.sellOrders[0].remaining,10);
 assert.equal(f.one('SELECT count(*) n FROM exchange_trades').n,0);
 const cancelBeforeFill=f.cmd('cancel',10,0,{issueId:sale.issueId});
 await f.order(B,'buy',4,10300);
 assert.equal(f.pos(B).quantity,4);
 assert.equal(f.pos(B).costCents,40800);
 assert.equal(f.account(W).balance_cents,40800);
 assert.equal(f.account(W).realized_cents,800);
 d=await f.check({available:10,reserved:6,inventory:16,circulating:4});
 assert.equal(d.sellOrders[0].remaining,6);
 await f.reject(cancelBeforeFill);
 await f.reject(f.cmd('cancel',10,0,{issueId:sale.issueId}));
 await f.reject(f.cmd('cancel',6,10,{issueId:sale.issueId}));
 await f.reject(f.cmd('cancel',6,0,{issueId:sale.issueId,symbol:'NAGIR'}));
 const cancel=f.cmd('cancel',6,0,{issueId:sale.issueId});
 f.quote(false);
 await f.post(cancel);
 await f.post(cancel,{},true);
 assert.equal(f.bookOrder(sale.issueId).status,'canceled');
 assert.equal(f.pos(W).costCents,160000);
 d=await f.check({available:16,reserved:0,circulating:4});
 assert.deepEqual(d.sellOrders,[]);
 await f.reject(f.cmd('sell',1));
 f.quote();
 const bid=await f.order(C,'buy',6,10100);
 await f.reject(f.cmd('cancel',6,0,{issueId:bid.order.orderId}));
 f.conserve(20);
 const cross=f.cmd('sell',6,10000);
 await f.post(cross,{remaining:0,costCents:60000});
 await f.post(cross,{remaining:0},true);
 await f.reject(f.cmd('cancel',6,0,{issueId:cross.issueId}));
 assert.equal(f.bookOrder(cross.issueId).status,'filled');
 assert.equal(f.pos(C).costCents,60600);
 assert.equal(f.account(W).balance_cents,101400);
 assert.equal(f.account(W).realized_cents,1400);
 assert.equal(f.one('SELECT SUM(intraday_qty) n FROM exchange_trades').n,0);
 assert.equal(f.one('SELECT SUM(quantity) n FROM exchange_trades').n,10);
 d=await f.check({available:10,reserved:0,circulating:10});
 assert.deepEqual(d.events.map(e=>e.action),['ipo']);
 assert.deepEqual(d.sellOrders,[]);
 f.conserve(20);
});

test('Buyback only takes other spot sellers, cancels the unfilled part and releases treasury at rolling cost',async t=>{
 const f=setup(t);
 await f.post(f.cmd('ipo',14));
 await f.post(f.cmd('sell',12));
 await f.order(B,'buy',7,10000);
 await f.order(C,'buy',5,10000);
 await f.reject(f.cmd('buyback',1));
 const own=f.cmd('sell',1,10002);
 await f.post(own);
 await f.reject(f.cmd('buyback',2,10050)); // Own ask is first.
 const short=(await f.order(D,'short',3,10001)).order;
 await f.reject(f.cmd('buyback',2,10050)); // A short offer now leads.
 const high=(await f.order(B,'sell',1,10100)).order;
 await f.reject(f.cmd('buyback',1,10000));
 await f.order(C,'sell',3,9900);
 await f.order(B,'sell',2,9801);
 await f.reject(f.cmd('buyback',5,10501));
 await f.reject(f.cmd('buyback',5,9499));
 const start=f.account(W).balance_cents,partial=f.cmd('buyback',7,10050);
 await f.post(partial,{quantity:5,costCents:49302});
 await f.post(partial,{quantity:5,costCents:49302},true);
 await f.reject({...partial,quantity:6});
 assert.equal(f.account(W).balance_cents,start-49302);
 assert.equal(f.account(B).balance_cents,10000000-70000+19602);
 assert.equal(f.account(C).balance_cents,10000000-50000+29700);
 assert.equal(f.account(B).realized_cents,-398);
 assert.equal(f.account(C).realized_cents,-300);
 assert.equal(f.bookOrder(short.orderId).remaining,3);
 assert.equal(f.bookOrder(own.issueId).remaining,1);
 assert.equal(f.bookOrder(high.orderId).remaining,1);
 assert.deepEqual(f.all('SELECT sell_account,price_cents,quantity FROM exchange_trades WHERE buy_account=? ORDER BY seq,match_no',W)
  .map(r=>[r.sell_account,r.price_cents,r.quantity]),[[B,9801,2],[C,9900,3]]);
 assert.equal(f.one("SELECT count(*) n FROM exchange_orders WHERE side='buy' AND status='open'").n,0);
 assert.equal(f.one('SELECT SUM(reserved_cash) n FROM exchange_orders').n,30003);
 assert.equal(f.bookOrder(short.orderId).reserved_cash,30003);
 const partialRow=f.bookOrder(partial.issueId);
 assert.equal(partialRow.status,'canceled');
 assert.equal(partialRow.remaining,2);
 let d=await f.check({issued:14,available:1,reserved:1,treasury:5,treasuryCostCents:49302,outstanding:9,circulating:7});
 assert.deepEqual(d.sellOrders.map(o=>o.orderId),[own.issueId]);
 f.conserve(14);
 await f.reject(f.cmd('release',6,0));
 await f.reject(f.cmd('release',1,1));
 const release=f.cmd('release',2,0);
 await f.post(release,{costCents:19720});
 await f.post(release,{costCents:19720},true);
 assert.equal(f.pos(W).quantity,3);
 assert.equal(f.pos(W).costCents,29720);
 assert.equal(f.account(W).balance_cents,start-49302);
 await f.check({available:3,treasury:3,treasuryCostCents:29582,outstanding:11,circulating:7});
 await f.order(B,'sell',1,10000);
 const full=f.cmd('buyback',1,10050);
 await f.post(full,{quantity:1,costCents:10000});
 assert.equal(f.bookOrder(full.issueId).status,'filled');
 await f.check({available:3,treasury:4,treasuryCostCents:39582,outstanding:10,circulating:6});
 const trades=f.all('SELECT * FROM exchange_trades'),orders=f.all('SELECT * FROM exchange_orders');
 await f.post(f.cmd('release',3,0),{costCents:29686});
 await f.post(f.cmd('release',1,0),{costCents:9896});
 await f.reject(f.cmd('release',1,0));
 assert.equal(f.pos(W).quantity,7);
 assert.equal(f.pos(W).costCents,10000+59302);
 assert.equal(f.account(W).balance_cents,start-59302);
 assert.deepEqual(f.all('SELECT * FROM exchange_orders'),orders);
 assert.deepEqual(f.all('SELECT * FROM exchange_trades'),trades);
 d=await f.check({available:7,reserved:1,treasury:0,treasuryCostCents:0,outstanding:14,circulating:6});
 assert.deepEqual(d.events.map(e=>e.action).sort(),['buyback','buyback','ipo','release','release','release']);
 f.conserve(14);
});

test('A zero-cash issuer cannot manufacture funds by selling, buying back or releasing shares',async t=>{
 const f=setup(t,{cash:0});
 await f.post(f.cmd('ipo',1));
 await f.post(f.cmd('increase',1));
 assert.equal(f.account(W).balance_cents,0);
 await f.post(f.cmd('sell',1,9500));
 await f.order(B,'buy',1,9500);
 assert.equal(f.account(W).balance_cents,9500);
 await f.order(B,'sell',1,10500);
 await f.reject(f.cmd('buyback',1,10500));
 await f.reject(f.cmd('release',1,0));
 await f.check({issued:2,outstanding:2,treasury:0,circulating:1});
 f.conserve(2);
});

test('Account and counterparty races, same-revision submits and forced D1 rollback',async t=>{
 const f=setup(t);
 async function race(body,k){
  let other;
  f.state.hook=()=>{
   f.run('UPDATE paper_accounts SET revision=revision+1 WHERE account_id=?',k);
   other=f.snapshot();
  };
  const r=await f.request(capital,body,owner);
  assert.ok(other,'The batch hook must be reached');
  assert.equal(r.status,409,JSON.stringify(r.body));
  assert.deepEqual(f.snapshot(),other,'stale operation committed after a concurrent edit');
 }
 f.state.hook=()=>f.run('UPDATE paper_identity SET verified_at=verified_at-1 WHERE account_id=?',A);
 assert.equal((await f.request(capital,f.cmd('ipo',5),owner)).status,409);
 assert.equal(f.account(W),undefined);
 await f.post(f.cmd('ipo',5));
 await race(f.cmd('increase',1),W);
 const two=[f.cmd('increase',1),f.cmd('increase',1)];
 const statuses=await Promise.all(two.map(body=>f.request(capital,body,owner)));
 assert.deepEqual(statuses.map(r=>r.status).sort(),[200,409]);
 await f.check({issued:6,increased:1,inventory:6});
 await race(f.cmd('sell',3),W);
 await f.post(f.cmd('sell',3));
 await f.order(B,'buy',3,10000);
 await f.order(B,'sell',2,9900);
 await race(f.cmd('buyback',2),B);
 const before=f.snapshot(),x=f.cmd('buyback',2);
 f.db.exec("CREATE TEMP TRIGGER fail_event BEFORE INSERT ON exchange_capital_events BEGIN SELECT RAISE(ABORT,'synthetic D1 error'); END");
 const r=await f.request(capital,x,owner);
 assert.ok(r.status>=400&&r.status<600);
 assert.deepEqual(f.snapshot(),before,'Failed receipt must roll back all fills and transfers');
 f.db.exec('DROP TRIGGER fail_event');
 await f.post(x,{quantity:2,costCents:19800});
 await race(f.cmd('release',1,0),W);
 await f.post(f.cmd('release',1,0),{costCents:9900});
 await f.check({issued:6,available:4,treasury:1,circulating:1});
 f.conserve(6);
});

test('Cumulative 100 million issuance ceiling counts sold shares, history keeps only the latest 60 events',async t=>{
 const f=setup(t);
 await f.post(f.cmd('ipo',100000));
 // Populate a long, valid history directly to keep this offline run short.
 const add=f.db.prepare("INSERT INTO exchange_capital_events(event_id,symbol,account_id,action,requested,quantity,price_cents,cost_cents,reference_price_cents,reference_at,created_at,prior_revision,resulting_revision) VALUES(?,'NAGI',?,'increase',100000,100000,10000,1000000000,10000,?,?,?,?)");
 for(let i=1;i<=998;i++)add.run(randomUUID(),W,now-1000,now+i,i,i+1);
 const lot={day:'2027-01-02',source:'issuance',quantity:99900000,costCents:999000000000};
 f.run('UPDATE paper_accounts SET positions_json=?,revision=999 WHERE account_id=?',
  JSON.stringify({NAGI:{quantity:lot.quantity,costCents:lot.costCents,lots:[lot]}}),W);
 f.state.at=now+1000;
 const last=f.cmd('increase',100000);
 await f.post(last,{costCents:1000000000});
 await f.post(f.cmd('sell',1));
 await f.order(B,'buy',1,10000);
 const d=await f.check({issued:100000000,increased:99900000,available:99999999,circulating:1});
 assert.equal(d.events.length,60);
 assert.ok(d.events.some(e=>e.issueId===last.issueId));
 assert.ok(d.events.every(e=>e.action==='increase'));
 await f.reject(f.cmd('increase',1));
 f.conserve(100000000);
});

test('Reference price changes affect orders only and buybacks honor price-time priority',async t=>{
 const f=setup(t);
 f.quote(true,120.01);
 await f.reject(f.cmd('ipo',5,12001));
 await f.post(f.cmd('ipo',5),{costCents:50000});
 await f.reject(f.cmd('increase',1,12001));
 await f.post(f.cmd('increase',1),{costCents:10000});
 const d=await f.check({issued:6,inventory:6});
 const p=d.products.find(row=>row.symbol==='NAGI');
 assert.equal(p.ipoPriceCents,10000);
 assert.equal(p.reference.priceCents,12001);
 await f.reject(f.cmd('sell',4,11400));
 await f.reject(f.cmd('sell',4,12602));
 await f.post(f.cmd('sell',4,11401));
 await f.order(B,'buy',2,11401);
 await f.order(C,'buy',2,11401);
 await f.reject(f.cmd('buyback',5,12000)); // Only four shares in circulation.
 const first=(await f.order(C,'sell',2,11900)).order;
 const next=(await f.order(B,'sell',1,11900)).order;
 const before=f.account(W).balance_cents;
 await f.post(f.cmd('buyback',1,12000),{costCents:11900});
 assert.equal(f.bookOrder(first.orderId).remaining,1);
 assert.equal(f.bookOrder(next.orderId).remaining,1);
 const last=f.cmd('buyback',2,12000);
 await f.post(last,{quantity:2,costCents:23800});
 assert.equal(f.bookOrder(last.issueId).status,'filled');
 assert.equal(f.bookOrder(last.issueId).remaining,0);
 assert.equal(f.account(W).balance_cents,before-35700);
 assert.equal(f.one('SELECT SUM(reserved_cash) n FROM exchange_orders').n,0);
 await f.check({available:2,reserved:0,treasury:3,treasuryCostCents:35700,circulating:1});
 f.conserve(6);
});

test('Issuer revalidation at commit, expired management session, and continued anonymous supply',async t=>{
 const f=setup(t);
 await f.post(f.cmd('ipo',10));
 await f.reject(f.cmd('increase',1),400,owner,origin,issuer);
 const sale=f.cmd('sell',3);
 await f.post(sale);
 const short=await f.order(A,'short',2,10300);
 let d=await f.check({inventory:10,available:7,reserved:3,circulating:0});
 assert.deepEqual(d.sellOrders.map(row=>row.orderId),[sale.issueId]);
 await f.reject(f.cmd('cancel',2,0,{issueId:short.order.orderId}));
 const cancel=f.cmd('cancel',3,0,{issueId:sale.issueId});
 let changed;
 f.state.hook=()=>{
  f.run('UPDATE paper_identity SET verified_at=? WHERE account_id=?',now-86400001,A);
  changed=f.snapshot();
 };
 const result=await f.request(capital,cancel,owner);
 assert.equal(result.status,409);
 assert.deepEqual(f.snapshot(),changed);
 await f.reject(cancel);
 await f.reject(f.cmd('increase',1));
 d=await f.check({issued:10,inventory:10,available:7,reserved:3,circulating:0});
 assert.equal(d.issuer,null);
 f.run('UPDATE paper_identity SET verified_at=? WHERE account_id=?',now-10,A);
 await f.post(cancel);
 await f.check({issued:10,available:10,reserved:0,circulating:0});
 f.conserve(10);
});

test('TW10 prior 999 x 95.00 is preserved without phantom issuance or a duplicate loan',async t=>{
 const f=setup(t),symbol='TW10',price=9500,qty=999,cost=price*qty;
 f.state.trial=true;
 const legacyAt=now-5000,ask=randomUUID(),bid=randomUUID(),trade=randomUUID();
 const stock={quantity:qty,costCents:cost,lots:[{day:'2027-01-02',quantity:qty,costCents:cost}]};
 f.run("UPDATE exchange_state SET revision=2 WHERE id=1");
 f.run("UPDATE paper_accounts SET revision=1,balance_cents=balance_cents-?,positions_json=? WHERE account_id=?",cost,JSON.stringify({TW10:stock}),B);
 // This fixture represents an already migrated ledger. The original order
 // has a 999-share fill and a 1-share remainder, each collateralized once.
 f.run("UPDATE paper_accounts SET revision=2,balance_cents=balance_cents-? WHERE account_id=?",cost+price,C);
 function oldOrder(id,k,side,total,remaining,seq){
  f.run("INSERT INTO exchange_orders VALUES(?,?,?,?,?,?,?,?,0,'[]',?,?,?)",
   id,k,symbol,side,total,remaining,price,remaining?'open':'filled',legacyAt,seq,legacyAt);
 }
 oldOrder(ask,C,'sell',1000,1,1);
 f.run('UPDATE exchange_orders SET reserved_cash=? WHERE order_id=?',price,ask);
 oldOrder(bid,B,'buy',qty,0,2);
 f.run("INSERT INTO exchange_short_orders VALUES(?,'short',0)",ask);
 f.run("INSERT INTO exchange_short_positions VALUES(?,?,?,?)",C,symbol,qty,cost);
 f.run("INSERT INTO exchange_trades VALUES(?,?,?,?,?,2,0,?,?,?,?,0,0,0)",trade,symbol,price,qty,legacyAt,bid,ask,B,C);
 const prior=f.snapshot();
 const audit=expected=>f.check({reconciled:true,shortDifference:0,difference:0,shortSold:qty,preIssueVolume:qty,preIssueShortSold:qty,...expected},symbol);
 await audit({listingStatus:'trial',issued:0,longHoldings:qty,shortDebt:qty,netShares:0,tradeCount:1,tradeVolume:qty,pendingShort:1,shortProceedsCents:cost,shortCollateralCents:cost,pendingShortCollateralCents:price});
 f.conserve(0,symbol);
 const repeated=await f.good('/api/exchange/order',{orderId:ask,symbol,side:'short',quantity:1000,priceCents:price},session(C));
 assert.equal(repeated.replayed,true);
 assert.deepEqual(f.snapshot(),prior);
 const beforeListing=(await f.good('/api/paper/account',undefined,session(C))).balanceSheet;
 assert.equal(beforeListing.estimate,undefined,'never mark an unissued short at IPO');
 const ipo=f.cmd('ipo',100000,10000,{symbol});
 await f.post(ipo);await f.post(ipo,{},true);
 await f.reject(f.cmd('ipo',100000,10000,{symbol}),409);
 await audit({issued:100000,available:100000,longHoldings:100999,shortDebt:999,netShares:100000,circulating:0});
 assert.deepEqual(f.snapshot().exchange_trades,prior.exchange_trades);
 assert.deepEqual(f.snapshot().exchange_short_positions,prior.exchange_short_positions);
 assert.deepEqual(f.pos(B,symbol),stock);
 const sheet=async k=>(await f.good('/api/paper/account',undefined,session(k))).balanceSheet;
 const partial=await sheet(C);
 assert.equal(partial.unrealizedCents,null);assert.equal(partial.knownUnrealizedCents,null);
 assert.equal(partial.estimate.totalLiabilitiesCents,9990000);
 assert.equal(partial.estimate.unrealizedCents,-499500);
 assert.equal((await sheet(B)).estimate.unrealizedCents,499500);
 const path='/api/exchange/order',trial={symbol,trialSeason:159},book=()=>f.good('/api/exchange/book?symbol=TW10');
 const rejectShort=()=>f.reject({...trial,orderId:randomUUID(),side:'short',shortMarginPct:100,priceCents:price,quantity:1},409,session(D),origin,path);
 await rejectShort();
 assert.deepEqual((await book()).asks,[]);
 assert.equal((await book()).shortAllowed,false);
 const incoming=(await f.order(D,'buy',1,price,trial)).order;
 assert.equal(incoming.filled,0);
 assert.equal(f.bookOrder(ask).remaining,1);
 await rejectShort();
 const cancel=(k,orderId)=>f.good('/api/exchange/cancel',{orderId},session(k));
 await cancel(D,incoming.orderId);
 // A cover parks debt, never freeing the shares for a second cover.
 const parked=(await f.order(C,'cover',999,price,trial)).order;
 assert.deepEqual(await sheet(C).then(s=>s.estimate.netEquityCents),partial.estimate.netEquityCents);
 await audit({shortDebt:999,coverReserved:999,shortProceedsCents:cost});
 f.conserve(100000,symbol);
 await f.order(B,'sell',100,price,trial);
 await audit({shortDebt:899,coverReserved:899,shortProceedsCents:899*price,longHoldings:100899,tradeVolume:1099,covered:100});
 await cancel(C,parked.orderId);
 await audit({shortDebt:899,coverReserved:0,pendingShort:1});
 await f.order(B,'sell',899,9600,trial);
 await audit({longHoldings:100000,sellReserved:899,shortDebt:899});
 await f.order(C,'cover',899,9600,trial);
 await audit({longHoldings:100000,sellReserved:0,shortDebt:0,shortProceedsCents:0,covered:999,tradeCount:3});
 f.conserve(100000,symbol);
 // A pre-IPO ask cannot reappear when the symbol receives its first mark.
 f.state.trial=false;
 assert.equal((await book()).shortAllowed,true);
 assert.deepEqual((await book()).asks,[]);
 assert.equal((await f.order(D,'buy',1,price,{symbol})).order.filled,0);
 const cashBeforeCancel=f.account(C).balance_cents;
 await cancel(C,ask);
 assert.equal(f.account(C).balance_cents,cashBeforeCancel+price);
 assert.equal(f.account(C).balance_cents,10000000-899*100);
 f.conserve(100000,symbol);
 await audit({pendingShort:0,listingStatus:'listed',shortCollateralCents:0,pendingShortCollateralCents:0});
 assert.equal(f.one('SELECT COUNT(*) AS n FROM exchange_issuance').n,1);
});

test('Synthetic financing and borrowing do not create or retire peer-delivered spot shares',async t=>{
 const f=setup(t),symbol='NAGI';
 await f.post(f.cmd('ipo',100000));
 const lot=(kind,quantity)=>({kind,symbol,quantity,basis:quantity*10000,interestBasis:0,interest:0,collateral:0,loan:0});
 f.run('UPDATE paper_accounts SET revision=4 WHERE account_id=?',B);
 f.run('UPDATE paper_accounts SET revision=1 WHERE account_id=?',C);
 const lots=[lot('financed',5),lot('marginShort',2),lot('borrowed',4),lot('borrowShort',3)];
 f.run('INSERT INTO paper_margin_state VALUES(?,?,4,?)',B,JSON.stringify({v:1,creditExtra:0,sblExtra:0,lots}),now);
 let rev=0;
 for(const [action,n] of [['finance_buy',5],['margin_short',2],['borrow',7],['borrow_sell',3]])
  f.run("INSERT INTO paper_margin_orders VALUES(?,?,?,?,?,10000,?,?,?,?,'{}')",B,randomUUID(),action,symbol,n,now,now,++rev,'8'.repeat(64));
 f.run("INSERT INTO paper_daytrade_positions VALUES(?,?,'2027-01-02',6,60000,60000)",C,symbol);
 f.run("INSERT INTO paper_daytrade_orders VALUES(?,?,?,'sell_first',6,10000,?,?,'2027-01-02',0,0,1)",C,randomUUID(),symbol,now,now);
 const before=f.snapshot();
 await f.check({longHoldings:100000,netShares:100000,shortDebt:0,financed:5,marginShort:2,borrowed:4,borrowShort:3,daytradeShort:6,reconciled:true});
 assert.deepEqual(f.snapshot(),before);
 f.run("UPDATE paper_margin_orders SET quantity=9 WHERE action='borrow'");
 await f.check({netShares:100000,difference:0,reconciled:false});
});

test('Detect liability discrepancies by account, even if aggregate debt still matches',async t=>{
 const f=setup(t);
 await f.post(f.cmd('ipo',10));
 await f.order(B,'short',5,10000);await f.order(C,'buy',5,10000);
 await f.check({shortDebt:5,shortProceedsCents:50000,shortSold:5,longHoldings:15,reconciled:true});
 f.run("UPDATE exchange_short_positions SET account_id=?",D);
 await f.check({shortDebt:5,shortDifference:0,difference:0,reconciled:false});
 f.run("UPDATE exchange_short_positions SET account_id=?,proceeds_cents=49999",B);
 await f.check({shortProceedsCents:49999,shortDifference:0,difference:0,reconciled:false});
 f.run("UPDATE exchange_short_positions SET quantity=4");
 await f.check({shortDebt:4,shortDifference:1,netShares:11,difference:1,reconciled:false});
});


test('TW10 999 shares at 95 locks 94,905 twice, then closes at 100 without duplicate debits',async t=>{
 const f=setup(t,{shortCash:20000000}),symbol='TW10',price=9500,qty=999,cost=price*qty;
 const account=()=>f.good('/api/paper/account',undefined,session(C));
 await f.post(f.cmd('ipo',100000,10000,{symbol}));
 await f.order(B,'buy',qty,price,{symbol});
 const ticket={symbol,side:'short',priceCents:price,quantity:qty,orderId:randomUUID(),shortMarginPct:100};
 const open=await f.good('/api/exchange/order',ticket,session(C));
 assert.equal(open.order.filled,qty);
 const snap=f.snapshot();
 assert.equal((await f.good('/api/exchange/order',{...ticket,shortMarginPct:undefined},session(C))).replayed,true);
 assert.deepEqual(f.snapshot(),snap);
 const active=await account(),short=active.orderbook.shorts.find(p=>p.symbol===symbol);
 assert.equal(active.balanceCents,10509500);assert.equal(active.realizedCents,0);
 assert.equal(short.quantity,qty);assert.equal(short.proceedsCents,cost);
 assert.equal(short.collateralCents,cost);assert.equal(short.pendingCollateralCents,0);
 assert.equal(active.orderbook.shortCollateralCents,cost);
 assert.equal(active.orderbook.pendingShortCollateralCents,0);
 const s=active.balanceSheet;
 assert.equal(s.assets.bookShortCollateralCents,cost);assert.equal(s.assets.bookShortProceedsCents,cost);
 assert.equal(s.assets.orderShortEscrowCents,0);assert.equal(s.assets.orderBuyEscrowCents,0);
 assert.equal(s.liabilities.bookShortCoverCents,9990000);
 assert.equal(s.totalAssetsCents,29490500);assert.equal(s.netEquityCents,19500500);
 assert.equal(s.unrealizedCents,-499500);
 await f.check({shortCollateralCents:cost,shortDebt:qty,shortProceedsCents:cost,reconciled:true,netShares:100000},symbol);
 f.conserve(100000,symbol);
 const cover=(await f.order(C,'cover',qty,10000,{symbol})).order;
 assert.equal(cover.remaining,qty);assert.equal(f.bookOrder(cover.orderId).reserved_cash,0);
 const parked=await account();
 assert.equal(parked.balanceCents,10509500);
 assert.equal(parked.balanceSheet.assets.bookShortCollateralCents,cost);
 assert.equal(parked.orderbook.shorts[0].reservedQuantity,qty);
 assert.equal(parked.orderbook.shorts[0].availableQuantity,0);
 f.conserve(100000,symbol);
 await f.order(B,'sell',qty,10000,{symbol});
 const flat=await account();
 assert.equal(flat.balanceCents,19500500);assert.equal(flat.realizedCents,-499500);
 assert.equal(flat.orderbook.shortCollateralCents,0);assert.equal(flat.orderbook.shorts.length,0);
 assert.equal(flat.balanceSheet.netEquityCents,19500500);
 assert.equal(flat.balanceSheet.assets.bookShortCollateralCents,0);
 assert.equal(flat.balanceSheet.assets.bookShortProceedsCents,0);
 assert.equal(flat.balanceSheet.liabilities.bookShortCoverCents,0);
 await f.check({covered:qty,shortDebt:0,reconciled:true,shortCollateralCents:0,netShares:100000},symbol);
 f.conserve(100000,symbol);
});

test('Cover consumes the two posted amounts before cash, releases only filled shares, and refunds unused escrow',async t=>{
 const f=setup(t,{shortCash:29999});
 await f.post(f.cmd('ipo',10));
 await f.order(C,'short',2,10000);
 await f.order(B,'buy',2,10000);
 const insufficient={symbol:'NAGI',side:'cover',quantity:2,priceCents:25000,shortMarginPct:100,orderId:randomUUID()};
 await f.reject(insufficient,409,session(C),origin,'/api/exchange/order');
 assert.equal(f.account(C).balance_cents,9999);
 const cover=(await f.order(C,'cover',2,24000)).order;
 assert.equal(f.bookOrder(cover.orderId).reserved_cash,8000);
 assert.equal(f.account(C).balance_cents,1999);
 f.conserve(10);
 await f.order(B,'sell',1,24000);
 assert.equal(f.bookOrder(cover.orderId).reserved_cash,4000);
 assert.equal(f.account(C).balance_cents,1999);
 assert.equal(f.account(C).realized_cents,-14000);
 await f.check({shortDebt:1,coverReserved:1,shortCollateralCents:10000,reconciled:true});
 f.conserve(10);
 await f.good('/api/exchange/cancel',{orderId:cover.orderId},session(C));
 assert.equal(f.account(C).balance_cents,5999);
 await f.order(B,'sell',1,9000);
 await f.order(C,'cover',1,25000);
 assert.equal(f.account(C).realized_cents,-13000);
 assert.equal(f.account(C).balance_cents,16999);
 f.conserve(10);
});

test('A 30,001-cent short covered in three 20,001-cent fills never needs a second cent of escrow',async t=>{
 const f=setup(t,{shortCash:30002});
 await f.post(f.cmd('ipo',10));
 await f.order(C,'short',2,10000);await f.order(C,'short',1,10001);
 await f.order(B,'buy',3,10001);
 assert.equal(f.account(C).balance_cents,1);
 const o=(await f.order(C,'cover',3,20001)).order;
 assert.equal(f.bookOrder(o.orderId).reserved_cash,1);
 assert.equal(f.account(C).balance_cents,0);
 for(const [left,reserve,basis] of [[2,0,20001],[1,1,10000],[0,0,0]]){
  await f.order(B,'sell',1,20001);
  assert.equal(f.bookOrder(o.orderId).remaining,left);
  assert.equal(f.bookOrder(o.orderId).reserved_cash,reserve);
  assert.equal(f.account(C).balance_cents,0);
  await f.check({shortDebt:left,shortCollateralCents:basis,shortProceedsCents:basis,reconciled:true});
  f.conserve(10);
 }
 assert.equal(f.account(C).realized_cents,-30002);
});

test('The six issuer lots never enter the personal view, even with a pre-existing TW10 short',async t=>{
 const f=setup(t,{cash:20000000});
 f.state.trial=f.state.fullTrial=true;
 for(const symbol of symbols)await f.post(f.cmd('ipo',100000,symbol==='NAGI2'?5408:10000,{symbol}));
 f.run("UPDATE paper_accounts SET balance_cents=10509500,revision=revision+1 WHERE account_id=?",A);
 f.run("INSERT INTO exchange_short_positions VALUES(?,'TW10',999,9490500)",A);
 const read=async()=>f.good('/api/paper/account',undefined,session(A));
 const original=f.snapshot(),v=await read(),s=v.balanceSheet,e=s.estimate;
 assert.equal(s.complete,false);assert.equal(s.knownAssetsCents,29490500);
 assert.equal(s.netEquityCents,null);assert.equal(s.knownLiabilitiesCents,0);assert.equal(s.knownUnrealizedCents,null);
 assert.equal(v.orderbook.netCents,null);
 assert.deepEqual(e.trialMarks.map(m=>m.symbol).sort(),['TW10']);
 assert.ok(e.trialMarks.every(m=>m.priceCents===10000&&m.at===now));
 assert.equal(e.totalAssetsCents,29490500);assert.equal(e.totalLiabilitiesCents,9990000);
 assert.equal(e.unrealizedCents,-499500);assert.equal(e.netEquityCents,19500500);
 assert.equal(v.balanceCents,10509500);assert.equal(v.realizedCents,0);
 assert.equal(v.products.filter(q=>q.cents===null).length,3);
 assert.equal(v.positions.filter(p=>p.quantity).length,0);
 assert.deepEqual(f.snapshot(),original);
 await f.post(f.cmd('sell',100,10400,{symbol:'JS5'}),{remaining:100});
 const held=await read();assert.equal(held.orderbook.reservedShares.length,0);
 assert.equal(held.balanceSheet.estimate.netEquityCents,e.netEquityCents);
 f.state.badTrial=true;
 const broken=(await read()).balanceSheet;assert.equal(broken.estimate,undefined);
 assert.equal(broken.complete,false);assert.deepEqual(broken.missingSymbols,['TW10']);
 assert.equal(broken.netEquityCents,null);assert.equal(broken.knownUnrealizedCents,null);
 f.state.badTrial=f.state.trial=f.state.fullTrial=false;
 const listed=(await read()).balanceSheet;
 assert.equal(listed.estimate,undefined);assert.equal(listed.complete,true);assert.equal(listed.netEquityCents,e.netEquityCents);
 f.state.trial=f.state.fullTrial=true;f.state.at=now+800000;
 const stale=(await read()).balanceSheet;assert.equal(stale.estimate,undefined);assert.equal(stale.complete,false);
});

test('Issuer personal session cannot access inventory, withdraw a broker order, cross own wallet or receive broker funds',async t=>{
 const f=setup(t,{initial:3}),original=f.account(A);
 await f.post(f.cmd('ipo',100000));
 const sale=f.cmd('sell',30);await f.post(sale);
 const privateOrder='/api/exchange/order';
 await f.reject({side:'sell',symbol:'NAGI',quantity:4,priceCents:10000,orderId:randomUUID()},409,session(A),origin,privateOrder);
 await f.reject({side:'buy',symbol:'NAGI',quantity:1,priceCents:10000,orderId:randomUUID()},409,session(A),origin,privateOrder);
 await f.reject({orderId:sale.issueId},404,session(A),origin,'/api/exchange/cancel');
 assert.equal((await f.request('/api/paper/account',undefined,session(W))).status,403);
 await f.order(B,'buy',30,10000);
 assert.equal(f.account(W).balance_cents,300000);
 assert.deepEqual(f.account(A),original);
 assert.equal(f.pos(A).quantity,3);
 assert.equal(f.pos(W).quantity,99970);
 const ownBid=await f.order(A,'buy',1,10000);
 await f.reject(f.cmd('sell',1,10000),409);
 await f.good('/api/exchange/cancel',{orderId:ownBid.order.orderId},session(A));
 await f.order(A,'sell',1,10000);
 await f.reject(f.cmd('buyback',1,10000),409);
 await f.order(C,'buy',1,10000);
 assert.equal(f.account(A).balance_cents,original.balance_cents+10000);
 assert.equal(f.account(A).realized_cents,2000);
 assert.equal(f.account(W).balance_cents,300000);
 f.conserve(100000);
});
