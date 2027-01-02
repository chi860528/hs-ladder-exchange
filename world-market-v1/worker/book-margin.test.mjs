import {createNativeSchema,exportNativeLedger,restoreNativeLedger,NATIVE_TABLES} from '../test-support/native-backup.mjs';
import {sessionSchemaSQL} from './session-schema.mjs';
import {markerDDL,auditDDL} from './d1.mjs';
import {brokerStatus,splitBroker} from './broker-split.mjs';
import {TRANSFER_PROBE_DDL} from './probe.mjs';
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
async function setup(t,{fullNative=false}={}){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());t.mock.method(Date,'now',()=>now);
 if(fullNative)createNativeSchema(db);
 else for(const s of [...DDL,markerDDL,auditDDL])db.exec(s);
 const run=(s,...args)=>db.prepare(s).run(...args);
 const read=(s,...args)=>db.prepare(s).get(...args);
 const acct=()=>read('SELECT * FROM paper_accounts WHERE account_id=?',A);
 function prepare(sql,args=[]){
  return {bind:(...a)=>prepare(sql,a),first:async()=>read(sql,...args)??null,
   all:async()=>({results:db.prepare(sql).all(...args)}),
   run:()=>({success:true,meta:{changes:Number(run(sql,...args).changes)}})};
 }
 const ledger={prepare,async batch(q){db.exec('BEGIN');try{const r=q.map(x=>x.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
 db.exec("INSERT INTO exchange_state VALUES(1,4,'fixture')");
 run('INSERT INTO transfer_audit VALUES(1,?)','d'.repeat(64));
 run('INSERT INTO exchange_cutover(id,source_id,key_check,account_count,receipt_count,confirmed_at) VALUES(1,?,?,2,1,?)',source,await checkKey(source,key),ipo+1000);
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
 return {db,env,ledger,run,read,acct,request,order,market};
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

test('complete native ledger restore preserves current broker split, margin receipts, open orders, trades, session revocations and private balances',async t=>{
 const {db,env,ledger,run,read,request,order}=await setup(t,{fullNative:true});
 await scheduledMargin(env);
 assert.equal(await fundedAt(ledger),now);
 assert.equal((await request('/api/account-status')).brokerReadCheck,true);
 // Keep an outstanding cover order and its escrow in the snapshot.
 await order(A,'cover',500);
 const revision=read('SELECT revision FROM paper_accounts WHERE account_id=?',B).revision;
 await request('/api/paper/credits/broker/grant','broker',{account:B,grantId:randomUUID(),amountPoints:50,reason:'isolated backup fixture',revision});
 run("INSERT INTO holder_session_revocations VALUES(?,?)",'f'.repeat(64),now+10000);
 const snapshot=exportNativeLedger(db);
 assert.deepEqual(Object.keys(snapshot.rows),NATIVE_TABLES);
 assert.equal(NATIVE_TABLES.length,35);
 for(const name of ['exchange_broker_split','exchange_short_margin_events','exchange_short_rollout','holder_session_revocations','exchange_orders','exchange_trades','paper_accounts','paper_credit_grants'])assert.ok(snapshot.rows[name].length>0,name);
 const targetDB=new DatabaseSync(':memory:');t.after(()=>targetDB.close());
 restoreNativeLedger(targetDB,snapshot);assert.deepEqual(exportNativeLedger(targetDB),snapshot);
 const readonly={prepare(sql,args=[]){return {bind:(...v)=>readonly.prepare(sql,v),first:async()=>targetDB.prepare(sql).get(...args)??null}}};
 assert.equal(await fundedAt(readonly),now);assert.equal((await brokerStatus(readonly)).checked,1);
 assert.throws(()=>restoreNativeLedger(targetDB,snapshot),/empty/);
 const damaged=structuredClone(snapshot);damaged.rows.exchange_short_margin_events=[];
 const blank=new DatabaseSync(':memory:');t.after(()=>blank.close());assert.throws(()=>restoreNativeLedger(blank,damaged),/digest/);
 assert.equal(blank.prepare("SELECT count(*) n FROM sqlite_master WHERE name NOT GLOB 'sqlite_*'").get().n,0);
 db.exec('CREATE TABLE unknown_table(id INTEGER)');assert.throws(()=>exportNativeLedger(db),/schema/);
});

test('an explicit 34-table native backup restores before 0015 and upgrades once without changing any prior row',async t=>{
 const {db,env,request,order,run}=await setup(t,{fullNative:true});
 // Remove only the newly introduced table from this private fixture. The
 // scheduled job then populates genuine split and margin receipts.
 run('DROP TABLE holder_session_revocations');
 await scheduledMargin(env);
 assert.ok((await request('/api/account-status')).brokerReadCheck);
 await order(A,'cover',500);
 const prior={migration:'0014'};
 assert.throws(()=>exportNativeLedger(db),/schema/);
 const snapshot=exportNativeLedger(db,prior);
 assert.equal(Object.keys(snapshot.rows).length,34);
 assert.ok(snapshot.rows.exchange_short_margin_events.length);
 assert.ok(snapshot.rows.exchange_broker_split.length);
 const restored=new DatabaseSync(':memory:');
 t.after(()=>restored.close());
 assert.throws(()=>restoreNativeLedger(restored,snapshot),/schema/);
 restoreNativeLedger(restored,JSON.parse(JSON.stringify(snapshot)),prior);
 assert.deepEqual(exportNativeLedger(restored,prior),snapshot);
 restored.exec(sessionSchemaSQL);
 const after=exportNativeLedger(restored);
 assert.deepEqual(after.rows,{...snapshot.rows,holder_session_revocations:[]});
 assert.throws(()=>exportNativeLedger(restored,prior),/schema/);
 assert.throws(()=>exportNativeLedger(restored,{migration:'unknown'}),/Unsupported/);
 restored.prepare('INSERT INTO holder_session_revocations VALUES(?,?)').run('f'.repeat(64),now+10000);
 const inUse=exportNativeLedger(restored);
 restored.exec(sessionSchemaSQL);
 assert.deepEqual(exportNativeLedger(restored),inUse);
});

test('backup refuses ambiguous values, incomplete schemas, nonempty targets and inconsistent rows',t=>{
 const source=new DatabaseSync(':memory:'),target=new DatabaseSync(':memory:');
 t.after(()=>{source.close();target.close()});
 createNativeSchema(source);
 const insert=source.prepare('INSERT INTO exchange_state VALUES(1,5,?)');
 for(const invalid of ['broken\0value',new Uint8Array([0x61])]){
  insert.run(invalid);
  assert.throws(()=>exportNativeLedger(source),/Unsupported/);
  source.exec('DELETE FROM exchange_state');
 }
 insert.run('\uFEFF交易 📈');
 const snapshot=exportNativeLedger(source);
 assert.equal(snapshot.rows.exchange_state[0][2],'\uFEFF交易 📈');
 target.exec('CREATE TABLE d1_migrations(id INTEGER)');
 assert.throws(()=>restoreNativeLedger(target,snapshot),/empty/);
 target.exec('DROP TABLE d1_migrations');
 // A valid envelope does not excuse a UNIQUE violation during restore.
 const {sha256,...invalid}=structuredClone(snapshot);
 invalid.rows.exchange_state.push(invalid.rows.exchange_state[0]);
 invalid.sha256=createHash('sha256').update(JSON.stringify(invalid)).digest('hex');
 assert.throws(()=>restoreNativeLedger(target,invalid),/UNIQUE/);
 assert.equal(target.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name NOT GLOB 'sqlite_*'").get().n,0);
 restoreNativeLedger(target,snapshot);
 assert.deepEqual(exportNativeLedger(target),snapshot);
 source.exec('DROP INDEX holder_session_revocations_expiry');
 assert.throws(()=>exportNativeLedger(source),/schema/);
});

test('optional staging receipt survives native restores on both sides of 0015 and cannot mask schema drift',t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const prior={migration:'0014'};
 createNativeSchema(db,prior);
 db.exec(TRANSFER_PROBE_DDL);
 db.prepare('INSERT INTO transfer_probe VALUES (1,?,?)').run('SyntheticClientForProbeOnly',now);
 for(const options of [prior,{migration:'0015'}]){
  if(options.migration==='0015')db.exec(sessionSchemaSQL);
  const backup=exportNativeLedger(db,options);
  assert.equal(Object.keys(backup.rows).length,options.migration==='0015'?36:35);
  assert.deepEqual(backup.rows.transfer_probe,[[1,'SyntheticClientForProbeOnly',now]]);
  const target=new DatabaseSync(':memory:');
  t.after(()=>target.close());
  restoreNativeLedger(target,backup,options);
  assert.deepEqual(exportNativeLedger(target,options),backup);
 }
 db.exec('ALTER TABLE transfer_probe ADD COLUMN extra TEXT');
 assert.throws(()=>exportNativeLedger(db),/schema/);
});

test('broker split requires all six original receipts at their exact IPO basis before moving shares',async t=>{
 const {ledger,read,run,acct}=await setup(t);
 await fundLegacy(ledger,source,now);
 const owner=acct(),book=read('SELECT * FROM exchange_state');
 const unchanged=async()=>{
  await assert.rejects(splitBroker(ledger,now),/reconciliation/);
  assert.deepEqual(acct(),owner);
  assert.deepEqual(read('SELECT * FROM exchange_state'),book);
  assert.equal(read('SELECT COUNT(*) n FROM paper_accounts').n,2);
 };
 run("UPDATE exchange_issuance SET ipo_price_cents=10000,cost_cents=quantity*10000 WHERE symbol='NAGI2'");
 await unchanged();
 run("UPDATE exchange_issuance SET ipo_price_cents=5408,cost_cents=quantity*5408 WHERE symbol='NAGI2'");
 run("DELETE FROM exchange_issuance WHERE symbol='SHAXY'");
 await unchanged();
});

test('historical custody split restores six original receipts, preserves personal lots and liabilities, then never moves again',async t=>{
 const {db,ledger,run,acct}=await setup(t,{fullNative:true});
 await fundLegacy(ledger,source,now);
 const personal=JSON.parse(acct().positions_json);
 personal.NAGI.quantity+=2;personal.NAGI.costCents+=18000;
 personal.NAGI.lots.push({quantity:2,costCents:18000,day:'2027-01-01'});
 run('UPDATE paper_accounts SET positions_json=? WHERE account_id=?',JSON.stringify(personal),A);
 const pre=exportNativeLedger(db),restored=new DatabaseSync(':memory:');t.after(()=>restored.close());
 restoreNativeLedger(restored,pre);assert.deepEqual(exportNativeLedger(restored),pre);
 const r=(sql,...args)=>restored.prepare(sql).get(...args);
 function prepare(sql,args=[]){return {bind:(...a)=>prepare(sql,a),first:async()=>r(sql,...args)??null,
 all:async()=>({results:restored.prepare(sql).all(...args)}),run:()=>({success:true,meta:{changes:Number(restored.prepare(sql).run(...args).changes)}})}}
 const adapter={prepare,async batch(q){restored.exec('BEGIN');try{const out=q.map(x=>x.run());restored.exec('COMMIT');return out}catch(e){restored.exec('ROLLBACK');throw e}}};
 const before=r('SELECT * FROM paper_accounts WHERE account_id=?',A),debt=r('SELECT * FROM exchange_short_positions');
 await splitBroker(adapter,now);
 const after=r('SELECT * FROM paper_accounts WHERE account_id=?',A);
 assert.equal(after.balance_cents,before.balance_cents);assert.equal(after.realized_cents,before.realized_cents);
 assert.deepEqual(JSON.parse(after.positions_json),{NAGI:{quantity:2,costCents:18000,lots:[{quantity:2,costCents:18000,day:'2027-01-01'}]}});
 assert.deepEqual(r('SELECT * FROM exchange_short_positions'),debt);
 const wallet=r('SELECT * FROM paper_accounts WHERE account_id=?','0'.repeat(64));
 assert.deepEqual(Object.keys(JSON.parse(wallet.positions_json)).sort(),['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'].sort());
 assert.equal(r("SELECT count(*) n FROM exchange_issuance WHERE symbol='QA7'").n,0);
 const post=exportNativeLedger(restored);await splitBroker(adapter,now+10);assert.deepEqual(exportNativeLedger(restored),post);
});
