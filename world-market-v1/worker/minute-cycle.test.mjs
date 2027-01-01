// Real Worker entry points, ephemeral D1-compatible storage, synthetic Twitch
// aggregates and deterministic ladder responses. No external I/O.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker from './handler.mjs';
import {SEED} from './generated.mjs';

const minute=60000,start=Date.parse('2027-01-01T13:20:05+08:00');
const symbols=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
const key='M'.repeat(43);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
function storage(db){
 function prepare(sql,args=[]){
  return {
   bind:(...params)=>prepare(sql,params),
   first:async()=>db.prepare(sql).get(...args)??null,
   all:async()=>({results:db.prepare(sql).all(...args)}),
   run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})
  };
 }
 return {prepare,async batch(list){
  db.exec('BEGIN');
  try{
   const results=[];
   for(const op of list)results.push(await op.run());
   db.exec('COMMIT');
   return results;
  }catch(error){db.exec('ROLLBACK');throw error}
 }};
}
function heartbeat(at,count){
 const rows=Object.fromEntries(symbols.map((k,i)=>{
  const up=i%2===0?count:0,down=count-up,pressure=(up-down)/(2+count);
  return [k,{up,down,accounts:count,weightedUp:up,weightedDown:down,pressure,adjustment:.02*pressure}];
 }));
 return {at,enabled:true,listening:true,configured:symbols,monitoring:symbols,symbols:rows,
  audit:{paired:symbols,redeemable:symbols,add:symbols,update:symbols,checkedAt:at,
   signalAt:at,connectedAt:start,counted:Object.fromEntries(symbols.map(k=>[k,count]))}};
}

