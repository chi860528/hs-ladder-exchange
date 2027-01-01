import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {scheduledMargin,scheduledMaker,routeAccounts} from './account-router.mjs';
import {fundedAt,fundLegacy} from './book-margin.mjs';
import {checkKey,target} from './channel.mjs';
import {DDL} from './ddl.mjs';
const now=Date.parse('2027-01-01T16:10:00+08:00'),at=1798787059533,ipo=1798788508607;
const A='a'.repeat(64),B='b'.repeat(64),key=createHash('sha256').update('C'.repeat(43)).digest('hex'),source='hs159-'+'1'.repeat(32);
async function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());t.mock.method(Date,'now',()=>now);
 for(const s of DDL)db.exec(s);
 const run=(s,...args)=>db.prepare(s).run(...args);
 const read=(s,...args)=>db.prepare(s).get(...args);
 const acct=()=>read('SELECT * FROM paper_accounts WHERE account_id=?',A);
 function prepare(sql,args=[]){
  return {bind:(...a)=>prepare(sql,a),first:async()=>read(sql,...args)??null,
   all:async()=>({results:db.prepare(sql).all(...args)}),
   run:()=>({success:true,meta:{changes:Number(run(sql,...args).changes)}})};
 }
 const ledger={prepare,async batch(q){db.exec('BEGIN');try{const r=q.map(x=>x.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
 db.exec(`CREATE TABLE exchange_cutover(id INTEGER PRIMARY KEY,source_id TEXT,key_check TEXT,account_count INTEGER,receipt_count INTEGER,confirmed_at INTEGER);
 CREATE TABLE transfer_audit(id INTEGER PRIMARY KEY,sha256 TEXT);
 INSERT INTO exchange_state VALUES(1,4,'fixture');`);
 run('INSERT INTO transfer_audit VALUES(1,?)','d'.repeat(64));
 run('INSERT INTO exchange_cutover VALUES(1,?,?,2,1,?)',source,await checkKey(source,key),ipo+1000);
 run("INSERT INTO holder_feed VALUES(1,?,?)",now,JSON.stringify({clientId:'x'.repeat(30)}));
 const holdings=(quantity,costCents)=>JSON.stringify({TW10:{quantity,costCents,lots:[{quantity,costCents,day:'2027-01-01'}]}});
 const inventory={};
 for(const symbol of ['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10']){
  const quantity=100000,price=symbol==='NAGI2'?5408:10000,costCents=quantity*price;
  inventory[symbol]={quantity,costCents,lots:[{quantity,costCents,day:'2027-01-01',source:'issuance'}]};
  run("INSERT INTO exchange_issuance VALUES(?,?,?,100000,?,?,?,?,?,8,'linheng0310')",symbol,randomUUID(),A,price,costCents,price,ipo,ipo);
 }
 run("INSERT INTO paper_accounts VALUES(?,8,20000000,?,0,'initial',?)",A,JSON.stringify(inventory),at);
 run("INSERT INTO paper_identity VALUES(?,'linheng0310',?)",A,now-1);
 run("INSERT INTO paper_accounts VALUES(?,1,10509500,?,0,'initial',?)",B,holdings(999,9490500),at);
 // The transfer verification reads only the count of preserved historical conversions.
 run('INSERT INTO paper_legacy_receipts(account_id,plan_hash,long_shares,inverse_shares,amount_cents) VALUES(?,?,1,0,10000)',B,'d'.repeat(64));
 const sell=randomUUID(),buy=randomUUID();
 for(const [id,k,side,seq] of [[sell,A,'sell',2],[buy,B,'buy',3]])run("INSERT INTO exchange_orders VALUES(?,?,'TW10',?,999,0,9500,'filled',0,'[]',?,?,?)",id,k,side,at,seq,at);
 run("INSERT INTO exchange_short_orders VALUES(?,'short',0)",sell);
 run("INSERT INTO exchange_short_positions VALUES(?,'TW10',999,9490500)",A);
 run("INSERT INTO exchange_trades VALUES(?,'TW10',9500,999,?,3,0,?,?,?,?,0,0,0)",randomUUID(),at,buy,sell,B,A);
 const env={TRADE_DB:ledger,PUBLISH_KEY_SHA256:key};
 const market={fetch:async request=>Response.json(new URL(request.url).pathname==='/api/products'?{asOf:now,products:{TW10:{symbol:'TW10',phase:'pre-ipo',status:'pending',asOf:now,at:null,listing:null,price:null,size:10,candidateSeason:159,selectionWaiting:true,coverage:0,candidateCount:3}}}:{})};
 async function request(path,k,body,code=200){
  const headers={origin:target,'content-type':'application/json'};
  if(k==='broker')headers.authorization='Bearer '+'C'.repeat(43);else if(k){
   const data=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'local'})).toString('base64url');
   headers.authorization='Bearer '+data+'.'+createHmac('sha256',key).update('paper-v1:session:'+data).digest('base64url');
  }
  const r=await routeAccounts(new Request(target+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{},market);
  const out=await r.json();assert.equal(r.status,code,JSON.stringify(out));return out;
 }
 const order=(k,side,n,code)=>request('/api/exchange/order',k,{orderId:randomUUID(),symbol:'TW10',side,quantity:n,priceCents:10000,shortMarginPct:100,trialSeason:159},code);
 return {env,ledger,run,read,acct,request,order,market};
}
test('verified native transition charges only issuer collateral and partial fill + cancel releases only the filled amount',async t=>{
 const {env,ledger,read,acct,request,order}=await setup(t);
 const before=acct(),tape=read('SELECT * FROM exchange_trades'),position=read('SELECT * FROM exchange_short_positions');
 const state=async()=>request('/api/account-status'),product=async()=>(await request('/api/exchange/issuer','broker')).products.find(p=>p.symbol==='TW10').capital;
 assert.equal((await state()).shortMarginPct,null);assert.equal((await state()).brokerSeparated,false);
 await order(A,'cover',999,409);
 assert.deepEqual(acct(),before);
 await Promise.all([scheduledMargin(env),scheduledMargin(env)]);
 assert.equal(await fundedAt(ledger),now);
 assert.equal((await state()).shortMarginPct,100);
 assert.deepEqual(read('SELECT * FROM exchange_trades'),tape);
 assert.deepEqual(read('SELECT * FROM exchange_short_positions'),position);
 assert.equal(acct().balance_cents,10509500);assert.equal(acct().revision,before.revision+2);
 assert.equal(acct().positions_json,'{}');
 assert.equal((await state()).brokerSeparated,true);
 assert.equal((await state()).brokerReadCheck,true);
 const w=read('SELECT * FROM paper_accounts WHERE account_id=?','0'.repeat(64));
 assert.equal(w.balance_cents,0);assert.deepEqual(JSON.parse(w.positions_json),JSON.parse(before.positions_json));
 const pub=await request('/api/exchange/capital');assert.equal(pub.version,'V33.8');
 for(const p of pub.products){
  assert.deepEqual(Object.keys(p).sort(),['asOf','circulating','issued','listingStatus','outstanding','symbol','treasury']);
  assert.equal(p.issued,100000);assert.equal(p.circulating,0);
 }
 const holdings=await request('/api/paper/account',A);
 assert.equal(holdings.brokerSeparated,true);assert.ok(holdings.positions.every(p=>!p.quantity));
 await order(A,'sell',1,409);
 assert.equal((await request('/api/paper/portfolio/broker','broker')).items.length,2);
 assert.equal((await request('/api/paper/credits/broker','broker')).accounts.length,2);
 assert.equal(acct().realized_cents,0);
 assert.equal(read('SELECT count(*) n FROM exchange_short_margin_events').n,1);
 const snapshot=await product();
 assert.equal(snapshot.shortCollateralCents,9490500);assert.equal(snapshot.shortProceedsCents,9490500);
 assert.equal(snapshot.netShares,100000);assert.equal(snapshot.reconciled,true);
 for(const v of [A,B,'cash_before','cash_after','account_id'])assert(!JSON.stringify(snapshot).includes(v));
 const view=await request('/api/paper/account',A);
 assert.equal(view.balanceSheet.assets.bookShortCollateralCents,9490500);
 assert.equal(view.balanceSheet.assets.bookShortProceedsCents,9490500);
 const parked=await order(A,'cover',999);
 assert.equal((await product()).shortCollateralCents,9490500);
 assert.equal(acct().balance_cents,10509500);
 await order(B,'sell',100);
 assert.equal(acct().balance_cents,11409500);
 assert.equal((await product()).shortCollateralCents,899*9500);
 await request('/api/exchange/cancel',A,{orderId:parked.order.orderId});
 assert.equal(acct().balance_cents,11409500);
 await order(B,'sell',899);await order(A,'cover',899);
 assert.equal(acct().balance_cents,19500500);assert.equal(acct().realized_cents,-499500);
 const after=await product();assert.equal(after.shortDebt,0);assert.equal(after.shortCollateralCents,0);assert.equal(after.reconciled,true);
 const closed=acct();await scheduledMargin(env);assert.deepEqual(acct(),closed);
});
test('different seller funds, trade details, unfunded positions and conflicting signatures never authorize a debit',async t=>{
 const {env,ledger,run,acct}=await setup(t);
 await scheduledMargin({...env,PUBLISH_KEY_SHA256:'f'.repeat(64)});
 assert.equal(await fundedAt(ledger),null);
 for(const q of ['UPDATE paper_accounts SET balance_cents=20000001','UPDATE paper_accounts SET balance_cents=1',
  'UPDATE exchange_trades SET at=at+1','UPDATE exchange_issuance SET account_id=upper(account_id)',
  "INSERT INTO exchange_short_positions VALUES('other','NAGI',1,500)"]){
  run(q);const before=acct();
  await assert.rejects(fundLegacy(ledger,source,now));assert.deepEqual(acct(),before);assert.equal(await fundedAt(ledger),null);
  run('UPDATE paper_accounts SET balance_cents=20000000');run('UPDATE exchange_trades SET at=?',at);
  run('UPDATE exchange_issuance SET account_id=?',A);run("DELETE FROM exchange_short_positions WHERE symbol='NAGI'");
 }
 const unchanged=acct();
 run("CREATE TRIGGER stop_event BEFORE INSERT ON exchange_short_margin_events BEGIN SELECT RAISE(ABORT,'fixture'); END");
 await assert.rejects(fundLegacy(ledger,source,now));assert.deepEqual(acct(),unchanged);assert.equal(await fundedAt(ledger),null);
 assert.equal((await ledger.prepare('SELECT revision FROM exchange_state').first()).revision,4);
});

test('A migration failure preserves all holdings, and a retry can never run twice',async t=>{
 const {env,ledger,run,read,acct,request}=await setup(t);
 await fundLegacy(ledger,source,now);
 const before=acct(),book=read("SELECT * FROM exchange_state");
 run("CREATE TRIGGER stop_move BEFORE UPDATE OF positions_json ON paper_accounts BEGIN SELECT RAISE(ABORT,'fixture'); END");
 await assert.rejects(scheduledMargin(env));assert.deepEqual(acct(),before);
 assert.deepEqual(read('SELECT * FROM exchange_state'),book);
 assert.equal(read('SELECT COUNT(*) n FROM exchange_broker_split').n,0);
 assert.equal(read('SELECT COUNT(*) n FROM paper_accounts').n,2);
 await request('/api/paper/account',A,undefined,503);
 run('DROP TRIGGER stop_move');
 await scheduledMargin(env);const after=acct();await scheduledMargin(env);
 assert.deepEqual(acct(),after);
 assert.equal(read('SELECT COUNT(*) n FROM exchange_broker_split').n,1);
 assert.equal(read('SELECT COUNT(*) n FROM paper_accounts').n,3);
 assert.equal(read('SELECT prior_positions FROM exchange_broker_split').prior_positions,before.positions_json);
});
test('Mixed or unconfirmed old inventory is never guessed',async t=>{
 const {env,ledger,run,acct}=await setup(t);await fundLegacy(ledger,source,now);
 run("UPDATE paper_accounts SET positions_json=json_remove(positions_json,'$.TW10.lots[0].source') WHERE account_id=?",A);
 const before=acct();await assert.rejects(scheduledMargin(env));assert.deepEqual(acct(),before);
});

test('scheduled maker requires checked custody; authenticated order replenishes in background and public reads stay read-only',async t=>{
 const {env,request,read,market}=await setup(t);
 const query="SELECT COUNT(*) AS n FROM exchange_orders WHERE status='open' AND order_id GLOB 'mm:*'";
 const count=()=>read(query).n;
 await scheduledMaker(env,{},market);assert.equal(count(),0);
 await scheduledMargin(env);
 const status=await request('/api/account-status');
 assert.equal(status.autoMaker,true);
 await scheduledMaker(env,{},market);
 assert.equal(count(),5);
 const initial=(await request('/api/exchange/book?symbol=TW10')).asks;
 assert.equal(initial[0].priceCents,10000);
 const tasks=[],ctx={waitUntil:p=>tasks.push(p)};
 const data=Buffer.from(JSON.stringify({v:1,account:B,iat:now-1000,exp:now+899000,nonce:'local'})).toString('base64url');
 const auth='Bearer '+data+'.'+createHmac('sha256',key).update('paper-v1:session:'+data).digest('base64url');
 const submitted=await routeAccounts(new Request(target+'/api/exchange/order',{method:'POST',
  headers:{origin:target,'content-type':'application/json',authorization:auth},body:JSON.stringify({
    orderId:randomUUID(),symbol:'TW10',side:'buy',quantity:50,priceCents:10000,trialSeason:159
  })}),env,ctx,market);
 assert.equal(submitted.status,200);assert.equal((await submitted.json()).order.filled,50);
 assert.equal(tasks.length,1);await Promise.all(tasks);
 const book=await request('/api/exchange/book?symbol=TW10');
 assert.equal(book.bids.length,5);assert.equal(book.asks.length,5);
 assert.deepEqual(initial,book.asks);
 assert.equal(count(),10);
 const who=await request('/api/exchange/issuer','broker');
 assert.equal(who.maker.products.find(p=>p.symbol==='TW10').asks.length,5);
 assert.equal(who.sellOrders.length,0);
 const before=read('SELECT * FROM exchange_state');
 await routeAccounts(new Request(target+'/api/exchange/book?symbol=TW10'),env,ctx,market);
 assert.equal(tasks.length,1);assert.deepEqual(read('SELECT * FROM exchange_state'),before);
 await scheduledMaker({...env,AUTO_MAKER:'off'},ctx,market);assert.equal(count(),0);
 assert.equal((await request('/api/exchange/issuer','broker')).issuer.balanceCents,500000);
});

test('only the verified scheduled ledger installs 0015, public reads and standby do not',async t=>{
 const {env,request,read}=await setup(t)
 const count=()=>read("SELECT COUNT(*) n FROM sqlite_master WHERE name='holder_session_revocations'").n
 await scheduledMargin(env)
 assert.equal((await request('/api/account-status')).sessionSchemaReady,false)
 await scheduledMargin({...env,DB:env.TRADE_DB})
 await scheduledMargin({...env,TRADE_SWITCH:'maintenance'})
 assert.equal(count(),0)
 const before=read('SELECT * FROM exchange_state')
 await scheduledMargin(env)
 assert.equal((await request('/api/account-status')).sessionSchemaReady,true)
 assert.deepEqual(read('SELECT * FROM exchange_state'),before)
 assert.equal(count(),1)
})
