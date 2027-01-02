// In-memory D1, isolated test identities and deterministic upstream fixtures.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import worker from '../dist/server/index.js';

const db=new DatabaseSync(':memory:');
const migrations=new URL('../drizzle/',import.meta.url);
for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
 db.exec(readFileSync(new URL(file,migrations),'utf8'));
}
function prepare(sql,params=[]){
 const query=db.prepare(sql);
 return {
  bind:(...args)=>prepare(sql,args),
  first:async()=>query.get(...params)??null,
  all:async()=>({results:query.all(...params)}),
  run:async()=>({meta:{changes:Number(query.run(...params).changes)}})
 };
}
const issuerKey=randomBytes(32).toString('base64url');
const env={PUBLISH_KEY_SHA256:createHash('sha256').update(issuerKey).digest('hex'),DB:{
 prepare,
 async batch(statements){
  db.exec('BEGIN');
  try{
   const result=[];
   for(const s of statements)result.push(await s.run());
   db.exec('COMMIT');
   return result;
  }catch(e){db.exec('ROLLBACK');throw e}
 }
}};
const now=Date.parse('2027-01-01T12:30:00+08:00'),asOf=now-5000;
const realNow=Date.now,realFetch=globalThis.fetch;
const pending=(symbol,fields)=>({symbol,asOf,phase:'pre-ipo',status:'pending',
 listing:null,price:null,at:null,regions:{},...fields});
