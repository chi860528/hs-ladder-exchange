import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
const key='Z'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),origin='https://example.invalid';
const open=Date.parse('2027-01-01T00:00:00+08:00'),day=86400000,account='b'.repeat(64),account2='c'.repeat(64),realNow=Date.now,realFetch=globalThis.fetch;
let now=open+120000,price=100,stale=false,hook=null;
const signature=(label,value)=>createHmac('sha256',hash).update('paper-v1:'+label+':'+value).digest('base64url');
const token=(accountId=account)=>{const v=Buffer.from(JSON.stringify({v:1,account:accountId,iat:now,exp:now+900000,nonce:'synthetic-test'})).toString('base64url');return v+'.'+signature('session',v)};
const seasonAt=t=>159+new Date(t+8*3600000).getUTCMonth()+12*(new Date(t+8*3600000).getUTCFullYear()-2027);
function make(){
 const db=new DatabaseSync(':memory:');
 for(const file of ["0000_market.sql","0001_holders.sql","0002_paper.sql","0003_recognition.sql","0004_paper_credit.sql","0005_paper_margin.sql","0006_daytrade.sql","0007_credit_approval.sql","0008_legacy_migration.sql","0009_paper_identity.sql","0010_legacy_ipo_basis.sql","0011_orderbook.sql","0012_exchange_issuance.sql","0013_limit_shorts.sql"])db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 function stmt(sql,args=[]){return {sql,args,bind(...a){return stmt(sql,a)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}
 const env={LEGACY_DIRECT_SPOT_TEST_ONLY:'1',PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,async batch(xs){if(hook){const f=hook;hook=null;f(db,xs)}db.exec('BEGIN');try{const rs=[];for(const x of xs)rs.push(await x.run());db.exec('COMMIT');return rs}catch(e){db.exec('ROLLBACK');throw e}}}};
 const setQuote=(p=price)=>{price=p;const at=now-1000;db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(at,now,JSON.stringify({fresh:!stale,season:seasonAt(at),observedAt:at,quoteAt:at,inverseSeriesId:'invs-2027',settlement:{openedAt:open+1000},long:{price:p},inverse:{price:100}}))};
 const req=async(path,body,k=token(),source=origin)=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{'content-type':'application/json',origin:source,...(k?{authorization:'Bearer '+k}:{})}}),env);return [r.status,await r.json()]};
 const preview=(action,quantity,symbol='NAGI',k=token())=>req('/api/paper/margin/preview',{action,symbol,quantity},k);
 const confirm=(p,id=crypto.randomUUID(),k=token(),patch={})=>req('/api/paper/margin/order',{action:p.action,symbol:p.symbol,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,policyRevision:p.policyRevision,approvalRevision:p.approvalRevision,planHash:p.planHash,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:id,...patch},k);
 const execute=async(action,quantity,symbol='NAGI')=>{const [code,p]=await preview(action,quantity,symbol);assert.equal(code,200,JSON.stringify(p));const [status,r]=await confirm(p);assert.equal(status,200,JSON.stringify(r));return r};
 const view=async()=>(await req('/api/paper/margin/account'))[1],simple=async()=>(await req('/api/paper/account'))[1];
 const policy=async(symbol,flags={financing:true,margin_short:true,borrow:true})=>req('/api/paper/margin/policy',{symbol,revision:0,...flags},key);
 const start=async(approve=true)=>{setQuote(100);assert.equal((await req('/api/paper/start',{}))[0],200);if(approve){assert.equal((await req('/api/paper/margin/approval',{revision:0,confirmed:true}))[0],200);assert.equal((await req('/api/paper/margin/approval/broker',{account,revision:1,status:'approved',financing_cents:100000000,short_cents:100000000,borrow_cents:100000000,reason:'測試核准'},key))[0],200)}};
 return {db,env,setQuote,req,preview,confirm,execute,view,simple,policy,start};
}
const reset=()=>{now=open+120000;price=100;stale=false;hook=null};
function near(a,b){assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)}
Date.now=()=>now;
globalThis.fetch=async url=>{if(String(url).endsWith('/api/summary'))return Response.json({collector:'recent',asOf:now-1000,linked:{quoteSeason:seasonAt(now-1000),symbol:'NAGIL',phase:'listed',status:'active',listing:{seriesId:'NAGI2-IPO-2027',initialPrice:54.08,shareExposure:2,indexExposure:0,season:159,at:open+1000},stockExposure:2,indexExposure:0,at:now-1000,price:54.08}});throw Error('unexpected external fetch')};
test('margin default deny, owner-only policy CAS, derivative eligibility disabled, isolated accounts',async()=>{
 reset();const f=make();try{
 assert.equal((await f.req('/api/paper/margin/account',undefined,null))[0],401);await f.start(false);
 const v=await f.view();assert.equal(v.policy.NAGI.financing,0);assert.equal(v.policy.NAGIR.margin_short,0);assert.equal(v.policy.NAGI2.borrow,0);assert.equal(f.db.prepare('SELECT count(*) n FROM paper_margin_policy').get().n,0);
 assert.equal((await f.preview('finance_buy',1))[0],409);
 assert.equal((await f.req('/api/paper/margin/policy',{symbol:'NAGI',revision:0,financing:true,margin_short:true,borrow:true}))[0],401);
 assert.equal((await f.req('/api/paper/margin/policy',{symbol:'NAGI',revision:0,financing:true,margin_short:true,borrow:true},key,'https://hostile.invalid'))[0],403);
 assert.equal((await f.policy('NAGI'))[0],200);assert.equal((await f.policy('NAGI'))[0],409);assert.equal(f.db.prepare('SELECT count(*) n FROM paper_margin_policy_audit').get().n,1);
 assert.equal((await f.preview('finance_buy',1))[0],409);assert.equal((await f.preview('margin_short',1,'NAGIR'))[0],409);
 assert.equal((await f.preview('borrow',1,'NAGIL'))[0],409);
 assert.equal((await f.req('/api/paper/margin/account',undefined,token(account2)))[1].activated,false);
 }finally{f.db.close()}
});
test('60% finance, fee, true net equity, daily interest, maintenance notice, top-up, exact partial close and repayment',async()=>{
 reset();const f=make();try{
 await f.start();assert.equal((await f.policy('NAGI'))[0],200);
 const before=await f.view();assert.equal(before.balanceCents,10000000);
 let [r,p]=await f.preview('finance_buy',100);assert.equal(r,200);assert.equal(p.principalCents,600000);assert.equal(p.feeCents,1425);assert.equal(p.balanceCents,9598575);
 const id=crypto.randomUUID();let o=await f.confirm(p,id);assert.equal(o[0],200,JSON.stringify(o));assert.equal(o[1].account.lots[0].loan,600000);assert.equal(o[1].account.marginEquityCents,400000);near(o[1].account.risk.credit.ratioPct,1000000/600000*100);
 assert.equal((await f.confirm(p,id))[1].replayed,true);assert.equal(f.db.prepare('SELECT count(*) n FROM paper_margin_orders').get().n,1);
 let simple=await f.simple();assert.equal(simple.balanceCents+simple.marginEquityCents,9998575);assert.equal(simple.realizedCents,-1425);
 now+=day;f.setQuote(70);let view=await f.view();assert.equal(view.risk.credit.below,true);assert.equal(view.risk.interestCents,99);assert.equal(view.risk.credit.recorded,false);
 assert.equal((await f.req('/api/paper/margin/risk-check',{}))[0],200);view=await f.view();assert.equal(view.risk.credit.recorded,true);assert.equal(view.risk.credit.noticeAt,now);
 assert.equal((await f.req('/api/paper/margin/risk-queue'))[0],401);const queue=await f.req('/api/paper/margin/risk-queue',undefined,key);assert.equal(queue[0],200);assert.equal(queue[1].items.length,1);assert.equal(queue[1].items[0].accountRef,account);assert.equal(queue[1].items[0].notices[0].noticeAt,now);assert.match(queue[1].note,/不表示即時估值/);assert.equal((await f.req('/api/paper/margin/risk-queue',{},key))[0],405);
 assert.equal((await f.preview('finance_buy',1))[0],409);assert.equal((await f.req('/api/paper/preview',{symbol:'NAGI',side:'buy',quantity:1}))[0],409);
 let top=await f.execute('credit_topup',2000);assert.equal(top.account.creditExtraCents,200000);near(top.account.risk.credit.ratioPct,150);
 const s=await f.execute('finance_sell',50);assert.equal(s.order.detail.principalCents,300000);assert.equal(s.order.detail.interestCents,49);assert.equal(s.order.detail.feeCents,499);assert.equal(s.order.detail.realizedDeltaCents,-150548);assert.equal(s.account.lots[0].loan,300000);assert.equal(s.account.lots[0].interest,50);
 let flat=await f.execute('finance_sell',50);assert.equal(flat.account.lots.length,0);assert.equal(flat.account.creditExtraCents,0);assert.equal(flat.account.marginEquityCents,0);assert.equal(flat.account.balanceCents,10000000-1425-300000-998-99);assert.equal((await f.req('/api/paper/margin/risk-queue',undefined,key))[1].items.length,0);
 assert.equal((await f.preview('finance_sell',1))[0],409);
 }finally{f.db.close()}
});
test('margin short locks proceeds/deposit, risk threshold and stale mark; SBL distinct 140% collateral, no naked sale or oversell/return',async()=>{
 reset();const f=make();try{
 await f.start();await f.policy('NAGI');
 let x=await f.execute('margin_short',100);assert.equal(x.account.balanceCents,10000000-900000-1425);assert.equal(x.account.marginEquityCents,900000);near(x.account.risk.credit.ratioPct,190);
 f.setQuote(160);let v=await f.view();assert.equal(v.risk.credit.below,true);near(v.risk.credit.ratioPct,118.75);assert.equal((await f.preview('margin_short',1))[0],409);
 stale=true;f.setQuote();v=await f.view();assert.equal(v.risk.credit.unknown,true);assert.equal(v.marginEquityCents,null);assert.equal((await f.preview('margin_cover',1))[0],409);assert.equal((await f.simple()).marginEquityCents,null);assert.equal(v.lots.length,1);
 stale=false;f.setQuote(160);x=await f.execute('margin_cover',100);assert.equal(x.account.lots.length,0);assert.equal(x.order.detail.realizedDeltaCents,-602280);assert.equal(x.account.balanceCents,10000000-1425-602280);
 f.setQuote(100);assert.equal((await f.preview('borrow_sell',1))[0],409);assert.equal((await f.preview('borrow_return',1))[0],409);
 x=await f.execute('borrow',10);assert.equal(x.account.lots[0].kind,'borrowed');assert.equal(x.account.lots[0].collateral,140000);near(x.account.risk.sbl.ratioPct,140);const cash=x.account.balanceCents;
 f.setQuote(110);x=await f.execute('borrow_sell',4);assert.equal(x.account.lots.find(z=>z.kind==='borrowShort').basis,44000);assert.equal(x.account.lots.find(z=>z.kind==='borrowShort').collateral,61600);assert.equal(x.account.balanceCents,cash-5600-63);
 assert.equal(x.account.lots.find(z=>z.kind==='borrowed').quantity,6);assert.equal((await f.preview('borrow_return',7))[0],409);assert.equal((await f.preview('borrow_cover',5))[0],409);
 f.setQuote(150);v=await f.view();assert.equal(v.risk.sbl.below,true);assert.equal((await f.preview('borrow',1))[0],409);const risk=(await f.req('/api/paper/margin/risk-check',{}))[1];assert.equal(risk.risk.sbl.recorded,true);assert.ok(risk.risk.sbl.dueAt>risk.risk.sbl.noticeAt);
 await f.execute('sbl_topup',3000);await f.execute('borrow_return',6);x=await f.execute('borrow_cover',4);
 assert.equal(x.account.lots.length,0);assert.equal(x.account.sblExtraCents,0);assert.equal(x.account.marginEquityCents,0);assert.equal(x.order.detail.realizedDeltaCents,-16086);
 assert.equal(x.account.balanceCents,10000000-1425-602280-63-16086);
 f.setQuote(100);await f.execute('borrow',1);stale=true;f.setQuote();const [rp,ret]=await f.preview('borrow_return',1);assert.equal(rp,200,JSON.stringify(ret));assert.equal(ret.priceCents,null);assert.equal((await f.confirm(ret))[1].account.lots.length,0);
 }finally{f.db.close()}
});
test('revision contention with simple and broker grant, retry/restart, stale and tampered preview, disabled policy after preview',async()=>{
 reset();const f=make();try{
 await f.start();await f.policy('NAGI');
 let p=(await f.preview('finance_buy',1))[1];assert.equal((await f.confirm(p,crypto.randomUUID(),token(),{quantity:2}))[0],409);
 p=(await f.preview('finance_buy',1))[1];
 const simplePreview=(await f.req('/api/paper/preview',{symbol:'NAGI',side:'buy',quantity:1}))[1];
 assert.equal((await f.req('/api/paper/order',{symbol:simplePreview.symbol,side:simplePreview.side,quantity:simplePreview.quantity,priceCents:simplePreview.priceCents,quoteAt:simplePreview.quoteAt,revision:simplePreview.revision,reverse:simplePreview.reverse,expiresAt:simplePreview.expiresAt,confirmToken:simplePreview.confirmToken,orderId:crypto.randomUUID()}))[0],200);
 assert.equal((await f.confirm(p))[0],409);
 p=(await f.preview('finance_buy',1))[1];const oldBalance=(await f.view()).balanceCents;hook=db=>db.prepare('UPDATE paper_accounts SET revision=revision+1,balance_cents=balance_cents+123,last_order_id=? WHERE account_id=?').run('credit:fixture',account);
 assert.equal((await f.confirm(p))[0],409);assert.equal((await f.view()).balanceCents,oldBalance+123);assert.equal(f.db.prepare('SELECT count(*) n FROM paper_margin_orders').get().n,0);assert.equal(f.db.prepare('SELECT count(*) n FROM paper_margin_state').get().n,0);
 p=(await f.preview('finance_buy',10))[1];now+=1000;f.setQuote(101);assert.equal((await f.confirm(p))[0],409);
 p=(await f.preview('finance_buy',10))[1];assert.equal((await f.req('/api/paper/margin/policy',{symbol:'NAGI',revision:1,financing:false,margin_short:false,borrow:false},key))[0],200);assert.equal((await f.confirm(p))[0],409);
 assert.equal((await f.req('/api/paper/margin/policy',{symbol:'NAGI',revision:2,financing:true,margin_short:true,borrow:true},key))[0],200);
 p=(await f.preview('finance_buy',10))[1];const id=crypto.randomUUID();let x=await f.confirm(p,id);assert.equal(x[0],200);const saved=f.db.prepare('SELECT state_json FROM paper_margin_state').get().state_json;
 x=await f.confirm(p,id);assert.equal(x[1].replayed,true);assert.equal(f.db.prepare('SELECT state_json FROM paper_margin_state').get().state_json,saved);
 // New requests use persisted state, no module-memory balance; expiry prevents another open.
 now+=30*1000;f.setQuote();p=(await f.preview('finance_buy',1))[1];now+=31000;f.setQuote();assert.equal((await f.confirm(p))[0],409);
 }finally{f.db.close()}
});
test('six-month Taipei maturity clamps date; overdue blocks openings without automatic fill, invalid stored timestamps fail closed',async()=>{
 reset();const f=make();try{
 await f.start();await f.policy('NAGI');
 now=Date.parse('2027-01-31T12:00:00+08:00');f.setQuote();const x=await f.execute('finance_buy',100);
 assert.equal(x.account.lots[0].maturityAt,Date.parse('2027-07-31T12:00:00+08:00'));
 now=Date.parse('2027-08-01T12:00:00+08:00');f.setQuote();const v=await f.view();assert.equal(v.risk.expired,true);assert.equal(v.lots.length,1);assert.equal((await f.preview('finance_buy',1))[0],409);assert.equal((await f.preview('finance_sell',1))[0],200);
 const s=JSON.parse(f.db.prepare('SELECT state_json FROM paper_margin_state').get().state_json);delete s.lots[0].accruedThrough;f.db.prepare('UPDATE paper_margin_state SET state_json=?').run(JSON.stringify(s));assert.equal((await f.req('/api/paper/margin/account'))[0],503);assert.equal((await f.preview('finance_sell',1))[0],503);
 }finally{f.db.close()}
});
test('personal application and broker limits, per-account isolation, revocation CAS and safe close',async()=>{
 reset();const f=make();try{
 await f.start(false);await f.policy('NAGI');
 assert.equal((await f.preview('finance_buy',1))[0],409);
 assert.equal((await f.req('/api/paper/margin/approval',{revision:0,confirmed:true}))[0],200);
 assert.equal((await f.req('/api/paper/margin/approval',{revision:0,confirmed:true}))[0],409);
 assert.equal((await f.req('/api/paper/margin/approval/broker',undefined,token()))[0],401);
 const approval={account,revision:1,status:'approved',financing_cents:6000,short_cents:0,borrow_cents:0,reason:'one share'};
 assert.equal((await f.req('/api/paper/margin/approval/broker',approval))[0],401);
 assert.equal((await f.req('/api/paper/margin/approval/broker',approval,key))[0],200);
 assert.equal((await f.preview('finance_buy',2))[0],409);
 assert.equal((await f.preview('margin_short',1))[0],409);
 assert.equal((await f.preview('borrow',1))[0],409);
 let p=(await f.preview('finance_buy',1))[1];assert.equal(p.approvalRevision,2);
 let o=await f.confirm(p);assert.equal(o[0],200);assert.equal(o[1].account.approvalUsage.financing_cents,6000);
 assert.equal((await f.preview('finance_buy',1))[0],409);
 const close=(await f.preview('finance_sell',1))[1];
 assert.equal((await f.req('/api/paper/margin/approval/broker',{...approval,revision:2,status:'suspended',financing_cents:0,reason:'review'},key))[0],200);
 assert.equal((await f.confirm(close))[0],409);assert.equal((await f.preview('finance_sell',1))[0],200);
 assert.equal((await f.execute('finance_sell',1)).account.lots.length,0);
 assert.equal((await f.db.prepare('SELECT count(*) n FROM paper_credit_approval_audit').get()).n,3);
 }finally{f.db.close()}
});
test('V32.8 final repayment unlocks only the matching reserve and never allows a negative balance',async()=>{
 reset();const f=make();try{
  await f.start();await f.policy('NAGI');
  await f.execute('finance_buy',2000);
  f.setQuote(55);
  await f.execute('credit_topup',19715);
  assert.equal((await f.view()).balanceCents,0);
  assert.equal((await f.preview('finance_sell',1))[0],409);
  f.setQuote(45);
  assert.equal((await f.preview('finance_sell',2000))[0],409);
  assert.equal((await f.view()).creditExtraCents,1971500);
  f.setQuote(55);
  const result=await f.execute('finance_sell',2000);
  assert.equal(result.account.lots.length,0);
  assert.equal(result.account.creditExtraCents,0);
  assert.equal(result.account.balanceCents,955825);
 }finally{f.db.close()}
});
test.after(()=>{Date.now=realNow;globalThis.fetch=realFetch});
