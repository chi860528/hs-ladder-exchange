import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
const origNow=Date.now,origFetch=globalThis.fetch,open=Date.parse('2027-01-01T00:00:00+08:00'),origin='https://example.invalid',key='K'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),account='a'.repeat(64);
const db=new DatabaseSync(':memory:');
for(const file of ['0000_market.sql','0001_holders.sql','0002_paper.sql','0003_recognition.sql','0004_paper_credit.sql','0005_paper_margin.sql','0006_daytrade.sql','0007_credit_approval.sql','0008_legacy_migration.sql','0009_paper_identity.sql','0010_legacy_ipo_basis.sql','0011_orderbook.sql','0012_exchange_issuance.sql','0013_limit_shorts.sql'])db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
function stmt(sql,args=[]){return {bind(...a){return stmt(sql,a)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}
const env={LEGACY_DIRECT_SPOT_TEST_ONLY:'1',PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,async batch(xs){db.exec('BEGIN');try{const rs=[];for(const x of xs)rs.push(await x.run());db.exec('COMMIT');return rs}catch(e){db.exec('ROLLBACK');throw e}}}};
let now=open+120000,quoteAt=now-1000;
const sign=(label,value)=>createHmac('sha256',hash).update('paper-v1:'+label+':'+value).digest('base64url');
const token=()=>{const v=Buffer.from(JSON.stringify({v:1,account,iat:now,exp:now+900000,nonce:'integration-fixture'})).toString('base64url');return v+'.'+sign('session',v)};
Date.now=()=>now;
globalThis.fetch=async url=>{if(String(url).endsWith('/api/summary'))return Response.json({collector:'recent',asOf:quoteAt,linked:{quoteSeason:159,symbol:'NAGIL',phase:'listed',status:'active',listing:{seriesId:'NAGI2-IPO-2027',initialPrice:54.08,shareExposure:2,indexExposure:0,season:159,at:open+1000},stockExposure:2,indexExposure:0,at:quoteAt,price:54.08}});throw Error('unexpected external fetch')};
const mark=(price=100,fresh=true)=>{quoteAt=now-1000;db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(quoteAt,now,JSON.stringify({fresh,season:159,observedAt:quoteAt,quoteAt,inverseSeriesId:'inverse-2027',settlement:{openedAt:open+1000},long:{price},inverse:{price:100}}))};
const call=async(path,body,t=token())=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{'content-type':'application/json',origin,...(t?{authorization:'Bearer '+t}:{})}}),env);return {code:r.status,body:await r.json()}};
const good=async(...args)=>{const r=await call(...args);assert.equal(r.code,200,JSON.stringify(r.body));return r.body};
const credit=(revision,id=crypto.randomUUID())=>({account,revision,grantId:id,amountPoints:1000,reason:'synthetic integration'});
const mp=(action,quantity)=>good('/api/paper/margin/preview',{action,symbol:'NAGI',quantity});
const mo=(p,id=crypto.randomUUID())=>call('/api/paper/margin/order',{action:p.action,symbol:p.symbol,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,policyRevision:p.policyRevision,approvalRevision:p.approvalRevision,planHash:p.planHash,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:id});
const dp=(side,quantity)=>good('/api/paper/daytrade/preview',{side,symbol:'NAGI',quantity});
const dt=(p,id=crypto.randomUUID())=>call('/api/paper/daytrade/order',{symbol:p.symbol,side:p.side,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,policyRevision:p.policyRevision,approvalRevision:p.approvalRevision,openedDay:p.openedDay,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:id});
try{
 mark();const first=await good('/api/paper/start',{});assert.equal(first.balanceCents,10000000);assert.equal(first.revision,0);
 await good('/api/paper/margin/approval',{revision:0,confirmed:true});await good('/api/paper/margin/approval/broker',{account,revision:1,status:'approved',financing_cents:100000000,short_cents:100000000,borrow_cents:100000000,reason:'synthetic'},key);
 await good('/api/paper/margin/policy',{symbol:'NAGI',revision:0,financing:true,margin_short:true,borrow:true},key);
 await good('/api/paper/daytrade/broker/policy',{symbol:'NAGI',revision:0,enabled:true},key);
 const m=await mp('finance_buy',10),d=await dp('sell_first',2),g=credit(0);
 assert.equal(m.revision,0);assert.equal(d.revision,0);const applied=await mo(m);assert.equal(applied.code,200,JSON.stringify(applied.body));
 assert.equal((await dt(d)).code,409);assert.equal((await call('/api/paper/credits/broker/grant',g,key)).code,409);
 let a=await good('/api/paper/account');assert.equal(a.revision,1);assert.ok(a.marginEquityCents>0);assert.equal(a.daytrade.netCents,0);
 const g2=credit(a.revision),received=await good('/api/paper/credits/broker/grant',g2,key);assert.equal(received.replayed,false);assert.equal((await good('/api/paper/credits/broker/grant',g2,key)).replayed,true);
 const d2=await dp('sell_first',2);const done=await dt(d2);assert.equal(done.code,200,JSON.stringify(done.body));a=await good('/api/paper/account');assert.equal(a.revision,3);assert.equal(a.daytrade.netCents,20000);assert.ok(a.marginEquityCents>0);const balance=a.balanceCents;
 // Crossing the simulated midnight creates an outstanding daytrade liability; a low mark also breaches margin.
 now=open+86400000+120000;mark(50);
 a=await good('/api/paper/account');assert.equal(a.daytrade.overdue,true);assert.equal(a.balanceCents,balance);assert.equal(a.daytrade.netCents,30000);
 assert.equal((await call('/api/paper/preview',{symbol:'NAGI',side:'buy',quantity:1})).code,409);
 assert.equal((await call('/api/paper/margin/preview',{symbol:'NAGI',action:'finance_buy',quantity:1})).code,409);
 assert.equal((await call('/api/paper/daytrade/preview',{symbol:'NAGI',side:'sell_first',quantity:1})).code,409);
 const cover=await dt(await dp('cover',2));assert.equal(cover.code,200,JSON.stringify(cover.body));a=await good('/api/paper/account');assert.equal(a.daytrade.overdue,false);assert.equal(a.revision,4);
 assert.equal((await call('/api/paper/preview',{symbol:'NAGI',side:'buy',quantity:1})).code,409); // margin still under maintenance
 const sold=await mo(await mp('finance_sell',10));assert.equal(sold.code,200,JSON.stringify(sold.body));a=await good('/api/paper/account');assert.equal(a.marginEquityCents,0);assert.equal(a.daytrade.netCents,0);assert.equal(a.revision,5);
 assert.equal((await call('/api/paper/preview',{symbol:'NAGI',side:'buy',quantity:1})).code,200);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM paper_credit_grants').get().n,1);
 console.log('PASS V31 combined: cross-product cash and revision CAS, grant receipt replay, aggregate equity, overdue daytrade + margin breach jointly block new risk, independent cover and repayment; no actual account used');
}finally{Date.now=origNow;globalThis.fetch=origFetch;db.close()}