const products={asOf,products:{
 JS5:pending('JS5',{lookup:'js5'}),
 SHAXY:pending('SHAXY',{lookup:'Shaxy'}),
 TW10:pending('TW10',{size:10,candidateSeason:159,selectionWaiting:true,coverage:0,candidateCount:0})
}};
const summary={storage:'connected',collector:'recent',asOf,
 linked:{symbol:'NAGIL',phase:'pre-ipo',listing:null,ipoPrice:54.08,quoteSeason:null,status:'stale'},
 members:[{id:'H037',lookup:'Nagitololz',status:'pending-season',ranks:{}}],
 regionObservations:{AP:{season:159,status:'observed',rows:28,at:now-6000}}
};
let offline=false;
Date.now=()=>now;
globalThis.fetch=async url=>{
 if(offline)return new Response(null,{status:503});
 switch(String(url)){
  case 'https://hs-global-indices.chi860528.workers.dev/api/summary':return Response.json(summary);
  case 'https://hs-global-indices.chi860528.workers.dev/api/products':return Response.json(products);
  default:throw Error('Unexpected fixture URL');
 }
};
const origin='https://trial.invalid',initial=10000000;
const buyer='1'.repeat(64),operator='2'.repeat(64),seller='3'.repeat(64),broker='0'.repeat(64);
const symbols=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'];
const reference=symbol=>symbol==='NAGI2'?5408:10000;
function seed(account){
 db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,created_at) VALUES(?,?,?,?)')
  .run(account,initial,'{}',now-30000);
}
function testSession(account){
 const payload=Buffer.from(JSON.stringify({v:1,account,iat:now-1000,exp:now+899000,nonce:'fixture'})).toString('base64url');
 const signature=createHmac('sha256',env.PUBLISH_KEY_SHA256).update('paper-v1:session:'+payload).digest('base64url');
 return 'Bearer '+payload+'.'+signature;
}
async function request(path,account,body,expected=[200]){
 const headers={origin,'content-type':'application/json'};
 if(account)headers.authorization=account===issuerKey?'Bearer '+issuerKey:testSession(account);
 const r=await worker.fetch(new Request(origin+'/api/'+path,{headers,
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
 const data=await r.json();
 assert.ok(expected.includes(r.status),path+' '+(body?.symbol??'')+' '+r.status+' '+JSON.stringify(data));
 return data;
}
const book=symbol=>request('exchange/book?symbol='+symbol);
const orders=account=>request('exchange/orders',account);
const ticket=(symbol,side,quantity,priceCents)=>({symbol,side,quantity,priceCents,trialSeason:159,orderId:randomUUID()});
const place=(account,obj,expected)=>request('exchange/order',account,obj,expected);
const cancel=(account,{orderId},expected)=>request('exchange/cancel',account,{orderId},expected);
const accountRow=k=>db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').get(k);
const position=(k,symbol)=>JSON.parse(accountRow(k).positions_json)[symbol];
const orderRow=t=>db.prepare('SELECT * FROM exchange_orders WHERE order_id=?').get(t.orderId);
const fills=()=>db.prepare('SELECT COUNT(*) n FROM exchange_trades').get().n;
const reject=async(k,t)=>{
 const before=accountRow(k);
 await place(k,t,[400,409]);
 assert.deepEqual(accountRow(k),before);
 assert.equal(orderRow(t),undefined);
};
function localQuote(at,season,fresh){
 const data={season,observedAt:at,quoteAt:at,fresh,inverseSeriesId:season+':'+at,
  settlement:{openedAt:at-1000},long:{price:102},inverse:{price:98}};
 db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(at,at,JSON.stringify(data));
}
try{
 seed(buyer);seed(seller);seed(operator);
 const operatorBefore=accountRow(operator);
 // Only the authorized broker may supply shares. No quote or automatic
 // issuance is created by opening a trial, and every symbol is single-use.
 const issuer=(body,codes)=>request('exchange/issuer',issuerKey,body,codes);
 assert.equal((await issuer()).issuer,null);
 assert.equal((await issuer()).records.length,0);
 db.prepare('INSERT INTO paper_identity VALUES(?,?,?)').run(operator,'linheng0310',now-1000);
 const inventory=(ticket,action='sell',codes)=>request('exchange/capital',issuerKey,{
  symbol:ticket.symbol,action,issueId:ticket.orderId,quantity:ticket.quantity,
  priceCents:action==='cancel'?0:ticket.priceCents,revision:accountRow(broker).revision,confirmed:true
 },codes);
 const before=await issuer();
 assert.equal(before.issuer.accountId,broker);assert.equal(before.issuer.balanceCents,0);
 assert.ok(before.products.every(p=>p.reference?.source==='ipo'&&p.reference.at===asOf));
 // One listed product reprices every minute. Pending siblings retain
 // their original collection time and never inherit its newer timestamp.
 {
  const saved=structuredClone(products),savedSummary=structuredClone(summary);
  const ladderAt=now-65000;
  products.ladderAt=summary.ladderAt=ladderAt;
  for(const p of Object.values(products.products))Object.assign(p,{ladderAt,asOf:ladderAt});
  Object.assign(products.products.JS5,{phase:'listed',status:'active',price:101,at:asOf,asOf,
   quoteSeason:159,listing:{seriesId:'JS5:159',initialPrice:100,season:159,at:ladderAt}});
  summary.regionObservations.AP.at=ladderAt-1;
  const mixed=await issuer();
  assert.equal(mixed.products.find(p=>p.symbol==='JS5').reference.at,asOf);
  for(const symbol of ['SHAXY','TW10','NAGI2']){
   assert.equal((await book(symbol)).trial.source,'ipo');
   assert.equal(mixed.products.find(p=>p.symbol===symbol).reference.at,ladderAt);
  }
  summary.regionObservations.AP.at=ladderAt+1;
  assert.equal((await book('NAGI2')).trial,undefined);
  const pendingStock=products.products.SHAXY;
  pendingStock.asOf=asOf;assert.equal((await book('SHAXY')).trial,undefined);
  pendingStock.asOf=ladderAt;
  delete pendingStock.ladderAt;assert.equal((await book('SHAXY')).trial,undefined);
  for(const invalid of [null,now-720001,asOf+1,now+1]){
   products.ladderAt=pendingStock.asOf=pendingStock.ladderAt=invalid;
   assert.equal((await book('SHAXY')).trial,undefined);
  }
  products.ladderAt=pendingStock.asOf=pendingStock.ladderAt=ladderAt;
  products.asOf=now+1;assert.equal((await book('SHAXY')).trial,undefined);
  delete products.ladderAt;Object.assign(products,saved);
  delete summary.ladderAt;Object.assign(summary,savedSummary);
 }
 for(const symbol of symbols){
  const issue={symbol,quantity:10,priceCents:reference(symbol),issueId:randomUUID(),confirmed:true};
  await request('exchange/issuer',buyer,issue,[401]);
  await issuer({...issue,confirmed:false},[400]);
  assert.equal((await issuer(issue)).record.referencePriceCents,reference(symbol));
  assert.equal((await issuer(issue)).replayed,true);
  await issuer({...issue,issueId:randomUUID()},[409]);
  assert.equal(position(broker,symbol).quantity,10);
 }
 assert.equal((await issuer()).records.length,6);
 assert.deepEqual(accountRow(operator),operatorBefore);
 assert.equal(accountRow(broker).balance_cents,0);
 assert.equal(fills(),0);
 // No trial when the snapshot is stale, has just listed or conflicts with an observation.
 summary.collector='stale';assert.equal((await book('NAGIR')).trial,undefined);summary.collector='recent';
 summary.members[0].status='active';assert.equal((await book('NAGI')).trial,undefined);summary.members[0].status='pending-season';
 summary.regionObservations.AP.season=158;assert.equal((await book('NAGI2')).trial,undefined);summary.regionObservations.AP.season=159;
 products.products.JS5.phase='listed';assert.equal((await book('JS5')).trial,undefined);products.products.JS5.phase='pre-ipo';
 products.products.TW10.candidateCount=10;assert.equal((await book('TW10')).trial,undefined);products.products.TW10.candidateCount=0;
 products.products.SHAXY.price=100;assert.equal((await book('SHAXY')).trial,undefined);products.products.SHAXY.price=null;
 localQuote(now-1000,159,false);assert.equal((await book('NAGI')).trial,undefined);
 db.exec('DELETE FROM market_feed');
 // A trial never supplies a ladder mark, a direct spot quote, or liquidity.
 for(const symbol of symbols){
  const b=await book(symbol);
  const center=reference(symbol),lo=symbol==='NAGI2'?5138:9500,hi=symbol==='NAGI2'?5678:10500;
  assert.equal(b.reference,null,symbol);
  assert.deepEqual(b.trial,{source:'ipo',season:159,priceCents:center,minPriceCents:lo,maxPriceCents:hi},symbol);
  assert.equal(b.lastTrade,null);assert.deepEqual([b.asks,b.bids,b.trades],[[],[],[]]);
  if(symbol==='NAGI2')assert.deepEqual((await book('NAGIL')).trial,b.trial);
  await reject(buyer,{...ticket(symbol,'buy',1,center),trialSeason:undefined});
  await reject(buyer,{...ticket(symbol,'buy',1,center),trialSeason:158});
  await reject(buyer,ticket(symbol,'buy',1,lo-1));
  await inventory(ticket(symbol,'sell',1,hi+1),'sell',[409]);
  await reject(operator,ticket(symbol,'sell',1,center));
  await reject(buyer,ticket(symbol,'sell',1,center));
  const bid=ticket(symbol,'buy',1,lo),ask=ticket(symbol,'sell',1,hi);
  await place(null,bid,[401]);
  await place(buyer,bid);await inventory(ask);
  assert.equal(orderRow(bid).reserved_cash,lo);assert.equal(accountRow(buyer).balance_cents,initial-lo);
  assert.equal(position(broker,symbol).quantity,9);
  const listed=await book(symbol);
  assert.equal(listed.bids[0].priceCents,lo);assert.equal(listed.asks[0].priceCents,hi);
  assert.equal(listed.daily.count,0);
  assert.ok(!JSON.stringify(listed).includes(bid.orderId));
  await cancel(seller,bid,[404]);await cancel(buyer,bid);await cancel(operator,ask,[404]);await inventory(ask,'cancel');
  assert.equal(accountRow(buyer).balance_cents,initial);
  assert.equal(position(broker,symbol).quantity,10);
  assert.equal(position(broker,symbol).costCents,10*center);
 }
 assert.equal(fills(),0);
 const portfolio=await request('paper/account',operator);
 assert.ok(portfolio.positions.every(p=>p.cents===null&&p.marketCents===0&&p.quantity===0));
 assert.equal(portfolio.balanceSheet.netEquityCents,initial);
 await request('paper/account',broker,undefined,[403]);
 await request('paper/preview',buyer,{symbol:'JS5',side:'buy',quantity:1,trialSeason:159},[409]);

 // Last month's inactive feed does not become a January mark. A new buy
 // sweeps a real ask at its resting price and holds only the unfilled cash.
 localQuote(Date.parse('2026-12-31T23:58:00+08:00'),158,false);
 assert.equal((await book('NAGI')).trial.priceCents,10000);
 const ask=ticket('NAGI','sell',2,9900),bid=ticket('NAGI','buy',5,10100);
 await inventory(ask);
 await reject(operator,ticket('NAGI','buy',1,9900));
 const partial=await place(buyer,bid);
 assert.equal(partial.order.filled,2);assert.equal(partial.order.remaining,3);
 assert.equal(orderRow(ask).status,'filled');assert.equal(orderRow(bid).reserved_cash,30300);
 assert.equal(accountRow(buyer).balance_cents,initial-19800-30300);
 assert.equal(accountRow(broker).balance_cents,19800);
 assert.equal(accountRow(broker).realized_cents,-200);
 assert.deepEqual(accountRow(operator),operatorBefore);
 const held=await request('paper/account',buyer);
 assert.equal(held.positions.find(p=>p.symbol==='NAGI').marketCents,null);
 assert.equal(position(buyer,'NAGI').quantity,2);assert.equal(position(buyer,'NAGI').costCents,19800);
 assert.equal((await place(buyer,bid)).replayed,true);assert.equal(fills(),1);
 const tape=await book('NAGI');
 assert.equal(tape.reference,null);assert.equal(tape.trial.priceCents,10000);
 assert.deepEqual(tape.daily,{day:'2027-01-01',count:1,volume:2});
 assert.equal(tape.lastTrade.priceCents,9900);

 // Loss of upstream service must never create a trial or block a cancellation.
 offline=true;
 for(const symbol of symbols){
  const b=await book(symbol);
  assert.equal(b.reference,null);assert.ok(!b.trial,symbol);
  await reject(buyer,ticket(symbol,'buy',1,reference(symbol)));
 }
 assert.equal((await cancel(buyer,bid)).order.filled,2);
 assert.equal((await cancel(buyer,bid)).replayed,true);
 assert.equal(accountRow(buyer).balance_cents,initial-19800);
 assert.equal(orderRow(bid).reserved_cash,0);assert.equal(orderRow(bid).status,'canceled');
 const report=await orders(buyer),owner=await orders(operator);
 assert.equal(report.openCount,0);assert.equal(report.reservedCashCents,0);
 assert.equal(report.orders.find(o=>o.orderId===bid.orderId).status,'canceled');
 assert.equal(report.fills.length,1);assert.equal(report.fills[0].orderId,bid.orderId);
 assert.equal(owner.fills.length,0);assert.equal(owner.orders.length,0);
 const sale=db.prepare('SELECT * FROM exchange_trades WHERE sell_order=?').get(ask.orderId);
 assert.equal(sale.sell_account,broker);assert.equal(sale.seller_realized_cents,-200);
 offline=false;

 // A different viewer buys one share during the trial. Their purchase
 // becomes available for the subsequent normal sale with the new quote.
 await inventory(ticket('NAGI','sell',1,10000));
 await place(seller,ticket('NAGI','buy',1,10000));
 assert.equal(position(seller,'NAGI').quantity,1);
 assert.equal(position(seller,'NAGI').lots[0].source,undefined);
 assert.equal(accountRow(seller).balance_cents,initial-10000);
 // The first live quote retires trial previews. GTC orders and their original
 // priority survive. Replaying an accepted ticket must not debit it twice.
 const parked=ticket('NAGI','buy',3,10000),withdraw=ticket('NAGI','buy',1,10000);
 await place(buyer,parked);await place(buyer,withdraw);
 localQuote(now-1000,159,true);
 const active=await book('NAGI');
 assert.equal(active.reference.priceCents,10200);assert.ok(!active.trial);
 await reject(seller,ticket('NAGI','sell',1,10000));
 assert.equal((await place(buyer,parked)).replayed,true);
 const normal=ticket('NAGI','sell',1,9950);delete normal.trialSeason;
 await place(seller,normal);
 assert.equal(orderRow(parked).remaining,2);assert.equal(orderRow(withdraw).remaining,1);
 assert.equal((await book('NAGI')).lastTrade.priceCents,10000);
 await cancel(buyer,withdraw);await cancel(buyer,parked);
 assert.equal(fills(),3);assert.equal((await orders(buyer)).openCount,0);
 assert.equal(accountRow(buyer).balance_cents,initial-29800);
 assert.equal(accountRow(seller).balance_cents,initial);assert.equal(position(seller,'NAGI').quantity,0);
 assert.equal(accountRow(broker).balance_cents,29800);assert.deepEqual(accountRow(operator),operatorBefore);
 assert.equal(position(buyer,'NAGI').quantity,3);assert.equal(position(broker,'NAGI').quantity,7);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM exchange_issuance').get().n,symbols.length);
 console.log('PASS trial round: six IPO collars, explicit consent, escrow, real fills, replay, cancel, outage and first live quote');
}finally{
 db.close();Date.now=realNow;globalThis.fetch=realFetch;
}
