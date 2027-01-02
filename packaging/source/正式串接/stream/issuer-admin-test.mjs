import assert from "node:assert/strict";
import {normalizeIssuer,confirmIssuer,renderIssuer,issuerRequest} from "./issuer-admin.mjs";
const now=Date.now(),key="A".repeat(43),id="00000000-0000-0000-0000-000000000001",symbols=["NAGI","NAGIR","NAGI2","JS5","SHAXY","TW10"],input={symbol:"NAGI",quantity:10,priceCents:10000,issueId:id,confirmed:true};
const data={issuer:{login:"linheng0310",accountId:"a".repeat(64),balanceCents:100,revision:0,verifiedAt:now,holdings:[]},products:symbols.map(symbol=>({symbol,ipoPriceCents:symbol==="NAGI2"?5408:10000,reference:{priceCents:11000,at:now},issued:null})),records:[],maxQuantity:100000};
assert.equal(normalizeIssuer(data).products.length,6);let calls=0;
const opts=()=>({input,read:async()=>structuredClone(data),write:async x=>{calls++;assert.deepEqual(x,input);const record={...x,ipoPriceCents:x.priceCents,issuerLogin:"linheng0310"};data.products[0].issued=record;return {ok:true,record}},authorized:()=>true});
await assert.rejects(()=>confirmIssuer(opts()),/分帳/);assert.equal(calls,0);
data.products[0].issued={...input,accountId:data.issuer.accountId,ipoPriceCents:input.priceCents,issuerLogin:"linheng0310"};
const replay=await confirmIssuer(opts());assert(replay.replayed);assert.equal(calls,0);
await assert.rejects(()=>confirmIssuer({...opts(),input:{...input,quantity:20}}),/已有發行/);
await assert.rejects(()=>confirmIssuer({...opts(),authorized:()=>false}),/授權/);
const html=renderIssuer({data,key:"control"});assert.match(html,/不可重複/);assert(!html.includes('name="issueId"'));assert(!html.includes("a".repeat(64)));
await assert.rejects(()=>issuerRequest("https://mock.invalid",key,input,{fetcher:async()=>assert.fail('unversioned issuer write')}),/新版券商/);
console.log("PASS V33.7 issuer legacy receipts remain readable, old service and old unversioned issue cannot mutate");

