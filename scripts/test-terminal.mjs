import assert from "node:assert/strict";
import {Script} from "node:vm";
import worker from "./test-worker.mjs";
const now=Date.now(),feed={syncedAt:now,feed:{season:158,observedAt:now,quoteAt:now,fresh:true,long:{price:151.8,change:-.13},inverse:{price:97.23,change:.13},regions:[{region:"AP",rank:18,weight:.5,status:"found"},{region:"US",rank:482,weight:.5,status:"found"},{region:"EU",rank:null,weight:0,status:"notFound"}],points:[],daily:[]}};
globalThis.fetch=async url=>{assert.equal(new URL(url).origin,"https://hs-global-indices.chi860528.workers.dev");assert.equal(new URL(url).pathname,"/api/market");return new Response(JSON.stringify(feed))};
for(const path of ["/","/stock/Nagitololz","/stock/Nagitololz?instrument=inverse"]){const r=await worker.fetch(new Request("https://example.test"+path)),html=await r.text();assert.equal(r.status,200);assert(html.includes('id="inverseBtn"'));assert(html.includes('id="regions"'));assert(html.includes('minutes=1440,mode="candle"'));assert(html.includes('/api/live-market'));assert(!html.includes('爐石加權指數'));new Script(html.match(/<script>([\s\S]+)<\/script>/)[1]);}
let r=await worker.fetch(new Request("https://example.test/api/live-market"));assert.deepEqual(await r.json(),feed);r=await worker.fetch(new Request("https://example.test/index"));assert.equal(r.status,302);
console.log("PASS hosted stock routes, inverse switch, same-source relay, no index entry, native chart syntax");
