import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {newLedger} from "../../../正式串接/stream/ledger.mjs";
import {holderFeed,holderCode,lookupHash} from "../../../正式串接/stream/holder-access.mjs";
import worker from "../dist/server/index.js";
const db=new DatabaseSync(":memory:");
for(const f of ["0000_market.sql","0001_holders.sql","0002_paper.sql","0003_recognition.sql","0004_paper_credit.sql","0005_paper_margin.sql","0006_daytrade.sql","0007_credit_approval.sql","0008_legacy_migration.sql","0009_paper_identity.sql","0010_legacy_ipo_basis.sql","0011_orderbook.sql","0012_exchange_issuance.sql","0013_limit_shorts.sql"])db.exec(readFileSync(new URL("../drizzle/"+f,import.meta.url),"utf8"));
function statement(sql,args=[]){return {bind(...a){return statement(sql,a)},async run(){const x=db.prepare(sql).run(...args);return {meta:{changes:Number(x.changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}
const key="A".repeat(43),cid="B".repeat(30),env={LEGACY_DIRECT_SPOT_TEST_ONLY:'1',PUBLISH_KEY_SHA256:createHash("sha256").update(key).digest("hex"),DB:{prepare:statement,async batch(xs){db.exec("BEGIN");try{const rs=[];for(const x of xs)rs.push(await x.run());db.exec("COMMIT");return rs}catch(e){db.exec("ROLLBACK");throw e}}}};
const origin="https://legacy-fixture.invalid",originalFetch=globalThis.fetch,realNow=Date.now;
let now=Date.parse("2027-01-01T00:02:00+08:00"),uid="12345678",price=100,inv=100,lev=54.08,stale=false,listed=true,quoteAt=now-1000;
Date.now=()=>now;
globalThis.fetch=async url=>{if(url.endsWith("/token"))return Response.json({access_token:"mock-token"});if(url.endsWith("/validate"))return Response.json({client_id:cid,user_id:uid,expires_in:3600});if(url.endsWith("/api/summary"))return Response.json({collector:"recent",asOf:quoteAt,linked:{quoteSeason:159,symbol:"NAGI2",phase:listed?"listed":"scheduled",status:"active",listing:{seriesId:"NAGI2-IPO-2027",initialPrice:54.08,shareExposure:2,indexExposure:0,season:159,at:now-60000},stockExposure:2,indexExposure:0,at:quoteAt,price:lev}});throw Error("unexpected fetch "+url)};
const req=async(path,body,token,source=origin)=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:"POST",body:JSON.stringify(body)}),headers:{"content-type":"application/json",origin:source,...(token?{authorization:"Bearer "+token}:{})}}),env);return [r.status,await r.json()]};
const quote=()=>db.prepare("INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)").run(quoteAt,now,JSON.stringify({fresh:!stale,season:159,observedAt:quoteAt,quoteAt,inverseSeriesId:"inverse-2027",settlement:{openedAt:now-60000},long:{price},inverse:{price:inv}}));
const dtpreview=(t,symbol,side,quantity)=>req("/api/paper/daytrade/preview",{symbol,side,quantity},t);
const dtorder=(t,p,id=crypto.randomUUID())=>req("/api/paper/daytrade/order",{symbol:p.symbol,side:p.side,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,approvalRevision:p.approvalRevision,openedDay:p.openedDay,policyRevision:p.policyRevision,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:id},t);
const codeLogin=async()=>req("/api/holder-login",{code:"fixturecode",verifier:"a".repeat(43)});
const preview=async(t,symbol,side,quantity)=>req("/api/paper/preview",{symbol,side,quantity},t);
const uuid=()=>crypto.randomUUID();
const order=(t,p,id=uuid())=>req("/api/paper/order",{symbol:p.symbol,side:p.side,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,reverse:p.reverse,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:id},t);
try{
 const secret=Buffer.alloc(32,1),l=newLedger(),q={region:"AP",player:"Nagitololz",rank:20,season:158,observedAt:now,isFallback:false,market:{price:110}};
 for(const [u,units] of [["12345678",100],["87654321",200]])l.events["r:"+u]={uid:u,alias:"viewer "+u,state:"granted",instrument:"long",units,reference:{rank:20,season:158,price:100,observedAt:now},fulfilledAt:now,seenAt:now};
 const data=holderFeed(secret,l,q,{publicKey:key,clientId:cid,now});
 assert.equal((await req("/api/publish-holders",data,key))[0],200);quote();
 let j=(await codeLogin())[1];let t=j.paperSession.token;
 uid="87654321";j=(await codeLogin())[1];const t2=j.paperSession.token;
 assert.equal((await req("/api/paper/start",{},t))[0],200);assert.equal((await req("/api/paper/start",{},t2))[0],200);
 assert.equal((await dtpreview(t,"NAGI","sell_first",10))[0],409);
 assert.equal((await req("/api/paper/daytrade/broker/policy",{symbol:"NAGI",enabled:true,revision:0},t))[0],401);
 assert.equal((await req("/api/paper/daytrade/broker/policy",{symbol:"NAGI",enabled:true,revision:0},key))[0],200);
 // Product policy alone must not enable sell-first exposure.
 assert.equal((await dtpreview(t,"NAGI","sell_first",10))[0],409);
 assert.equal((await req("/api/paper/margin/approval",{revision:0,confirmed:true},t))[0],200);
 assert.equal((await dtpreview(t,"NAGI","sell_first",10))[0],409);
 const account=(await req("/api/paper/margin/approval/broker",undefined,key))[1].items[0].accountRef;
 const decision=(revision,status)=>req("/api/paper/margin/approval/broker",{
  account,revision,status,financing_cents:status==="approved"?1000000:0,short_cents:0,borrow_cents:0,reason:"合成授信"
 },key);
 assert.equal((await decision(1,"approved"))[0],200);
 assert.equal((await dtpreview(t2,"NAGI","sell_first",10))[0],409);
 assert.equal((await dtpreview(t,"NAGI","sell_first",1001))[0],409);
 const held=(await dtpreview(t,"NAGI","sell_first",10))[1];
 assert.equal((await decision(2,"suspended"))[0],200);
 assert.equal((await dtorder(t,held))[0],409);
 assert.equal((await decision(3,"approved"))[0],200);
 assert.equal((await dtorder(t,held))[0],409);
 let p=(await dtpreview(t,"NAGI","sell_first",10))[1];assert.equal(p.balanceCents,9900000);
 const id=uuid();let [r,g]=await dtorder(t,p,id);assert.equal(r,200);assert.equal(g.account.positions[0].quantity,10);assert.equal(g.account.positions[0].collateral_cents,100000);assert.equal(g.account.netCents,100000);
 assert.equal((await dtorder(t,p,id))[1].replayed,true);
 assert.equal((await req("/api/paper/daytrade/account",undefined,t2))[1].positions.length,0);
 assert.equal((await dtpreview(t2,"NAGI","cover",1))[0],409);
 assert.equal((await dtpreview(t,"NAGI","cover",11))[0],409);
 price=90;now+=1000;quoteAt=now-1000;quote();
 p=(await dtpreview(t,"NAGI","cover",4))[1];assert.equal(p.realizedCents,4000);assert.equal(p.intradayQty,4);[r,g]=await dtorder(t,p);assert.equal(r,200);assert.equal(g.account.positions[0].quantity,6);assert.equal(g.account.intraday.quantity,4);
 price=110;now+=1000;quoteAt=now-1000;quote();
 p=(await dtpreview(t,"NAGI","cover",3))[1];assert.equal(p.realizedCents,-3000);assert.equal((await dtorder(t,p))[0],200);
 const acct=(await req("/api/paper/account",undefined,t))[1];assert.equal(acct.daytrade.netCents,27000);assert.equal(acct.realizedCents,1000);assert.equal(acct.balanceCents,9971000);
 p=(await dtpreview(t,"NAGI","cover",1))[1];const ordinary=(await preview(t,"NAGI","buy",1))[1];assert.equal((await order(t,ordinary))[0],200);assert.equal((await dtorder(t,p))[0],409);
 // Suspending an existing account must never prevent cover.
 assert.equal((await decision(4,"suspended"))[0],200);
 assert.equal((await dtpreview(t,"NAGI","sell_first",1))[0],409);
 assert.equal((await dtpreview(t,"NAGI","cover",1))[0],200);
 // New day: sell-first liability remains, regular buy blocked, same-day pairing excluded.
 now=Date.parse("2027-01-02T00:03:00+08:00");quoteAt=now-1000;quote();uid="12345678";t=(await codeLogin())[1].paperSession.token;
 assert.equal((await req("/api/paper/daytrade/account",undefined,t))[1].overdue,true);
 assert.equal((await preview(t,"NAGI","buy",1))[0],409);assert.equal((await dtpreview(t,"NAGI","sell_first",1))[0],409);
 stale=true;quote();assert.equal((await req("/api/paper/account",undefined,t))[1].daytrade.netCents,null);assert.equal((await dtpreview(t,"NAGI","cover",3))[0],409);
 stale=false;quote();p=(await dtpreview(t,"NAGI","cover",3))[1];assert.equal(p.intradayQty,0);assert.equal(p.realizedCents,-3000);
 assert.equal((await req("/api/paper/daytrade/broker/policy",{symbol:"NAGI",enabled:false,revision:1},key))[0],200);
 // Policy change invalidates preview, but disabled new exposure still allows liability cover after fresh preview.
 assert.equal((await dtorder(t,p))[0],409);p=(await dtpreview(t,"NAGI","cover",3))[1];[r,g]=await dtorder(t,p);assert.equal(r,200);assert.equal(g.account.overdue,false);assert.equal(g.account.positions.length,0);assert.equal(g.account.intraday.quantity,0);
 assert.equal((await dtpreview(t,"NAGI","sell_first",1))[0],409);
 const x=(await req("/api/paper/account",undefined,t))[1];assert.equal(x.realizedCents,-2000);
 console.log("PASS daytrade: default-off policy/ownership, 100% collateral, positive/negative partial cash cover, idempotent receipt, no oversell, revision CAS against ordinary trade, stale net valuation, carried overdue liability and fresh cover, no additional risk, only same-day match counted");
}finally{globalThis.fetch=originalFetch;Date.now=realNow;db.close()}
