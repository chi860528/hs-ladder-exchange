import assert from 'node:assert/strict';
import {searchRegional} from './rank-search.mjs';
import {newRegions,processRegional,composeRegional} from './regions.mjs';
let rank=335, calls=[], fallback=false;
const worker={async fetch(req){
 const u=new URL(req.url),p=Number(u.searchParams.get('page')),region=u.searchParams.get('region');
 calls.push(p); const rows=[{rank:(p-1)*25+1,accountid:'Other'}];
 if(Math.ceil(rank/25)===p)rows.push({rank,accountid:'Nagitololz'});
 return new Response(JSON.stringify({region,seasonId:158,totalPages:100,observedAt:Date.now(),isFallback:fallback,rows}),{status:200});
}};
const state=newRegions(),t=state.trackers.US;
t.hint=17;t.scanning=false;t.last={rank:413,foundPage:17,season:158,region:'US'};
let observed=await searchRegional(worker,'http://localhost:8789','US',t);
assert.equal(observed.data.rows[0].rank,335);assert(calls.includes(14));
let q=processRegional(state,'US',observed);assert.equal(q.rank,335);assert.equal(t.hint,14);
rank=490;calls=[];observed=await searchRegional(worker,'http://localhost:8789','US',t);assert.equal(observed.data.rows[0].rank,490);
t.hint=1;t.scanning=true;t.last={rank:413,foundPage:17,season:158,region:'US'};
rank=335;calls=[];observed=await searchRegional(worker,'http://localhost:8789','US',t);assert.equal(observed.data.rows[0].rank,335);
rank=9999;calls=[];observed=await searchRegional(worker,'http://localhost:8789','US',t);assert.equal(observed.status,404);assert.deepEqual(observed.data.checkedPages,[1,2,3]);
processRegional(state,'US',observed);assert.equal(t.hint,4);
fallback=true;observed=await searchRegional(worker,'http://localhost:8789','US',t);assert.equal(observed.status,503);
console.log('PASS fast rise/fall, ongoing scan recovery, bounded global sweep, stale fallback rejected');

// Scenario: AP resets first while old pages still respond from 158; the
// authority is current page 1, not the last-ranked December page.
let newSeason=159,phaseCalls=[];
const resetWorker={async fetch(req){
 const u=new URL(req.url),p=+u.searchParams.get('page'),pin=u.searchParams.get('season');phaseCalls.push({p,pin});
 let rows=p===1?[{rank:1,accountid:'EarlyPlayer'}]:[{rank:413,accountid:'Nagitololz'}];
 return new Response(JSON.stringify({region:'AP',seasonId:p===1?newSeason:158,totalPages:p===1?1:420,observedAt:Date.now(),isFallback:false,rows}));
}};
const resetTrack={hint:17,scanning:false,last:{rank:413,season:158,foundPage:17}};
let result=await searchRegional(resetWorker,'http://localhost:8789','AP',resetTrack);
assert.equal(result.status,404);assert.equal(result.data.seasonId,159);assert.deepEqual(phaseCalls,[{p:1,pin:null}]);
const emptyWorker={async fetch(req){return new Response(JSON.stringify({region:'AP',seasonId:159,totalPages:0,rows:[],observedAt:Date.now(),isFallback:false}))}};
result=await searchRegional(emptyWorker,'http://localhost:8789','AP',resetTrack);assert.equal(result.status,404);assert.equal(result.data.seasonId,159);assert.equal(result.data.totalPages,0);
const wrongSeasonWorker={async fetch(req){const p=+new URL(req.url).searchParams.get('page');return new Response(JSON.stringify({region:'AP',seasonId:p===1?159:158,totalPages:50,rows:[{rank:(p-1)*25+1,accountid:p===2?'Nagitololz':'Other'}],observedAt:Date.now(),isFallback:false}))}};
result=await searchRegional(wrongSeasonWorker,'http://localhost:8789','AP',resetTrack);assert.equal(result.status,404);assert.equal(result.data.seasonId,159);
console.log('PASS season-first regional scan rejects previous-season pages, handles one-row and empty new season without false trading');
const progressiveState=newRegions(),progressive=progressiveState.trackers.AP;
Object.assign(progressive,{hint:17,scanning:true,last:{rank:413,season:158,foundPage:17}});
const progressiveWorker={async fetch(req){const p=+new URL(req.url).searchParams.get('page'),rank=(p-1)*25+1;return new Response(JSON.stringify({region:'AP',seasonId:159,rows:[{rank,accountid:p===6?'Nagitololz':'Other'}],totalPages:10,observedAt:Date.now(),isFallback:false}))}};
result=await searchRegional(progressiveWorker,'http://localhost:8789','AP',progressive);assert.equal(result.status,404);assert.deepEqual(result.data.checkedPages,[1,2,3]);processRegional(progressiveState,'AP',result);
assert.equal(progressive.scanSeason,159);assert.equal(progressive.hint,4);
result=await searchRegional(progressiveWorker,'http://localhost:8789','AP',progressive);assert.equal(result.status,200);assert.equal(result.data.rows[0].rank,126);assert.equal(result.data.seasonId,159);
console.log('PASS new season progressive scan continues across polls even before first player match');

// When the default still exposes December, explicit current season may be an empty valid board.
const explicitCalls=[],explicitWorker={fetch:async req=>{const u=new URL(req.url),season=u.searchParams.has('season')?159:158;explicitCalls.push([u.searchParams.get('page'),u.searchParams.get('season')]);return Response.json({region:'US',seasonId:season,rows:season===159?[]:[{rank:1,accountid:'Nagitololz'}],totalPages:season===159?0:10,observedAt:Date.now(),isFallback:false})}};
const explicit=await searchRegional(explicitWorker,'http://localhost:8789','US',{hint:1,scanning:false,last:{season:158,rank:1,foundPage:1}},{minSeason:159});
assert.equal(explicit.status,404);assert.equal(explicit.data.seasonId,159);assert.deepEqual(explicitCalls,[['1',null],['1','159']]);
console.log('PASS explicit current season even when default remains historic; never return old rank as new');
