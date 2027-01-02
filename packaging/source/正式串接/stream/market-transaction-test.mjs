// PR #1 crash matrix extended to desktop V34, including NAGI2 and six-symbol votes.
// No Twitch, D1, credentials or live app data. Every process uses its own temporary dir.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,existsSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {createMarketStore} from "./market-store.mjs";
import {JOURNAL,INVERSE,REGIONS} from "./market-transaction.mjs";
import {newLedger} from "./ledger.mjs";
import {newInverse} from "./inverse.mjs";
import {newRegions} from "./regions.mjs";
import {projectMarket} from "./execution.mjs";
import {newNagi2Ledger,bindNagi2Rewards,recordNagi2} from "./nagi2-ledger.mjs";
import {newProductSupportLedger,recordSupport,supportSummary} from "./support-ledger.mjs";

const at=Date.parse('2027-01-02T09:00:00+08:00'),channel="123";
const symbols=["NAGI","NAGIL","NAGIR","JS5","SHAXY","TW10"];
const rewards=Object.fromEntries(symbols.map((s,i)=>[s,String(i+1).repeat(36)]));
const [multi,product,support]=["multi","nagi2","support"].map(k=>"twitch-"+channel+"-"+k+".json");
const names=[multi,product,support,INVERSE,REGIONS];
const event=(id,rewardId)=>({status:"FULFILLED",redemptionId:id,broadcaster:{id:channel},user:{id:"900"},
 reward:{id:rewardId},fulfilledEventAt:at,redeemedEventAt:at});
