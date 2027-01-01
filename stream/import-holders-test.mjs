// Exercise the real import CLI with isolated temporary accounts. No live data.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,writeFileSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {once} from "node:events";

const root=mkdtempSync(join(tmpdir(),"hs-import-test-"));
const target=join(root,"target"),source=join(root,"old",".nagi-local");
const ledger="twitch-123-multi.json",journal="nagi-market-transaction-v1.json",inverse="nagi-inverse-quotes-v1.json";
const file=(dir,name)=>readFileSync(join(dir,name),"utf8");
const payload=id=>JSON.stringify({version:1,broadcasterId:"123",rewardUnits:{x:10},events:{["r:"+id]:{
 uid:"101",rewardId:"x",units:10,state:"pending",seenAt:1234,instrument:"long",alias:"股東 001"}}});
const before=payload("before"),old=payload("old");
const stub=`import net from "node:net";
 const listen=net.Server.prototype.listen;
 net.Server.prototype.listen=function(opts,...rest){
  if(opts.port!==8789||opts.host!=="127.0.0.1"||opts.exclusive!==true)throw Error("unexpected listener");
  return listen.call(this,{...opts,port:0},...rest);
 };
 globalThis.fetch=()=>{throw Error("offline only")};`;
async function run({approve=false,onConfirm}={}){
 const child=spawn(process.execPath,["--import","data:text/javascript,"+encodeURIComponent(stub),fileURLToPath(new URL("./import-holders.mjs",import.meta.url))],
  {env:{...process.env,NAGI_DATA_DIR:target},stdio:["pipe","pipe","pipe"],timeout:10000});
 let output="",round=0;
 child.stdout.setEncoding("utf8");child.stderr.setEncoding("utf8");
 child.stderr.on("data",part=>output+=part);
 child.stdout.on("data",part=>{
  output+=part;
  const prompts=(output.match(/貼上舊版解壓縮資料夾/g)||[]).length;
  if(round===0&&prompts===1){round++;child.stdin.write(source+"\n")}
  else if(round===1&&prompts===2){round++;child.stdin.write("\n")}
  else if(round===2&&output.includes("輸入 YES")){round++;onConfirm?.();child.stdin.write(approve?"YES\n":"NO\n")}
 });
 const [status]=await once(child,"close");
 return {status,output};
}
try{
 mkdirSync(target);mkdirSync(source,{recursive:true});
 writeFileSync(join(target,ledger),before);writeFileSync(join(source,ledger),old);
 writeFileSync(join(source,inverse),JSON.stringify({version:1,points:[]}));
 for(const dir of [target,source]){
  const path=join(dir,journal);writeFileSync(path,"pending");
  const x=await run({approve:true});assert.equal(x.status,1,x.output);assert.match(x.output,/交易日誌/);
  assert.equal(file(dir,journal),"pending");assert.equal(file(target,ledger),before);rmSync(path);
 }
 for(const dir of [target,source]){
  const marker=join(dir,"twitch-123-support.json");writeFileSync(marker,"{}");
  const prod=await run({approve:true});assert.equal(prod.status,1,prod.output);assert.match(prod.output,/新版主播端資料/);
  assert.equal(file(target,ledger),before);rmSync(marker);
 }
 const quote=file(source,inverse);
 writeFileSync(join(source,inverse),JSON.stringify({version:1,points:[],marketModel:"v29"}));
 const prodMarket=await run({approve:true});assert.equal(prodMarket.status,1,prodMarket.output);assert.match(prodMarket.output,/新版主播端資料/);
 assert.equal(file(target,ledger),before);writeFileSync(join(source,inverse),quote);
 const cancelled=await run();assert.equal(cancelled.status,1,cancelled.output);assert.match(cancelled.output,/已取消/);
 const stale=await run({approve:true,onConfirm:()=>writeFileSync(join(source,ledger),payload("changed"))});
 assert.equal(stale.status,1,stale.output);assert.match(stale.output,/確認期間/);
 writeFileSync(join(source,ledger),old);
 const pending=await run({approve:true,onConfirm:()=>writeFileSync(join(target,journal),"pending")});
 assert.equal(pending.status,1,pending.output);assert.match(pending.output,/交易日誌/);
 assert.equal(file(target,journal),"pending");rmSync(join(target,journal));
 assert.deepEqual(readdirSync(target),[ledger]);assert.equal(file(target,ledger),before);
 const ok=await run({approve:true});assert.equal(ok.status,0,ok.output);
 assert.deepEqual(Object.keys(JSON.parse(file(target,ledger)).events).sort(),["r:before","r:old"]);
 assert.equal(file(target,inverse),file(source,inverse));
 assert.equal(file(join(target,readdirSync(target).find(x=>x.startsWith("backup-"))),ledger),before);
 assert.equal(file(source,ledger),old);assert(!existsSync(join(target,journal)));
 console.log("PASS holder import: pending source/target and mid-confirmation changes blocked, cancellation unchanged, backup verified, transactional import");
}finally{rmSync(root,{recursive:true,force:true})}
