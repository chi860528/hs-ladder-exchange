import assert from "node:assert/strict";
import {createLeaderboardService} from "../worker/leaderboard-service.mjs";
import {locatePlayer,locatePlayerByQuery} from "../worker/player-locator.mjs";
import {verifiedPage} from "../worker/leaderboard-page.mjs";
import {searchRegional,searchRegionalFromProvider} from "./rank-search.mjs";
import {newRegions,processRegional} from "./regions.mjs";

const now=Date.parse("2027-01-01T12:00:00+08:00");
const origin="https://worker.invalid";
const region="US";
const ok=(data,status=200)=>({ok:status===200,status,data});
const row=(page,accountid="Other",offset=1)=>({rank:(page-1)*25+offset,accountid});
const payload=(query,rows=[row(query.page)],extra={})=>({region:query.region,seasonId:159,totalPages:5000,observedAt:now,isFallback:false,rows,...extra});
function providerFor(answer,trace){
 return async query=>{trace.push(query);return answer(query)};
}
function httpMock(provider){
 return {async fetch(req){
  const url=new URL(req.url);assert.equal(url.pathname,"/api/leaderboard");
  const r=await provider({region:url.searchParams.get("region"),page:Number(url.searchParams.get("page")),season:url.searchParams.get("season")||""});
  return new Response(JSON.stringify(r.data),{status:r.status});
 }};
}
const anchored={hint:17,scanning:false,last:{rank:413,foundPage:17,season:159}};
const sweeping={hint:45,scanning:true,last:{rank:413,foundPage:17,season:159}};
const cases=[
 {tracker:anchored,answer:q=>ok(payload(q,q.page===14?[row(q.page,"Nagitololz",10)]:undefined)),status:200,trace:[1,17,16,18,15,19,14,20,13,21]},
 {tracker:{hint:1,scanning:true,last:null},answer:q=>ok(payload(q)),status:404,trace:[1,2,3]},
 {tracker:{hint:5000,scanning:true,last:null},answer:q=>ok(payload(q)),status:404,trace:[1,5000]},
 {tracker:sweeping,answer:q=>q.page<=3?ok(payload(q,undefined,{totalPages:3})):ok({},503),status:404,trace:[1,2,3]},
 {tracker:anchored,answer:q=>ok(payload(q,undefined,{isFallback:true})),status:503,trace:[1,1]},
 {tracker:anchored,answer:q=>ok(payload(q,[16,18].includes(q.page)?[row(q.page,"Nagitololz")]:undefined)),status:503,trace:[1,17,16,18,15,19]}
];
for(const c of cases){
 const directCalls=[],httpCalls=[];
 const direct=await searchRegionalFromProvider(providerFor(c.answer,directCalls),region,c.tracker);
 const compatible=await searchRegional(httpMock(providerFor(c.answer,httpCalls)),origin,region,c.tracker);
 assert.deepEqual(direct,compatible);
 assert.deepEqual(directCalls,httpCalls);
 assert.deepEqual(directCalls.map(q=>q.page),c.trace);
 assert(directCalls.every((q,i)=>q.region===region&&q.season===(i?"159":"")));
 assert.equal(direct.status,c.status);
 if(c===cases[3]){
  assert.equal(direct.data.seasonId,159);
  assert.deepEqual(direct.data.checkedPages,[1,2,3]);
  const state=newRegions();state.trackers.US={...sweeping};
  processRegional(state,region,direct,now);
  assert.equal(state.trackers.US.hint,1,"season reset re-anchors progressive search");
 }
}
const freshness=await searchRegional(providerFor(q=>ok(payload(q,[row(q.page,"Nagitololz")],{observedAt:now-120001})),[]),origin,region,anchored);
assert.equal(processRegional(newRegions(),region,freshness,now),null);
const query={region,page:2,season:"159"};
assert.equal(verifiedPage(ok(payload(query,[row(3,"Nagitololz")])),query),null);
assert.equal(verifiedPage(ok(payload(query,undefined,{region:"EU"})),query),null);
assert.equal(verifiedPage(ok(payload(query,undefined,{seasonId:158})),query),null);
assert.equal(verifiedPage(ok(payload(query,undefined,{isFallback:true})),query),null);

