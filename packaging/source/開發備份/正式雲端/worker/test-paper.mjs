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
const codeLogin=async()=>req("/api/holder-login",{code:"fixturecode",verifier:"a".repeat(43)});
const preview=async(t,symbol,side,quantity)=>req("/api/paper/preview",{symbol,side,quantity},t);
const uuid=()=>crypto.randomUUID();
const order=(t,p,id=uuid())=>req("/api/paper/order",{symbol:p.symbol,side:p.side,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,reverse:p.reverse,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:id},t);
try{
 const secret=Buffer.alloc(32,1),l=newLedger(),q={region:"AP",player:"Nagitololz",rank:20,season:158,observedAt:now,isFallback:false,market:{price:110}};
 for(const [u,units] of [["12345678",100],["87654321",200]])l.events["r:"+u]={uid:u,alias:"viewer "+u,state:"granted",instrument:"long",units,reference:{rank:20,season:158,price:100,observedAt:now},fulfilledAt:now,seenAt:now};
 const data=holderFeed(secret,l,q,{publicKey:key,clientId:cid,now});
 assert.equal((await req("/api/publish-holders",data,key))[0],200);
 quote();
 let [status,j]=await codeLogin();assert.equal(status,200);assert.equal(j.holder.total.units,100);const t=j.paperSession.token;assert(!JSON.stringify(j).includes("mock-token"));assert(!Buffer.from(t.split(".")[0],"base64url").toString().includes(uid));
 uid="87654321";j=(await codeLogin())[1];const t2=j.paperSession.token;
 uid="99999999";{const [code,empty]=await codeLogin();assert.equal(code,200);assert.equal(empty.holder.noLegacy,true);assert.deepEqual(empty.holder.positions,[]);assert.ok(empty.paperSession.token)}
 const holderCodeResp=await req("/api/holder-code",{hash:lookupHash(holderCode(secret,"12345678"))});assert.equal(holderCodeResp[0],200);assert(!holderCodeResp[1].paperSession);
 assert.equal((await req("/api/paper/account"))[0],401);assert.equal((await req("/api/paper/start",{},t,"https://other.invalid"))[0],403);
 assert.equal((await req("/api/paper/account",undefined,t))[1].activated,false);
 assert.equal((await req("/api/paper/start",{},t))[1].balanceCents,10000000);
 assert.equal((await req("/api/paper/start",{},t2))[1].balanceCents,10000000);
 let [r,p]=await preview(t,"NAGI","buy",10);assert.equal(r,200);assert.equal(p.amountCents,100000);
 assert.equal((await order(t,{...p,quantity:11}))[0],409);
 const id=uuid();[r,j]=await order(t,p,id);assert.equal(r,200);assert.equal(j.account.balanceCents,9900000);assert.equal(j.account.positions[0].quantity,10);assert.equal((await order(t,p,id))[1].replayed,true);
 assert.equal((await req("/api/paper/start",{},t))[1].balanceCents,9900000);
 // Production configuration has no legacy-direct test switch. Even a valid
 // previously signed preview cannot bypass peer matching; fulfilled historical
 // receipts can be read/replayed idempotently without changing balances.
 const beforeGuard=JSON.stringify(db.prepare("SELECT * FROM paper_accounts").all())+JSON.stringify(db.prepare("SELECT * FROM paper_orders").all());
 const signedUnused=(await preview(t,"NAGI","buy",1))[1];
 delete env.LEGACY_DIRECT_SPOT_TEST_ONLY;
 const deniedPreview=await preview(t,"NAGI","buy",1);assert.equal(deniedPreview[0],409);assert.match(deniedPreview[1].error,/股東限價撮合/);
 const deniedOrder=await order(t,signedUnused);assert.equal(deniedOrder[0],409);assert.match(deniedOrder[1].error,/股東限價撮合/);
 assert.equal((await order(t,p,id))[1].replayed,true);
 assert.equal(JSON.stringify(db.prepare("SELECT * FROM paper_accounts").all())+JSON.stringify(db.prepare("SELECT * FROM paper_orders").all()),beforeGuard);
 env.LEGACY_DIRECT_SPOT_TEST_ONLY='1';
 console.log('PASS production-default legacy direct spot preview and signed write reject; old receipt remains replayable without mutation');

 assert.equal((await req("/api/paper/account",undefined,t2))[1].positions[0].quantity,0);
 assert.equal((await preview(t,"NAGI","sell",11))[0],409);assert.equal((await preview(t,"NAGI","buy",999999))[0],409);
 p=(await preview(t,"NAGI","sell",3))[1];price=110;now+=1000;quoteAt=now-1000;quote();assert.equal((await order(t,p))[0],409);
 p=(await preview(t,"NAGI","sell",3))[1];[r,j]=await order(t,p);assert.equal(r,200);assert.equal(j.account.positions[0].quantity,7);assert.equal(j.account.realizedCents,3000);assert.equal(j.account.intraday.quantity,3);assert.equal(j.account.intraday.realized_cents,3000);
 const c=(await preview(t,"NAGI","sell",1))[1];p=(await preview(t,"NAGI2","buy",2))[1];assert.equal(p.priceCents,5408);assert.equal((await order(t,p))[0],200);assert.equal((await order(t,c))[0],409);
 p=(await preview(t,"NAGI","reverse",7))[1];assert.equal(p.reverse.symbol,"NAGIR");assert.equal(p.reverse.quantity,7);[r,j]=await order(t,p);assert.equal(r,200);assert.equal(j.account.positions[0].quantity,0);assert.equal(j.account.positions[1].quantity,7);assert.equal(j.account.realizedCents,10000);assert.equal(j.account.intraday.quantity,10);assert.equal(j.order.reverse_quantity,7);
 p=(await preview(t,"NAGIR","close",7))[1];[r,j]=await order(t,p);assert.equal(r,200);assert.equal(j.account.positions[1].quantity,0);assert.equal(j.account.intraday.quantity,17);
 stale=true;quote();assert.equal((await preview(t,"NAGI","buy",1))[0],409);stale=false;quote();listed=false;assert.equal((await preview(t,"NAGI2","buy",1))[0],409);listed=true;
 const snapshot=JSON.stringify(db.prepare("SELECT * FROM paper_accounts").all())+JSON.stringify(db.prepare("SELECT * FROM paper_orders").all());assert(!snapshot.includes("12345678")&&!snapshot.includes("87654321")&&!snapshot.includes("mock-token"));
 now+=16*60000;assert.equal((await req("/api/paper/account",undefined,t))[0],401);
 uid="12345678";now=Date.parse("2026-12-31T23:59:00+08:00");const before=(await codeLogin())[1].paperSession.token;assert.equal((await preview(before,"NAGI","buy",1))[0],409);
 console.log("PASS paper: encrypted OAuth recognition unaffected, pseudonymous isolated accounts, one-time free starting balance, origin/auth/expiry, no oversell/credit, real quote check, preview tamper and CAS rejection, exact IPO quote, atomic reverse, idempotent orders, close, intraday realization, stale/listing/preopen rejection");
}finally{globalThis.fetch=originalFetch;Date.now=realNow;db.close()}
