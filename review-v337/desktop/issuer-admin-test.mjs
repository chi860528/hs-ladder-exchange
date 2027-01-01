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
