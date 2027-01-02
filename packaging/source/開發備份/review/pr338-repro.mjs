// PR #1 boundary reproducer, beta 1. Baseline: lamb-liver/hs-ladder-exchange @ 64d8ccf.
// Run with Node 24: node pr338-repro.mjs /path/to/checked-out-fork
// Exit 0 means all three observations were reproduced, not that the defects
// were fixed. A changed outcome or fixture failure exits nonzero.
// Inputs: the checkout's application modules only. All mutable state lives
// in a fresh private directory, removed on exit. No services or tokens needed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

if(process.argv.length!==3){
 console.error('Usage: node pr338-repro.mjs /path/to/checked-out-fork');
 process.exit(2);
}
const root=resolve(process.argv[2]);
const readModule=name=>import(pathToFileURL(join(root,'stream',name+'.mjs')).href);
let networkAttempts=0;
function forbidNetwork(){
 networkAttempts++;
 throw Error('External communication is disabled for this test');
}
globalThis.fetch=forbidNetwork;
globalThis.WebSocket=class {constructor(){forbidNetwork()}};
const [{createStore},{createMarketEngine},{createPublicSync},{createSocketManager}]=await Promise.all(
 ['store','market-engine','public-sync','twitch-socket'].map(readModule));
const work=fs.mkdtempSync(join(tmpdir(),'hs-pr1-synthetic-'));
const config={broadcasterId:'123',rewardUnits:{abc:10},rewardProducts:{abc:'long'},sentiment:true};
const event=id=>({redemptionId:id,status:'FULFILLED',reward:{id:'abc'},broadcaster:{id:'123'},user:{id:'111'}});
const ledgerFile=dir=>join(dir,'twitch-123-multi.json');
const ids=dir=>Object.keys(JSON.parse(fs.readFileSync(ledgerFile(dir),'utf8')).events);
const initialTime=Date.parse('2026-12-30T10:00:00+08:00');

function fixture(dir,{fault,reopen=false}={}){
 let now=initialTime;
 const clock=()=>now;
 const search=async(_worker,_origin,region)=>({ok:true,data:{
  region,seasonId:158,observedAt:now,rows:[{accountid:'Nagitololz',rank:50}],totalPages:10
 }});
 const store=createStore(dir,{clock,fault});
 const initial=store.readInitialState();
 const engine=createMarketEngine({store,initial,clock,search});
 if(!reopen)engine.load(config.broadcasterId,config.rewardUnits,config.rewardProducts);
 engine.setConfig(structuredClone(config));
 return {engine,store,initial,clock,advance:ms=>{now+=ms}};
}

async function retryAfterStop(){
 const dir=join(work,'retry');
 let inject=false;
 const {engine}=fixture(dir,{fault:stage=>{
  if(inject&&stage==='after-intent')throw Error('simulated write error');
 }});
 await engine.poll();
 assert.equal(engine.getSnapshot().q?.isFallback,false);
 const sockets=[];
 let retry;
 const manager=createSocketManager({
  open:()=>{const socket={close(){}};sockets.push(socket);return socket},
  onGap(){},onStatus(){},config:engine.getConfig,
  canRetry:()=>Boolean(engine.getConfig()&&engine.isHealthy()),
  setTimer:(fn,ms)=>{if(ms===7000)retry=fn;return fn},
  clearTimer:id=>{if(id===retry)retry=null}
 });
 try{
  manager.start();
  sockets[0].onerror();
  assert.equal(typeof retry,'function','the healthy socket should have scheduled a retry');
  inject=true;
  assert.throws(()=>engine.setHint('AP',300),e=>e.cause?.message==='simulated write error');
  assert.equal(engine.isHealthy(),false);
  assert.equal(sockets.length,1);
  retry();
  assert.equal(sockets.length,2,'the previously scheduled reconnect no longer opens a socket');
  console.log('REPRODUCED 1/3  A queued retry opened a second fake socket while isHealthy() was false.');
 }finally{manager.stop()}
}

async function readErrorBeforeIntent(){
 const dir=join(work,'read-fault');
 const {engine,store,initial,clock,advance}=fixture(dir);
 await engine.poll();
 assert.equal(engine.getSnapshot().q?.isFallback,false);
 const requests=[];
 const sync=createPublicSync({engine,store,clock,initial:{...initial,publicKey:'K'.repeat(43)},
  publicUrl:'https://fixture.invalid',fetchFn:async url=>{
   requests.push(new URL(url).pathname);
   return {ok:true};
  }});
 // Throw once, only for this fixture's ledger. Restore the built-in before
 // checking the files or advancing the engine. No source modules are edited.
 const original=fs.readFileSync;
 let injected=false;
 try{
  fs.readFileSync=function(path,...args){
   if(!injected&&typeof path==='string'&&resolve(path)===resolve(ledgerFile(dir))){
    injected=true;
    throw Object.assign(Error('simulated ledger read error'),{code:'EIO'});
   }
   return original.call(this,path,...args);
  };
  syncBuiltinESMExports();
  assert.throws(()=>engine.recordEvent(event('first')),e=>e.code==='EIO');
 }finally{
  fs.readFileSync=original;
  syncBuiltinESMExports();
 }
 assert.equal(injected,true);
 assert.deepEqual(ids(dir),[]);
 assert.equal(engine.isHealthy(),true,'the engine now stops after an early I/O error');
 assert.equal(engine.getSnapshot().q?.isFallback,false);
 advance(1000);
 engine.recordEvent(event('next'));
 assert.deepEqual(ids(dir),['r:next']);
 await sync.publish();
 assert.deepEqual(requests,['/api/publish','/api/publish-holders']);
 console.log('REPRODUCED 2/3  Pre-intent EIO left isHealthy() true. Only r:next persisted. Both mock publications ran.');
}

function staleWriter(){
 // Deliberately violate the documented single-writer assumption. This
 // demonstrates the missing guard, not a failure of serial journal replay.
 const dir=join(work,'two-writers');
 const a=fixture(dir),b=fixture(dir,{reopen:true});
 assert.deepEqual(ids(dir),[]);
 a.engine.recordEvent(event('first'));
 assert.deepEqual(ids(dir),['r:first']);
 b.engine.recordEvent(event('second'));
 assert.deepEqual(ids(dir),['r:second'],'the stale writer no longer overwrites the first claim');
 assert.equal(a.engine.isHealthy(),true);
 assert.equal(b.engine.isHealthy(),true);
 console.log('REPRODUCED 3/3  Two writers: the stale second snapshot replaced r:first with r:second. Both reported healthy.');
}

try{
 await retryAfterStop();
 await readErrorBeforeIntent();
 staleWriter();
 assert.equal(networkAttempts,0);
 console.log('All 3 baseline observations reproduced offline. No outbound network requests.');
}finally{
 fs.rmSync(work,{recursive:true,force:true});
}
