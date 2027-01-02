// Smoke-test real desktop entrypoints with fake account files. The preload
// restricts tests to an ephemeral loopback listener and blocks network I/O.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {dirname,join,relative,resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {JOURNAL,INVERSE,REGIONS,createMarketTransaction} from "./market-transaction.mjs";
import {newInverse} from "./inverse.mjs";
import {newRegions} from "./regions.mjs";
import {releaseVersion} from "./version.mjs";

const root=mkdtempSync(join(tmpdir(),"hs-desktop-recovery-"));
const sourceRoot=resolve(dirname(fileURLToPath(import.meta.url)),"../..");
const tests=join(root,"package"),app=join(tests,"正式串接");
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const read=(dir,name)=>readFileSync(join(dir,name),"utf8");
const stub=`import net from "node:net";
 const listen=net.Server.prototype.listen;
 net.Server.prototype.listen=function(opts,...rest){
  if(opts.port!==8789||opts.host!=="127.0.0.1"||opts.exclusive!==true)throw Error("unexpected listener");
  return listen.call(this,{...opts,port:0},...rest);
 };
 globalThis.fetch=async()=>Response.json({error:"offline"},{status:503});
 const log=console.log;
 console.log=(...args)=>{log(...args);if(String(args[0]).startsWith("NAGI Twitch 官方串接"))setImmediate(()=>process.exit(0))};`;
function run(dir,script,args=[]){
 const result=spawnSync(process.execPath,["--import","data:text/javascript,"+encodeURIComponent(stub),script,...args],
  {cwd:app,timeout:10000,encoding:"utf8",env:{...process.env,NAGI_DATA_DIR:dir,NAGI_BACKUP_DIR:join(dir,"snapshots")}});
 return {status:result.status,output:result.stdout+result.stderr};
}
function fixture(){
 mkdirSync(tests);
 const sha256={};
 for(const part of ["sync-start.mjs","開發備份/release.json","正式串接/package.json","正式串接/stream","正式串接/worker","正式串接/public","正式串接/scripts","正式串接/backup"]){
  cpSync(join(sourceRoot,part),join(tests,part),{recursive:true});
 }
 function visit(dir){
  for(const item of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,item.name);
   if(item.isDirectory())visit(path);
   else sha256[relative(tests,path).split(sep).join("/")]=hash(readFileSync(path));
  }
 }
 visit(tests);
 writeFileSync(join(tests,"版本與檔案校驗.json"),JSON.stringify({version:releaseVersion,sha256}));
}
const ledger="twitch-123-multi.json",summary=JSON.stringify({version:1,broadcasterId:"123",rewardUnits:{},events:{}});
function setup(which){
 const dir=join(root,which);mkdirSync(dir);
 const tx=createMarketTransaction(dir,{fault:stage=>{if(stage==="after-file:"+ledger)throw Error("simulated interruption")}});
 const images=[{name:ledger,text:summary},{name:INVERSE,text:JSON.stringify(newInverse())},{name:REGIONS,text:JSON.stringify(newRegions())}];
 assert.throws(()=>tx.commit(images),/儲存失敗/);
 assert(existsSync(join(dir,JOURNAL)));assert(!existsSync(join(dir,INVERSE)));
 writeFileSync(join(dir,"nagi-holder-lookup-secret-v1.txt"),"Z".repeat(43));
 return dir;
}
function verifySnapshot(dir,raw){
 const snapshots=join(dir,"snapshots"),names=readdirSync(snapshots);assert.equal(names.length,1);
 const folder=join(snapshots,names[0]),manifest=JSON.parse(read(folder,"manifest.json"));
 assert.equal(manifest.pendingRecovery,true);
 assert.deepEqual(readdirSync(folder).sort(),["manifest.json",ledger,JOURNAL].sort());
 assert.equal(read(folder,JOURNAL),raw);
 for(const entry of manifest.files)assert.equal(hash(readFileSync(join(folder,entry.name))),entry.sha256);
}
try{
 fixture();
 const entry=join(tests,"sync-start.mjs"),backup=join(app,"backup","backup.mjs");
 const dir=setup("pending"),raw=read(dir,JOURNAL);
 let r=run(dir,entry,["--verify-only"]);assert.equal(r.status,0,r.output);assert(!existsSync(join(dir,"snapshots")));
 const stray=join(app,"stream","nested","unlisted.mjs");mkdirSync(dirname(stray));writeFileSync(stray,"");
 r=run(dir,entry,["--verify-only"]);assert.equal(r.status,1,r.output);assert.match(r.output,/校驗清單/);rmSync(stray);
 r=run(dir,backup);assert.equal(r.status,1,r.output);assert.match(r.output,/交易日誌/);assert(!existsSync(join(dir,"snapshots")));
 r=run(dir,entry,["--backup-only"]);assert.equal(r.status,0,r.output);assert.equal(read(dir,JOURNAL),raw);assert(!existsSync(join(dir,INVERSE)));
 verifySnapshot(dir,raw);
 for(const [name,script] of [["sync",entry],["legacy",join(app,"scripts","launch.mjs")]]){
  const d=setup(name),original=read(d,JOURNAL);
  r=run(d,script);assert.equal(r.status,0,r.output);assert.match(r.output,/NAGI Twitch 官方串接/);
  verifySnapshot(d,original);
  assert(!existsSync(join(d,JOURNAL)));
  assert.deepEqual(JSON.parse(read(d,INVERSE)),newInverse());
  assert.equal(JSON.parse(read(d,REGIONS)).version,1);
  r=run(d,backup);assert.equal(r.status,0,r.output);assert.match(r.output,/備份成功/);
 }
 const unsafe=setup("invalid");
 writeFileSync(join(unsafe,JOURNAL),"{");
 r=run(unsafe,entry);assert.equal(r.status,1,r.output);assert.match(r.output,/交易日誌無法安全復原/);
 verifySnapshot(unsafe,"{");assert.equal(read(unsafe,JOURNAL),"{");assert(!existsSync(join(unsafe,INVERSE)));
 console.log("PASS V34 startup: verify only, recursive manifest, pending snapshot, standalone monthly blocker, both launch paths, malformed journal retained");
}finally{rmSync(root,{recursive:true,force:true})}
