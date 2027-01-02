import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {newLedger} from "../../../正式串接/stream/ledger.mjs";
import {holderFeed,holderCode,lookupHash} from "../../../正式串接/stream/holder-access.mjs";
import worker from "../dist/server/index.js";

async function scenario(side,second,sameId=true){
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
 if(side==="cover"){
 const opening=(await dtpreview(t,"NAGI","sell_first",3))[1];
 assert.equal((await dtorder(t,opening))[0],200);
 }
 const [p1,p2]=await Promise.all([dtpreview(t,"NAGI",side,1),dtpreview(t,"NAGI",side,second)]);
 assert.equal(p1[0],200);assert.equal(p2[0],200);
 const originalBatch=env.DB.batch.bind(env.DB);
 let calls=0, release;const gate=new Promise(r=>release=r);let chain=Promise.resolve();
 env.DB.batch=async xs=>{ if(xs.length!==3)return originalBatch(xs); const i=++calls; if(calls===2)release(); await gate; const result=chain.then(()=>originalBatch(xs));chain=result.catch(()=>{});return result; };
 const shared=uuid();
 const results=await Promise.all([dtorder(t,p1[1],shared),dtorder(t,p2[1],sameId?shared:uuid())]);
 assert.deepEqual(results.map(x=>x[0]).sort(),second===1&&sameId?[200,200]:[200,409]);
 const receipts=db.prepare("SELECT quantity FROM paper_daytrade_orders WHERE side=?").all(side);
 const pos=db.prepare("SELECT quantity,collateral_cents FROM paper_daytrade_positions").all();
 console.log(JSON.stringify({statuses:results.map(x=>x[0]),receipts,pos}));
 assert.equal(receipts.length,1);
 const remaining=side==="cover"?3-receipts[0].quantity:receipts[0].quantity;
 assert.equal(pos[0].quantity,remaining,"reject must not mutate position"); assert.equal(pos[0].collateral_cents,remaining*10000);
 const accountAfter=db.prepare("SELECT revision,balance_cents,realized_cents,positions_json FROM paper_accounts ORDER BY account_id").all();
 env.DB.batch=originalBatch;const winner=results[0][0]===200?p1[1]:p2[1];
 if(sameId){assert.equal((await dtorder(t,winner,shared))[0],200);assert.deepEqual(db.prepare("SELECT revision,balance_cents,realized_cents,positions_json FROM paper_accounts ORDER BY account_id").all(),accountAfter);}
 console.log("PASS P0 race guarded");
}finally{globalThis.fetch=originalFetch;Date.now=realNow;db.close()}

}
for(const [side,qty,same] of [["sell_first",2,true],["sell_first",1,true],["sell_first",2,false],["cover",2,true],["cover",3,true]]) await scenario(side,qty,same);
