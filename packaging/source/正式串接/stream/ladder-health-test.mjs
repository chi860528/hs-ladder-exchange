import assert from 'node:assert/strict';
import {minimumSeason,ladderStatus} from './ladder-health.mjs';
import {searchRegional} from './rank-search.mjs';
import {newRegions} from './regions.mjs';
import worker from '../worker/index.js';
const feb=Date.parse('2027-02-01T00:00:00+08:00');
assert.equal(minimumSeason(feb-1),159);assert.equal(minimumSeason(feb),160);
assert.equal(minimumSeason(Date.parse('2028-01-01T00:00:00+08:00')),171);
const old=globalThis.fetch,calls=[];
try{
 globalThis.fetch=async incoming=>{
  const u=new URL(incoming),s=Number(u.searchParams.get('seasonId'))||159,region=u.searchParams.get('region');
  calls.push([region,s]);
  if(region==='US'&&s===159)throw Error('unavailable');
  if(region==='EU')return new Response(null,{status:503});
  const rows=s===159?[{accountid:'Nagitololz',rank:1}]:region==='AP'?[]:[{accountid:'Other',rank:1}];
  return Response.json({region,seasonId:s,leaderboard:{rows,pagination:{totalPages:rows.length,totalSize:rows.length}}});
 };
 const state=newRegions();
 for(const [region,status] of [['AP','empty'],['US','searching'],['EU','unavailable']]){
  const r=await searchRegional(worker,'http://localhost:8789',region,state.trackers[region],{minSeason:minimumSeason(feb)});
  const h=ladderStatus(region,r,feb);
  assert.equal(h.kind,status);assert.equal(h.rank,null);assert.equal(h.season,status==='unavailable'?null:160);
 }
 assert.deepEqual(calls,[['AP',159],['AP',160],['US',159],['US',160],['EU',159],['EU',160]]);
 const up=await searchRegional(worker,'http://localhost:8789','AP',{hint:1,scanSeason:161,scanning:true},{minSeason:160});
 assert.equal(up.data.seasonId,161);
}finally{globalThis.fetch=old}
console.log('PASS month floor, known later season, explicit queries, empty / not found / unavailable');

import {runInNewContext} from 'node:vm';
import {ladderScript} from './ladder-health.mjs';
const nodes={ladderClock:{},ladderHint:{}};
const clockContext={document:{getElementById:id=>nodes[id]},info:{
 at:Date.parse('2027-01-01T23:20:06+08:00'),quoteAt:Date.parse('2027-01-01T23:24:10+08:00'),
 floor:159,tradable:true,pollSeconds:15
}};
runInNewContext(ladderScript+'\ndrawLadder(info)',clockContext);
assert.match(nodes.ladderClock.textContent,/天梯 23:20:06.*報價 23:24:10/);
clockContext.info.tradable=false;
clockContext.info.issue='connection';
runInNewContext('drawLadder(info)',clockContext);
assert.match(nodes.ladderHint.textContent,/每 15 秒自動重試/);
console.log('PASS independent Taipei ladder and price clocks and poll interval');
