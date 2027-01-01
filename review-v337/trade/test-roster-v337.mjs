// Offline only. Uses the current ledger schema with synthetic balances.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
const {default:worker}=await import(process.env.ROSTER_TEST_WORKER||new URL('../dist/server/index.js',import.meta.url));
const key='M'.repeat(43),digest=createHash('sha256').update(key).digest('hex');
const path='https://test.invalid/api/paper/portfolio/broker';
const account=n=>n.toString(16).padStart(64,'0');
const lot=(quantity,costCents)=>({quantity,costCents,day:'2027-01-01'});
function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const dir=new URL('../drizzle/',import.meta.url);
 for(const n of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL(n,dir),'utf8'));
 const run=(s,...args)=>db.prepare(s).run(...args);
 const user=(n,balance=8000)=>run("INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) VALUES(?,1,?,'{}',0,1)",account(n),balance);
 const hooks={fail:()=>false,after:()=>{}};
 const prepare=(sql,args=[])=>({
  bind(...a){return prepare(sql,a)},
  async first(){return db.prepare(sql).get(...args)??null},
  async all(){
   if(hooks.fail(sql))throw Error('synthetic database exception with private content');
   if(sql.includes('FROM paper_accounts')||sql.includes('FROM exchange_orders')){
    assert(!/json_each|JOIN paper_identity/i.test(sql));
    assert(args.length<=50);
   }
   const results=db.prepare(sql).all(...args);
   hooks.after(sql);
   return {results};
  },
  async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}
 });
 const env={DB:{prepare,async batch(queries){return Promise.all(queries.map(q=>q.run()))}},PUBLISH_KEY_SHA256:digest};
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
 const query=async(suffix='',secret=key)=>{
  const res=await worker.fetch(new Request(path+suffix,{headers:{authorization:'Bearer '+secret}}),env);
  assert.match(res.headers.get('cache-control'),/no-store/);
  const data=await res.json();
  return {status:res.status,...data};
 };
 const order=(n,side,qty,cash,lots,intent)=>{
  const id=randomUUID();
  run("INSERT INTO exchange_orders VALUES(?,?,'JS5',?,?,?,?, 'open',?,?,1,1,1)",id,account(n),side,qty,qty,10000,cash,JSON.stringify(lots));
  if(intent)run("INSERT INTO exchange_short_orders VALUES(?,?,0)",id,intent);
 };
 return {run,user,order,query,hooks};
}
test('private roster excludes broker and reconciles available lots, sell escrow, buy reserve and short collateral',async t=>{
 const {query,user,order,run}=fixture(t);
 user(0,900000000);user(1);
 const lots=[lot(4,30000),lot(3,20000)];
 run('UPDATE paper_accounts SET positions_json=? WHERE account_id=?',JSON.stringify({JS5:{quantity:7,costCents:50000,lots}}),account(1));
 run("INSERT INTO paper_identity VALUES(?,'hello_viewer',1)",account(1));
 order(1,'sell',3,0,[lot(1,9000),lot(2,17000)]);
 order(1,'buy',1,10000,[]);
 order(1,'sell',2,20000,[],'short');
 assert.equal((await query('','S'.repeat(43))).status,401);
 const r=await query();
 assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.items.length,1);
 const a=r.items[0];
 assert.equal(a.accountRef,account(1));assert.equal(a.login,'hello_viewer');
 assert.equal(a.balanceCents,8000);assert.equal(a.reservedCashCents,30000);
 assert.equal(a.shares,10);assert.equal(a.costCents,76000);
 assert.equal(a.positions[0].reservedQuantity,3);assert.equal(a.positions[0].availableQuantity,7);
 assert.equal(a.marketCents,null);assert.equal(a.unrealizedCents,null);
});
test('private roster reads complete pages without optional identity or archive data, including small retry pages',async t=>{
 const {query,user,hooks}=fixture(t);
 for(let n=1;n<=63;n++)user(n);
 hooks.fail=sql=>/FROM paper_identity|FROM paper_legacy_receipts/.test(sql);
 const first=await query();
 assert.equal(first.status,200);assert.equal(first.items.length,50);
 assert.equal(first.nextAfter,account(50));
 assert.deepEqual(first.warnings,['ROSTER_NAMES','ROSTER_ARCHIVE']);
 assert.equal(first.items[0].migratedCents,null);assert.equal(first.items[0].login,null);
 const page=await query('?limit=12&after='+first.nextAfter);
 assert.equal(page.items.length,12);assert.equal(page.items[0].accountRef,account(51));
 const last=await query('?after='+page.nextAfter);
 assert.equal(last.items.length,1);assert.equal(last.items[0].accountRef,account(63));assert.equal(last.nextAfter,null);
});
test('failed order read or repeated concurrent changes never produce fake zeroes or mixed roster balances',async t=>{
 const {query,user,run,hooks}=fixture(t);user(1);
 hooks.fail=sql=>sql.includes('FROM exchange_orders');
 const error=await query();
 assert.equal(error.status,503);assert.equal(error.code,'ROSTER_ORDERS');
 assert(!error.items);assert(!JSON.stringify(error).includes('private content'));
 let count=0;
 hooks.fail=()=>false;
 hooks.after=sql=>{
  if(sql.startsWith('SELECT account_id,balance_cents')){
   count++;
   run('UPDATE paper_accounts SET balance_cents=balance_cents+100,revision=revision+1 WHERE account_id=?',account(1));
  }
 };
 const racing=await query();
 assert.equal(racing.status,409);assert(!racing.items);assert.equal(count,2);
 hooks.after=()=>{};
 const stable=await query();
 assert.equal(stable.items[0].balanceCents,8200);
});
test('an unsplit issuer lot never enters personal roster totals, either available or on sale',async t=>{
 const {query,user,order,run}=fixture(t);user(1);
 const issued={...lot(10,100000),source:'issuance'};
 const update=positions=>run('UPDATE paper_accounts SET positions_json=? WHERE account_id=?',JSON.stringify(positions),account(1));
 update({JS5:{quantity:10,costCents:100000,lots:[issued]}});
 assert.equal((await query()).code,'ROSTER_SEPARATION');
 update({});
 order(1,'sell',10,0,[issued]);
 assert.equal((await query()).code,'ROSTER_SEPARATION');
});
