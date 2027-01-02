import assert from "node:assert/strict";
import {cleanPublicFeed} from "./public-feed.mjs";
import {GLOBAL_MARKET_ORIGIN,GLOBAL_MARKET_PATH,requireDistinctGlobalPairing,postGlobalStock,createGlobalPublisher} from "./global-stock-sync.mjs";
import {readFileSync} from "node:fs";
const key="A".repeat(43),legacy="B".repeat(43),t=Date.now(),feed={season:159,observedAt:t-90000,quoteAt:t-80000,fresh:false,long:{price:100,volume:0},inverse:{price:99},publicKey:"PRIVATE",viewer:"PRIVATE",holders:[{uid:"PRIVATE"}],points:[{t:t-80000,long:100,uid:"PRIVATE"}]};
assert.throws(()=>requireDistinctGlobalPairing(key,key),/不同配對碼/);
assert.throws(()=>requireDistinctGlobalPairing("short",legacy),/格式/);
const requests=[];let status=200;
const fetcher=async(url,opts)=>{requests.push([url,opts]);return {ok:status>=200&&status<300,status}};
const res=await postGlobalStock({key,legacyKey:legacy,feed,clock:()=>t,fetcher});
assert.equal(res.fresh,false);assert.equal(res.observedAt,feed.observedAt);
const [url,opts]=requests[0];assert.equal(url,GLOBAL_MARKET_ORIGIN+GLOBAL_MARKET_PATH);assert.equal(opts.headers.Authorization,"Bearer "+key);assert.equal(opts.headers["Content-Type"],"application/json");
const body=JSON.parse(opts.body);assert.deepEqual(body,{syncedAt:t,feed:cleanPublicFeed(feed)});assert(!opts.body.includes("PRIVATE")&&!opts.body.includes(key)&&!opts.body.includes(legacy));assert.equal(body.feed.quoteAt,feed.quoteAt);assert.equal(body.feed.observedAt,feed.observedAt);
await assert.rejects(()=>postGlobalStock({key,legacyKey:legacy,feed:{...feed,quoteAt:t+1},clock:()=>t,fetcher}),/來源時間/);
await assert.rejects(()=>postGlobalStock({key,legacyKey:key,feed,clock:()=>t,fetcher}),/不同配對碼/);
let k=key,old=legacy,currentFeed=feed,notes=[];
const publish=createGlobalPublisher({getKey:()=>k,getLegacyKey:()=>old,makeFeed:()=>currentFeed,clock:()=>t,fetcher,writeStatus:s=>notes.push(s)});
await publish();assert(notes.at(-1).includes("來源離線"));
status=409;await publish();assert(notes.at(-1).includes("拒絕較舊"));
status=403;await publish();assert(notes.at(-1).includes("未授權"));
status=502;await publish();assert(notes.at(-1).includes("重試"));
const count=requests.length;k="";await publish();assert.equal(requests.length,count);
k=legacy;await publish();assert.equal(requests.length,count);assert(notes.at(-1).includes("獨立"));
k=key;currentFeed=null;await publish();assert.equal(requests.length,count);assert(notes.at(-1).includes("尚無可驗證"));
status=200;currentFeed={...feed,fresh:true};await publish();assert(notes.at(-1).includes("來源有效"));
let resolvePending;const inflight=createGlobalPublisher({getKey:()=>k,getLegacyKey:()=>old,makeFeed:()=>currentFeed,clock:()=>t,fetcher:()=>new Promise(r=>resolvePending=r),writeStatus:s=>notes.push(s)});
const prior=notes.length,p=inflight();k="";resolvePending({ok:true,status:200});await p;assert.equal(notes.length,prior,"inflight after pause cannot overwrite newer status");
const src=readFileSync(new URL("./twitch-server.mjs",import.meta.url),"utf8");assert(src.includes("nagi-global-stock-publish-key.txt")&&src.includes("/global-stock-pair")&&src.includes("/global-stock-pause")&&src.includes("setInterval(publishGlobal,20000)")&&src.includes("setInterval(publishPublic,20000)")&&src.includes('sendFeed({origin:publicUrl,key}')&&src.includes('rev===publicRevision')&&src.includes('getRevision:()=>globalRevision')&&src.includes('makeFeed:publicAggregate'));
assert(!src.includes('value="${globalStockKey}"'));
console.log("PASS direct global stock sync: independent pairing/status/retry, exact timestamp contract, clean aggregate no private fields, stale marked and no future timestamp, 409, pause/inflight, legacy holder endpoint untouched");

