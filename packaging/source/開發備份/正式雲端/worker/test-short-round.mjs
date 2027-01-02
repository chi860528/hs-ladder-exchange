// In-memory D1, isolated test identities and deterministic upstream fixtures.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
const {default:worker}=await import(process.env.SHORT_TEST_WORKER||'../dist/server/index.js');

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
const origin='https://trial.invalid',initial=1000000000;
const buyer='1'.repeat(64),shorter='2'.repeat(64),empty='3'.repeat(64),other='4'.repeat(64);
const symbols=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'];
const reference=symbol=>symbol==='NAGI2'?5408:10000;
function seed(account,balance=initial){
 db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,created_at) VALUES(?,?,?,?)')
  .run(account,balance,'{}',now-30000);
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
let trial=true;
const ticket=(symbol,side,quantity,priceCents)=>({symbol,side,quantity,priceCents,...(['short','cover'].includes(side)?{shortMarginPct:100}:{}),...(trial?{trialSeason:159}:{}),orderId:randomUUID()});
const place=(account,obj,expected)=>request('exchange/order',account,obj,expected);
const cancel=(account,{orderId},expected)=>request('exchange/cancel',account,{orderId},expected);
const accountRow=k=>db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').get(k);
const position=(k,symbol)=>JSON.parse(accountRow(k).positions_json)[symbol];
const fills=()=>db.prepare('SELECT COUNT(*) n FROM exchange_trades').get().n;
const reject=async(k,t)=>{
 const before=accountRow(k),count=fills();
 await place(k,t,[400,409]);
 assert.deepEqual(accountRow(k),before);
 assert.equal(fills(),count);
 assert.ok(!(await orders(k)).orders.some(o=>o.orderId===t.orderId));
};
function localQuote(at,season,fresh){
 const data={season,observedAt:at,quoteAt:at,fresh,inverseSeriesId:season+':'+at,
  settlement:{openedAt:at-1000},long:{price:102},inverse:{price:98}};
 db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(at,at,JSON.stringify(data));
}
const account=k=>request('paper/account',k);
const cash=k=>accountRow(k).balance_cents;
const quantity=(k,symbol)=>position(k,symbol)?.quantity??0;
const row=(view,symbol)=>view.shorts?.find(p=>p.symbol===symbol);
const fill=(r,t)=>r.fills.find(f=>f.orderId===t.orderId);
async function expectShort(k,symbol,values){
 const report=await orders(k),a=await account(k);
 const p=row(report,symbol);
 assert.ok(p,'Missing short for '+symbol);
 assert.deepEqual(row(a.orderbook,symbol),p);
 assert.equal(p.collateralCents,p.proceedsCents);
 for(const key of ['shortCollateralCents','pendingShortCollateralCents'])assert.equal(report[key],a.orderbook[key]);
 assert.equal(report.shortCollateralCents,report.shorts.reduce((sum,o)=>sum+o.collateralCents,0));
 assert.equal(report.pendingShortCollateralCents,report.shorts.reduce((sum,o)=>sum+o.pendingCollateralCents,0));
 assert.equal(a.balanceSheet.assets.bookShortCollateralCents,report.shortCollateralCents);
 assert.equal(a.balanceSheet.assets.orderShortEscrowCents,report.pendingShortCollateralCents);
 assert.equal(a.balanceSheet.assets.availableCashCents,cash(k));
 for(const [key,value] of Object.entries(values))assert.equal(p[key],value,symbol+' '+key);
 return a.balanceSheet;
}
async function flat(k,symbol){
 const report=await orders(k),p=row(report,symbol);
 assert.equal(p?.quantity??0,0);assert.equal(p?.pendingShortQuantity??0,0);
 assert.equal(p?.proceedsCents??0,0);assert.equal(report.openCount,0);
}
// Check that locked proceeds and buy/cover escrow are counted exactly once.
async function conserve(){
 const wallets=await Promise.all([buyer,shorter,other,empty].map(account));
 const total=wallets.reduce((n,{balanceSheet:{assets:a}})=>
  n+a.availableCashCents+a.orderBuyEscrowCents+a.orderShortEscrowCents+a.bookShortProceedsCents+a.bookShortCollateralCents,0);
 assert.equal(total,initial*3);
}
function goLive(){
 trial=false;
 localQuote(now-1000,159,true);
 summary.linked={symbol:'NAGIL',phase:'listed',status:'active',quoteSeason:159,price:54.08,
  stockExposure:2,indexExposure:0,at:asOf,listing:{seriesId:'NAGI2-IPO-2027',season:159,
   at:asOf-1000,initialPrice:54.08,shareExposure:2,indexExposure:0}};
 for(const p of Object.values(products.products)){
  Object.assign(p,{phase:'listed',status:'active',price:100,at:asOf,quoteSeason:159,
   listing:{seriesId:p.symbol+':TEST',initialPrice:100,season:159,at:asOf-1000}});
 }
}
// Zero-cash opening is denied. A funded short requires collateral both
// before and after the fill, with locked proceeds recorded separately.
async function roundTrip(symbol){
 const center=reference(symbol),count=fills(),b=await book(symbol),before=cash(buyer),opening=cash(other);
 if(trial)assert.equal(b.trial.priceCents,center);
 else assert.ok(b.reference?.priceCents>0);
 const ask=ticket(symbol,'short',1,center);
 await place(null,ask,[401]);
 await reject(empty,ask);
 assert.equal(cash(empty),0);
 for(const shortMarginPct of [undefined,0,90,'100',101])await reject(other,{...ask,shortMarginPct});
 await reject(other,{...ask,trialSeason:trial?undefined:159});
 if(trial)await reject(other,ticket(symbol,'short',1,b.trial.maxPriceCents+1));
 await reject(other,ticket(symbol,'cover',1,center));
 assert.equal((await place(other,ask)).order.side,'short');
 assert.equal((await place(other,ask)).replayed,true);
 assert.equal((await place(other,{...ask,shortMarginPct:undefined})).replayed,true);
 await place(other,{...ask,side:'sell'},[409]);
 assert.equal(fills(),count);assert.equal(cash(other),opening-center);
 assert.equal((await book(symbol)).asks[0].priceCents,center);
 const pending=await expectShort(other,symbol,{quantity:0,pendingShortQuantity:1,proceedsCents:0,collateralCents:0,pendingCollateralCents:center});
 assert.equal(pending.assets.orderBuyEscrowCents,0);assert.equal(pending.netEquityCents,opening);
 await conserve();
 const bid=ticket(symbol,'buy',1,center+1);
 await place(buyer,bid);
 assert.equal(cash(other),opening-center);assert.equal(quantity(other,symbol),0);
 assert.equal(cash(buyer),before-center);assert.equal(quantity(buyer,symbol),1);
 const liability=trial?null:b.reference.priceCents;
 const sheet=await expectShort(other,symbol,{
  quantity:1,proceedsCents:center,collateralCents:center,pendingCollateralCents:0,availableQuantity:1,availableProceedsCents:center,
  reservedQuantity:0,pendingShortQuantity:0,liabilityCents:liability,
  unrealizedCents:trial?null:center-liability
 });
 assert.equal(sheet.assets.bookShortProceedsCents,center);
 assert.equal(sheet.liabilities.bookShortCoverCents,liability);
 await conserve();
 // A loss smaller than the existing collateral requires no additional escrow.
 const loss=ticket(symbol,'cover',1,center+1);
 await reject(other,{...loss,shortMarginPct:undefined});
 await place(other,loss);
 assert.equal(cash(other),opening-center);
 assert.equal((await account(other)).balanceSheet.assets.orderBuyEscrowCents,0);
 await cancel(other,loss);assert.equal(cash(other),opening-center);
 await conserve();
 const cover=ticket(symbol,'cover',1,center);
 await reject(other,{...cover,trialSeason:trial?158:159});
 assert.equal((await place(other,cover)).order.side,'cover');
 await place(other,{...cover,side:'buy'},[409]);
 await expectShort(other,symbol,{quantity:1,availableQuantity:0,reservedQuantity:1,proceedsCents:center});
 await reject(other,ticket(symbol,'cover',1,center));
 assert.equal((await book(symbol)).bids[0].priceCents,center);
 assert.equal(fills(),count+1);
 const sell=ticket(symbol,'sell',1,center-1);
 await place(buyer,sell);
 assert.equal((await place(other,{...cover,shortMarginPct:undefined})).replayed,true);
 assert.equal(fills(),count+2);
 const s=await orders(other),l=await orders(buyer);
 for(const [record,t] of [[s,ask],[s,cover],[l,bid],[l,sell]]){
  assert.equal(record.orders.find(o=>o.orderId===t.orderId).side,t.side);
  assert.equal(fill(record,t).side,t.side);
  assert.equal(fill(record,t).priceCents,center);
 }
 assert.equal(fill(s,cover).realizedCents,0);assert.equal(fill(l,sell).realizedCents,0);
 assert.equal(cash(other),opening);assert.equal(cash(buyer),before);
 assert.equal(quantity(buyer,symbol),0);await flat(other,symbol);await conserve();
}
try{
 seed(buyer);seed(shorter);seed(other);seed(empty,0);
 // A pending trial and a ladder mark alone are both insufficient.
 for(const symbol of symbols){
  assert.equal((await book(symbol)).shortAllowed,false);
  await reject(shorter,ticket(symbol,'short',1,reference(symbol)));
 }
 goLive();
 const operator='5'.repeat(64),broker='0'.repeat(64);seed(operator,0);
 db.prepare('INSERT INTO paper_identity VALUES(?,?,?)').run(operator,'linheng0310',now-1000);
 const operatorBefore=accountRow(operator);
 for(const symbol of symbols){
  await reject(shorter,ticket(symbol,'short',1,reference(symbol)));
  const price=reference(symbol);
  await request('exchange/issuer',issuerKey,{symbol,quantity:100000,priceCents:price,issueId:randomUUID(),confirmed:true});
  assert.equal(position(broker,symbol).quantity,100000);
  assert.deepEqual(accountRow(operator),operatorBefore);
  assert.equal((await book(symbol)).shortAllowed,true);
 }
 const brokerBefore=accountRow(broker);
 for(const symbol of symbols)await roundTrip(symbol);

 const t=(side,n,p)=>ticket('NAGI',side,n,p);
 // Existing and pending short quantities share a per-symbol cap. No
 // account may cross its own short, withdraw another order or oversell.
 const big=t('short',100000,9500),sibling=ticket('JS5','short',1,10000);
 await place(shorter,big);await reject(shorter,t('short',1,9500));
 assert.equal(cash(shorter),initial-950000000);
 await conserve();
 await place(shorter,sibling);await cancel(shorter,sibling);
 await reject(shorter,t('buy',1,9500));
 await place(buyer,t('buy',1,9500));await reject(shorter,t('short',1,9500));
 await expectShort(shorter,'NAGI',{quantity:1,pendingShortQuantity:99999,proceedsCents:9500,pendingCollateralCents:99999*9500});
 assert.equal(cash(shorter),initial-950000000);await conserve();
 await cancel(buyer,big,[404]);await cancel(shorter,big);
 await expectShort(shorter,'NAGI',{quantity:1,pendingShortQuantity:0,pendingCollateralCents:0});
 assert.equal(cash(shorter),initial-9500);await conserve();
 await place(shorter,t('cover',1,9500));await place(buyer,t('sell',1,9500));
 await flat(shorter,'NAGI');await conserve();

 // Two fills leave 30,001 cents of proceeds across three shares.
 // Reserving two allocates floor(30,001 * 2 / 3), leaving 10,001 free.
 await place(shorter,t('short',2,10000));await place(shorter,t('short',1,10001));
 await place(buyer,t('buy',3,10001));
 const cover=t('cover',2,10100);
 await place(shorter,cover);
 assert.equal(cash(shorter),initial-30001);
 await expectShort(shorter,'NAGI',{quantity:3,proceedsCents:30001,availableQuantity:1,
  availableProceedsCents:10001,reservedQuantity:2});
 await reject(shorter,t('cover',2,10000));
 await reject(shorter,t('short',1,10100));
 await conserve();
 const sell=t('sell',1,10100);
 await place(buyer,sell);
 assert.equal((await place(shorter,cover)).order.remaining,1);
 assert.equal(fill(await orders(shorter),cover).realizedCents,-100);
 assert.equal(fill(await orders(buyer),sell).realizedCents,100);
 await expectShort(shorter,'NAGI',{quantity:2,proceedsCents:20001,availableQuantity:1,
  availableProceedsCents:10001,reservedQuantity:1});
 await conserve();
 offline=true;
 assert.equal((await cancel(shorter,cover)).order.filled,1);
 assert.equal((await cancel(shorter,cover)).replayed,true);
 assert.equal(cash(shorter),initial-100-20001);
 await expectShort(shorter,'NAGI',{quantity:2,proceedsCents:20001,availableQuantity:2,
  availableProceedsCents:20001,reservedQuantity:0});
 offline=false;
 // A resting ask executes below the cover limit. Collateral returns
 // along with the 201-cent realized gain on the final two shares.
 await place(buyer,t('sell',2,9900));
 const improved=t('cover',2,10300);
 await place(shorter,improved);
 assert.equal(fill(await orders(shorter),improved).realizedCents,201);
 assert.equal(accountRow(shorter).realized_cents,101);
 assert.equal(accountRow(buyer).realized_cents,-101);
 assert.equal(cash(shorter),initial+101);assert.equal(cash(buyer),initial-101);
 await flat(shorter,'NAGI');await conserve();

 // A short crossing another viewer's cover moves the short exposure
 // without issuing another long share. Existing inventory remains intact.
 await place(buyer,t('buy',3,10000));await place(shorter,t('short',3,9900));
 await place(shorter,t('cover',3,9800));
 const transfer=t('short',3,9750);
 await place(other,transfer);
 await flat(shorter,'NAGI');
 await expectShort(other,'NAGI',{quantity:3,proceedsCents:29400});
 assert.equal(quantity(buyer,'NAGI'),3);
 assert.equal(quantity(other,'NAGI'),0);assert.equal(quantity(shorter,'NAGI'),0);
 assert.equal(cash(shorter),initial+701);assert.equal(cash(other),initial-29400);
 await conserve();
 await place(other,t('cover',3,9700));await place(buyer,t('sell',3,9700));
 assert.equal(cash(other),initial+300);assert.equal(cash(buyer),initial-1001);
 await flat(other,'NAGI');await conserve();

 goLive();
 // Repeat all six rounds with verified ladder marks and no trial flag.
 for(const symbol of symbols)await roundTrip(symbol);
 // A 299-cent loss is covered by the 30,001 cents already posted.
 // Each of the first two fills releases exactly 9,900 cents.
 // Reserve the extra cent of sale proceeds for the final share.
 const openingCash=cash(shorter);
 await place(shorter,t('short',2,10000));await place(shorter,t('short',1,10001));
 await place(buyer,t('buy',3,10001));
 const split=t('cover',3,10100);
 await place(shorter,split);
 assert.equal(cash(shorter),openingCash-30001);
 await place(buyer,t('sell',1,10100));
 assert.equal(cash(shorter),openingCash-30001+9900);
 await expectShort(shorter,'NAGI',{quantity:2,proceedsCents:20001,reservedQuantity:2,availableQuantity:0});
 await conserve();
 await place(buyer,t('sell',1,10100));
 assert.equal(cash(shorter),openingCash-30001+19800);
 await expectShort(shorter,'NAGI',{quantity:1,proceedsCents:10001,reservedQuantity:1,availableQuantity:0});
 await conserve();
 await place(buyer,t('sell',1,10100));
 assert.equal(cash(shorter),openingCash-299);
 const results=(await orders(shorter)).fills.filter(f=>f.orderId===split.orderId);
 assert.deepEqual(results.map(f=>f.realizedCents).sort((a,b)=>a-b),[-100,-100,-99]);
 await flat(shorter,'NAGI');await conserve();
 assert.equal(db.prepare('SELECT COUNT(*) n FROM exchange_issuance').get().n,6);
 assert.deepEqual(accountRow(operator),operatorBefore);
 assert.deepEqual(accountRow(broker),brokerBefore);
 assert.ok((await request('exchange/capital')).products.every(p=>p.issued===100000&&p.circulating===0&&!('shortDebt' in p)));
 const privateReport=await request('exchange/issuer',issuerKey);
 assert.equal(privateReport.issuer.accountId,broker);
 assert.equal(privateReport.products.length,6);
 assert.ok(privateReport.products.every(({capital:p})=>p.reconciled&&p.issued===100000&&p.inventory===100000&&p.shortDebt===0));
 console.log('PASS short round: no prelisting or unissued shorts, listed 100% collateral, zero-cash rejection, separately locked proceeds, proportional covers, partial fills, transfer, proceeds and P&L');
}finally{
 db.close();Date.now=realNow;globalThis.fetch=realFetch;
}
