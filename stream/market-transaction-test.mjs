import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createStore} from "./store.mjs";
import {createMarketEngine} from "./market-engine.mjs";
import {createPublicSync} from "./public-sync.mjs";
import {activeLots} from "./lots.mjs";

const journalName="nagi-market-transaction-v1.json",ledgerName="twitch-123-multi.json",inverseName="nagi-inverse-quotes-v1.json",regionsName="nagi-regional-quotes-v1.json";
const names=[ledgerName,inverseName,regionsName],baseTime=Date.parse("2026-12-30T10:00:00+08:00");
const cfg={broadcasterId:"123",rewardUnits:{abc:10},rewardProducts:{abc:"long"},sentiment:true};
const event=id=>({redemptionId:id,status:"FULFILLED",reward:{id:"abc"},broadcaster:{id:"123"},user:{id:"111"}});
const clock=()=>baseTime;
const disk=dir=>Object.fromEntries(names.map(n=>[n,existsSync(join(dir,n))?readFileSync(join(dir,n),"utf8"):null]));
const sameDisk=(dir,expected)=>assert.deepEqual(disk(dir),expected);
const setup=dir=>{const store=createStore(dir,{clock});const old=store.readInitialState();store.loadLedger("123",{abc:10},{abc:"long"});store.saveInverse(old.inverseState);store.saveRegions(old.regions);return disk(dir)};
function afterimages(dir){
 const old=disk(dir),ledger=JSON.parse(old[ledgerName]),inverseState=JSON.parse(old[inverseName]),regions=JSON.parse(old[regionsName]);
 ledger.sentimentResets.push({id:"reset12345678901",kind:"manual",reason:"crash",at:baseTime+1});
 inverseState.testMarker="next";regions.trackers.AP.hint=3;
 return {changes:{ledger,inverseState,regions},expected:{[ledgerName]:JSON.stringify(ledger,null,2),[inverseName]:JSON.stringify(inverseState),[regionsName]:JSON.stringify(regions)}};
}
const [mode,childDir,checkpoint]=process.argv.slice(2);
if(mode==="child"||mode==="replay"){
 const store=createStore(childDir,{clock,fault:stage=>{if(stage===checkpoint)process.exit(86)}});
 store.readInitialState();
 if(mode==="child")store.commitMarket(afterimages(childDir).changes);
 throw Error("checkpoint not reached");
}
const root=mkdtempSync(join(tmpdir(),"hs-wal-test-"));
const crash=(mode,dir,stage)=>{const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),mode,dir,stage],{encoding:"utf8"});assert.equal(child.status,86,child.stderr)};
try{
 // Real process exit at every durable protocol boundary. Each restart must
 // see either the entire pre-intent state or the exact committed afterimages.
 const stages=["before-intent","after-temp:intent","after-rename:intent","after-intent",...names.flatMap(n=>["after-temp:"+n,"after-rename:"+n,"after-file:"+n]),"before-clear","after-clear"];
 for(const [i,stage] of stages.entries()){
  const dir=join(root,"exit-"+i),before=setup(dir),{expected}=afterimages(dir);
  crash("child",dir,stage);
  if(stage==="after-intent")crash("replay",dir,"after-file:"+inverseName);
  createStore(dir,{clock}).readInitialState();
  sameDisk(dir,["before-intent","after-temp:intent"].includes(stage)?before:expected);
  assert(!existsSync(join(dir,journalName)));
  createStore(dir,{clock}).readInitialState();sameDisk(dir,["before-intent","after-temp:intent"].includes(stage)?before:expected);
 }
 // Refuse corruption, incompatible file edits and path substitution before any application.
 for(const kind of ["malformed","bad-hash","conflict","path"]){
  const dir=join(root,kind);setup(dir);crash("child",dir,"after-intent");
  const path=join(dir,journalName),intent=JSON.parse(readFileSync(path,"utf8"));
  if(kind==="malformed")writeFileSync(path,"{");
  if(kind==="bad-hash"){intent.files[0].text+=" ";writeFileSync(path,JSON.stringify(intent))}
  if(kind==="conflict")writeFileSync(join(dir,inverseName),JSON.stringify({version:1,points:[],manualEdit:true}));
  if(kind==="path"){intent.files[0].name="../outside";writeFileSync(path,JSON.stringify(intent))}
  const before=disk(dir);assert.throws(()=>createStore(dir,{clock}).readInitialState(),/交易日誌無法安全復原/);
  sameDisk(dir,before);assert(existsSync(path));
 }
 // Real engine operations while injected I/O failures leave an unresolved
 // transaction. Verify old in-memory snapshots freeze, recover, and dedup.
 for(const operation of ["claim","switch","reset","stance","rollover","pending","load"]){
  const dir=join(root,"engine-"+operation);
  let fail=null,now=baseTime,season=158,available=true;
  const clock=()=>now,search=async(_w,_o,region)=>available?{ok:true,data:{region,seasonId:season,observedAt:now,rows:[{accountid:"Nagitololz",rank:50}],totalPages:10}}:null;
  const store=createStore(dir,{clock,fault:stage=>{if(stage===fail)throw Error("injected I/O fault")}});
  const initial=store.readInitialState(),engine=createMarketEngine({store,initial,clock,search});
  if(operation!=="load"){engine.load("123",{abc:10},{abc:"long"});engine.setConfig(cfg)}
  if(operation==="pending"){engine.recordEvent(event("p"));assert.equal(engine.getSnapshot().ledger.events["r:p"].state,"awaiting_quote")}
  await engine.poll();
  if(["switch","stance"].includes(operation)){engine.recordEvent(event("a"));assert.equal(engine.getSnapshot().ledger.events["r:a"].state,"granted")}
  if(operation==="stance"){now+=100;engine.updateSentiment({confirmed:"yes",requestId:"x".repeat(16),reason:"new epoch",reset:true})}
  if(operation==="pending"){
   available=false;await engine.poll();now+=100;engine.recordEvent(event("b"));
   assert.equal(engine.getSnapshot().ledger.events["r:b"].state,"awaiting_quote");
   available=true;await engine.poll();assert.equal(engine.getSnapshot().ledger.events["r:b"].state,"granted");
   // Prepare a third awaiting claim so that settlement can actually fail.
   available=false;await engine.poll();engine.recordEvent(event("c"));available=true;
  }
  now+=1000;
  const before=JSON.parse(JSON.stringify(engine.getSnapshot()));
  const sw={confirmed:"yes",requestId:"s".repeat(16),uid:"111",from:"long",quantity:"2"};
  const reset={confirmed:"yes",requestId:"r".repeat(16),reason:"reset",reset:true};
  const stance={confirmed:"yes",requestId:"c".repeat(16),uid:"111",reset:false};
  const actions={claim:()=>engine.recordEvent(event("crash")),switch:()=>engine.switchPosition(sw),reset:()=>engine.updateSentiment(reset),stance:()=>engine.updateSentiment(stance),load:()=>engine.load("123",{abc:10},{abc:"long"})};
  // A previously coherent market request can finish remotely; a fault
  // while it is in flight must prevent the subsequent holder request.
  let inFlight,finishPublish;const inFlightCalls=[];
  if(operation==="claim"){
   const sync=createPublicSync({store,initial:{publicKey:"A".repeat(43),holderSecret:Buffer.alloc(32,1)},engine,clock,
    fetchFn:(url)=>{inFlightCalls.push(url);return new Promise(resolve=>{finishPublish=resolve})}});
   inFlight=sync.publish();assert.equal(inFlightCalls.length,1);
  }
  fail=operation==="rollover"?"after-file:"+inverseName:"after-file:"+ledgerName;
  if(operation==="rollover"){season++;await engine.poll()}
  else if(operation==="pending"){await engine.poll()}
  else assert.throws(actions[operation],/交易儲存失敗/);
  assert(!engine.isHealthy());assert(engine.getSnapshot().q?.isFallback);
  if(inFlight){finishPublish({ok:true});await inFlight;assert.equal(inFlightCalls.length,1)}

  assert.deepEqual(engine.getSnapshot().ledger,before.ledger);
  if(operation!=="pending"){assert.deepEqual(JSON.parse(JSON.stringify(engine.getSnapshot().inverseState)),before.inverseState);assert.deepEqual(engine.getSnapshot().regions,before.regions)}
  assert.throws(()=>engine.setHint("AP",100),/交易儲存已停止/);
  let publishes=0;
  const sync=createPublicSync({store,initial:{publicKey:"A".repeat(43)},engine,fetchFn:async()=>{publishes++;return {ok:true}}});
  await sync.publish();assert.equal(publishes,0);
  const intent=JSON.parse(readFileSync(join(dir,journalName),"utf8"));
  const reopened=createStore(dir,{clock}),restored=reopened.readInitialState();
  for(const row of intent.files)assert.equal(readFileSync(join(dir,row.name),"utf8"),row.text);
  assert(!existsSync(join(dir,journalName)));
  const next=createMarketEngine({store:reopened,initial:restored,clock,search});next.setConfig(cfg);
  if(operation==="claim"){assert.equal(restored.ledger.events["r:crash"].state,"granted");const points=restored.inverseState.points.length;next.recordEvent(event("crash"));assert.equal(activeLots(next.getSnapshot().ledger).length,1);assert.equal(next.getSnapshot().inverseState.points.length,points)}
  if(operation==="switch"){assert.equal(restored.ledger.switches.length,1);next.switchPosition(sw);assert.equal(next.getSnapshot().ledger.switches.length,1);assert.equal(activeLots(next.getSnapshot().ledger).reduce((n,l)=>n+l.units,0),10)}
  if(operation==="reset"){assert.equal(restored.ledger.sentimentResets.filter(r=>r.id===reset.requestId).length,1);next.updateSentiment(reset);assert.equal(next.getSnapshot().ledger.sentimentResets.filter(r=>r.id===reset.requestId).length,1)}
  if(operation==="stance"){assert.equal(restored.ledger.sentimentConfirmations.length,1);next.updateSentiment(stance);assert.equal(next.getSnapshot().ledger.sentimentConfirmations.length,1)}
  if(operation==="rollover"){assert.equal(restored.inverseState.points.at(-1).season,season);assert.equal(restored.regions.basket.season,season);assert.equal(restored.inverseState.continuity.closes.at(-1).openedAt,now)}
  if(operation==="pending"){assert.equal(restored.ledger.events["r:c"].state,"granted");next.recordEvent(event("c"));assert.equal(activeLots(next.getSnapshot().ledger).length,3)}
  if(operation==="load")assert.equal(restored.ledger.broadcasterId,"123");
 }
 console.log("PASS durable market recovery: 15 process exits, interrupted replay, corruption/conflicting edits, claim/switch/reset/stance/rollover/pending/load failures, dedup, no mixed publication");
}finally{rmSync(root,{recursive:true,force:true})}