const directCalls=[],urlCalls=[],answer=q=>ok(payload(q,q.page===1?[row(q.page,"Nagitololz",24)]:undefined));
const params={region:"US",season:"159",hint:2};
const direct=await locatePlayerByQuery(params,providerFor(answer,directCalls));
const fromURL=await locatePlayer(new URL(origin+"/api/stock/nagitololz?region=US&season=159&hint=2"),providerFor(answer,urlCalls));
assert.deepEqual(direct,fromURL);assert.deepEqual(directCalls,urlCalls);
assert.deepEqual(directCalls.map(q=>q.page),[2,1,3]);assert(directCalls.every(q=>q.season==="159"));assert.equal(direct.data.foundPage,1);
const publicTrace=[];
const miss=await locatePlayerByQuery({region:"US",hint:17},providerFor(q=>ok(payload(q)),publicTrace));
assert.equal(miss.status,404);assert.deepEqual(miss.data.checkedPages,[1,17,16,18,2]);assert.deepEqual(publicTrace.map(q=>q.page),[1,17,16,18,2]);
const scanTrace=[];await locatePlayerByQuery({region:"US",hint:5000,scan:true},providerFor(q=>ok(payload(q)),scanTrace));assert.deepEqual(scanTrace.map(q=>q.page),[1,5000]);
const duplicate=q=>ok(payload(q,q.page===2?[row(2,"Nagitololz",1),row(2,"Nagitololz",2)]:q.page===1?[row(1,"Nagitololz")]:undefined));
const conflictCalls=[];
assert.equal((await locatePlayerByQuery(params,providerFor(duplicate,conflictCalls))).status,503);
assert.deepEqual(conflictCalls.map(q=>q.page),[2],"duplicate hint page must not be accepted or bypassed");
assert.equal((await locatePlayerByQuery({...params,hint:3},duplicate)).status,503);
const unavailable=async()=>ok({},503);
assert.equal((await locatePlayerByQuery({region:"US"},unavailable)).status,503);
const fallback=await locatePlayerByQuery({region:"AP"},unavailable);
assert.equal(fallback.status,503);assert.equal(fallback.data.rows,undefined,"do not serve a historic seed on a cold outage");
assert.equal((await locatePlayerByQuery({region:"AP",season:"159"},unavailable)).status,503);
assert.equal((await locatePlayerByQuery({region:"AP",scan:true},unavailable)).status,503);
assert.equal((await locatePlayerByQuery({region:"BAD"},unavailable)).status,400);

let fetches=0;
const service=createLeaderboardService({clock:()=>now,fetchImpl:async source=>{
 fetches++;const u=new URL(source),page=Number(u.searchParams.get("page"));
 return new Response(JSON.stringify({region:u.searchParams.get("region"),seasonId:159,leaderboard:{rows:[row(page,"Nagitololz")],pagination:{totalPages:100,totalSize:2500}}}));
}});
const official=await service({region,page:2,season:"159"});
const officialSearch=await locatePlayerByQuery({region,hint:2,season:"159"},service);
assert.deepEqual(officialSearch.data,{...official.data,foundPage:2});assert.equal(fetches,1,"provider/cache can serve direct and public calls");
const localSearch=await searchRegionalFromProvider(service,region,{hint:2,scanning:false,last:null});
assert.equal(localSearch.data.foundPage,1);assert.equal(localSearch.data.rows[0].rank,1);assert.equal(fetches,2,"the current first page is authoritative before any hint");
console.log("PASS shared leaderboard provider, identical direct/HTTP traces, bounded public vs local search, exact-name conflicts, fallback/stale and season reset");

// PR #1 used a previous-season anchor at page 17 and a new match on 14.
// Keep the direct/HTTP parity check through the entire new-season sweep.
{
 const state=newRegions(),t=state.trackers.US;
 Object.assign(t,{hint:17,scanning:false,last:{rank:413,foundPage:17,season:158}});
 const answer=q=>ok(payload(q,q.page===14?[row(14,"Nagitololz",10)]:undefined));
 for(const trace of [[1,2,3],[1,4,5,6],[1,7,8,9],[1,10,11,12],[1,13,14,15]]){
  const a=[],b=[];
  const direct=await searchRegionalFromProvider(providerFor(answer,a),region,t);
  const viaHTTP=await searchRegional(httpMock(providerFor(answer,b)),origin,region,t);
  assert.deepEqual(direct,viaHTTP);
  assert.deepEqual(a,b);
  assert.deepEqual(a.map(q=>q.page),trace);
  assert(a.every((q,i)=>q.season===(i?"159":"")));
  const hit=trace.includes(14);
  assert.equal(direct.status,hit?200:404);
  processRegional(state,region,direct,now);
  assert.equal(t.last.season,hit?159:158);
  assert.equal(t.last.rank,hit?335:413);
 }
}