import {parseIssuerForm,validateIssuerInput,issuerNotice} from "./issuer-admin.mjs";
import {randomUUID} from "node:crypto";
const current=structuredClone(data);
const cap={issued:0,increased:0,treasury:0,treasuryCostCents:0,outstanding:0,circulating:0,inventory:0,available:0,reserved:0,untracked:0};
current.issuer.accountId="0".repeat(64);
Object.assign(current,{brokerSeparated:true,capitalVersion:2,sellOrders:[],events:[]});
current.issuer.balanceCents=250000000;
current.issuer.revision=17;
for(const product of current.products)product.capital={...cap};
const active=current.products[0];
active.issued.quantity=30000;
active.reference.priceCents=10200;
active.capital={...cap,issued:40000,increased:10000,treasury:2400,treasuryCostCents:23800000,outstanding:37600,circulating:24600,inventory:13000,available:10000,reserved:3000};
const sellId=randomUUID();
current.sellOrders.push({orderId:sellId,symbol:"NAGI",quantity:3500,remaining:3000,priceCents:10300,at:now-50000});
const event=(a,q,pr,t,requested=q)=>({action:a,symbol:"NAGI",quantity:q,requested,issueId:randomUUID(),priceCents:pr,costCents:q*pr,at:now-t});
current.events.push(event("buyback",2400,9917,58000,3000),event("increase",10000,10000,350000),event("ipo",30000,10000,3700000));
current.events[0].costCents=23800000;
const normalized=normalizeIssuer(current),page=renderIssuer({data:normalized,key:"synthetic"});
assert(!page.includes(current.issuer.accountId));assert(!page.includes(data.issuer.accountId));
assert.match(page,/券商專戶/);assert.match(page,/券商可用符文石/);
for(const old of [{...normalized,brokerSeparated:false},{...normalized,issuer:{...normalized.issuer,accountId:'a'.repeat(64)}}]){
 const unavailable=renderIssuer({data:old});assert(!unavailable.includes('id="commit"'));assert.match(unavailable,/分帳/);
 await assert.rejects(()=>confirmIssuer({input:{...input,action:'increase',revision:17},authorized:()=>true,read:()=>old,write:()=>assert.fail("mixed write")}),/分帳/);
}
assert(page.includes('value="lot"')&&page.includes("發行在外股數")&&page.includes("流通股數"));
assert(page.includes("增資發行")&&page.includes("券商庫存")&&page.includes("庫藏股回購")&&page.includes("庫藏股釋出"));
assert(page.includes('name="confirmed" value=""'));
assert(!renderIssuer({data:{...normalized,issuer:null}}).includes('id="commit"'));
assert(!renderIssuer({error:'</p><script>bad()</script>'}).includes('<script>bad()'));
assert.throws(()=>normalizeIssuer({...current,events:[{}]}));
assert.throws(()=>normalizeIssuer({...current,sellOrders:[{...current.sellOrders[0],remaining:4000}]}));
const wrong=structuredClone(current);wrong.products[0].capital.inventory+=1;assert.throws(()=>normalizeIssuer(wrong));
const ps=(over={})=>new URLSearchParams({...input,action:"increase",revision:17,confirmed:"yes",unit:"lot",quantity:2,issueId:randomUUID(),...over});
assert.equal(parseIssuerForm(ps()).quantity,2000);
assert.equal(parseIssuerForm(ps({unit:"share"})).quantity,2);
assert.equal(parseIssuerForm(ps({quantity:"100"})).quantity,100000);
for(const over of [{quantity:"0"},{quantity:"1.5"},{quantity:"1e1"},{unit:"portion"},{quantity:"101"},{quantity:"1.0"},{confirmed:"no"},{priceCents:"10.1"},{action:"invalid"},{revision:"-1"},{action:"cancel",priceCents:0}]){
 assert.throws(()=>parseIssuerForm(ps(over)));
}
const duplicate=ps();duplicate.append("quantity","100");assert.throws(()=>parseIssuerForm(duplicate));
const request=parseIssuerForm(ps());
await issuerRequest("https://mock.invalid",key,request,{fetcher:async(url,opts)=>{
 assert.equal(url,"https://mock.invalid/api/exchange/capital");assert.equal(opts.headers.Origin,"https://mock.invalid");
 assert.equal(opts.redirect,"error");assert.deepEqual(JSON.parse(opts.body),request);return Response.json({ok:true});
}});
const call=async(body,over={})=>confirmIssuer({input:body,authorized:()=>true,read:()=>structuredClone(current),write:v=>({ok:true,record:{...v,requested:v.quantity,at:now,remaining:0,costCents:v.quantity*v.priceCents}}),...over});
const more=await call(request);
assert.equal(more.record.quantity,2000);
const repost=structuredClone(current);repost.events.unshift(more.record);repost.issuer.revision++;
assert.equal((await call(request,{read:()=>repost,write:()=>assert.fail("duplicate write")})).replayed,true);
await assert.rejects(()=>call({...request,quantity:3},{read:()=>repost}),/已使用/);
await assert.rejects(()=>call(request,{authorized:()=>false}),/授權/);
await assert.rejects(()=>call(request,{read:()=>data}),/尚未更新/);
for(const over of [{revision:16},{action:"ipo"},{priceCents:10001},{symbol:"JS5"},{action:"release",quantity:2500,priceCents:0},{action:"sell",quantity:10001},{action:"buyback",quantity:25000},{action:"buyback",priceCents:20000},{action:"cancel",priceCents:0}]){
 await assert.rejects(()=>call({...request,...over},{write:()=>assert.fail("invalid command sent")}),e=>e.code!=="ERR_ASSERTION");
}
await call({...request,action:"ipo",symbol:"NAGI2",priceCents:5408});
await call({...request,action:"sell",priceCents:10200});
await call({...request,action:"release",priceCents:0});
await call({...request,action:"cancel",issueId:sellId,priceCents:0,quantity:3000});
const partial=await call({...request,action:"buyback"},{write:v=>({ok:true,record:{...v,requested:v.quantity,quantity:500,costCents:4900000,at:now}})});
assert.match(issuerNotice(partial),/成交 500 股/);
assert.match(issuerNotice(partial),/未成交 1,500 股/);
assert.throws(()=>validateIssuerInput({...request,action:"buyback",priceCents:10000000}));
console.log("PASS V33.3 broker: IPO, increases, verified receipts, lots, buyback partial fill, release, sell/cancel, stale forms and old server");

