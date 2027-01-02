import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,createHmac} from 'node:crypto';
import worker from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');
for(const n of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+n,import.meta.url),'utf8'));
function stmt(s,args=[]){return {bind(...a){return stmt(s,a)},async run(){return {meta:{changes:Number(db.prepare(s).run(...args).changes)}}},async first(){return db.prepare(s).get(...args)||null},async all(){return{results:db.prepare(s).all(...args)}}}}
const key='T'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),origin='https://dummy.invalid',open=Date.parse('2027-01-01T00:00:00+08:00');
let now=Date.parse('2027-01-02T01:00:00+08:00');
const realNow=Date.now,realFetch=globalThis.fetch;Date.now=()=>now;globalThis.fetch=async()=>new Response('{}',{status:503});
let beforeBatch=null;
const env={PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,async batch(s){if(beforeBatch){const hook=beforeBatch;beforeBatch=null;hook()}db.exec('BEGIN');try{const r=[];for(const x of s)r.push(await x.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}};
const id=n=>String(n).repeat(64),token=k=>{const raw=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'test'})).toString('base64url');return raw+'.'+createHmac('sha256',hash).update('paper-v1:session:'+raw).digest('base64url')};
const req=async(path,body,k,source=origin)=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{'content-type':'application/json',origin:source,...(k?{authorization:'Bearer '+token(k)}:{})}}),env);return {code:r.status,body:await r.json()}};
const good=async(...args)=>{const r=await req(...args);assert.equal(r.code,200,JSON.stringify(r.body));return r.body};
const order=(k,side,quantity,priceCents,orderId=crypto.randomUUID(),symbol='NAGI')=>good('/api/exchange/order',{symbol,side,quantity,priceCents,orderId},k);
const row=k=>db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').get(k);
const pos=k=>JSON.parse(row(k).positions_json).NAGI??{quantity:0,costCents:0,lots:[]};
function seed(k,shares=0,cost=0){db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,realized_cents,created_at) VALUES(?,10000000,?,0,?)').run(k,JSON.stringify(shares?{NAGI:{quantity:shares,costCents:cost,lots:[{day:'2027-01-01',quantity:shares,costCents:cost}]}}:{}),now)}
function quote(fresh=true){db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(now-1000,now,JSON.stringify({fresh,season:159,observedAt:now-1000,quoteAt:now-1000,inverseSeriesId:'inverse-2027',settlement:{openedAt:open+1000},long:{price:100},inverse:{price:100}}))}
try{
 const a=id(1),b=id(2),c=id(3),d=id(4);seed(a,10,80000);seed(b,10,90000);seed(c);seed(d);quote();
 assert.equal((await req('/api/exchange/orders',undefined)).code,401);assert.equal((await req('/api/exchange/book?symbol=NAGI')).code,200);assert.equal((await good('/api/exchange/book?symbol=NAGIL')).symbol,'NAGI2');
 const publicOrigin='https://hs-global-indices.chi860528.workers.dev';
 const fromGlobal=(path,method='GET')=>worker.fetch(new Request(origin+path,{method,headers:{origin:publicOrigin}}),env);
 const crossBook=await fromGlobal('/api/exchange/book?symbol=NAGI');
 assert.equal(crossBook.status,200);
 assert.equal(crossBook.headers.get('access-control-allow-origin'),publicOrigin);
 assert.equal(crossBook.headers.has('access-control-allow-credentials'),false);
 assert.equal((await fromGlobal('/api/exchange/orders')).headers.has('access-control-allow-origin'),false);
 assert.equal((await fromGlobal('/api/exchange/book','POST')).headers.has('access-control-allow-origin'),false);
 assert.equal((await fromGlobal('/api/paper/account')).headers.has('access-control-allow-origin'),false);
 const s1=await order(a,'sell',4,11000),s2=await order(b,'sell',5,10500),s3=await order(a,'sell',2,10500);
 assert.equal(pos(a).quantity,4);assert.equal(pos(b).quantity,5);
 let book=await good('/api/exchange/book?symbol=NAGI');assert.deepEqual(book.asks.map(x=>[x.priceCents,x.quantity]),[[10500,7],[11000,4]]);assert(!JSON.stringify(book).includes(a));assert(!JSON.stringify(book).includes(s1.order.orderId));assert.equal(book.trades.length,0);assert.deepEqual(book.daily,{day:"2027-01-02",volume:0,count:0});
 const own=await good('/api/exchange/orders',undefined,a);assert.equal(own.reservedShares[0].quantity,6);assert.equal(own.reservedShareMarketCents,60000);
 const self=await req('/api/exchange/order',{symbol:'NAGI',side:'buy',quantity:6,priceCents:10500,orderId:crypto.randomUUID()},a);
 assert.equal(self.code,409);assert.equal(self.body.code,'SELF_TRADE');
 assert.equal((await good('/api/exchange/book?symbol=NAGI')).trades.length,0);
 const buyerId=crypto.randomUUID(),buy=await order(c,'buy',6,11000,buyerId);assert.equal(buy.order.status,'filled');assert.equal(pos(c).quantity,6);assert.equal(pos(c).costCents,63000);assert.equal(row(c).balance_cents,9937000);assert.equal(row(b).balance_cents,10052500);assert.equal(row(b).realized_cents,7500);assert.equal(row(a).realized_cents,2500);
 book=await good('/api/exchange/book?symbol=NAGI');assert.deepEqual(book.asks.map(x=>[x.priceCents,x.quantity]),[[10500,1],[11000,4]]);assert.equal(book.trades.length,2);assert.equal(book.lastTrade.quantity,1);assert.deepEqual(book.daily,{day:"2027-01-02",volume:6,count:2});
 assert.equal((await order(c,'buy',6,11000,buyerId)).replayed,true);assert.equal(row(c).balance_cents,9937000);
 const b1=await order(d,'buy',10,10000);assert.equal(row(d).balance_cents,9900000);assert.equal(b1.order.remaining,10);
 assert.equal((await req('/api/exchange/cancel',{orderId:b1.order.orderId},c)).code,404);
 quote(false);assert.equal((await req('/api/exchange/order',{symbol:'NAGI',side:'buy',quantity:1,priceCents:10000,orderId:crypto.randomUUID()},c)).code,409);
 assert.equal((await good('/api/exchange/book?symbol=NAGI')).reference,null);
 await good('/api/exchange/cancel',{orderId:b1.order.orderId},d);assert.equal(row(d).balance_cents,10000000);assert.equal((await good('/api/exchange/cancel',{orderId:b1.order.orderId},d)).replayed,true);
 let c1=await good('/api/exchange/cancel',{orderId:s3.order.orderId},a);assert.equal(c1.order.filled,1);assert.equal(pos(a).quantity,5);assert.equal(pos(a).costCents,40000);
 quote();const cash=row(c).balance_cents,conflict=crypto.randomUUID();beforeBatch=()=>db.prepare('UPDATE paper_accounts SET revision=revision+1 WHERE account_id=?').run(c);
 assert.equal((await req('/api/exchange/order',{symbol:'NAGI',side:'buy',quantity:1,priceCents:11000,orderId:conflict},c)).code,409);assert.equal(row(c).balance_cents,cash);assert.equal(db.prepare('SELECT COUNT(*) n FROM exchange_orders WHERE order_id=?').get(conflict).n,0);
 await order(c,'buy',1,11000,conflict);assert.equal(pos(c).quantity,7);
 assert.equal((await req('/api/exchange/order',{symbol:'NAGI',side:'buy',quantity:1,priceCents:10000,orderId:crypto.randomUUID()},d,'https://evil.invalid')).code,403);
 assert.equal((await req('/api/exchange/order',{symbol:'NAGI',side:'sell',quantity:1000,priceCents:10000,orderId:crypto.randomUUID()},d)).code,409);
 const final=await good('/api/exchange/orders',undefined,c);assert.equal(final.fills.length,3);assert(final.fills.every(f=>f.side==='buy'));assert(!JSON.stringify(final).includes(a));
 // Isolated policy research: extreme prices currently accepted by limit-order rules;
 // this does not change production limits or create a formal fill.
 const seller=id(5),buyer=id(6);seed(seller,1,10000);seed(buyer);
 await order(seller,'sell',1,100000);await order(buyer,'buy',1,100000);
 const stressBook=await good('/api/exchange/book?symbol=NAGI');
 // Earlier asks may fill first; cancel them and replay an isolated extreme price.
 assert.equal(stressBook.reference.priceCents,10000);
 for(const o of [s1.order.orderId]){const r=db.prepare('SELECT status FROM exchange_orders WHERE order_id=?').get(o);if(r.status==='open')await good('/api/exchange/cancel',{orderId:o},a)}
 const pendingExtreme=(await good('/api/exchange/orders',undefined,seller)).orders.find(o=>o.status==='open');
 if(pendingExtreme)await order(buyer,'buy',1,100000);
 const risk=await good('/api/exchange/book?symbol=NAGI');
 assert.equal(risk.lastTrade.priceCents,100000);assert.equal(risk.reference.priceCents,10000);
 // Simulate a preceding Taipei day and verify daily totals ignore it but preserve recent tape.
 db.prepare('UPDATE exchange_trades SET at=? WHERE id=(SELECT id FROM exchange_trades WHERE symbol=? ORDER BY seq,match_no LIMIT 1)').run(now-2*3600000,'NAGI');
 const d0=await good('/api/exchange/book?symbol=NAGI');
 const d1=db.prepare('SELECT COALESCE(SUM(quantity),0) volume,COUNT(*) count FROM exchange_trades WHERE symbol=? AND at>=?').get('NAGI',Date.parse('2027-01-02T00:00:00+08:00'));
 assert.deepEqual(d0.daily,{day:'2027-01-02',volume:d1.volume,count:d1.count});assert.ok(d0.trades.some(t=>t.at< Date.parse('2027-01-02T00:00:00+08:00')));
 console.log('RESEARCH: isolated 100-point ladder reference, 1-share 1,000-point orderbook execution possible (900% deviation); collar policy needs owner review');
 // Every product must pause on a stale observation even when the network
 // timestamp is recent. Valid-until-canceled orders retain priority and escrow.
 const monthEnd=Date.parse('2027-01-31T23:59:49+08:00');
 const allSymbols=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'];
 const markAll=(season,at,observedAt=at)=>{
  const feed={fresh:true,season,observedAt,quoteAt:at,inverseSeriesId:season+':'+at,
   settlement:{openedAt:open+1000},long:{price:100},inverse:{price:100}};
  db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(at,now,JSON.stringify(feed));
  globalThis.fetch=async url=>{
   if(String(url).endsWith('/api/summary'))return Response.json({collector:'recent',asOf:now,
    linked:{symbol:'NAGIL',phase:'listed',status:'active',quoteSeason:season,at,price:54.08,
     stockExposure:2,indexExposure:0,listing:{seriesId:'NAGI2-IPO-2027',season:159,at:open,
      initialPrice:54.08,shareExposure:2,indexExposure:0}}});
   if(String(url).endsWith('/api/products'))return Response.json({asOf:now,
    products:Object.fromEntries(['JS5','SHAXY','TW10'].map(symbol=>[symbol,{
     symbol,price:100,at,phase:'listed',status:'active',
     ...(symbol==='TW10'?{selectionSeason:season}:{quoteSeason:season}),
     listing:{seriesId:symbol+':IPO',initialPrice:100,season:159,at:open}}]))});
   throw Error('unexpected external route');
  };
 };
 const ref=async symbol=>(await good('/api/exchange/book?symbol='+symbol)).reference;
 const expectAll=async valid=>{for(const symbol of allSymbols)assert.equal(!!await ref(symbol),valid,symbol)};
 now=monthEnd+1000;markAll(159,monthEnd);await expectAll(true);
 const buyer7=id(7);seed(buyer7);
 const held=await order(buyer7,'buy',2,9000),withdraw=await order(buyer7,'buy',1,8000);
 now=Date.parse('2027-02-01T00:00:10+08:00');
 await expectAll(false);
 for(const symbol of allSymbols){
  const rejected=await req('/api/exchange/order',{symbol,quantity:1,priceCents:8000,side:'buy',orderId:crypto.randomUUID()},buyer7);
  assert.equal(rejected.code,409,symbol);
 }
 await good('/api/exchange/cancel',{orderId:withdraw.order.orderId},buyer7);
 assert.equal(row(buyer7).balance_cents,10000000-18000);
 markAll(160,monthEnd);await expectAll(false);
 markAll(159,now-1000);await expectAll(false);
 markAll(160,now-1000,monthEnd);assert.equal(await ref('NAGI'),null);assert.equal(await ref('NAGIR'),null);
 markAll(160,now-1000);await expectAll(true);
 assert.equal((await good('/api/exchange/orders',undefined,buyer7)).orders.find(o=>o.orderId===held.order.orderId).status,'open');
 await order(c,'sell',2,9000);assert.equal(pos(buyer7).quantity,2);
 now=Date.parse('2028-01-01T00:00:10+08:00');
 markAll(170,now-1000);await expectAll(false);markAll(171,now-1000);await expectAll(true);
 // Independent NAGIR book. A short crosses two higher-priced bids and
 // leaves a remainder. Reserves must use each real execution price, and
 // any funding shortfall must unwind the ENTIRE match, not just the last fill.
 const sym='NAGIR',shorter=id(8),taker=id(9),broker=id('e');
 seed(shorter);seed(taker);seed(broker);
 db.prepare('INSERT INTO paper_identity VALUES(?,?,?)').run(broker,'linheng0310',now-100);
 const issue=await worker.fetch(new Request(origin+'/api/exchange/capital',{method:'POST',
  headers:{origin,authorization:'Bearer '+key,'content-type':'application/json'},
  body:JSON.stringify({symbol:sym,action:'ipo',quantity:100000,priceCents:10000,issueId:crypto.randomUUID(),revision:0,confirmed:true})}),env);
 assert.equal(issue.status,200,await issue.text());
 const top=(await order(taker,'buy',1,10500,crypto.randomUUID(),sym)).order;
 const second=(await order(taker,'buy',2,10000,crypto.randomUUID(),sym)).order;
 const ask={side:'short',symbol:sym,quantity:4,priceCents:9500,orderId:crypto.randomUUID(),shortMarginPct:100};
 const wallet=db.prepare('UPDATE paper_accounts SET balance_cents=? WHERE account_id=?');
 const bookRows=()=>db.prepare("SELECT * FROM exchange_orders WHERE symbol=? ORDER BY created_seq").all(sym);
 const resting=bookRows(),counterparty=row(taker),bookRevision=()=>db.prepare('SELECT revision FROM exchange_state WHERE id=1').get().revision;
 const checkpoint=bookRevision();
 for(const amount of [37999,39999]){
  wallet.run(amount,shorter);
  const original=row(shorter);
  const den=await req('/api/exchange/order',ask,shorter);
  assert.equal(den.code,409,JSON.stringify(den.body));
  assert.deepEqual(row(shorter),original);assert.deepEqual(row(taker),counterparty);
  assert.deepEqual(bookRows(),resting);assert.equal(bookRevision(),checkpoint);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM exchange_trades WHERE symbol=?").get(sym).n,0);
 }
 wallet.run(40000,shorter);
 beforeBatch=()=>db.prepare('UPDATE paper_accounts SET revision=revision+1 WHERE account_id=?').run(taker);
 assert.equal((await req('/api/exchange/order',ask,shorter)).code,409);
 assert.equal(row(shorter).balance_cents,40000);assert.deepEqual(bookRows(),resting);
 assert.equal(bookRevision(),checkpoint);
 const crossed=await good('/api/exchange/order',ask,shorter);
 assert.equal(crossed.order.filled,3);assert.equal(crossed.order.remaining,1);
 assert.equal(row(shorter).balance_cents,0);
 assert.deepEqual(bookRows().filter(o=>[top.orderId,second.orderId].includes(o.order_id)).map(o=>o.remaining),[0,0]);
 const audit=await good('/api/exchange/orders',undefined,shorter);
 assert.equal(audit.shortCollateralCents,30500);assert.equal(audit.pendingShortCollateralCents,9500);
 assert.equal(audit.shorts[0].proceedsCents,30500);
 assert.deepEqual(audit.fills.map(f=>[f.quantity,f.priceCents]).reverse(),[[1,10500],[2,10000]]);
 const saved=row(shorter);
 assert.equal((await good('/api/exchange/order',{...ask,shortMarginPct:undefined},shorter)).replayed,true);
 assert.deepEqual(row(shorter),saved);
 quote(false);
 const cancelAsk=()=>good('/api/exchange/cancel',{orderId:ask.orderId},shorter);
 await cancelAsk();assert.equal(row(shorter).balance_cents,9500);
 assert.equal((await cancelAsk()).replayed,true);assert.equal(row(shorter).balance_cents,9500);
 const locked=await good('/api/exchange/orders',undefined,shorter);
 assert.equal(locked.shortCollateralCents,30500);assert.equal(locked.pendingShortCollateralCents,0);
 console.log('PASS short margin: two better prices, partial fill, owner and counterparty rollback, one-cent deficit, idempotent stale cancellation');
 console.log('PASS orderbook: real counterparties, anonymous depth/tape, price-time priority, partial escrow fills and price improvement, seller FIFO P&L, self trade reject, idempotency, owner-only cancel/stale quote, CAS rollback, no oversell, six-symbol Taipei month/year rollover and persistent GTC orders');
}finally{db.close();Date.now=realNow;globalThis.fetch=realFetch}
