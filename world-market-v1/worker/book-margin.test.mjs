import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {scheduledMargin,routeAccounts} from './account-router.mjs';
import {fundedAt,fundLegacy} from './book-margin.mjs';
import {checkKey,target} from './channel.mjs';
import {DDL} from './ddl.mjs';
const now=Date.parse('2027-01-01T16:10:00+08:00'),at=1798787059533,ipo=1798788508607;
const A='a'.repeat(64),B='b'.repeat(64),key='c'.repeat(64),source='hs159-'+'1'.repeat(32);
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
 run("INSERT INTO paper_accounts VALUES(?,8,20000000,?,0,'initial',?)",A,holdings(100000,1000000000),at);
 run("INSERT INTO paper_accounts VALUES(?,1,10509500,?,0,'initial',?)",B,holdings(999,9490500),at);
 // The transfer verification reads only the count of preserved historical conversions.
 run('INSERT INTO paper_legacy_receipts(account_id,plan_hash,long_shares,inverse_shares,amount_cents) VALUES(?,?,1,0,10000)',B,'d'.repeat(64));
 run("INSERT INTO exchange_issuance VALUES('TW10',?,?,100000,10000,1000000000,10000,?,?,8,'linheng0310')",randomUUID(),A,ipo,ipo);
 const sell=randomUUID(),buy=randomUUID();
 for(const [id,k,side,seq] of [[sell,A,'sell',2],[buy,B,'buy',3]])run("INSERT INTO exchange_orders VALUES(?,?,'TW10',?,999,0,9500,'filled',0,'[]',?,?,?)",id,k,side,at,seq,at);
 run("INSERT INTO exchange_short_orders VALUES(?,'short',0)",sell);
 run("INSERT INTO exchange_short_positions VALUES(?,'TW10',999,9490500)",A);
 run("INSERT INTO exchange_trades VALUES(?,'TW10',9500,999,?,3,0,?,?,?,?,0,0,0)",randomUUID(),at,buy,sell,B,A);
 const env={TRADE_DB:ledger,PUBLISH_KEY_SHA256:key};
 const market={fetch:async request=>Response.json(new URL(request.url).pathname==='/api/products'?{asOf:now,products:{TW10:{symbol:'TW10',phase:'pre-ipo',status:'pending',asOf:now,at:null,listing:null,price:null,size:10,candidateSeason:159,selectionWaiting:true,coverage:0,candidateCount:3}}}:{})};
 async function request(path,k,body,code=200){
  const headers={origin:target,'content-type':'application/json'};
  if(k){
   const data=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'local'})).toString('base64url');
   headers.authorization='Bearer '+data+'.'+createHmac('sha256',key).update('paper-v1:session:'+data).digest('base64url');
  }
  const r=await routeAccounts(new Request(target+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{},market);
  const out=await r.json();assert.equal(r.status,code,JSON.stringify(out));return out;
 }
 const order=(k,side,n,code)=>request('/api/exchange/order',k,{orderId:randomUUID(),symbol:'TW10',side,quantity:n,priceCents:10000,shortMarginPct:100,trialSeason:159},code);
 return {env,ledger,run,read,acct,request,order};
}
test('verified native transition charges only issuer collateral and partial fill + cancel releases only the filled amount',async t=>{
 const {env,ledger,read,acct,request,order}=await setup(t);
 const before=acct(),tape=read('SELECT * FROM exchange_trades'),position=read('SELECT * FROM exchange_short_positions');
 const state=async()=>request('/api/account-status'),product=async()=>(await request('/api/exchange/capital')).products.find(p=>p.symbol==='TW10');
 assert.equal((await state()).shortMarginPct,null);assert.equal((await product()).shortCollateralCents,0);
 await order(A,'cover',999,409);
 assert.deepEqual(acct(),before);
 await Promise.all([scheduledMargin(env),scheduledMargin(env)]);
 assert.equal(await fundedAt(ledger),now);
 assert.equal((await state()).shortMarginPct,100);
 assert.deepEqual(read('SELECT * FROM exchange_trades'),tape);
 assert.deepEqual(read('SELECT * FROM exchange_short_positions'),position);
 assert.equal(acct().balance_cents,10509500);assert.equal(acct().revision,before.revision+1);
 assert.equal(acct().positions_json,before.positions_json);assert.equal(acct().realized_cents,0);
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