const vote=symbol=>event("vote-"+symbol,rewards[symbol]);
const stockID="a".repeat(36),award=event("legacy",stockID);
const mark={product:"NAGI2",seriesId:"NAGI2-IPO-2027",season:159,ipoPrice:54.08,price:57,observedAt:at,asOf:at,listingAt:at-60000};
const setupProduct=()=>bindNagi2Rewards(newNagi2Ledger(channel),{[stockID]:50});
const grant=old=>recordNagi2(old,{data:award,allowed:{[stockID]:50},mark,now:at});
const initial=()=>({
 ledger:{...newLedger(),broadcasterId:channel,rewardUnits:{old:10}},
 productLedger:setupProduct(),supportLedger:newProductSupportLedger(channel,rewards,at-1000),
 inverseState:newInverse(),regions:newRegions()
});
function next(){
 const out=initial();
 out.ledger.events["r:old"]={uid:"901",rewardId:"old",units:10,instrument:"long",state:"awaiting_quote",seenAt:at};
 out.regions.trackers.AP.hint=3;
 for(const symbol of symbols)out.supportLedger=recordSupport(out.supportLedger,vote(symbol),at).ledger;
 out.productLedger=grant(out.productLedger).ledger;
 const raw={region:"GLOBAL",player:"Nagitololz",rank:23,season:159,observedAt:at,isFallback:false,fundamentalPrice:100,primaryRegion:"AP",includedRegions:["AP"]};
 out.projected=projectMarket(out.ledger,raw,null,out.inverseState,{now:at,model:"v29",support:out.supportLedger});
 assert(out.projected?.changed);
 return out;
}
const read=(dir,name)=>readFileSync(join(dir,name),"utf8");
const disk=dir=>Object.fromEntries(names.map(n=>[n,existsSync(join(dir,n))?read(dir,n):null]));
const [mode,childDir,checkpoint]=process.argv.slice(2);
if(mode==="crash"||mode==="replay"){
 const store=createMarketStore(childDir,{fault:stage=>{if(stage===checkpoint)process.exit(86)}});
 if(mode==="crash")store.commit(next());
 throw Error("checkpoint not reached");
}
const root=mkdtempSync(join(tmpdir(),"v34-market-recovery-"));
function crash(dir,stage,op="crash"){
 const proc=spawnSync(process.execPath,[fileURLToPath(import.meta.url),op,dir,stage],{encoding:"utf8",timeout:20000,env:{...process.env,NAGI_DATA_DIR:dir}});
 assert.equal(proc.status,86,stage+" "+proc.stderr);
}
function setup(name){
 const dir=join(root,name);mkdirSync(dir);
 createMarketStore(dir).commit(initial());
 return dir;
}
try{
 const reference=setup("truth"),before=disk(reference);
 const expectedFrame=createMarketStore(reference).commit(next());
 const after=disk(reference);
 assert.equal(expectedFrame.quote.market.price,JSON.parse(after[INVERSE]).points.at(-1).long);
 assert(names.every(k=>before[k]!==after[k]));
 const stages=["before-intent","after-temp:intent","after-rename:intent","after-intent",
  ...names.flatMap(n=>["after-temp:"+n,"after-rename:"+n,"after-file:"+n]),"before-clear","after-clear"];
 for(const [i,stage] of stages.entries()){
  const dir=setup("exit-"+i);
  crash(dir,stage);
  if(stage==="after-intent")crash(dir,"after-file:"+support,"replay");
  const expected=i<2?before:after;
  for(let pass=0;pass<2;pass++){
   createMarketStore(dir);
   assert.deepEqual(disk(dir),expected,stage);
   assert(!existsSync(join(dir,JOURNAL)));
  }
  if(i>=2){
   const ledger=JSON.parse(read(dir,support)),totals=supportSummary(ledger,at);
   for(const symbol of symbols){
    assert.equal(recordSupport(ledger,vote(symbol),at).result,"duplicate");
    assert.equal(totals.symbols[symbol].accounts,1);
   }
   assert.equal(grant(JSON.parse(read(dir,product))).result,"duplicate");
  }
 }
 // Invalid persistent input is never overwritten, even when only the last
 // target in a partially applied intent conflicts with an external edit.
 for(const kind of ["malformed","digest","conflict","path","duplicate","channel","invalid-vote","invalid-product"]){
  const dir=setup(kind);crash(dir,"after-intent");
  const path=join(dir,JOURNAL),intent=JSON.parse(read(dir,JOURNAL));
  if(kind==="malformed")writeFileSync(path,"{");
  else if(kind==="digest"){intent.files[0].text+=" ";writeFileSync(path,JSON.stringify(intent))}
  else if(kind==="conflict")writeFileSync(join(dir,REGIONS),"manual edit");
  else{
   if(kind==="path")intent.files[0].name="../"+multi;
   if(kind==="duplicate")intent.files[2]={...intent.files[0]};
   if(kind==="channel"){
    const item=intent.files[1];item.name="twitch-456-nagi2.json";
    item.text=JSON.stringify({...JSON.parse(item.text),broadcasterId:"456"});
    item.before=null;
   }
   if(kind==="invalid-vote")intent.files[2].text=JSON.stringify({...JSON.parse(intent.files[2].text),listening:false});
   if(kind==="invalid-product")intent.files[1].text=JSON.stringify({...JSON.parse(intent.files[1].text),product:"unknown"});
   const hash=s=>createHash("sha256").update(s).digest("hex");
   for(const item of intent.files)item.after=hash(item.text);
   intent.checksum=hash(JSON.stringify(intent.files));
   writeFileSync(path,JSON.stringify(intent));
  }
  const old=disk(dir),raw=read(dir,JOURNAL);
  assert.throws(()=>createMarketStore(dir),/交易日誌無法安全復原/);
  assert.deepEqual(disk(dir),old);assert.equal(read(dir,JOURNAL),raw);
  assert(!existsSync(join(root,multi)));
 }
 // The previous snapshot is retained after ambiguous I/O. Stop monitoring
 // once, block writes until restart and then load the committed results.
 const dir=setup("stop");let count=0;
 const store=createMarketStore(dir,{onFailure:()=>count++,fault:s=>{if(s==="after-file:"+support)throw Error("disk unavailable")}});
 let published=initial();
 assert.throws(()=>{published=store.commit(next())},/儲存失敗/);
 assert.deepEqual(published,initial());
 assert.equal(store.isHealthy(),false);assert.equal(count,1);
 const partial=disk(dir);
 assert.throws(()=>store.commit(initial()),/已停止/);
 assert.equal(count,1);assert.deepEqual(disk(dir),partial);
 assert(createMarketStore(dir).isHealthy());assert.deepEqual(disk(dir),after);
 console.log("PASS V34 desktop journal: 21 crash boundaries + interrupted recovery, 8 unsafe intents, 6-symbol replay dedup, NAGI2 and fail-closed restart");
}finally{rmSync(root,{recursive:true,force:true})}
