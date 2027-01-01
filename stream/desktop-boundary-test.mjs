import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
import {dataDir} from "./data-dir.mjs";
import {validateLedger,mergeLedgers,assertPreviewMarket} from "./migration.mjs";
import {assertPreviewDirectory,createStore} from "./store.mjs";

const dir=mkdtempSync(join(tmpdir(),"preview-boundary-"));
const err=/新版主播端/;
const ledgerName="twitch-123-multi.json";
const inverseName="nagi-inverse-quotes-v1.json";
const journalName="nagi-market-transaction-v1.json";
const ledger={version:1,broadcasterId:"123",rewardUnits:{foo:10},events:{
 "r:grant":{uid:"123",alias:"fixture",rewardId:"foo",state:"granted",units:10,seenAt:1,
  reference:{observedAt:1,price:100,season:159}}
}};
const closed={...ledger,closes:[{id:"c:abcdefghijklmnop",uid:"123",at:2,units:6,
 afterSwitchCount:0,from:"long",consumed:[{lotId:"r:grant",units:6,reference:ledger.events["r:grant"].reference}],
 sourceQuote:ledger.events["r:grant"].reference,realizedPoints:0}]};
const older={version:1,points:[],marketModel:"v22",continuity:{version:1,scale:1,scaleSeason:159,closes:[]}};
const newer={...older,marketModel:"v29"};
const hash=text=>createHash("sha256").update(text).digest("hex");
function pending(name,image){
 const text=JSON.stringify(image),files=[{name,text,before:null,after:hash(text)}];
 return {version:1,files,checksum:hash(JSON.stringify(files))};
}
try{
 const leaf=".nagi-local-v34-preview";
 assert.equal(dataDir({platform:"linux",env:{}}),resolve(leaf));
 assert.equal(dataDir({platform:"win32",env:{LOCALAPPDATA:dir}}),join(dir,"NAGI-Ladder-Exchange",leaf));
 assert.equal(dataDir({platform:"win32",env:{LOCALAPPDATA:dir,NAGI_DATA_DIR:"custom"}}),resolve("custom"));
 assert.doesNotThrow(()=>assertPreviewDirectory(resolve(dir,"absent")));
 // Never resurrect six closed shares by importing only the original event.
 for(const source of [closed,{...ledger,recognitionReceipts:[{id:"fake"}]},
  {...ledger,product:"NAGI2"},{...ledger,closes:"bad"},{...ledger,recognitionReceipts:null}]){
  assert.throws(()=>validateLedger(source),err);
  assert.throws(()=>mergeLedgers([ledger,source]),err);
 }
 for(const key of ["modelV29At","marketV29Calibration","marketV29DailyBase"]){
  assert.throws(()=>assertPreviewMarket({inverseState:{[key]:{}}}),err);
 }
 assert.throws(()=>assertPreviewMarket({inverseState:{points:[{marketModel:"v29"}]}}),err);
 assert.throws(()=>assertPreviewMarket({regions:{fairPricing:{}}}),err);
 // No secret, epoch backup or recovery output is created on a rejected path.
 for(const [name,value] of [
  [ledgerName,closed],["twitch-123-support.json",{}],["twitch-123-nagi2.json",{}],
  ["nagi-global-stock-publish-key.txt","fixture"],[inverseName,newer],
  [journalName,pending(inverseName,newer)],[journalName,pending(ledgerName,closed)]
 ]){
  const target=mkdtempSync(join(dir,"case-")),text=JSON.stringify(value);
  writeFileSync(join(target,name),text);
  const store=createStore(target);
  assert.throws(()=>store.readInitialState(),err);
  assert.equal(store.isHealthy(),false);
  assert.throws(()=>store.saveIndependent(null));
  assert.deepEqual(readdirSync(target),[name]);
  assert.equal(readFileSync(join(target,name),"utf8"),text);
 }
 // Empty optional arrays and ordinary V26 season history are compatible.
 const ok=mkdtempSync(join(dir,"older-"));
 const source={...ledger,closes:[],recognitionReceipts:[]};
 writeFileSync(join(ok,ledgerName),JSON.stringify(source));
 writeFileSync(join(ok,inverseName),JSON.stringify(older));
 writeFileSync(join(ok,"twitch-123-nagi2.json.bak"),"backup");
 assert.doesNotThrow(()=>mergeLedgers([source]));
 const store=createStore(ok),state=store.readInitialState();
 assert.equal(state.ledger.events["r:grant"].units,10);
 assert.deepEqual(state.inverseState,older);
 assert.throws(()=>store.commitMarket({ledger:closed}),err);
 assert.throws(()=>store.saveInverse(newer),err);
 console.log("PASS desktop boundary: separate defaults, explicit overrides, V26 compatibility, V33 ledgers, companion files and journal guarded before writes");
}finally{rmSync(dir,{recursive:true,force:true})}

// Preview projections must reopen after V29 activates while foreign, unmarked
// desktop images above remain blocked before the first write.
{
 const {createMarketEngine}=await import("./market-engine.mjs");
 const tmp=mkdtempSync(join(tmpdir(),"v34-reopen-"));
 try{
  const clock=()=>Date.parse("2027-01-08T15:00:00+08:00");
  const store=createStore(tmp,{clock});
  const engine=createMarketEngine({store,initial:store.readInitialState(),clock,
   search:async(_w,_o,region)=>({ok:true,data:{region,seasonId:159,totalPages:1,
    observedAt:clock(),rows:[{rank:7,accountid:"Nagitololz"}]}})});
  await engine.poll();
  const live=engine.getSnapshot();
  assert.equal(live.inverseState.marketModel,"v29");
  assert.equal(live.q.season,159);
  const restart=createStore(tmp,{clock}).readInitialState();
  assert.deepEqual(restart.regions,JSON.parse(JSON.stringify(live.regions)));
  assert.deepEqual(restart.inverseState,JSON.parse(JSON.stringify(live.inverseState)));
  console.log("PASS current preview engine V29 restart, including fixed monthly weights");
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
