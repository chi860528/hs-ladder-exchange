import test from 'node:test';import assert from 'node:assert/strict';
import {collectRegion,collectProductTargets} from './collector.mjs';
import {advanceProducts,initializeProducts} from './products.mjs';
import {readFileSync} from 'node:fs';
const seed=JSON.parse(readFileSync('data/seed.json')),initial=JSON.parse(readFileSync('data/first-snapshot.json')).raw;
const t=Date.parse('2027-01-01T05:30:00+08:00');
const raw=(s=159)=>({AP:{season:s,at:t,rows:[{name:'Other',rank:1}],totalPages:30},NA:{season:158,at:t,rows:[],totalPages:500},EU:{season:159,at:t,rows:[],totalPages:1}});
const calls=[],mock=async(url)=>{const u=new URL(url),p=+u.searchParams.get('page'),r=u.searchParams.get('region'),season=r==='AP'?159:158;calls.push([r,p,u.searchParams.get('seasonId')]);let rank=(p-1)*25+1,name=p===13?'js5':p===18?'Shaxy':'Other';return Response.json({region:r,seasonId:season,leaderboard:{rows:[{rank,accountid:name}],pagination:{totalPages:r==='AP'?30:500}}})};
test('old season header probe avoids unused 9 deeper pages, new season still top 250',async()=>{
 calls.length=0;let old=await collectRegion('NA',mock,{minSeason:159});assert.equal(old.season,158);assert.equal(old.rows.length,1);assert.equal(old.oldSeasonProbe,true);assert.deepEqual(calls,[['US',1,null],['US',1,'159']]);
 calls.length=0;let active=await collectRegion('AP',mock,{minSeason:159});assert.equal(active.rows.length,10);assert.equal(active.oldSeasonProbe,false);assert.equal(calls.length,10);assert.ok(calls.slice(1).every(x=>x[2]==='159'));
});
test('bounded target search finds both previously top-250 stock and previous distant stock, advances cursor',async()=>{
 calls.length=0;let old=initializeProducts(seed,initial),a=await collectProductTargets(raw(),old,mock);assert.deepEqual(calls.map(x=>x[1]),[18,11,12]);assert.equal(a.extras.SHAXY.AP.rows[0].rank,426);assert.equal(a.extras.JS5.AP,undefined);assert.equal(a.scan.AP.nextPage,13);assert.equal(a.scan.NA,undefined);
 let b=await collectProductTargets(raw(),{...old,targetScan:a.scan},mock);assert.ok(b.scan.AP.checkedPages.includes(13));assert.equal(b.extras.JS5.AP.rows[0].rank,301);assert.equal(b.scan.AP.nextPage,15);assert.ok(calls.every(x=>x[0]==='AP'&&x[2]==='159'));
 // New-season cursor resets instead of carrying hundreds of old-season pages.
 let r=raw(160);const changed=await collectProductTargets(r,{...old,targetScan:{AP:{season:159,nextPage:29,cycle:4}}},async u=>{let v=await mock(u);let d=await v.json();d.seasonId=160;return Response.json(d)});assert.equal(changed.scan.AP.nextPage,13);assert.equal(changed.scan.AP.season,160);
 const saved=advanceProducts(seed,old,raw(),t,{},a.scan);assert.deepEqual(saved.targetScan,a.scan);
});

test('explicit 159 valid empty when defaults still 158; no fabricated ranks or extra pages',async()=>{
 const calls=[];const fetcher=async url=>{const u=new URL(url),season=u.searchParams.has('seasonId')?159:158,r=u.searchParams.get('region');calls.push([r,u.searchParams.get('page'),u.searchParams.get('seasonId')]);return Response.json({region:r,seasonId:season,leaderboard:{rows:season===159?[]:[{rank:1,accountid:'old player'}],pagination:{totalPages:season===159?0:500,totalSize:season===159?0:12500}}})};
 for(const region of ['NA','EU']){const d=await collectRegion(region,fetcher,{minSeason:159});assert.equal(d.season,159);assert.equal(d.rows.length,0);assert.equal(d.totalPages,0);assert.equal(d.explicitSeasonProbe,true);assert.equal(d.oldSeasonProbe,false);assert.equal(d.limit,0);}
 assert.deepEqual(calls.map(x=>x[2]),[null,'159',null,'159']);
 const corrupt=async u=>{const resp=await fetcher(u),d=await resp.json();if(d.seasonId===159)d.leaderboard.pagination.totalSize=37;return Response.json(d)};
 const old=await collectRegion('NA',corrupt,{minSeason:159});assert.equal(old.season,158);assert.equal(old.oldSeasonProbe,true);
});

test('expanded catalog rotates six different deep-page players and still scans unknown pages',async()=>{
 const catalog=Array.from({length:6},(_,i)=>({symbol:'TEST'+i,lookup:'Fixture'+i,quoteEngine:'ladder'}));
 const p={products:Object.fromEntries(catalog.map((x,i)=>[x.symbol,{regions:{AP:{rank:(20+i*2-1)*25+1}}}]))};
 const seen=new Set();
 for(let i=0;i<3;i++){
  const pages=[];
  const result=await collectProductTargets({AP:{at:t,season:159,rows:[],totalPages:100}},p,async u=>{
   const page=+new URL(u).searchParams.get('page');pages.push(page);
   const k=catalog.find((x,j)=>page===20+j*2);
   return Response.json({region:'AP',seasonId:159,leaderboard:{rows:[{rank:(page-1)*25+1,accountid:k?.lookup??'Unknown'}],pagination:{totalPages:100}}});
  },catalog);
  for(const [k,v] of Object.entries(result.extras))if(v.AP)seen.add(k);
  assert.ok(pages.length<=4&&pages.some(page=>page<20));
  p.targetScan=result.scan;
 }
 assert.equal(seen.size,6);
});

test('discovery still runs when the first two cursor slots already have named targets',async()=>{
 const catalog=Array.from({length:4},(_,i)=>({symbol:'TEST'+i,lookup:'Fixture'+i,quoteEngine:'ladder'}));
 const p={products:Object.fromEntries(catalog.map((x,i)=>[x.symbol,{regions:{AP:{rank:(11+i-1)*25+1}}}]))};
 const pages=[];
 const result=await collectProductTargets({AP:{at:t,season:159,rows:[],totalPages:100}},p,async u=>{
  const page=+new URL(u).searchParams.get('page');pages.push(page);
  const k=catalog.find((x,j)=>page===11+j);
  return Response.json({region:'AP',seasonId:159,leaderboard:{rows:[{rank:(page-1)*25+1,accountid:k?.lookup??'Unknown'}],pagination:{totalPages:100}}});
 },catalog);
 assert.deepEqual(pages,[11,12,13,14]);
});