// No maker property on the previous server. Manual sales and the history
// remain available, with an explicit upgrade notice.
assert.match(page,/自動造市待升級/);
assert.match(page,/手動賣單/);
const auto=structuredClone(current);
auto.maker={enabled:true,products:auto.products.map((p,i)=>{
 const referenceCents=p.symbol==="NAGI2"?5161:p.reference.priceCents;
 p.reference.priceCents=referenceCents;
 if(i>=3)p.reference.trialSeason=159;
 p.issued??={symbol:p.symbol,issueId:randomUUID(),quantity:100000,ipoPriceCents:p.ipoPriceCents};
 if(i)p.capital={...cap,issued:100000,outstanding:100000,available:100000,inventory:100000};
 const bids=[0,2,3].includes(i)?Array.from({length:5},(_,k)=>({priceCents:referenceCents-1-k,quantity:20+k})):[];
 const asks=i<=2?Array.from({length:5},(_,k)=>({priceCents:referenceCents+k,quantity:1000,privateField:"do-not-project"})):[];
 p.capital.reserved+=asks.length*1000;
 p.capital.available-=asks.length*1000;
 if(i===5)p.reference=null;
 return {symbol:p.symbol,referenceCents,at:now,bids,asks};
})};
const admin=normalizeIssuer(auto);
const makerPage=renderIssuer({data:admin,key:"synthetic",selected:"NAGI2"});
assert.equal(admin.maker.products.length,6);
assert.equal(admin.sellOrders.length,1);
assert.equal(admin.products[0].capital.reserved,8000);
assert(!makerPage.includes("do-not-project"));
assert.match(makerPage,/自動造市五檔/);
assert.match(makerPage,/無須手動掛賣/);
assert.match(makerPage,/試撮期間按有效試撮基準提供現股造市，禁止新開空單/);
assert.match(makerPage,/id="makerRefresh"/);
assert.match(makerPage,/id="makerRows"/);
assert.deepEqual(Array.from(makerPage.matchAll(/class="maker-state[^"]*">([^<]+)/g),m=>m[1]),["雙邊報價","僅賣出","雙邊報價","僅買進","暫停報價","待報價"]);
const view=JSON.parse(makerPage.match(/\)\((\{"products":.*\})\);<\/script>/)[1]);
assert.equal(view.selected,"NAGI2");
assert.equal(view.orders.length,1);
const projected=view.products.find(p=>p.symbol==="NAGI2").maker;
assert.equal(projected.cash,projected.book.bids.reduce((sum,b)=>sum+b.quantity*b.priceCents,0));
assert.equal(projected.reserved,5000);
assert.deepEqual(projected.book.bids.map(q=>q.priceCents),[5160,5159,5158,5157,5156]);
assert.deepEqual(projected.book.asks.map(q=>q.priceCents),[5161,5162,5163,5164,5165]);
for(const mutate of [
 x=>x.maker.products.push(x.maker.products[0]),
 x=>x.maker.products[0].asks[0].quantity--,
 x=>x.maker.products[0].asks[0].quantity=0,
 x=>x.maker.products[0].bids.reverse(),
 x=>x.maker.products[0].bids[0].priceCents=x.maker.products[0].asks[0].priceCents,
 x=>x.maker.products[0].bids.push({priceCents:1,quantity:1})
]){
 const copy=structuredClone(auto);mutate(copy);
 assert.throws(()=>normalizeIssuer(copy),/造市|核對/);
}
const off=structuredClone(auto);
off.maker.enabled=false;
assert.match(renderIssuer({data:normalizeIssuer(off)}),/自動造市已停用/);
const stale=structuredClone(auto);
stale.products[2].reference.priceCents++;
assert.match(renderIssuer({data:normalizeIssuer(stale)}),/待更新/);
await call({...request,action:"cancel",issueId:sellId,priceCents:0,quantity:3000},{read:()=>auto});
await assert.rejects(()=>call({...request,action:"sell",priceCents:10200,quantity:5001},{read:()=>auto,write:()=>assert.fail("reserved shares reused")}),/可用庫存不足/);
console.log("PASS V33.8 broker maker depth, six states, separate manual order reservations, stale prices and legacy fallback");
