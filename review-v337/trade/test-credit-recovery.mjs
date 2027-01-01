import {createHash,randomUUID} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
const {default:worker}=await import(process.env.CAPITAL_TEST_WORKER||'../dist/server/index.js');
const origin='https://exchange.invalid',key='X'.repeat(43),user='d'.repeat(64),broker='0'.repeat(64);
const id=randomUUID();
const payload={account:user,grantId:id,amountPoints:300,reason:'測試補助',revision:0};
function setup(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const schema=new URL('../drizzle/',import.meta.url);
 for(const file of readdirSync(schema).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL(file,schema),'utf8'));
 const now=Date.now();
 for(const k of [broker,user])db.prepare("INSERT INTO paper_accounts VALUES(?,0,5000,'{}',0,null,?)").run(k,now);
 db.prepare('INSERT INTO paper_identity VALUES(?,?,?)').run(user,'fixture_user',now);
 let fault='';
 const failAt=x=>{fault=x};
 function maybeFail(sql){
  if(fault&&sql.includes(fault))throw Error('private internal detail');
 }
 const prepare=(sql,args=[])=>({
  bind:(...xs)=>prepare(sql,xs),
  first:async()=>{maybeFail(sql);return db.prepare(sql).get(...args)||null},
  all:async()=>{maybeFail(sql);return {results:db.prepare(sql).all(...args)}},
  run:async()=>{maybeFail(sql);return {meta:{changes:db.prepare(sql).run(...args).changes}}}
 });
 const env={PUBLISH_KEY_SHA256:createHash('sha256').update(key).digest('hex'),DB:{prepare,async batch(xs){
  db.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}
 }}};
 const call=async(path,status=200,body=null,token=key)=>{
  const r=await worker.fetch(new Request(origin+'/api/paper/credits/broker'+path,{headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const text=await r.text();
  assert.equal(r.status,status,text);
  assert(!text.includes('private internal detail'));assert(!text.includes(key));assert.match(r.headers.get('cache-control'),/no-store/);
  return JSON.parse(text);
 };
 const post=(p=payload,status=200)=>call('/grant',status,p);
 const row=()=>db.prepare('SELECT revision,balance_cents,(SELECT COUNT(*) FROM paper_credit_grants) AS n FROM paper_accounts WHERE account_id=?').get(user);
 return {db,failAt,call,post,row};
}
test('V33.7 credit endpoints separate broker inventory and allow account-only preflight without history',async t=>{
 const {call,post,row,failAt}=setup(t);
 await call('?account='+user+'&grantId='+id,401,null,'invalid');
 const page=await call('');
 assert.deepEqual(page.accounts.map(x=>x.account_id),[user]);
 assert.equal(page.accounts[0].login,'fixture_user');
 await post({...payload,account:broker},400);
 await call('?account='+broker,400);
 await call('?account='+broker+'&grantId='+id,400);
 await call('?grantId='+id,400);
 assert.equal(row().n,0);
 failAt('FROM paper_identity');
 const pageNoName=await call('');
 assert(pageNoName.identityUnavailable);
 assert.equal(pageNoName.accounts.length,1);
 assert.equal((await call('?account='+user+'&current=1')).account.login,null);
 failAt('ORDER BY resulting_revision');
 assert.equal((await call('?account='+user,503)).code,'CREDIT_HISTORY');
 assert.equal((await call('?account='+user+'&current=1')).account.login,'fixture_user');
 assert.equal((await call('?account='+user+'&grantId='+id)).grant,null);
 assert.equal((await post()).grant.grant_id,id);
 failAt('ORDER BY a.account_id');
 assert.equal((await call('',503)).code,'CREDIT_LIST');
 assert.equal((await call('?account='+user+'&grantId='+id)).grant.grant_id,id);
});
test('V33.7 simulated D1 failure rolls back, 503 after commit recovers original receipt once',async t=>{
 const {call,post,row,failAt}=setup(t);
 failAt('INSERT INTO paper_credit_grants');
 assert.equal((await post(payload,503)).code,'CREDIT_WRITE');
 assert.deepEqual({...row()},{revision:0,balance_cents:5000,n:0});
 failAt('SELECT grant_id,amount_cents');
 assert.equal((await post(payload,503)).code,'CREDIT_VERIFY');
 assert.deepEqual({...row()},{revision:1,balance_cents:35000,n:1});
 failAt('');
 const snap=await call('?account='+user+'&grantId='+id);
 assert.equal(snap.checkedGrantId,id);assert.equal(snap.grant.resulting_balance_cents,35000);
 assert.equal((await post()).replayed,true);
 await post({...payload,reason:'衝突'},409);
 await post({...payload,grantId:randomUUID()},409);
 assert.deepEqual({...row()},{revision:1,balance_cents:35000,n:1});
});
test('V33.7 receipt lookup finds grants beyond the recent 100 and proves an unused stale ID',async t=>{
 const {post,call}=setup(t);
 await post();
 for(let i=1;i<=100;i++)await post({...payload,revision:i,grantId:randomUUID()});
 const list=await call('?account='+user);
 assert.equal(list.grants.length,100);assert(!list.grants.some(r=>r.grant_id===id));
 const result=await call('?account='+user+'&grantId='+id);
 assert.equal(result.grant.grant_id,id);assert.equal(result.account.revision,101);
 const absent=await call('?account='+user+'&grantId='+randomUUID());
 assert.equal(absent.grant,null);assert.equal(absent.account.revision,101);
});
