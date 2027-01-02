import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {cutoverMigrations,prepareImport} from './prepare-import.mjs';

const now=1798781015000,A='a'.repeat(64),B='b'.repeat(64),plan='1'.repeat(64);
const options={sourceId:'test-159',keyCheck:'2'.repeat(64),confirmedAt:now};
const lot=(quantity,costCents)=>({day:'2027-01-01',quantity,costCents});
const position=JSON.stringify({NAGI:{quantity:1,costCents:10000,lots:[lot(1,10000)]}});
function order(order_id,account_id,side,quantity,remaining,created_seq,details={}){
 return {order_id,account_id,symbol:'NAGI',side,quantity,remaining,price_cents:10000,
  status:remaining?'open':'filled',reserved_cash:0,reserved_lots:'[]',created_at:now,
  created_seq,updated_at:now,...details};
}
function fixture(large=false){
 const source=new DatabaseSync(':memory:');
 for(const sql of cutoverMigrations())source.exec(sql);
 const names=source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*'").all();
 const tables=Object.fromEntries(names.map(({name})=>[name,[]]));
 source.close();
 const records=Array.from({length:large?7:1},(_,i)=>({hash:String(i).repeat(64),twitchHash:String(i+1).repeat(64),
  iv:'Z'.repeat(16),twitchIv:'K'.repeat(16),data:'x'.repeat(large?91001:30),twitchData:'t'.repeat(large?90004:30)}));
 tables.holder_feed=[{id:1,synced_at:now,payload:JSON.stringify({version:1,clientId:'X'.repeat(16),records})}];
 tables.market_feed=[{id:1,synced_at:now,quote_at:now,payload:JSON.stringify({season:159,quoteAt:now,
  long:{price:100},notes:"'); DROP TABLE paper_accounts; --\n"+'港澳📈'.repeat(large?17000:1)})}];
 tables.paper_accounts=[A,B].map(account_id=>({account_id,revision:8,balance_cents:1000000,positions_json:position,
  realized_cents:-1,last_order_id:null,created_at:now}));
 tables.paper_legacy_migration=[{id:1,plan_hash:plan,source_hash:'3'.repeat(64),base_points:100,accounts:1,
  total_cents:15408,confirmed_at:now,basis_version:2,long_price_cents:10000,inverse_price_cents:10000,leveraged_price_cents:5408}];
 tables.paper_legacy_receipts=[{account_id:A,plan_hash:plan,long_shares:1,inverse_shares:0,
  leveraged_shares:1,amount_cents:15408,applied_at:now,resulting_balance_cents:10015408,resulting_revision:1}];
 tables.recognition_requests=[{account_id:A,id:'request',symbol:'NAGI',action:'close',quantity:1,
  status:'canceled',created_at:now-1,updated_at:now,reason:"舊股東's 申請"}];
 tables.recognition_audit=[{account_id:A,request_id:'request',status:'pending',changed_at:now-1,reason:''},
  {account_id:A,request_id:'request',status:'canceled',changed_at:now,reason:"舊股東's 申請"}];
 tables.exchange_state=[{id:1,revision:6,marker:'book:fixture'}];
 tables.exchange_orders=[
  order('buy',A,'buy',3,2,1,{reserved_cash:20000}),
  order('sell',B,'sell',1,0,2),
  order('ask',A,'sell',2,2,3,{reserved_lots:JSON.stringify([lot(2,20000)])}),
  order('short',B,'sell',1,1,4),
  order('cover',A,'buy',2,2,5,{reserved_cash:2500}),
  order('old',B,'sell',1,1,6,{status:'canceled'})
 ];
 tables.exchange_trades=[{id:'trade',symbol:'NAGI',price_cents:10000,quantity:1,at:now,seq:2,match_no:0,
  buy_order:'buy',sell_order:'sell',buy_account:A,sell_account:B,seller_realized_cents:0,intraday_qty:0,intraday_realized_cents:0}];
 tables.exchange_short_orders=[{order_id:'short',intent:'short',held_cents:0},{order_id:'cover',intent:'cover',held_cents:17500}];
 tables.exchange_short_positions=[{account_id:A,symbol:'NAGI',quantity:2,proceeds_cents:20000}];
 return {tables,counts:Object.fromEntries(Object.entries(tables).map(([name,rows])=>[name,rows.length])),frozen:true};
}