const {createGlobalSupportPublisher}=await import("./global-stock-sync.mjs");
const six=["NAGI","NAGIL","NAGIR","JS5","SHAXY","TW10"],cheer={at:t,enabled:true,listening:true,configured:six,privateUid:"HIDDEN",symbols:Object.fromEntries(six.map(k=>[k,{up:1,down:0,accounts:1,weightedUp:1,weightedDown:0,pressure:1/3,adjustment:k==="NAGIL"||k==="NAGIR"?0:.02/3,privateUid:"HIDDEN"}]))};
k=key;let support=await createGlobalSupportPublisher({getKey:()=>k,getLegacyKey:()=>old,makeSupport:()=>cheer,clock:()=>t,fetcher})();assert.equal(support.ok,true);assert.equal(requests.at(-1)[0],GLOBAL_MARKET_ORIGIN+"/api/support-publish");assert(!requests.at(-1)[1].body.includes("HIDDEN"));assert.equal(JSON.parse(requests.at(-1)[1].body).symbols.TW10.up,1);
console.log("PASS six-product popularity publisher is independent from quote and strips private fields");

const partialCheer={...cheer,monitoring:['TW10','unlisted'],symbols:{
 ...cheer.symbols,TW10:{...cheer.symbols.TW10,expiresAt:t+30000}}};
const sendPartial=createGlobalSupportPublisher({getKey:()=>k,getLegacyKey:()=>old,
 makeSupport:()=>partialCheer,clock:()=>t,fetcher});
const report=await sendPartial(),partialBody=JSON.parse(requests.at(-1)[1].body);
assert.equal(report.configured,6);assert.equal(report.monitoring,1);
assert.deepEqual(partialBody.monitoring,['TW10']);assert.equal(partialBody.symbols.TW10.expiresAt,t+30000);
assert(!JSON.stringify(partialBody).includes('HIDDEN'));
let finish;
const pendingSupport=createGlobalSupportPublisher({getKey:()=>k,getLegacyKey:()=>old,
 makeSupport:()=>partialCheer,clock:()=>t,fetcher:()=>new Promise(resolve=>finish=resolve)})();
k='';finish({ok:true,status:200});assert.equal(await pendingSupport,undefined);
console.log('PASS V33.0.1 support per-symbol status, expiry, private field omission, ignored response after pause');

// The dedicated heartbeat carries the six price premiums even though the
// legacy /api/stock-publish feed intentionally omits derivative premiums.
k=key;
const paid=structuredClone(cheer);
for(const name of ['NAGIL','NAGIR']){
 paid.symbols[name].adjustment=.02*paid.symbols[name].pressure;
 paid.symbols[name].expiresAt=t+30_000;
}
paid.audit={checkedAt:t,connectedAt:t,signalAt:t,paired:six,redeemable:six,add:six,update:six,
 counted:Object.fromEntries(six.map(name=>[name,1]))};
let posted;
const readback=createGlobalSupportPublisher({getKey:()=>k,getLegacyKey:()=>old,makeSupport:()=>paid,clock:()=>t,
 fetcher:async(_url,opts)=>{
  if(opts.method==='POST'){
   posted=JSON.parse(opts.body);
   return Response.json({ok:true,at:t});
  }
  const v=structuredClone(posted);
  for(const row of Object.values(v.symbols))row.priceAdjustment=row.adjustment;
  return Response.json({support:{...v,fresh:true}});
 }});
assert.equal((await readback()).verified,true);
for(const name of ['NAGIL','NAGIR'])assert.equal(posted.symbols[name].adjustment,.02*(1/3));
assert.ok(!JSON.stringify(posted).includes('HIDDEN'));
console.log('PASS independent derivative support uploads and exact readback with the server-computed premium field');

const {sendFeed}=await import("./feed-transport.mjs");
const channel={origin:"https://fixture.invalid",key};
const traces=[];let generation=0;
const deliver=async(url,opts)=>{traces.push([url,opts.body]);generation++;return Response.json({ok:true})};
await sendFeed(channel,{market:1},{holders:1},deliver,()=>generation===0);
assert.deepEqual(traces.map(x=>x[0]),[channel.origin+"/api/publish"]);
assert.deepEqual(await sendFeed(channel,{market:2},{holders:2},deliver),{market:200,holders:200});
assert.equal(traces.at(-1)[0],channel.origin+"/api/publish-holders");
assert.equal(JSON.parse(traces.at(-1)[1]).holders,2);
let revision=0,resolveOld,events=[];
const publishWithRevision=createGlobalPublisher({getKey:()=>key,getLegacyKey:()=>legacy,getRevision:()=>revision,
 makeFeed:()=>feed,writeStatus:s=>events.push(s),fetcher:()=>new Promise(r=>resolveOld=r)});
const oldJob=publishWithRevision();revision++;resolveOld({ok:true,status:200});await oldJob;
assert.deepEqual(events,[],"reusing the same key cannot revive an old request");
console.log("PASS V34 two-step transport, revocation before holder upload, pause and re-pair");
