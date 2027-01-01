import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{poll} from './handler.mjs';
import {overlaySnapshot} from './overlay.mjs';
import {advanceNative} from './native-quote.mjs';
import {SEED,INITIAL} from './generated.mjs';
import {advance,publicSummary} from './engine.mjs';

const t0=Date.parse('2027-01-01T13:20:05+08:00');
const board=(at,rank)=>({AP:{at,season:159,rows:[{rank,name:'Nagitololz'}]}});
test('daily 2x and -1x reset against the prior close and compound across days',()=>{
 let state=INITIAL,n=null,last;
 for(const [i,rank] of [1,17,9,4,35].entries()){
  const now=t0+i*86400000,raw=board(now,rank);
  n=advanceNative(n,raw,now);
  state=advance(SEED,state,raw,n.linked,now,{fairness:true,formalOpen:true});
  const L=publicSummary(SEED,state).linked;
  const prices=[n.feed.long.price,n.feed.inverse.price,L.price];
  if(!last)assert.deepEqual(prices,[100,100,54.08]);
  else{
   const r=prices[0]/last[0]-1;
   assert.ok(Math.abs(prices[1]/last[1]-1+r)<1e-9);
   assert.ok(Math.abs(prices[2]/last[2]-1-2*r)<1e-9);
  }
  assert.deepEqual([L.stockExposure,L.indexExposure,L.status],[2,0,'active']);
  last=prices;
 }
});
test('scheduled AP first-place alone lists all three on one clock. A drop-out pauses all three and resumption never reissues',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
 function stmt(sql,args=[]){return {bind(...a){return stmt(sql,a)},async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}
 const env={DB:{prepare:stmt,async batch(xs){db.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}}};
 const realNow=Date.now,realFetch=globalThis.fetch;
 let now=t0,valid=true;
 Date.now=()=>now;
 globalThis.fetch=async url=>{
  const u=new URL(url);assert.equal(u.hostname,'hearthstone.blizzard.com');
  const region=u.searchParams.get('region'),rows=region==='AP'&&valid?[{accountid:'Nagitololz',rank:1}]:[];
  return Response.json({region,seasonId:159,leaderboard:{pagination:{totalSize:rows.length,totalPages:rows.length},rows}});
 };
 const get=async path=>(await worker.fetch(new Request('https://example.invalid'+path),env)).json();
 try{
  assert.equal(await poll(env),true);
  now+=305000;
  const m=await get('/api/market'),s=await get('/api/summary'),p=await get('/api/products');
  assert.deepEqual([m.source,m.syncedAt,m.feed.fresh,m.feed.long.price,m.feed.inverse.price],['official-ladder-v1',t0,true,100,100]);
  const ticker=await get('/api/ticker');
  assert.deepEqual([ticker.quote.primaryRegion,ticker.quote.rank],['AP',1]);
  assert.deepEqual([ticker.source,ticker.quote.market.price,ticker.quote.inverse.price,ticker.nagi2.price,ticker.nagi2.observedAt,ticker.quote.quoteAt,ticker.fresh],['official-ladder-v1',100,100,54.08,t0,t0,true]);
  const overlay=await worker.fetch(new Request('https://example.invalid/overlay'),env);
  assert.equal(overlay.status,200);assert.match(await overlay.text(),/official-ladder-v1/);
  assert.equal(m.feed.regions[0].rank,1);assert.equal(m.feed.regions[1].rank,null);
  assert.deepEqual([s.linked.phase,s.linked.at,s.linked.price,s.linked.quoteSeason],['listed',t0,54.08,159]);
  assert.equal(s.members.find(x=>x.id==='H037').ranks.AP.rank,1);
  for(const item of Object.values(p.products))assert.equal(item.phase,'pre-ipo');
  assert.doesNotMatch(JSON.stringify(m),/appliedLogs|discovery|personal|fairPricing/);
  valid=false;assert.equal(await poll(env),true);
  const no=await get('/api/market');assert.equal(no.feed.fresh,false);assert.equal(no.syncedAt,t0);assert.equal((await get('/api/ticker')).fresh,false);
  assert.equal((await get('/api/summary')).linked.status,'stale');
  now+=300000;valid=true;assert.equal(await poll(env),true);
  const back=await get('/api/summary');assert.deepEqual(back.linked.listing,s.linked.listing);
  assert.equal(back.linked.status,'active');now+=480000;
  assert.equal((await get('/api/summary')).linked.status,'active');
  assert.equal((await get('/health')).listing.leveraged,'active');
  now++;
  assert.equal((await get('/api/summary')).linked.status,'stale');
  const health=await get('/health');
  assert.equal(health.listing.leveraged,'stale');
  assert.equal(health.listing.spot,'active');
  now+=240000;
  assert.equal((await get('/api/market')).feed.fresh,false);
 }finally{globalThis.fetch=realFetch;Date.now=realNow;db.close()}
});

test('missing price data does not undo a listing or report an IPO indication',()=>{
 const empty=overlaySnapshot({leveraged:{listing:{seriesId:'NAGI2-IPO-2027'}}},t0);
 assert.equal(empty.nagi2.phase,'unknown');assert.equal(empty.nagi2.price,null);assert.equal(empty.fresh,false);
});

test('daily title has space below the tabs for spot and inverse without moving the quote view',async()=>{
 for (const symbol of ['NAGI','NAGIR']){
  const page=await worker.fetch(new Request('https://example.invalid/stock/'+symbol),{});
  const html=await page.text();
  assert.ok(html.includes('#klineView{padding-top:16px}'));
  assert.ok(html.includes('@media(max-width:640px){#klineView{padding-top:12px}}'));
  assert.ok(html.includes('id="klineView" role="tabpanel" hidden><div class="row"><h2 id="chartTitle"'));
 }
});
