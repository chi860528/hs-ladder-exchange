import test from 'node:test';
import assert from 'node:assert/strict';
import {minimumSeason,supportCutoff} from './season.mjs';
import {SEED,INITIAL} from './generated.mjs';
import {initializeProducts,advanceProducts,publicProduct} from './products.mjs';
import {sanitizeSupport} from './support-publish.mjs';
import {advance,historyPoint} from './engine.mjs';
import {collectProductTargets,collectRegion} from './collector.mjs';
import {sanitizeLinkedMarket} from './linked-public.mjs';
import handler,{sourceStatus} from './handler.mjs';

const jan=Date.parse('2027-01-15T10:00:00+08:00'),feb=Date.parse('2027-02-01T00:00:00+08:00');
const members=SEED.members.filter(m=>m.country==='TW'&&m.type==='rank'&&!m.identityPolicy&&m.lookup!=='js5').slice(0,10);
const cohort=members.map((m,i)=>({name:m.lookup,rank:i+1}));
const rows=[...cohort,{name:'js5',rank:100},{name:'Shaxy',rank:99}];
const all=(at,season=minimumSeason(at))=>({AP:{season,at,rows}});
const initial=()=>initializeProducts(SEED,{});
const three=['JS5','SHAXY','TW10'];
const six=['NAGI','NAGIL','NAGIR',...three];
const heartbeat=(at,expiresAt)=>({
 at,listening:true,enabled:true,configured:six,monitoring:['JS5'],
 symbols:Object.fromEntries(six.map(k=>[k,{up:2,down:0,accounts:2,weightedUp:2,weightedDown:0,
 pressure:.5,adjustment:k==='NAGIL'||k==='NAGIR'?0:.01,...(expiresAt?{expiresAt}:{})}]))
});
function started(at,expiresAt){
 const a=advanceProducts(SEED,initial(),all(at-1000),at-1000);
 const boost={...sanitizeSupport(heartbeat(at,expiresAt),at),fresh:true};
 return advanceProducts(SEED,a,all(at),at,{},null,boost);
}

test('Taipei calendar sets a minimum season only, including year rollover',()=>{
 assert.deepEqual([minimumSeason(feb-1),minimumSeason(feb),minimumSeason(Date.parse('2028-01-01T00:00:00+08:00'))],[159,160,171]);
 const a=advanceProducts(SEED,initial(),all(feb-1),feb-1);
 assert.equal(publicProduct(a,'JS5',feb).status,'stale');
 const b=advanceProducts(SEED,a,all(feb,159),feb);
 for(const k of three){
  assert.equal(b.products[k].status,'stale');
  assert.deepEqual(b.products[k].history,a.products[k].history);
 }
});

test('default endpoint error tries exact official season, wrong realm cannot open',async()=>{
 const fixture=region=>async u=>{
  if(!u.searchParams.has('seasonId'))return Response.json({},{status:503});
  return Response.json({seasonId:160,region,leaderboard:{rows:[],pagination:{totalPages:0,totalSize:0}}});
 };
 const current=await collectRegion('NA',fixture('US'),{minSeason:160});
 assert.equal(current.season,160);assert.equal(current.explicitSeasonProbe,true);
 assert.ok((await collectRegion('NA',fixture('EU'),{minSeason:160})).error);
});

test('both known pages pinned every cycle while the rotating search stays bounded',async()=>{
 const p=initial();p.products.JS5.references.AP={rank:301};p.products.SHAXY.references.AP={rank:436};
 const mock=async u=>{
  const page=Number(u.searchParams.get('page')),rank=(page-1)*25+1;
  return Response.json({seasonId:159,region:'AP',leaderboard:{rows:[{accountid:page===13?'js5':page===18?'Shaxy':'Other',rank}],pagination:{totalPages:300}}});
 };
 for(let i=0;i<12;i++){
  const out=await collectProductTargets({AP:{season:159,at:jan,rows:[],totalPages:300}},p,mock);
  assert.ok(out.extras.SHAXY.AP&&out.extras.JS5.AP);
  assert.ok(out.scan.AP.checkedPages.length<=4);
  p.targetScan=out.scan;
 }
});