test('six prices advance every minute, actual AP US EU collection stays on the five-minute clock',async t=>{
 const db=new DatabaseSync(':memory:');
 const realNow=Date.now,realFetch=globalThis.fetch;
 t.after(()=>{Date.now=realNow;globalThis.fetch=realFetch;db.close()});
 db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
 const env={DB:storage(db),STOCK_PUBLISH_HASH:createHash('sha256').update(key).digest('hex')};
 const taiwan=SEED.members.filter(m=>m.country==='TW'&&m.type==='rank'&&!m.identityPolicy&&
  (!m.verifiedServers||m.verifiedServers.includes('AP'))&&!['js5','Shaxy','Nagitololz'].includes(m.lookup))
  .slice(0,10).map(m=>m.lookup);
 assert.equal(new Set(taiwan).size,10);
 const names=['Nagitololz','js5','Shaxy',...taiwan],requests=[];
 let now=start;
 Date.now=()=>now;
 globalThis.fetch=async input=>{
  const url=new URL(input),region=url.searchParams.get('region');
  requests.push(region);
  assert.equal(url.hostname,'hearthstone.blizzard.com');
  assert.equal(url.searchParams.get('page'),'1');
  const rows=region==='AP'?names.map((accountid,i)=>({accountid,rank:i+1})):[];
  return Response.json({region,seasonId:159,leaderboard:{rows,pagination:{totalPages:rows.length?1:0,totalSize:rows.length}}});
 };
 async function call(path,options){
  const tasks=[];
  const response=await worker.fetch(new Request('https://cycle.invalid/api/'+path,options),env,{waitUntil:p=>tasks.push(p)});
  for(const job of tasks)await job;
  assert.equal(response.status,200,path);
  return response.json();
 }
 async function run(scheduledTime=now){
  const pending=[];
  await worker.scheduled({scheduledTime},env,{waitUntil:job=>pending.push(job)});
  for(const job of pending)await job;
 }
 const snapshot=()=>Promise.all(['market','summary','ticker','products'].map(path=>call(path)));
 const scans=['AP','US','EU'];
 await run();
 assert.deepEqual(requests,scans);
 const initial=await snapshot();
 assert.equal(initial[0].feed.long.price,100);
 assert.equal(initial[0].feed.inverse.price,100);
 assert.equal(initial[1].linked.price,54.08);
 for(const k of symbols.slice(3))assert.equal(initial[3].products[k].price,100);
 const prices=[54.08];
 for(let i=1;i<=4;i++){
  now=start+i*minute+(i===2?13000:0);
  const support=heartbeat(now,i);
  const receipt=await call('support-publish',{method:'POST',headers:{
   Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(support)});
  assert.equal(receipt.ok,true);
  assert.deepEqual((await call('support')).verified,symbols);
  if(i===2){
   // Missing cron. The signed heartbeat repairs exactly one quote; a late
   // scheduled invocation and the next real heartbeat cannot price it again.
   assert.equal((await call('market')).feed.quoteAt,now);
   const later=now+18000;
   now=later;
   await run();
   const repeat=await call('support-publish',{method:'POST',headers:{
    Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(heartbeat(now,9))});
   assert.equal(repeat.ok,true);
   now-=18000;
  }else await run();
  const [m,s,ticker,p]=await snapshot();
  const a=.02*i/(2+i);
  const long=100*(1+a),inverse=100*(1-a)*(1+a),lever=54.08*(1+2*a)*(1-a);
  prices.push(lever);
  assert.deepEqual(requests,scans);
  assert.equal(m.feed.fresh,true);assert.equal(ticker.fresh,true);
  assert.equal(m.feed.observedAt,start);
  assert.equal(s.ladderAt,start);assert.equal(p.ladderAt,start);
  assert.deepEqual(s.regionObservations,initial[1].regionObservations);
  assert.deepEqual(m.feed.regions,initial[0].feed.regions);
  for(const stamp of [m.syncedAt,m.feed.quoteAt,s.asOf,s.linked.at,p.asOf,
    m.leveragedSummary.linked.at,ticker.nagi2.observedAt,ticker.quote.quoteAt])assert.equal(stamp,now);
  for(const price of [m.feed.long.price,ticker.quote.market.price])near(price,long);
  for(const price of [m.feed.inverse.price,ticker.quote.inverse.price])near(price,inverse);
  for(const price of [s.linked.price,m.leveragedSummary.linked.price,ticker.nagi2.price])near(price,lever);
  assert.equal(ticker.nagi2.status,'fresh');
  assert.equal(m.feed.points.length,i+1);
  for(const k of symbols.slice(3)){
   const x=p.products[k];
   assert.equal(x.status,'active');assert.equal(x.ladderAt,start);
   assert.equal(x.at,now);assert.equal(x.asOf,now);
   near(x.price,100*(1+support.symbols[k].adjustment));
   assert.equal(x.history.length,i+1);
   assert.equal(x.history.at(-1).v,x.price);
  }
 }
 // A duplicate delivery and a late replay of the previous full collection
 // may neither append another candle nor cause an extra ladder request.
 const before=await snapshot(),last=now;
 now+=7000;
 await run(last);
 await run(start);
 assert.deepEqual(requests,scans);
 const replay=await snapshot();
 assert.equal(replay[0].feed.quoteAt,last);
 assert.deepEqual(replay[0].feed.points,before[0].feed.points);
 assert.deepEqual(replay[3].products.TW10.history,before[3].products.TW10.history);
 const five=await call('history?range=5');
 assert.deepEqual(five.points.filter(x=>x.at>=start).map(p=>p.at),[start,last]);
 const history=await call('history?range=1');
 const ticks=history.points.filter(x=>x.at>=start);
 assert.deepEqual(ticks.map(p=>p.at),prices.map((_,i)=>start+i*minute+(i===2?13000:0)));
 for(const [i,point] of ticks.entries())near(point.leveraged.v,prices[i]);
 // A real rank change is applied only on the next full collection.
 [names[0],names[1]]=[names[1],names[0]];
 now=start+5*minute;
 await run();
 assert.deepEqual(requests,[...scans,...scans]);
 const [m,s,ticker,p]=await snapshot();
 assert.equal(m.feed.observedAt,now);assert.equal(m.feed.points.length,6);
 assert.equal(s.ladderAt,now);assert.equal(p.ladderAt,now);
 assert.equal(ticker.quote.rank,2);
 assert.equal(p.products.JS5.regions.AP.rank,1);
 assert.equal(p.products.JS5.history.length,6);
});
