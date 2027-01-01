import assert from "node:assert/strict";
import fs from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import {linkSync,symlinkSync,unlinkSync,renameSync,statSync,mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createStore} from "./store.mjs";
import {createHash} from "node:crypto";
import {atomicWrite,createMarketTransaction} from "./market-transaction.mjs";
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
 // These mutations have valid checksums. The schema and filenames must still be checked.
 const hash=text=>createHash("sha256").update(text).digest("hex");
 for(const kind of ["duplicate","outside","unsupported","continuity","different-channel"]){
  const dir=join(root,kind),before=setup(dir);crash("child",dir,"after-intent");
  const path=join(dir,journalName),intent=JSON.parse(readFileSync(path,"utf8"));
  const [ledger,inverse,regions]=intent.files;
  if(kind==="duplicate")intent.files[2]=inverse;
  if(kind==="outside")regions.name="../other-file";
  if(kind==="unsupported")ledger.name="twitch-123-extra.json";
  if(kind==="continuity"){
   inverse.text=JSON.stringify({...JSON.parse(inverse.text),continuity:{version:1,scale:0,closes:[]}});
   inverse.after=hash(inverse.text);
  }
  if(kind==="different-channel"){
   ledger.name="twitch-456-multi.json";
   ledger.text=JSON.stringify({...JSON.parse(ledger.text),broadcasterId:"456"});
   ledger.before=null;ledger.after=hash(ledger.text);
  }
  intent.checksum=hash(JSON.stringify(intent.files));
  writeFileSync(path,JSON.stringify(intent));
  const store=createStore(dir,{clock});
  assert.throws(()=>store.readInitialState(),/交易日誌無法安全復原/);
  assert(!store.isHealthy());sameDisk(dir,before);assert(existsSync(path));
  assert(!existsSync(join(dir,"twitch-456-multi.json")));
 }
 // No recovery writes if even the final staging path is unsafe. The same
 // single-link requirement applies to a valid pending journal and live data.
 for(const kind of ["journal","target","tmp"]){
  const dir=join(root,"link-"+kind),before=setup(dir),{expected}=afterimages(dir);crash("child",dir,"after-intent");
  const name=kind==="journal"?journalName:regionsName+(kind==="tmp"?".tmp":"");
  const path=join(dir,name),other=join(dir,"other");
  if(kind==="tmp")writeFileSync(path,"sentinel");
  linkSync(path,other);
  const content=readFileSync(other,"utf8");
  const store=createStore(dir,{clock});
  assert.throws(()=>store.readInitialState(),/交易日誌無法安全復原/);
  assert.equal(store.isHealthy(),false);
  assert.equal(readFileSync(other,"utf8"),content);
  sameDisk(dir,before);assert(existsSync(join(dir,journalName)));
  unlinkSync(other);
  assert.equal(store.isHealthy(),false);
  createStore(dir,{clock}).readInitialState();sameDisk(dir,expected);
 }
 // A stale regular .tmp may be discarded. A dangling link or a substituted
 // temporary must never be followed or installed as a committed image.
 {
  const dir=join(root,"temporary");
  setup(dir);
  const path=join(dir,"test"),tmp=path+".tmp";
  writeFileSync(tmp,"left by interrupted write",{mode:0o644});
  atomicWrite(path,"committed");
  assert.equal(readFileSync(path,"utf8"),"committed");
  if(process.platform!=="win32")assert.equal(statSync(path).mode&0o777,0o600);
  const other=join(dir,"other");
  writeFileSync(other,"sentinel");
  assert.throws(()=>atomicWrite(path,"new",stage=>{
   if(stage==="after-temp")renameSync(other,tmp);
  }),/無法安全復原/);
  assert.equal(readFileSync(path,"utf8"),"committed");
  assert.equal(readFileSync(tmp,"utf8"),"sentinel");
  unlinkSync(tmp);
  if(process.platform!=="win32"){
   symlinkSync(other,tmp);
   assert.throws(()=>atomicWrite(path,"new"),/無法安全復原/);
   assert(!existsSync(other));
   unlinkSync(tmp);
   const journal=join(dir,journalName);
   symlinkSync(other,journal);
   const transaction=createMarketTransaction(dir);
   assert.equal(transaction.isHealthy(),false);
   unlinkSync(journal);assert.equal(transaction.isHealthy(),false);
   assert.throws(()=>transaction.requireHealthy(),/儲存已停止/);
   symlinkSync(other,join(dir,regionsName+".tmp"));
   const store=createStore(dir,{clock});
   assert.throws(()=>store.readInitialState(),/無法安全復原/);
   assert(!existsSync(other));
  }
 }
 // A preflight failure freezes the writer before intent. A post-rename
 // conflict preserves the journal for manual inspection.
 for(const kind of ["preflight","after-write"]){
  const dir=join(root,kind),before=setup(dir),{changes}=afterimages(dir);
  const store=createStore(dir,{clock,fault:stage=>{
   if(kind==="after-write"&&stage==="before-clear")writeFileSync(join(dir,inverseName),"changed");
  }});
  store.readInitialState();
  if(kind==="preflight")linkSync(join(dir,regionsName),join(dir,regionsName+".tmp"));
  assert.throws(()=>store.commitMarket(changes),/交易儲存失敗/);
  assert.equal(store.isHealthy(),false);
  assert.throws(()=>store.commitMarket(changes),/儲存已停止/);
  if(kind==="preflight"){sameDisk(dir,before);assert(!existsSync(join(dir,journalName)))}
  else{assert(existsSync(join(dir,journalName)));assert.throws(()=>createStore(dir,{clock}).readInitialState(),/無法安全復原/)}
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

 // Regressions from the January PR review: both faults precede durable intent.
 {
  const dir=join(root,"stale-writer"),first=createStore(dir),second=createStore(dir);
  first.readInitialState();second.readInitialState();
  first.loadLedger("123",{abc:10},{abc:"long"});
  const actual=readFileSync(join(dir,ledgerName));
  assert.throws(()=>second.loadLedger("123",{abc:10},{abc:"long"}),/儲存失敗/);
  assert(!second.isHealthy());
  assert.deepEqual(readFileSync(join(dir,ledgerName)),actual);
  const stale=createStore(dir);stale.readInitialState();
  const fresh=first.prepareLedger("123",{abc:10,newReward:10},{abc:"long",newReward:"long"});
  first.saveLedger(fresh);
  const final=readFileSync(join(dir,ledgerName));
  assert.throws(()=>stale.saveLedger(JSON.parse(actual)),/儲存失敗/);
  assert.deepEqual(readFileSync(join(dir,ledgerName)),final);
  assert(!existsSync(join(dir,journalName)));
 }
 {
  const dir=join(root,"read-before-intent"),store=createStore(dir);
  store.readInitialState();
  const ledger=store.loadLedger("123",{abc:10},{abc:"long"});
  const target=join(dir,ledgerName),before=readFileSync(target);
  const original=fs.readFileSync;
  let injected=false;
  try{
   fs.readFileSync=(file,...args)=>{
    if(file===target&&!injected){injected=true;throw Object.assign(Error("test read"),{code:"EIO"})}
    return original(file,...args);
   };
   syncBuiltinESMExports();
   assert.throws(()=>store.saveLedger(ledger),e=>e.cause?.code==="EIO");
  }finally{fs.readFileSync=original;syncBuiltinESMExports()}
  assert(injected);assert(!store.isHealthy());
  assert.throws(()=>store.saveLedger(ledger),/已停止/);
  assert.deepEqual(readFileSync(target),before);
  assert(!existsSync(join(dir,journalName)));
 }
 console.log("PASS reject stale snapshots and stop after pre-intent read failure");
 console.log("PASS durable market recovery: 15 process exits, interrupted replay, preflight, link and temporary-file protection, corruption/conflicting edits, claim/switch/reset/stance/rollover/pending/load failures, dedup, no mixed publication");
}finally{rmSync(root,{recursive:true,force:true})}
