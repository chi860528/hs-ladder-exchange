import assert from "node:assert/strict";
import worker from "./test-worker.mjs";
const root="https://test.local";
for(const view of ["terminal","research","rank"]){
  const r=await worker.fetch(new Request(root+"/stock/Nagitololz?archive=ap&view="+view));
  assert.equal(r.status,200);const h=await r.text();assert.ok(h.includes("皓賢"));assert.equal((h.match(/"source":"hearthgg"/g)||[]).length,1045);
  assert.ok(h.includes("白底研究")&&h.includes("排名追蹤"));
  new Function(h.match(/<script>([\s\S]+)<\/script>/)[1]);
}
globalThis.fetch=async(url)=>{let p=Number(new URL(url).searchParams.get("page"));return new Response(JSON.stringify({region:"AP",seasonId:158,leaderboard:{rows:[{rank:p===1?24:26,accountid:p===1?"Nagitololz":"Other"}],pagination:{totalSize:125,totalPages:5}}}))};
const r=await worker.fetch(new Request(root+"/api/stock/nagitololz?hint=2"));const d=await r.json();assert.equal(r.status,200);assert.equal(d.rows[0].accountid,"Nagitololz");assert.equal(d.foundPage,1);assert.equal(d.isFallback,false);
assert.equal((await worker.fetch(new Request(root+"/api/leaderboard?region=BAD"))).status,400);
console.log("PASS: 3 views, historical samples, frontend syntax, bounded rank lookup, validation");
globalThis.fetch=async()=>new Response(JSON.stringify({region:"EU",seasonId:159,leaderboard:{rows:[],pagination:{totalSize:0,totalPages:0}}}));
const empty=await worker.fetch(new Request(root+"/api/leaderboard?region=EU&page=1"));
assert.equal(empty.status,200);const emptyData=await empty.json();assert.equal(emptyData.seasonId,159);assert.equal(emptyData.isFallback,false);assert.deepEqual(emptyData.rows,[]);
console.log("PASS official empty new-season leaderboard is valid observation, not a fabricated player or fallback");