test('fresh newly verified server alone admits a neutral anchor without changing the locked ETF selection',()=>{
 const legacySeed={...SEED,members:SEED.members.map(m=>({...m,verifiedServers:['AP']}))};
 const a=advanceProducts(legacySeed,initial(),all(jan),jan);
 const b=advanceProducts(legacySeed,a,{NA:{...all(jan+1).AP}},jan+1);
 for(const k of three){
  assert.equal(b.products[k].price,a.products[k].price);
  assert.equal(b.products[k].history.length,2);
  assert.deepEqual(b.products[k].history[0],a.products[k].history[0]);
 }
 for(const k of ['JS5','SHAXY']){
  assert.deepEqual(b.products[k].fair.eligible,['AP','NA']);
  assert.equal(b.products[k].status,'partial');
 }
 assert.deepEqual(b.products.TW10.constituents.map(c=>c.id),a.products.TW10.constituents.map(c=>c.id));
 assert.ok(b.products.TW10.constituents.every(c=>c.fair.eligible.includes('NA')));
 const c=advanceProducts(legacySeed,b,all(jan+2),jan+2);
 for(const k of three)assert.equal(c.products[k].price,b.products[k].price);
 for(const k of ['JS5','SHAXY'])assert.equal(c.products[k].status,'partial');
});

test('TW10 accepts a verified deep-page candidate, repairs a legacy wrong-month selection',()=>{
 const raw=all(jan);raw.AP.rows=cohort.slice(0,9);
 const extra={JS5:{AP:{at:jan,season:159,rows:[{name:'js5',rank:251}]}}};
 const a=advanceProducts(SEED,initial(),raw,jan,extra);
 assert.equal(a.products.TW10.coverage,10);
 a.products.TW10.selectionMonth='2027-02';
 const b=advanceProducts(SEED,a,all(feb),feb);
 assert.equal(b.products.TW10.selectionSeason,160);
 assert.equal(b.products.TW10.coverage,10);
 assert.equal(b.products.TW10.price,a.products.TW10.price);
});

test('heartbeat discloses per-product monitoring and rejects impossible expiry metadata',()=>{
 const a=started(jan),s={...sanitizeSupport(heartbeat(jan),jan),fresh:true};
 assert.equal(publicProduct(a,'JS5',jan,s).popularity.listening,true);
 assert.equal(publicProduct(a,'TW10',jan,s).popularity.listening,false);
 assert.throws(()=>sanitizeSupport(heartbeat(jan,jan+86400001),jan));
 assert.throws(()=>sanitizeSupport({...heartbeat(jan),monitoring:['OTHER']},jan));
 const old=heartbeat(jan);delete old.monitoring;
 assert.deepEqual(sanitizeSupport(old,jan).monitoring,six);
});

test('heartbeat outage holds adjustment with a deadline and no synthetic ticker or candle',()=>{
 const limit=jan+3600000,initial=started(jan,limit),held=advanceProducts(SEED,initial,all(jan+121000),jan+121000);
 const paused=advanceProducts(SEED,held,{},limit),resumed=advanceProducts(SEED,paused,all(limit+1),limit+1);
 for(const k of three){
  assert.equal(publicProduct(initial,k,jan).supportState,'live');
  assert.equal(publicProduct(held,k,jan+121000).supportState,'held');
  assert.equal(publicProduct(paused,k,limit).supportState,'expired');
  assert.equal(paused.products[k].price,101);assert.deepEqual(paused.products[k].history,held.products[k].history);
  assert.equal(resumed.products[k].price,100);assert.equal(resumed.products[k].supportAdjustment,0);
 }
});