test('15 migrations, 29 tables, full large UTF-8 feeds, historical audit and marker survive byte-for-byte',()=>{
 const input=fixture(true),prepared=prepareImport(input,options);
 assert.equal(prepared.sha256,createHash('sha256').update(prepared.sql).digest('hex'));
 assert.equal(Object.keys(prepared.counts).length,29);
 assert.ok(prepared.sql.split('\n').every(s=>Buffer.byteLength(s)<90000));
 assert.ok(!prepared.sql.includes('DROP TABLE paper_accounts'));
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(prepared.sql);
  for(const [name,expected] of Object.entries(input.tables)){
   const normalize=rows=>rows.map(r=>Object.fromEntries(Object.entries({...r}).sort(([a],[b])=>a.localeCompare(b))));
   assert.deepEqual(normalize(db.prepare('SELECT * FROM '+name).all()),normalize(expected));
  }
  assert.deepEqual({...db.prepare('SELECT * FROM exchange_cutover').get()},{id:1,source_id:options.sourceId,
   account_count:2,receipt_count:1,confirmed_at:now,key_check:options.keyCheck});
  assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='hs_private_chunks'").get().n,0);
  assert.throws(()=>db.exec(prepared.sql));
  assert.equal(db.prepare('SELECT count(*) AS n FROM paper_accounts').get().n,2);
  db.exec("UPDATE recognition_requests SET status='failed',updated_at=updated_at+1");
  assert.equal(db.prepare('SELECT count(*) AS n FROM recognition_audit').get().n,3);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{db.close()}
});
test('existing nonempty database fails before any writes, including an unrelated database',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE prior(n INTEGER); INSERT INTO prior VALUES(5)");
  const {sql}=prepareImport(fixture(),options);
  assert.throws(()=>db.exec(sql));
  assert.equal(db.prepare('SELECT n FROM prior').get().n,5);
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name),['prior']);
 }finally{db.close()}
});
test('missing tables, columns, malformed UTF-8, truncated feeds and invalid metadata are refused',()=>{
 for(const breakIt of [
  s=>{delete s.tables.paper_credit_approval},s=>s.tables.unexpected=[],
  s=>{delete s.tables.paper_accounts[0].revision},s=>s.tables.paper_accounts[0].extra=0,
  s=>s.tables.paper_accounts[0].revision=0.1,s=>s.tables.paper_accounts[0].balance_cents=Number.MAX_SAFE_INTEGER+1,
  s=>s.tables.exchange_state[0].marker='\ud800',s=>s.tables.market_feed[0].payload='{"truncated":',
  s=>s.tables.holder_feed[0].payload='{}',s=>s.tables.holder_feed[0].payload='{"version":1,',
  s=>s.tables.holder_feed=[],s=>s.tables.market_feed=[],s=>s.counts.paper_accounts++,s=>s.frozen=false,s=>delete s.frozen,s=>delete s.counts,
  s=>s.tables.paper_legacy_migration[0].accounts++,s=>s.tables.paper_legacy_receipts[0].amount_cents++,
  s=>s.tables.recognition_audit[1].reason='mismatch',
  s=>{delete s.counts;s.tables.exchange_orders.push({...s.tables.exchange_orders[0]})}
 ]){
  const s=fixture();breakIt(s);assert.throws(()=>prepareImport(s,options));
 }
 assert.throws(()=>prepareImport(fixture(),{...options,keyCheck:'invalid'}));
 assert.throws(()=>prepareImport(fixture(),{...options,sourceId:'untrusted;'}));
});
test('account lots, partial buy, ask, short sale and cover escrow and fills checked before import',()=>{
 for(const breakIt of [
  t=>t.paper_accounts[0].balance_cents=-1,t=>t.paper_accounts[0].positions_json=position.replace('"quantity":1','"quantity":2'),
  t=>t.exchange_orders[0].reserved_cash++,t=>t.exchange_orders[2].reserved_lots='[]',
  t=>t.exchange_short_orders[0].held_cents++,t=>t.exchange_short_orders[1].held_cents++,
  t=>t.exchange_orders[5].reserved_cash=500,t=>t.exchange_trades[0].buy_account=B,
  t=>t.exchange_trades[0].quantity++,t=>t.exchange_trades[0].price_cents++,t=>t.exchange_trades[0].seq=999
 ]){
  const s=fixture();breakIt(s.tables);assert.throws(()=>prepareImport(s,options));
 }
});

test('every frozen snapshot supplies a capital ledger with verified issue and treasury receipts',()=>{
 const s=fixture(),t=s.tables;
 t.exchange_issuance=[{symbol:'NAGI',issue_id:'one',account_id:A,quantity:5,ipo_price_cents:10000,cost_cents:50000,
  reference_price_cents:10000,reference_at:now,issued_at:now,resulting_revision:7,issuer_login:'linheng0310'}];
 t.exchange_capital_events=[{event_id:'00000000-0000-4000-8000-000000000001',symbol:'NAGI',account_id:A,action:'increase',
  requested:5,quantity:5,price_cents:10000,cost_cents:50000,reference_price_cents:10000,reference_at:now,created_at:now,
  prior_revision:7,resulting_revision:8}];
 s.counts.exchange_issuance=s.counts.exchange_capital_events=1;
 const plan=prepareImport(s,options);
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(plan.sql);
  assert.deepEqual({...db.prepare('SELECT * FROM exchange_capital_events').get()},t.exchange_capital_events[0]);
 }finally{db.close()}
 for(const patch of [{cost_cents:1},{account_id:B},{requested:7},{action:'buyback'},{action:'release',price_cents:0,reference_price_cents:0,reference_at:0}]){
  const changed=structuredClone(s);
  Object.assign(changed.tables.exchange_capital_events[0],patch);
  assert.throws(()=>prepareImport(changed,options));
 }
 delete t.exchange_capital_events;delete s.counts.exchange_capital_events;
 assert.throws(()=>prepareImport(s,options));
});

test('the historical 29-table install and Worker schema agree on all indexes, constraints and triggers',async t=>{
 const {DDL,TRIGGERS}=await import('../全球行情/worker/ddl.mjs');
 function schema(statements){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const sql of statements)db.exec(sql);
  return db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY type,name").all();
 }
 const pinned=schema(cutoverMigrations());
 assert.equal(pinned.filter(row=>row.type==='table').length,29);
 assert.deepEqual(schema([...DDL,...TRIGGERS]),pinned);
});
