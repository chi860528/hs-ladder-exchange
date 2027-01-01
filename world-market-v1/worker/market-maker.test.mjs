import {createNativeSchema,exportNativeLedger,restoreNativeLedger} from '../test-support/native-backup.mjs';
// Offline D1 integration tests. All identities, ledger entries and snapshots
// are synthetic. No network, worker deployment or live accounts are involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import trading,{runMarketMaker} from './account-runtime.mjs';
import {DDL,TRIGGERS} from './ddl.mjs';
import {BOOK_MARGIN_DDL} from './book-margin.mjs';

const origin='https://fixture.invalid';
const owner='a'.repeat(64),retail='b'.repeat(64),second='c'.repeat(64),broker='0'.repeat(64);
const key='T'.repeat(43),hash=createHash('sha256').update(key).digest('hex');
const initial=Date.parse('2027-01-01T16:46:22+08:00'),listed=initial-3600000;
const prices={NAGI:9772,NAGIR:10228,NAGI2:5161,JS5:10111,SHAXY:9992,TW10:10004};
const symbols=Object.keys(prices);
const sum=(rows,value)=>rows.reduce((n,r)=>n+value(r),0);

function snapshots(state){
 const at=state.at,p=state.prices;
 const product=symbol=>{
  if(state.trial&&['JS5','SHAXY','TW10'].includes(symbol)){
   const pending=symbol==='TW10'?{size:10,candidateSeason:159,selectionWaiting:true,coverage:0,candidateCount:6}:
    {lookup:symbol==='JS5'?'js5':'Shaxy',regions:{}};
   return {symbol,asOf:at,at:null,price:null,phase:'pre-ipo',status:'pending',listing:null,...pending};
  }
  return {symbol,at,price:p[symbol]/100,quoteSeason:159,phase:'listed',status:'active',
   listing:{seriesId:symbol+':159',season:159,initialPrice:100,at:listed}};
 };
 return {
  '/api/market':{source:'official-ladder-v1',syncedAt:at,feed:{season:159,fresh:true,quoteAt:at,observedAt:at,
   settlement:{openedAt:listed},long:{price:p.NAGI/100},inverse:{price:p.NAGIR/100},
   inverseSeriesId:'159:'+listed,regions:[{region:'AP',status:'found',rank:8,weight:1,observedAt:at}]}},
  '/api/summary':{collector:'recent',storage:'connected',asOf:at,linked:{...product('NAGI2'),symbol:'NAGIL',
   stockExposure:2,indexExposure:0,listing:{seriesId:'NAGI2-IPO-2027',season:159,at:listed,
    initialPrice:54.08,shareExposure:2,indexExposure:0}}},
  '/api/products':{asOf:at,products:{JS5:product('JS5'),SHAXY:product('SHAXY'),TW10:product('TW10')}}
 };
}

