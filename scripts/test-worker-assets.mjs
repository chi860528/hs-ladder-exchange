import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script} from "node:vm";
import worker from "../worker/node-worker.mjs";
import cloudWorker from "../worker/index.js";
import {createLeaderboardService} from "../worker/leaderboard-service.mjs";
const root="https://test.local";
for(const path of ["/","/stock/Nagitololz?archive=ap","/stream-demo"]){
 const response=await worker.fetch(new Request(root+path)),html=await response.text();
 assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
 assert(!html.includes("data:image/"));assert(!/<style>|<script>/.test(html));
 const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)];assert(scripts.length>0);
 for(const [,src] of scripts){const r=await worker.fetch(new Request(root+src));assert.equal(r.status,200);assert(r.headers.get("content-type").includes("javascript"));new Script(await r.text())}
 for(const [,src] of html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)){const r=await worker.fetch(new Request(root+src));assert.equal(r.status,200);assert(r.headers.get("content-type").includes("css"));assert(!((await r.text()).includes("data:image/")))}
}
const style=await worker.fetch(new Request(root+"/styles/terminal.css"));
assert.equal(style.headers.get("cache-control"),"no-cache");
assert.deepEqual(Buffer.from(await style.arrayBuffer()),readFileSync(new URL("../public/styles/terminal.css",import.meta.url)));
// Exercise the original PNG route with a synthetic transparent pixel in memory.
const pixel=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=","base64");
const ASSETS={async fetch(request){
 assert.equal(request.url,root+"/assets/pixel.png");
 return new Response(pixel,{headers:{"content-type":"image/png","cache-control":"no-cache"}});
}};
const png=await cloudWorker.fetch(new Request(root+"/assets/pixel.png"),{ASSETS});
assert.equal(png.status,200);
assert.equal(png.headers.get("cache-control"),"public, max-age=86400");
assert.equal(png.headers.get("content-type"),"image/png");
assert.deepEqual(Buffer.from(await png.arrayBuffer()),pixel);
assert.equal((await worker.fetch(new Request(root+"/assets/avatar.png"))).status,404);
assert.equal((await worker.fetch(new Request(root+"/index"))).status,302);
assert.equal((await worker.fetch(new Request(root+"/archive.html"))).status,404);
assert.equal((await worker.fetch(new Request(root+"/assets/unknown.png"))).status,404);
assert.equal((await worker.fetch(new Request(root+"/assets/avatar.png",{method:"POST"}))).status,405);
let now=100000,calls=0,fail=false;
const service=createLeaderboardService({clock:()=>now,fetchImpl:async url=>{
 calls++;const page=+url.searchParams.get("page"),region=url.searchParams.get("region");
 if(fail)throw Error("offline");
 return new Response(JSON.stringify({region,seasonId:159,leaderboard:{rows:[{rank:(page-1)*25+1,accountid:"Player"}],pagination:{totalPages:200,totalSize:5000}}}));
}});
const get=page=>service({region:"US",page,season:"159"});
for(let p=1;p<=100;p++)assert((await get(p)).ok);
await get(1);assert.equal(calls,100);
await get(101);assert.equal(calls,101);
await get(1);assert.equal(calls,101,"recent entry retained");
await get(2);assert.equal(calls,102,"least recent entry alone evicted");
now+=20000;fail=true;const stale=await get(1);assert.equal(stale.data.isFallback,true);assert.equal(stale.data.rows[0].rank,1);
assert.equal((await get(200)).status,503);
for(const season of ["","158"]){
 const offline=await service({region:"AP",page:1,season});
 assert.equal(offline.status,503);assert.equal(offline.data.rows,undefined);
 const {locatePlayerByQuery}=await import("../worker/player-locator.mjs");
 assert.equal((await locatePlayerByQuery({region:"AP",season},service)).status,503);
}
console.log("PASS worker assets: separated page/style/script/PNG routes, cache headers, no old inline payload; service TTL/LRU and fallback");
