import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStore} from "./store.mjs";
import {createTwitchAuth} from "./twitch-auth.mjs";
import {createTwitchServer,startTwitchServer} from "./twitch-server.mjs";
import {createMarketEngine} from "./market-engine.mjs";
import {createPublicSync} from "./public-sync.mjs";
import {once} from "node:events";
import http from "node:http";
const dir=mkdtempSync(join(tmpdir(),"hs-host-test-"));
try{
 const store=createStore(dir),first=store.readInitialState();
 assert.equal(first.connection,"尚未授權 Twitch");assert.equal(first.holderSecret.length,32);assert.equal(first.regions.trackers.US.hint,20);
 assert(!store.hasLedger());assert.equal(first.regions.naHintV14,true);
 store.saveInverse(first.inverseState);store.saveRegions(first.regions);
 const l=store.loadLedger("123",{abc:10},{abc:"long"});
 assert(store.hasLedger());assert.equal(l.broadcasterId,"123");assert.equal(l.rewardUnits.abc,10);
 assert.throws(()=>store.loadLedger("456",{abc:10},{abc:"long"}),/授權頻道不符/);
 assert.throws(()=>store.loadLedger("123",{abc:20},{abc:"long"}),/股數或商品不符/);
 store.backupLedger("test",42);assert(existsSync(join(dir,"twitch-123-multi.json.test-42.bak")));
 store.savePublicKey("A".repeat(43));store.saveViewerClientId("B".repeat(16));
 const restored=createStore(dir).readInitialState();
 assert.deepEqual(restored.ledger,l);assert.deepEqual(restored.holderSecret,first.holderSecret);assert.equal(restored.publicKey,"A".repeat(43));assert.equal(restored.viewerClientId,"B".repeat(16));
 assert(readdirSync(dir).some(f=>f.startsWith("nagi-inverse-quotes-v1.json.before-v26-")));
 assert(!readdirSync(dir).some(f=>f.endsWith(".tmp")));
 // Damaged archive fails closed (not overwritten).
 writeFileSync(join(dir,"nagi-inverse-quotes-v1.json"),"invalid");
 assert.throws(()=>createStore(dir).readInitialState(),/反1行情紀錄異常/);assert.equal(readFileSync(join(dir,"nagi-inverse-quotes-v1.json"),"utf8"),"invalid");

 // Clock-driven domain operations work independently of HTTP and current wall time.
 let now=Date.parse("2024-01-01T00:00:00Z"),season=100;
 const clock=()=>now,clockDir=join(dir,"clock");
 const clockStore=createStore(clockDir,{clock}),clockInitial=clockStore.readInitialState();
 assert.equal(clockInitial.ledger.sentimentResets[0].at,now);
 const clockLedger=clockStore.loadLedger("123",{abc:10},{abc:"long"});
 assert.equal(clockLedger.sentimentResets[0].at,now);
 const path=join(clockDir,"twitch-123-multi.json"),oldLedger=structuredClone(clockLedger);
 delete oldLedger.sentimentResets;
 writeFileSync(path,JSON.stringify(oldLedger));
 const engineStore=createStore(clockDir,{clock}),engineInitial=engineStore.readInitialState();
 assert.equal(engineInitial.ledger.sentimentResets[0].at,now);
 assert.deepEqual(JSON.parse(readFileSync(path+".before-v10-epoch-"+now+".bak","utf8")),oldLedger);
 engineStore.savePublicKey("B".repeat(43));engineStore.savePublicKey("");
 assert.equal(readFileSync(join(clockDir,"nagi-public-publish-key.txt"),"utf8"),"");
 assert.equal(createStore(clockDir,{clock}).readInitialState().publicKey,"");
 assert(!existsSync(join(clockDir,"nagi-public-publish-key.txt.tmp")));
 const engine=createMarketEngine({store:engineStore,initial:engineInitial,clock,
  search:async(_worker,_origin,region)=>({ok:true,data:{region,seasonId:season,observedAt:now,rows:[{accountid:"Nagitololz",rank:50}],totalPages:10}})});
 const event={redemptionId:"abcd",status:"FULFILLED",reward:{id:"abc"},broadcaster:{id:"123"},user:{id:"111"}};
 const initialLedger=structuredClone(engine.getSnapshot().ledger);
 engine.recordEvent(event);assert.deepEqual(engine.getSnapshot().ledger,initialLedger);
 engine.setConfig({broadcasterId:"123",rewardUnits:{abc:10},rewardProducts:{abc:"long"},sentiment:true});
 engine.recordEvent(event);assert.equal(engine.getSnapshot().ledger.events["r:abcd"].state,"awaiting_quote");
 await engine.poll();assert.equal(engine.getSnapshot().q.observedAt,now);assert.equal(engine.getSnapshot().regions.basket.at,now);
 assert.equal(engine.getSnapshot().ledger.events["r:abcd"].state,"granted");
 assert.equal(engine.getSnapshot().ledger.events["r:abcd"].fulfilledAt,now);
 assert.equal(engine.getSnapshot().ledger.events["r:abcd"].referenceAt,now);
 engine.setConfig(null);engine.recordEvent({...event,redemptionId:"efgh"});assert(!engine.getSnapshot().ledger.events["r:efgh"]);
 now+=5000;
 const reset={reset:true,requestId:"r".repeat(16),reason:"test"};
 assert.throws(()=>engine.updateSentiment(reset),/請確認操作/);
 engine.updateSentiment({...reset,confirmed:"yes"});
 assert.equal(engine.getSnapshot().ledger.sentimentResets.at(-1).at,now);
 assert.equal(engine.getSnapshot().q.market.resetObservedAt,now);
 assert(existsSync(path+".before-sentiment-reset-"+now+".bak"));
 now+=5000;
 engine.updateSentiment({reset:false,confirmed:"yes",requestId:"c".repeat(16),uid:"111"});
 assert.equal(engine.getSnapshot().ledger.sentimentConfirmations.at(-1).at,now);
 const sw={confirmed:"yes",requestId:"s".repeat(16),uid:"111",from:"long",quantity:"2"};
 assert.throws(()=>engine.switchPosition({...sw,quantity:"2.0"}),/正整數/);
 engine.switchPosition(sw);
 const savedSwitch=engine.getSnapshot().ledger.switches.at(-1);
 assert.equal(savedSwitch.at,now);assert.equal(savedSwitch.referenceAt,now);assert.equal(savedSwitch.units,2);
 assert(existsSync(path+".before-v8-switches-"+now+".bak"));
 const savedLedger=structuredClone(engine.getSnapshot().ledger);
 engine.switchPosition(sw);assert.deepEqual(engine.getSnapshot().ledger,savedLedger);
 now+=24*60*60*1000;season++;
 await engine.poll();assert.equal(engine.getSnapshot().q.season,season);
 assert.equal(engine.getSnapshot().inverseState.continuity.closes.at(-1).detectedAt,now);
 assert.equal(engine.getSnapshot().inverseState.continuity.closes.at(-1).openedAt,now);
 assert.equal(engine.getSnapshot().regions.basket.at,now);
 const redirect="http://localhost:8789/oauth/callback",id="A".repeat(16);
 const res=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json"}});
 const valid={client_id:id,login:"linheng0310",user_id:"123",scopes:["channel:read:redemptions"],expires_in:3600};
 let oldInvalid=false,refreshes=0,release;
 const deferred=new Promise(resolve=>release=resolve);
 const auth=createTwitchAuth({redirect,fetchFn:async(url,opts)=>{
  if(url.endsWith("/token")){
   if(opts.body.get("grant_type")==="refresh_token"){refreshes++;await deferred;return res({access_token:"new",refresh_token:"ref2"})}
   return res({access_token:"old",refresh_token:"ref"});
  }
  if(url.endsWith("/validate"))return oldInvalid&&opts.headers.Authorization==="OAuth old"?res({},401):res(valid);
  throw Error("unexpected URL");
 }});
 const target=new URL(auth.begin(id)),state=target.searchParams.get("state");
 assert.equal(target.searchParams.get("code_challenge_method"),"S256");
 assert.equal(auth.consumeCallback(new URL(redirect+"?state=bad")).error,"授權已逾時或不符，請重新開始。");
 const a=auth.consumeCallback(new URL(redirect+"?state="+state+"&code=synthetic"));
 assert.equal((await auth.completeCallback(a)).user_id,"123");assert(auth.hasToken());auth.establishAdmin(a.generation);assert(auth.getSession());
 oldInvalid=true;const p1=auth.ensureToken(),p2=auth.ensureToken();await new Promise(resolve=>setImmediate(resolve));assert.equal(refreshes,1);
 // Reauthorization during an old in-flight refresh cannot install stale tokens.
 auth.begin("Z".repeat(16));release();const failures=await Promise.allSettled([p1,p2]);assert(failures.every(x=>x.status==="rejected"));assert(!auth.hasToken());assert(!auth.getSession());

 // A sync in flight must not produce holder payload or overwrite state after pause.
 let finishPublish,fetches=0,savedKey;
 const q={season:158,observedAt:Date.now(),quoteAt:Date.now(),market:{price:100},inverse:{price:100,seriesId:"series"}};
 const initial={publicKey:"B".repeat(43),holderSecret:first.holderSecret,viewerClientId:"C".repeat(16)};
 const sync=createPublicSync({store:{savePublicKey:key=>savedKey=key},initial,engine:{getSnapshot:()=>({ledger:{events:{}},q,inverseState:{points:[]},regions:first.regions})},fetchFn:async()=>{fetches++;return new Promise(resolve=>finishPublish=resolve)}});
 const pending=sync.publish();assert.equal(fetches,1);sync.pause();finishPublish(res({}));await pending;assert.equal(fetches,1);assert.equal(savedKey,"");assert.equal(sync.getStatus(),"已停止公開同步");

 // Reserve a dynamic loopback port in the same path as the CLI. Losing
 // the bind must not create the storage directory, replay or poll.
 const blocker=http.createServer(),loopback="127.0.0.1";
 blocker.listen(0,loopback);await once(blocker,"listening");
 const startupDir=join(dir,"startup"),port=blocker.address().port;
 let polls=0,externals=0;
 const options={port,dir:startupDir,clock,
  marketWorker:async()=>{polls++;return {ok:false,status:503}},
  fetchFn:async()=>{externals++;throw Error("unexpected external fetch")}};
 const closeServer=s=>new Promise(done=>s.close(done));
 const journal=join(clockDir,"nagi-market-transaction-v1.json");
 writeFileSync(journal,"broken");
 try{
  await assert.rejects(startTwitchServer(options),{code:"EADDRINUSE"});
  await assert.rejects(startTwitchServer({...options,dir:clockDir}),{code:"EADDRINUSE"});
  assert.equal(existsSync(startupDir),false);
  assert.equal(readFileSync(journal,"utf8"),"broken");
  assert.equal(polls,0);
 }finally{await closeServer(blocker)}
 // A recovery failure releases the listener and starts no timers.
 await assert.rejects(startTwitchServer({...options,dir:clockDir}),/無法安全復原/);
 assert.equal(polls,0);
 const serving=await startTwitchServer(options);
 try{
  assert.equal(serving.port,port);
  assert.equal(serving.origin,"http://localhost:"+port);
  assert(existsSync(join(startupDir,"nagi-holder-lookup-secret-v1.txt")));
  assert(polls>0);
  const response=await fetch("http://"+loopback+":"+port+"/api/sync-status");
  assert.equal(response.status,200);
  assert.equal((await response.json()).status,"尚未配對，不對外傳送");
  assert.equal(externals,0);
 }finally{await closeServer(serving.server)}

 // Actual HTTP routes use an isolated store, with no market timers or external Twitch requests.
 const httpDir=join(dir,"http"),app=createTwitchServer({dir:httpDir,fetchFn:async()=>{throw Error("unexpected external fetch")}});
 app.server.listen(0,"127.0.0.1");await once(app.server,"listening");
 const address="http://127.0.0.1:"+app.server.address().port;
 try{
  const get=(path,opts={})=>new Promise((resolve,reject)=>{const r=http.request(address+path,{method:opts.method||"GET",headers:{host:"localhost:8789",...opts.headers}},response=>{const chunks=[];response.on("data",c=>chunks.push(c));response.on("end",()=>resolve(new Response(Buffer.concat(chunks),{status:response.statusCode,headers:response.headers})))});r.on("error",reject);r.end(opts.body?.toString())});
  const home=await get("/");assert.equal(home.status,200);assert.equal(home.headers.get("cache-control"),"no-store");const html=await home.text();
  assert(html.includes('gap:12px 16px'));assert(html.includes('class="pair-actions"'));assert(html.includes("api/sync-status"));
  assert(html.indexOf("皓賢／反1 雙向行情")<html.indexOf("Client ID（公開識別碼）"));
  const key=html.match(/name="key" value="([^"]+)"/)[1];
  assert.equal((await get("/admin")).status,403);
  assert.equal((await get("/admin/switch",{method:"POST"})).status,403);
  const bad=await get("/",{headers:{host:"bad"}});assert.equal(bad.status,400);
  const blocked=await get("/public-pair",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",origin:"http://evil.example","sec-fetch-site":"cross-site"},body:new URLSearchParams({key,publishKey:"D".repeat(43)})});assert.equal(blocked.status,400);
  assert.deepEqual(await (await get("/api/sync-status")).json(),{status:"尚未配對，不對外傳送",independentStatus:"尚未配對，原網站照常運作"});
  // The loopback CSRF nonce and the destination key must be separate fields.
  for(const path of ["independent-pair","independent-pause"]){
   const form=html.split('action="/'+path+'">').at(1)?.split("</form>")[0];
   assert(form?.includes('type="hidden" name="key" value="'+key+'"'));
   if(path==="independent-pair")assert(form.includes('type="password" name="publishKey"'));
  }
  const origin="https://hs-ladder-exchange.fixture.workers.dev",publishKey="D".repeat(43);
  const post=(path,fields,source="http://localhost:8789")=>get(path,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",origin:source},body:new URLSearchParams({key,...fields})});
  const pairing={origin,publishKey};
  assert.equal((await post("/independent-pair",pairing,"http://evil.example")).status,400);
  assert.equal((await post("/independent-pair",{...pairing,key:"wrong"})).status,400);
  assert.equal((await post("/independent-pair",{...pairing,origin:"https://evil.example"})).status,400);
  assert.equal((await post("/independent-pair",pairing)).status,303);
  const paired=await (await get("/")).text();
  assert(paired.includes('href="'+origin+'/holders"'));assert(!paired.includes(publishKey));
  const state=await (await get("/api/sync-status")).json();
  assert(!JSON.stringify(state).includes(publishKey));assert.match(state.independentStatus,/已配對/);
  assert.equal((await post("/public-pair",{publishKey})).status,400);
  assert.equal((await post("/independent-pause",{key:"wrong"})).status,400);
  assert.deepEqual(createStore(httpDir).readInitialState().independent,{origin,key:publishKey});
  assert.equal((await post("/independent-pause",{})).status,303);
  assert.equal(createStore(httpDir).readInitialState().independent,null);
  const authPage=await get("/authorize",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",origin:"http://localhost:8789"},body:new URLSearchParams({key,client:id})});assert.equal(authPage.status,200);assert((await authPage.text()).includes("前往 Twitch 官方授權"));
  assert.equal((await get("/oauth/callback?state=bad")).status,400);
 }finally{app.stopTimers();app.server.close();await once(app.server,"close")}
 console.log("PASS Twitch host: bind before storage, startup failure cleanup, atomic file formats/backup/restart/error protection, fake-clock market operations and null config, stale OAuth refresh, paused sync, real local HTTP and CSRF/auth guards");
}finally{rmSync(dir,{recursive:true,force:true})}