function setup(t,{quantity=100000,cash=10_000_000_000,issued=symbols,fullNative=false,restored=null,clock=null}={}){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const state=clock??{now:initial,at:initial-1000,prices:{...prices}};
 // A restart shares the same simulated clock and network guard, never a database.
 if(!clock){
  t.mock.method(Date,'now',()=>state.now);
  t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected external fetch')});
 }
 if(restored){
  restoreNativeLedger(db,restored);
 }else{
  if(fullNative)createNativeSchema(db);
  else{
   for(const sql of [...DDL,...TRIGGERS,...BOOK_MARGIN_DDL])db.exec(sql);
  }
  db.exec("INSERT INTO exchange_state VALUES(1,0,'initial')");
 }
 const one=(sql,...args)=>db.prepare(sql).get(...args);
 const all=(sql,...args)=>db.prepare(sql).all(...args);
 const run=(sql,...args)=>db.prepare(sql).run(...args);
 function prepare(sql,args=[]){
  return {bind:(...params)=>prepare(sql,params),first:async()=>one(sql,...args)??null,
   all:async()=>({success:true,results:all(sql,...args)}),
   run:()=>({success:true,meta:{changes:Number(run(sql,...args).changes)}})};
 }
 const DB={prepare,async batch(writes){
  db.exec('BEGIN');
  try{const out=writes.map(s=>s.run());db.exec('COMMIT');return out}
  catch(e){db.exec('ROLLBACK');throw e}
 }};
 const env={DB,PUBLISH_KEY_SHA256:hash,NATIVE_MARKET:true,BROKER_OWNER:owner,BOOK_MARGIN:'active',
  AUTO_MAKER:true,MARKET_FETCH:async url=>{
   const path=new URL(url).pathname;
   const data=snapshots(state)[path];assert.ok(data,path);
   return Response.json(data);
  }};
 if(!restored){
  const inventory={};
  for(const symbol of issued){
   const price=symbol==='NAGI2'?5408:10000,costCents=quantity*price;
   inventory[symbol]={quantity,costCents,lots:[{day:'2027-01-01',source:'issuance',quantity,costCents}]};
   run("INSERT INTO exchange_issuance VALUES(?,?,?,?,?,?,?,?,?,?,'linheng0310')",
    symbol,randomUUID(),owner,quantity,price,costCents,price,listed,listed,Object.keys(inventory).length);
  }
  const wallet=(id,funds,positions={})=>run(
   "INSERT INTO paper_accounts VALUES(?,?,?,?,0,'initial',?)",id,id===broker?issued.length:0,
   funds,JSON.stringify(positions),listed);
  wallet(broker,cash,inventory);wallet(retail,100_000_000);wallet(second,100_000_000);wallet(owner,10_000_000);
  run("INSERT INTO paper_identity VALUES(?,'linheng0310',?)",owner,initial-1000);
 }
 const account=id=>one('SELECT * FROM paper_accounts WHERE account_id=?',id);
 const orders=()=>all("SELECT * FROM exchange_orders WHERE status='open' ORDER BY order_id");
 const byId=id=>one('SELECT * FROM exchange_orders WHERE order_id=?',id);
 const trades=()=>all('SELECT * FROM exchange_trades ORDER BY seq,match_no');
 const tick=()=>runMarketMaker(env,state.now);
 function session(account){
  const raw=Buffer.from(JSON.stringify({v:1,account,iat:state.now-1000,exp:state.now+899000,nonce:'fixture'})).toString('base64url');
  return raw+'.'+createHmac('sha256',hash).update('paper-v1:session:'+raw).digest('base64url');
 }
 async function request(path,body,auth,expected=200){
  const headers={origin,'content-type':'application/json'};
  if(auth)headers.authorization='Bearer '+auth;
  const req=new Request(origin+'/api/exchange/'+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  const r=await trading.fetch(req,env,{}),data=await r.json();
  assert.equal(r.status,expected,path+' '+JSON.stringify(data));
  return data;
 }
 const book=symbol=>request('book?symbol='+symbol);
 const order=async(side,n,priceCents,who=retail)=>(
  await request('order',{symbol:'NAGI2',side,quantity:n,priceCents,orderId:randomUUID()},session(who))).order;
 const trialShort=symbol=>request('order',{symbol,side:'short',quantity:1,priceCents:9999,
  orderId:randomUUID(),shortMarginPct:100,trialSeason:159},session(retail),409);
 async function manualAsk(n,priceCents){
  const id=randomUUID();
  await request('capital',{symbol:'NAGI2',action:'sell',quantity:n,priceCents,issueId:id,
   revision:account(broker).revision,confirmed:true},key);
  return byId(id);
 }
 const originalOwner=account(owner);
 // Inspect the underlying ledger independently of the book and issuer views.
 async function conserve(){
  const wallets=all('SELECT * FROM paper_accounts');
  const rows=all('SELECT * FROM exchange_orders');
  assert.deepEqual(account(owner),originalOwner,'personal issuer account changed');
  assert.equal(sum(wallets,a=>a.balance_cents)+sum(rows,o=>o.reserved_cash),cash+210_000_000);
  assert.ok(wallets.every(a=>a.balance_cents>=0));
  assert.equal(one('SELECT COUNT(*) n FROM exchange_capital_events').n,0,'automatic trades are not treasury transactions');
  assert.ok(trades().every(x=>x.buy_account!==x.sell_account));
  for(const o of rows){
   const n=o.status==='open'?o.remaining:0;
   assert.equal(o.reserved_cash,o.side==='buy'?n*o.price_cents:0);
   assert.equal(sum(JSON.parse(o.reserved_lots),l=>l.quantity),o.side==='sell'?n:0);
  }
  for(const symbol of symbols){
   const held=sum(wallets,a=>JSON.parse(a.positions_json)[symbol]?.quantity??0);
   const parked=sum(rows.filter(o=>o.symbol===symbol),o=>sum(JSON.parse(o.reserved_lots),l=>l.quantity));
   assert.equal(held+parked,issued.includes(symbol)?quantity:0,symbol+' shares');
  }
  const view=await request('issuer',undefined,key);
  for(const p of view.products)assert.equal(p.capital.reconciled,true,p.symbol+' reconciliation');
 }
 return {db,state,env,account,orders,byId,trades,tick,book,order,manualAsk,trialShort,conserve,run,session,request,all};
}

function checkBook(book,price){
 assert.equal(book.reference?.priceCents??book.trial?.priceCents,price,book.symbol);
 for(const [side,direction] of [['asks',1],['bids',-1]]){
  const start=side==='asks'?price:price-1;
  assert.deepEqual(book[side].map(v=>v.priceCents),Array.from({length:5},(_,i)=>start+direction*i),book.symbol+' '+side);
  assert.ok(book[side].every(v=>v.orders===1&&v.quantity>0),book.symbol+' duplicate or empty level');
 }
}

test('six funded books show five real levels per side, retain priority on retry and reprice on a new mark',async t=>{
 const f=setup(t);
 await f.tick();
 const original=f.orders();
 assert.equal(original.length,60);
 assert.ok(original.every(o=>o.account_id===broker));
 for(const symbol of symbols)checkBook(await f.book(symbol),prices[symbol]);
 await f.tick();
 assert.deepEqual(f.orders(),original);
 await f.conserve();
 f.state.now+=60000;f.state.at=f.state.now;
 f.state.prices.NAGI2+=17;
 await f.tick();
 for(const symbol of symbols)checkBook(await f.book(symbol),f.state.prices[symbol]);
 assert.equal(f.orders().length,60);
 assert.deepEqual(f.trades(),[],'replacing the broker quotes must never create volume');
 await f.conserve();
});

test('a resting retail buy for 9,500 shares at 51.61 can fill against a later funded broker ask',async t=>{
 const f=setup(t);
 // Keep the retail order in the book before the first automatic pass.
 f.env.AUTO_MAKER=false;
 const o=await f.order('buy',9500,5161);
 assert.equal(o.filled,0);assert.equal(o.reservedCashCents,49_029_500);
 f.env.AUTO_MAKER=true;
 await f.tick();
 const after=f.byId(o.orderId),filled=9500-after.remaining;
 assert.ok(filled>0&&filled<=9500);
 assert.equal(after.reserved_cash,after.remaining*5161);
 assert.equal(JSON.parse(f.account(retail).positions_json).NAGI2.quantity,filled);
 const sales=f.trades();
 assert.equal(sum(sales,s=>s.quantity),filled);
 assert.ok(sales.every(s=>s.buy_order===o.orderId&&s.sell_account===broker&&s.price_cents===5161));
 await f.conserve();
});

test('a retail round trip uses real shares, broker cash and ordinary spot inventory, without a treasury buyback',async t=>{
 const f=setup(t);
 await f.tick();
 const b=await f.book('NAGI2');
 const n=Math.min(12,b.asks[0].quantity,b.bids[0].quantity);
 const cash=f.account(retail).balance_cents;
 assert.equal((await f.order('buy',n,5161)).filled,n);
 assert.equal((await f.order('sell',n,5160)).filled,n);
 assert.equal(f.account(retail).balance_cents,cash-n);
 assert.equal(f.account(retail).realized_cents,-n);
 assert.deepEqual(f.trades().map(s=>[s.buy_account,s.sell_account,s.price_cents,s.quantity]),
  [[retail,broker,5161,n],[broker,retail,5160,n]]);
 await f.conserve();
 f.state.now+=800000;
 await f.tick();
 assert.equal(f.orders().length,0);
 assert.equal(JSON.parse(f.account(broker).positions_json).NAGI2.quantity,100000);
 f.state.at=f.state.now;
 await f.tick();
 checkBook(await f.book('NAGI2'),5161);
 await f.conserve();
});

test('expired quotes release automatic reservations, leaving broker and viewer manual orders intact',async t=>{
 const f=setup(t);
 f.env.AUTO_MAKER=false;
 const ask=await f.manualAsk(21,5300);
 const bid=await f.order('buy',27,5050),original=f.byId(bid.orderId);
 f.env.AUTO_MAKER=true;
 await f.tick();
 assert.ok(f.orders().length>2);
 f.state.now+=480001;
 await f.tick();
 assert.equal(f.orders().filter(o=>o.symbol==='NAGI2').length,2,'eight-minute NAGI2 expiry');
 checkBook(await f.book('NAGI'),prices.NAGI);
 f.state.now+=240000;
 await f.tick();
 assert.equal(f.orders().length,2);
 assert.deepEqual(f.byId(ask.order_id),ask);
 assert.deepEqual(f.byId(bid.orderId),original);
 assert.equal(f.account(broker).balance_cents,10_000_000_000);
 await f.conserve();
});

test('low inventory, empty broker cash and missing IPOs do not create unfunded depth',async t=>{
 const f=setup(t,{issued:['NAGI2'],quantity:7,cash:0});
 await f.tick();
 const rows=f.orders();
 assert.ok(rows.every(o=>o.symbol==='NAGI2'&&o.side==='sell'));
 assert.ok(sum(rows,o=>o.remaining)<=7);
 assert.equal(f.account(broker).balance_cents,0);
 await f.conserve();
});

test('an earlier manual ask at the same price fills first and the remaining automatic ask is executable',async t=>{
 const f=setup(t);
 f.env.AUTO_MAKER=false;
 const ask=await f.manualAsk(3,5161);
 f.env.AUTO_MAKER=true;
 await f.tick();
 const b=await f.book('NAGI2');
 assert.equal(b.asks[0].priceCents,5161);
 assert.ok(b.asks[0].quantity>=4);
 const receipt=await f.order('buy',4,5161);
 assert.equal(receipt.filled,4);
 const tape=f.trades();
 assert.equal(tape[0].sell_order,ask.order_id);
 assert.deepEqual(tape.map(x=>x.quantity),[3,1]);
 assert.equal(f.byId(ask.order_id).status,'filled');
 await f.conserve();
});

test('withdrawing a stale automatic book never cancels a retail order below the market',async t=>{
 const f=setup(t);
 await f.tick();
 const bid=await f.order('buy',9500,5100);
 assert.equal(bid.filled,0);
 const original=f.byId(bid.orderId);
 f.state.now+=900000;
 await f.tick();
 assert.deepEqual(f.orders(),[original]);
 assert.deepEqual(f.trades(),[]);
 await f.conserve();
});

test('zero starting cash: both queued NAGI2 buyers fill before proceeds fund all three listed and three trial books',async t=>{
 const f=setup(t,{cash:0});
 f.state.trial=true;
 f.env.AUTO_MAKER=false;
 const first=await f.order('buy',9500,5161);
 f.state.now+=1000;
 const next=await f.order('buy',5000,5161,second);
 assert.equal(first.filled+next.filled,0);
 assert.equal(f.account(broker).balance_cents,0);
 f.env.AUTO_MAKER=true;
 await f.tick();
 const tape=f.trades();
 for(const [o,who,n] of [[first,retail,9500],[next,second,5000]]){
  assert.equal(f.byId(o.orderId).status,'filled');
  assert.equal(f.byId(o.orderId).reserved_cash,0);
  assert.equal(sum(tape.filter(x=>x.buy_order===o.orderId),x=>x.quantity),n);
  assert.equal(JSON.parse(f.account(who).positions_json).NAGI2.quantity,n);
  assert.equal(f.account(who).balance_cents,100_000_000-n*5161);
 }
 assert.deepEqual([...new Set(tape.map(x=>x.buy_order))],[first.orderId,next.orderId]);
 assert.ok(tape.every(x=>x.symbol==='NAGI2'&&x.price_cents===5161&&x.sell_account===broker));
 const reserved=sum(f.orders().filter(o=>o.account_id===broker),o=>o.reserved_cash);
 assert.ok(reserved>0);
 assert.equal(f.account(broker).balance_cents+reserved,14500*5161);
 for(const symbol of symbols){
  const b=await f.book(symbol);
  if(['JS5','SHAXY','TW10'].includes(symbol)){
   assert.equal(b.reference,null);
   assert.equal(b.trial.season,159);
   assert.equal(b.shortAllowed,false);
   checkBook(b,10000);
   assert.equal((await f.trialShort(symbol)).code,'SHORT_UNAVAILABLE');
  }else checkBook(b,prices[symbol]);
 }
 assert.deepEqual(f.trades(),tape);
 await f.conserve();
});

for(const side of ['buy','sell'])test('changed NAGI2 mark hides and blocks old automatic '+(side==='buy'?'asks':'bids')+' before the next tick',async t=>{
 const f=setup(t);
 await f.tick();
 checkBook(await f.book('NAGI2'),5161);
 if(side==='sell')assert.equal((await f.order('buy',1,5161)).filled,1);
 const tape=f.trades();
 f.state.now+=1000;f.state.at=f.state.now;
 f.state.prices.NAGI2=side==='buy'?5178:5144;
 const b=await f.book('NAGI2');
 assert.equal(b.reference.priceCents,f.state.prices.NAGI2);
 assert.ok([...b.asks,...b.bids].every(v=>v.priceCents<5156||v.priceCents>5165));
 const o=await f.order(side,1,side==='buy'?5161:5160);
 assert.equal(o.filled,0);
 assert.deepEqual(f.trades(),tape);
 await f.conserve();
});

test('a partial buy can be completed by competing refreshes without charging or filling twice',async t=>{
 const f=setup(t,{cash:0});
 await f.tick();
 const {asks,bids}=await f.book('NAGI2');
 assert.deepEqual(bids,[]);
 const n=asks[0].quantity+4500;
 const o=await f.order('buy',n,5161);
 assert.equal(o.filled,asks[0].quantity);
 assert.equal(o.remaining,4500);
 await Promise.all([f.tick(),f.tick()]);
 assert.equal(f.byId(o.orderId).status,'filled');
 assert.equal(sum(f.trades(),x=>x.quantity),n);
 assert.equal(f.account(retail).balance_cents,100_000_000-n*5161);
 checkBook(await f.book('NAGI2'),5161);
 await f.conserve();
});

test('a failed tape write rolls back the entire automatic pass and leaves the resting order available for retry',async t=>{
 const f=setup(t,{cash:0});
 const o=await f.order('buy',9500,5161);
 const before=f.orders(),retailBefore=f.account(retail),brokerBefore=f.account(broker);
 f.run("CREATE TRIGGER fail_tape BEFORE INSERT ON exchange_trades BEGIN SELECT RAISE(ABORT,'fixture rejection'); END");
 await assert.rejects(f.tick(),/fixture rejection/);
 assert.deepEqual(f.orders(),before);
 assert.deepEqual(f.account(retail),retailBefore);
 assert.deepEqual(f.account(broker),brokerBefore);
 assert.deepEqual(f.trades(),[]);
 f.run('DROP TRIGGER fail_tape');
 await f.tick();
 assert.equal(f.byId(o.orderId).status,'filled');
 assert.equal(sum(f.trades(),x=>x.quantity),9500);
 await f.conserve();
});

test('trial orders expire at formal listing even when the first quoted price equals the IPO basis',async t=>{
 const f=setup(t);
 f.state.trial=true;
 await f.tick();
 checkBook(await f.book('TW10'),10000);
 f.state.now+=1000;f.state.at=f.state.now;f.state.trial=false;
 f.state.prices.TW10=10000;
 const b=await f.book('TW10');
 assert.equal(b.reference.priceCents,10000);
 assert.deepEqual([...b.bids,...b.asks],[]);
 await f.tick();
 checkBook(await f.book('TW10'),10000);
 assert.deepEqual(f.trades(),[]);
 await f.conserve();
});

test('repricing a partial fill preserves the order IDs and time priority of untouched levels',async t=>{
 const f=setup(t);
 await f.tick();
 const asks=()=>f.orders().filter(o=>o.side==='sell'&&o.symbol==='NAGI2'&&o.price_cents>5161);
 const deeper=asks();assert.equal(deeper.length,4);
 assert.equal((await f.order('buy',150,5161)).filled,150);
 await f.tick();
 assert.deepEqual(asks(),deeper);
 assert.equal((await f.book('NAGI2')).asks[0].quantity,5000);
 await f.conserve();
});
test('one broken price feed withdraws just its own market; other quotes stay executable',async t=>{
 const f=setup(t);
 await f.tick();
 const fetchPrice=f.env.MARKET_FETCH;
 f.env.MARKET_FETCH=url=>url.endsWith('/summary')?Promise.reject(Error('offline')):fetchPrice(url);
 await f.tick();
 assert.equal(f.orders().length,50);
 assert.ok(f.orders().every(o=>o.symbol!=='NAGI2'));
 for(const sym of symbols.filter(s=>s!=='NAGI2'))checkBook(await f.book(sym),prices[sym]);
 await f.conserve();
});
test('price moves between quote and commit: queued buyer not charged at a withdrawn price',async t=>{
 const f=setup(t,{cash:0});
 const o=await f.order('buy',10,5161);
 let reads=0;const fetchPrice=f.env.MARKET_FETCH;
 f.env.MARKET_FETCH=url=>{
  if(url.endsWith('/summary')&&++reads===2)f.state.prices.NAGI2+=7;
  return fetchPrice(url);
 };
 await f.tick();
 assert.equal(f.byId(o.orderId).remaining,10);
 assert.equal(f.trades().length,0);
 assert.equal((await f.book('NAGI2')).asks[0].priceCents,5168);
 await f.conserve();
});
test('a maker cannot cross the operator or jump over their higher priority order',async t=>{
 const f=setup(t);
 const own=await f.order('buy',5,5162,owner),other=await f.order('buy',7,5161);
 const personal=f.account(owner);
 await f.tick();
 assert.deepEqual(f.trades(),[]);
 assert.equal(f.byId(own.orderId).remaining,5);assert.equal(f.byId(other.orderId).remaining,7);
 assert.equal((await f.book('NAGI2')).asks[0].priceCents,5163);
 assert.deepEqual(f.account(owner),personal);
 await f.request('cancel',{orderId:own.orderId},f.session(owner));
 await f.tick();
 assert.equal(f.byId(other.orderId).status,'filled');
 assert.equal(f.trades()[0].buy_account,retail);
});
test('ordinary broker bids can take listed shorts and return the inventory to the book without losing collateral',async t=>{
 const f=setup(t);
 const intent=(side,n,p)=>f.request('order',{orderId:randomUUID(),side,priceCents:p,quantity:n,symbol:'NAGI2',shortMarginPct:100},f.session(retail));
 // Initially the opening order rests. The next pass must fill it at the
 // original price, then a cover can buy an ask and release the exact margin.
 const short=await intent('short',10,5160);
 await f.tick();
 assert.equal(f.byId(short.order.orderId).remaining,0);
 assert.equal(f.all('SELECT SUM(delta_cents) AS n FROM exchange_short_margin_events')[0].n,51600);
 const cover=await intent('cover',10,5161);
 assert.equal(cover.order.filled,10);
 assert.equal(f.all('SELECT SUM(delta_cents) AS n FROM exchange_short_margin_events')[0].n,0);
 assert.equal(f.account(retail).balance_cents,100_000_000-10);
 await f.tick();
 await f.conserve();
});
test('all 60 active maker orders do not consume the broker manual quota or leak private order ids to viewers',async t=>{
 const f=setup(t);
 await f.tick();
 const ask=await f.manualAsk(5,5400);
 const view=await f.request('issuer',undefined,key);
 assert.equal(view.sellOrders.length,1);assert.equal(view.sellOrders[0].orderId,ask.order_id);
 assert.ok(view.maker.enabled);assert.equal(view.maker.products.length,6);
 for(const p of view.products){
  const m=view.maker.products.find(b=>b.symbol===p.symbol);
  assert.equal(m.asks.length,5);assert.equal(m.bids.length,5);
  assert.equal(sum(m.asks,a=>a.quantity)+(p.symbol==='NAGI2'?5:0),p.capital.reserved);
 }
 const publicBook=JSON.stringify(await f.book('NAGI2'));
 for(const privateData of ['mm:',retail,owner,broker,ask.order_id,'balanceCents','reserved_cash'])assert.ok(!publicBook.includes(privateData));
 await f.conserve();
});

test('the native order acknowledgement includes a second fill from automatic replenishment and same-ID retry is stable',async t=>{
 const f=setup(t,{cash:0});await f.tick();
 f.env.REFILL_AFTER_ORDER=true;
 const payload={orderId:randomUUID(),symbol:'NAGI2',quantity:9500,priceCents:5161,side:'buy'};
 const incoming=await f.request('order',payload,f.session(retail));
 assert.equal(incoming.order.status,'filled');
 assert.equal(incoming.order.filled,9500);
 assert.equal(incoming.order.remaining,0);
 assert.deepEqual(f.trades().map(t=>t.quantity),[5000,4500]);
 const again=await f.request('order',payload,f.session(retail));
 assert.ok(again.replayed);assert.deepEqual(again.order,incoming.order);
 assert.equal(f.trades().length,2);await f.conserve();
});
test('the original receipt survives an interrupted refill; the next tick fills the remainder once',async t=>{
 const f=setup(t,{cash:0});await f.tick();f.env.REFILL_AFTER_ORDER=true;
 t.mock.method(console,'error',()=>{});
 f.run("CREATE TRIGGER fail_refill BEFORE INSERT ON exchange_trades WHEN NEW.quantity=4500 BEGIN SELECT RAISE(ABORT,'fixture interruption'); END");
 const o=await f.order('buy',9500,5161);
 assert.equal(o.filled,5000);assert.equal(o.remaining,4500);
 f.run('DROP TRIGGER fail_refill');
 await f.tick();assert.equal(f.byId(o.orderId).remaining,0);
 assert.deepEqual(f.trades().map(t=>t.quantity),[5000,4500]);
 await f.conserve();
});

test('full native backup/restore preserves equal maker sequence batches, partial fills, canceled orders and restart priority',async t=>{
 const f=setup(t,{fullNative:true});
 await f.tick();
 const initialRows=f.orders();
 assert.equal(initialRows.length,60);
 assert.equal(new Set(initialRows.map(o=>o.created_seq)).size,1,'one maker batch uses one revision');
 assert.equal((await f.order('buy',150,5161)).filled,150);
 await f.tick();
 f.state.now+=60000;f.state.at=f.state.now;f.state.prices.NAGI2+=17;
 await f.tick();
 await f.conserve();
 assert.ok(f.all("SELECT * FROM exchange_orders WHERE status='canceled'").length>0);
 assert.ok(f.trades().length>0);
 const duplicates=f.all("SELECT created_seq,COUNT(*) n FROM exchange_orders GROUP BY created_seq HAVING COUNT(*)>1");
 assert.ok(duplicates.length>0);
 const before=exportNativeLedger(f.db);
 assert.equal(Object.keys(before.rows).length,35);
 const restart=setup(t,{restored:JSON.parse(JSON.stringify(before)),clock:f.state});
 assert.deepEqual(exportNativeLedger(restart.db),before,'every order ID, revision, cash balance, fill and reservation unchanged');
 await restart.conserve();
 const open=restart.orders(),tape=restart.trades(),accounts=restart.all('SELECT * FROM paper_accounts ORDER BY account_id');
 await restart.tick();
 assert.deepEqual(restart.orders(),open,'same quote after restart must not replace valid orders');
 assert.deepEqual(restart.trades(),tape);
 assert.deepEqual(restart.all('SELECT * FROM paper_accounts ORDER BY account_id'),accounts);
 await restart.conserve();
 console.log('PASS native restore retains',duplicates.length,'shared-sequence groups,',open.length,'open and',restart.all("SELECT * FROM exchange_orders WHERE status='canceled'").length,'canceled orders');
});

test('a partially filled manual ask keeps time priority over the same-price maker after restore',async t=>{
 const f=setup(t,{fullNative:true});
 f.env.AUTO_MAKER=false;
 const manual=await f.manualAsk(3,5161);
 f.state.now+=1000;
 f.env.AUTO_MAKER=true;
 await f.tick();
 const maker=f.orders().find(o=>o.symbol==='NAGI2'&&o.side==='sell'&&o.price_cents===5161&&o.order_id!==manual.order_id);
 assert.ok(maker);
 assert.equal((await f.order('buy',1,5161)).filled,1);
 assert.equal(f.byId(manual.order_id).remaining,2);
 assert.equal(f.trades()[0].sell_order,manual.order_id);
 await f.conserve();
 const snapshot=exportNativeLedger(f.db);
 const restart=setup(t,{restored:JSON.parse(JSON.stringify(snapshot)),clock:f.state});
 assert.deepEqual(exportNativeLedger(restart.db),snapshot);
 await restart.tick();
 assert.deepEqual(restart.orders(),f.orders());
 assert.deepEqual(restart.trades(),f.trades());
 assert.equal((await restart.order('buy',3,5161,second)).filled,3);
 assert.deepEqual(restart.trades().map(row=>[row.sell_order,row.quantity]),[
  [manual.order_id,1],[manual.order_id,2],[maker.order_id,1]
 ]);
 assert.equal(restart.byId(manual.order_id).status,'filled');
 assert.equal(restart.byId(maker.order_id).remaining,maker.remaining-1);
 await restart.conserve();
});