test('legacy heartbeat expires by 24h or Taipei Monday, no reset of prices or history without ranks',()=>{
 const sunday=Date.parse('2027-01-03T23:59:00+08:00');
 for(const [at,limit] of [[jan,jan+86400000],[sunday,sunday+60000]]){
  assert.equal(supportCutoff(at),limit);
  const a=started(at),b=advanceProducts(SEED,a,all(limit),limit);
  for(const k of three){assert.equal(a.products[k].price,101);assert.equal(b.products[k].price,100);assert.equal(b.products[k].history.length,3)}
 }
});

test('new season carries the close once, without applying the old expired premium again',()=>{
 const a=started(jan),b=advanceProducts(SEED,a,all(feb),feb),c=advanceProducts(SEED,b,all(feb+1),feb+1);
 for(const k of three){
  assert.equal(b.products[k].price,101);assert.equal(b.products[k].carryAt,feb);
  assert.equal(b.products[k].supportAdjustment,0);assert.equal(c.products[k].price,100);
  assert.equal(c.products[k].carryAt,undefined);
 }
});

test('old linked feed stays historical and repeat source times cannot mint leveraged bars',()=>{
 const feed={season:159,observedAt:feb-1000,quoteAt:feb-1000,long:{price:100},fresh:true};
 assert.equal(sanitizeLinkedMarket({syncedAt:feb,feed},feb).feed.fresh,false);
 const linked={price:100,season:159,fresh:true,at:jan,ranks:{AP:60}};
 const a=advance(SEED,INITIAL,{},linked,jan,{fairness:true,formalOpen:true});
 const b=advance(SEED,a,{},linked,jan+300000);
 assert.equal(historyPoint(SEED,a).leveraged.v,54.08);
 assert.equal(historyPoint(SEED,b).leveraged,null);assert.equal(b.leveraged.price,54.08);
});

test('health distinguishes verified empty regions from stale or unavailable sources',()=>{
 const regions=Object.fromEntries(['AP','NA','EU'].map(k=>[k,{status:'observed',season:159,rows:0,at:jan}]));
 const state={regionObservations:regions};
 assert.equal(sourceStatus(state,jan).ok,true);
 assert.equal(sourceStatus(state,jan+720000).collector,'stale');
 regions.NA.status='unavailable';assert.equal(sourceStatus(state,jan).collector,'partial');
 assert.equal(sourceStatus(state,feb).ok,false);
});

test('direct public order book is confined to stock pages and just its exact path',async()=>{
 for(const path of ['/','/stocks','/studio',...six.map(k=>'/stock/'+k)]){
  const response=await handler.fetch(new Request('https://offline.invalid'+path),{},null);
  assert.equal(response.status,path==='/studio'?503:200);
  const policy=response.headers.get('content-security-policy');
  const connect=policy.split(';').map(x=>x.trim()).find(x=>x.startsWith('connect-src'));
  const expected="connect-src 'self'"+(path.startsWith('/stock/')?' https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book':'');
  if(path==='/studio')assert.ok(!policy.includes('chatgpt.site'));
  else assert.equal(connect,expected);
 }
});

test('new broad snapshot does not refresh a replayed deep-page observation',()=>{
 const extra={SHAXY:{AP:{at:jan,season:159,rows:[{name:'Shaxy',rank:436}]}}};
 const raw=at=>({AP:{season:159,at,rows:cohort}});
 const a=advanceProducts(SEED,initial(),raw(jan),jan,extra);
 const b=advanceProducts(SEED,a,raw(jan+300000),jan+300000,extra);
 assert.equal(a.products.SHAXY.status,'active');assert.equal(b.products.SHAXY.status,'stale');
 assert.deepEqual(a.products.SHAXY.history,b.products.SHAXY.history);
});

test('a newer heartbeat between scheduled observations does not falsely signal disconnection',()=>{
 const a=started(jan),s={...sanitizeSupport(heartbeat(jan+180000),jan+180000),fresh:true};
 assert.equal(publicProduct(a,'JS5',jan+180000,s).supportState,'live');
 assert.equal(publicProduct(a,'JS5',jan+180000,null).supportState,'held');
});
