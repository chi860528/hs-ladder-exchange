import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createPublicSync} from "./public-sync.mjs";
import {createStore} from "./store.mjs";
import {quoteForInstrument} from "./quote.mjs";
import {newRegions} from "./regions.mjs";
import {sendIndependent} from "./independent-market.mjs";

const now=Date.parse("2027-01-02T00:01:00+08:00");
const q={region:"AP",player:"Nagitololz",rank:23,season:159,observedAt:now,quoteAt:now,
 market:{price:100},inverse:{price:100,seriesId:"159:"+now}};
const ledger={events:{r1:{uid:"123",alias:"private-name",state:"granted",instrument:"long",units:1,
 reference:quoteForInstrument(q,"long",now),fulfilledAt:now,seenAt:now,referenceAt:now}}};
const snapshot={q,ledger,inverseState:{points:[]},regions:newRegions()};
const publicUrl="https://primary.example",origin="https://hs-ladder-exchange.fixture.workers.dev";
const publicKey="P".repeat(43),independent={origin,key:"S".repeat(43)};
const secondaryFile="nagi-independent-publish-v1.json";
const temp=mkdtempSync(join(tmpdir(),"hs-parallel-test-"));
const success={ok:true,status:200};
try{
 const store=createStore(temp);
 store.savePublicKey(publicKey);
 store.saveViewerClientId("C".repeat(16));
 const read=()=>createStore(temp).readInitialState();
 for(const contents of ["{",JSON.stringify({...independent,key:publicKey}),JSON.stringify({...independent,origin:"https://invalid.example"})]){
  writeFileSync(join(temp,secondaryFile),contents);
  const state=read();
  assert(state.independentInvalid);
  assert.equal(state.independent,null);
  assert.equal(state.publicKey,publicKey);
 }
 store.saveIndependent(independent);
 const initial=read();
 assert.deepEqual(initial.independent,independent);
 let reads=0,healthy=true,reply=()=>success;
 const calls=[];
 const engine={getSnapshot(){reads++;return snapshot},isHealthy:()=>healthy};
 const sync=createPublicSync({engine,store,initial,clock:()=>now,publicUrl,fetchFn:async(url,request)=>{
  calls.push({url,request});
  return reply(url,request);
 }});
 assert.throws(()=>sync.pair(independent.key),/不同/);
 assert.throws(()=>sync.pairIndependent(origin,publicKey),/不同/);
 assert.throws(()=>sync.pairIndependent(origin+"/",independent.key),/網址/);
 await sync.publish();
 assert.equal(reads,1);
 assert.equal(calls.length,4);
 const body=(base,path)=>JSON.parse(calls.find(c=>c.url===base+path).request.body);
 assert.deepEqual(body(publicUrl,"/api/publish"),body(origin,"/api/publish"));
 assert(!JSON.stringify(calls).includes("private-name"));
 const a=body(publicUrl,"/api/publish-holders"),b=body(origin,"/api/publish-holders");
 assert(a.records[0].twitchHash);assert(b.records[0].twitchHash);
 assert.notEqual(a.records[0].twitchHash,b.records[0].twitchHash);
 assert.notEqual(a.records[0].data,b.records[0].data);
 for(const {url,request} of calls){
  assert.equal(request.redirect,"error");
  assert.equal(request.headers.authorization,"Bearer "+(url.startsWith(origin)?independent.key:publicKey));
 }
 calls.length=0;
 reply=url=>{if(url.startsWith(origin))throw Error("offline");return success};
 await sync.publish();
 assert.equal(calls.length,3);
 assert.match(sync.getStatus(),/已加密同步/);
 assert.match(sync.getIndependentStatus(),/無法同步/);

 // A stalled mirror neither blocks the primary nor outlives its own authorization.
 calls.length=0;
 let finish;
 reply=url=>url.startsWith(origin)?new Promise(resolve=>{finish=resolve}):success;
 const first=sync.publish();
 await new Promise(resolve=>setImmediate(resolve));
 await sync.publish();
 assert.equal(calls.filter(c=>c.url.startsWith(publicUrl)).length,4);
 assert.equal(calls.filter(c=>c.url.startsWith(origin)).length,1);
 sync.pauseIndependent();
 finish(success);await first;
 assert.match(sync.getIndependentStatus(),/已停止/);
 assert.equal(calls.filter(c=>c.url.startsWith(origin)).length,1);
 assert.equal(read().independent,null);

 // Re-pair while market is pending: the obsolete response cannot send
 // holdings. Only the latest pairing receives the fresh market + holdings.
 calls.length=0;
 const pending=sync.pairIndependent(origin,independent.key);
 const newKey="N".repeat(43);
 await sync.pairIndependent(origin,newKey);
 reply=()=>success;finish(success);await pending;
 assert.deepEqual(calls.map(c=>[c.url,c.request.headers.authorization]),[
  [origin+"/api/publish","Bearer "+independent.key],
  [origin+"/api/publish","Bearer "+newKey],
  [origin+"/api/publish-holders","Bearer "+newKey]
 ]);
 assert.deepEqual(read().independent,{origin,key:newKey});

 // A store fault or a changed viewer ID invalidates both pending holder sends.
 for(const invalidate of [()=>sync.setViewerClientId("Z".repeat(16)),()=>{healthy=false}]){
  calls.length=0;const tasks=[];
  reply=()=>new Promise(resolve=>tasks.push(resolve));
  const work=sync.publish();
  assert.equal(tasks.length,2);
  invalidate();tasks.forEach(resolve=>resolve(success));await work;
  assert.equal(calls.length,2);
 }
 await sync.publish();assert.equal(calls.length,2);
 let oversized=0;
 const result=await sendIndependent(independent,{}, {text:"x".repeat(1500000)},async()=>{oversized++;return success});
 assert.deepEqual(result,{market:200,holders:413});assert.equal(oversized,1);
 console.log("PASS parallel sync: one market snapshot, separate keys and ciphertexts, invalid config, fault isolation, pause, rotation, health and size guards");
}finally{rmSync(temp,{recursive:true,force:true})}
