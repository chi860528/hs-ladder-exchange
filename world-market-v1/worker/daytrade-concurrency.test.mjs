// Tests the actual generated production account Worker with an isolated SQL
// database and controlled interleavings. No live credentials, quotes or writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHmac,randomBytes,randomUUID} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import worker from './account-runtime.mjs';
const origin='https://fixture.invalid',now=Date.parse('2027-01-06T12:00:00+08:00'),at=now-1000;
const account='1'.repeat(64);
const quote={source:'official-ladder-v1',syncedAt:at,feed:{season:159,fresh:true,quoteAt:at,observedAt:at,inverseSeriesId:'159:'+(at-1000),long:{price:100,rankContribution:0,crowdContribution:0},inverse:{price:100},regions:[{region:'AP',status:'found',rank:5,weight:1,observedAt:at},{region:'US',status:'notFound',rank:null,weight:0,observedAt:null},{region:'EU',status:'unavailable',rank:null,weight:0,observedAt:null}]}};
for(const [side,second,sameId] of [['sell_first',2,true],['sell_first',1,true],['sell_first',2,false],['cover',2,true],['cover',3,true]]){
 test('native daytrade '+side+' '+second+' '+(sameId?'same ID':'different IDs'),async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());t.mock.method(Date,'now',()=>now);
  const migrations=new URL('../account-source/drizzle/',import.meta.url);
  for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync(new URL(file,migrations),'utf8'));
  const secret=randomBytes(32).toString('hex'),payload=Buffer.from(JSON.stringify({v:1,account,iat:now-100,exp:now+899900,nonce:'fixture'})).toString('base64url');
  const auth='Bearer '+payload+'.'+createHmac('sha256',secret).update('paper-v1:session:'+payload).digest('base64url');
  function prepare(sql,args=[]){return {bind:(...p)=>prepare(sql,p),first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})}}
  const ledger={prepare,async batch(statements){db.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
  const env={DB:ledger,PUBLISH_KEY_SHA256:secret,MARKET_FETCH:async url=>Response.json(url.endsWith('/api/market')?quote:{})};
  db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,created_at) VALUES(?,?,?,?)').run(account,10000000,'{}',at);
  db.prepare("INSERT INTO paper_credit_approval(account_id,status,financing_cents,revision,requested_at,updated_at) VALUES(?,'approved',1000000,2,?,?)").run(account,at,at);
  db.exec("INSERT INTO paper_daytrade_policy(symbol,enabled) VALUES('NAGI',1)");
  async function req(route,body){const r=await worker.fetch(new Request(origin+'/api/paper/daytrade/'+route,{method:'POST',headers:{origin,'content-type':'application/json',authorization:auth},body:JSON.stringify(body)}),env);return [r.status,await r.json()]}
  const preview=async(side,quantity)=>{const [s,p]=await req('preview',{symbol:'NAGI',side,quantity});assert.equal(s,200,JSON.stringify(p));return p};
  const order=(p,orderId)=>req('order',{symbol:p.symbol,side:p.side,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,approvalRevision:p.approvalRevision,openedDay:p.openedDay,policyRevision:p.policyRevision,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId});
  if(side==='cover')assert.equal((await order(await preview('sell_first',3),randomUUID()))[0],200);
  const [a,b]=await Promise.all([preview(side,1),preview(side,second)]),id=randomUUID(),id2=sameId?id:randomUUID();
  const batch=ledger.batch.bind(ledger);let calls=0,release;const barrier=new Promise(r=>release=r);let chain=Promise.resolve();
  ledger.batch=async xs=>{if(xs.length!==3)return batch(xs);if(++calls===2)release();await barrier;const r=chain.then(()=>batch(xs));chain=r.catch(()=>{});return r};
  const results=await Promise.all([order(a,id),order(b,id2)]);
  assert.deepEqual(results.map(x=>x[0]).sort(),sameId&&second===1?[200,200]:[200,409]);
  const receipts=db.prepare('SELECT quantity FROM paper_daytrade_orders WHERE side=?').all(side);
  assert.equal(receipts.length,1);
  const expected=side==='cover'?3-receipts[0].quantity:receipts[0].quantity;
  const pos=db.prepare('SELECT quantity,collateral_cents FROM paper_daytrade_positions').get();
  assert.equal(pos.quantity,expected);assert.equal(pos.collateral_cents,expected*10000);
  assert.equal(db.prepare('SELECT balance_cents FROM paper_accounts').get().balance_cents,10000000-expected*10000);
  ledger.batch=batch;
  const before=db.prepare('SELECT * FROM paper_accounts').get(),winner=results[0][0]===200?a:b,winnerId=results[0][0]===200?id:id2;
  assert.equal((await order(winner,winnerId))[0],200);assert.deepEqual(db.prepare('SELECT * FROM paper_accounts').get(),before);
 });
}
