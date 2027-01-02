import test from 'node:test';
import assert from 'node:assert/strict';
import {SEED,INITIAL} from './generated.mjs';
import {advance,readIndices,publicSummary} from './engine.mjs';
import {discover,discoveryView} from './discovery.mjs';
import {advanceProducts,initializeProducts} from './products.mjs';
import {rankMove} from './fairness-proposal.mjs';
import {startFair,stepFair} from './fairness-state.mjs';

// All ordered partitions of {AP,NA,EU}: 6 sequential, 6 two-batch,
// and 1 simultaneous arrival. Names are synthetic; no live state or network.
const servers=['AP','NA','EU'];
const partitions=remaining=>{
 if(!remaining.length)return [[]];
 const out=[];
 for(let mask=1;mask<(1<<remaining.length);mask++){
  const first=remaining.filter((_,i)=>mask&(1<<i));
  const rest=remaining.filter((_,i)=>!(mask&(1<<i)));
  for(const suffix of partitions(rest))out.push([first,...suffix]);
 }
 return out;
};
const orders=partitions(servers),t=Date.parse('2027-01-02T09:00:00+08:00'),step=300000;
assert.equal(orders.length,13);
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-8,label+': '+a+' != '+b);
const sorted=a=>servers.filter(s=>a.includes(s));
const board=(rows,at,season=159)=>({at,season,rows,totalSize:rows.length,totalPages:Math.ceil(rows.length/25)});
function boards(active,name,ranks,at,season=159,collision=null){
 return Object.fromEntries(servers.map(s=>{
  if(!active.includes(s))return [s,board([],at,season)];
  const n=ranks[s];
  const rows=Array.from({length:n},(_,i)=>({name:i===n-1?name:'Fixture-'+s+'-'+i,rank:i+1}));
  if(collision===s)rows.push({name,rank:n+1});
  return [s,board(rows,at,season)];
 }));
}
const logged=x=>JSON.parse(JSON.stringify(x));
function advanceRoster(base,raw,at,evidence){
 const found=discover(base,raw,at,evidence);
 const state=advance(found.seed,found.state,raw,null,at,{formalOpen:true,fairness:true});
 state.discovery=found.discovery;
 return logged({...found,state});
}
for(const [i,order] of orders.entries()){
 for(const legacy of [false,true])test('constituent matrix '+(legacy?'old metadata':'new player')+' '+order.map(s=>s.join('+')).join(' → '),()=>{
  const name='MatrixPlayer'+i,initial={seed:SEED,roster:{members:SEED.members,retired:{}},state:INITIAL,revision:0,stateAt:null};
  const evidence=[{name,server:order[0][0],country:'TW',season:159,at:t}];
  const ranks={AP:100,NA:110,EU:120};
  let base=initial,active=[],at=t,id=null,prior=null;
  for(const group of order){
   active.push(...group);
   const raw=boards(active,name,ranks,at);
   base=advanceRoster(base,raw,at,evidence);
   const roster=base.roster.members.filter(m=>m.lookup===name);
   assert.equal(roster.length,1,'exact ID must be one constituent');
   id??=roster[0].id;assert.equal(roster[0].id,id);assert.equal(roster[0].country,'TW');
   const m=base.state.members.find(m=>m.id===id);
   assert.deepEqual(m.fair.eligible,sorted(active));assert.equal(m.id,id);
   assert.equal(base.roster.members.length,initial.roster.members.length+1);
   near(m.value,prior??100,'neutral region admission');
   const listed=discoveryView(base.state.discovery,base.roster,at,evidence).rows.filter(r=>r.name===name);
   assert.equal(listed.length,active.length);assert.ok(listed.every(r=>r.id===id));
   // Compare each new join against previous effective move, not just IPO 100.
   at+=step;
   const mover=active[0];ranks[mover]--;
   base=advanceRoster(base,boards(active,name,ranks,at),at,evidence);
   const after=base.state.members.find(m=>m.id===id);
   assert.ok(after.value>m.value);
   prior=after.value;
   if(legacy){
    // Old DB rows may still have the field as audit provenance. It must
    // never restrict later pricing; replay it after every arrival.
    const patched=base.roster.members.map(m=>m.id===id?{...m,verifiedServers:[active[0]]}:m);
    base={...base,roster:{...base.roster,members:patched},seed:{...base.seed,members:patched}};
   }
   at+=step;
  }
  assert.deepEqual(sorted(active),servers);
  const before=base.state.members.find(m=>m.id===id),divisors=base.state.divisors;
  // Whole API realm outage and a genuine same-realm duplicate are not
  // ranking movements; hold last confirmed values and protect valid realms.
  const colliding=active[1],missing=active[2],raw=boards(active,name,ranks,at,159,colliding);
  raw[missing]={error:'fixture outage'};
  base=advanceRoster(base,raw,at,evidence);
  const m=base.state.members.find(m=>m.id===id);
  assert.equal(m.regions[colliding].status,'identity-ambiguous');
  assert.equal(m.regions[colliding].rank,ranks[colliding]);
  assert.equal(m.regions[missing].status,'stale');
  assert.deepEqual(m.fair.eligible,servers);near(m.value,before.value,'outage and conflict');
  assert.deepEqual(base.state.divisors,divisors);
  assert.equal(publicSummary(base.seed,base.state).members.filter(m=>m.lookup===name).length,1);
  // Rolling into a new season must not rewrite the old price; first current
  // realm is 100%, arrival of the other two is once again neutral.
  let feb=Date.parse('2027-02-01T00:10:00+08:00');
  const first=order.at(-1)[0];
  base=advanceRoster(base,boards([first],name,ranks,feb,160),feb,evidence);
  const f=base.state.members.find(m=>m.id===id);near(f.value,m.value,'month bridge');
  assert.deepEqual(f.fair.eligible,[first]);
  feb+=step;base=advanceRoster(base,boards(servers,name,ranks,feb,160),feb,evidence);
  const e=base.state.members.find(m=>m.id===id);near(e.value,f.value,'new month other realms');
  assert.deepEqual(e.fair.eligible,servers);assert.equal(e.id,id);
 });
}

const cohort=SEED.members.filter(m=>m.country==='TW'&&m.type==='rank'&&!m.identityPolicy).slice(0,10);
for(const order of orders)test('locked TW10 matrix '+order.map(s=>s.join('+')).join(' → '),()=>{
 const seed={...SEED,members:SEED.members.map(m=>({...m,verifiedServers:['AP']}))};
 const chosen=cohort.map(m=>m.id).sort();
 let p=initializeProducts(seed,{}),active=[],at=t;
 for(const group of order){
  active.push(...group);
  const raw=Object.fromEntries(active.map(s=>[s,board(cohort.map((m,i)=>({name:m.lookup,rank:i+1})),at)]));
  p=advanceProducts(seed,p,raw,at);const etf=p.products.TW10;
  assert.deepEqual(etf.constituents.map(c=>c.id).sort(),chosen);
  assert.ok(etf.constituents.every(c=>JSON.stringify(c.fair.eligible)===JSON.stringify(sorted(active))));
  near(etf.fundamentalPrice,100,'ETF neutral admission');
  at+=step;
 }
});

// A standalone pricing grid covers values and weight effects independently
// of the roster fixture. All ranks are deterministic and range beyond top250.
for(const order of orders)test('pricing weight / daily cap matrix '+order.map(s=>s.join('+')).join(' → '),()=>{
 let at=t,active=[],state=null;
 for(const group of order){
  active.push(...group);
  const incoming=Object.fromEntries(active.map(s=>[s,{rank:1000,at,season:159}]));
  if(!state)state=startFair({price:100,at,observations:incoming});
  else{
   const prev=state;state=stepFair(logged(state),incoming,at);
   near(state.value,prev.value,'no mechanical move');
  }
  assert.deepEqual(state.eligible,sorted(active));
  at+=step;
 }
 const a=stepFair(state,{EU:{rank:999,at,season:159}},at);
 near(Math.log(a.value/state.value),rankMove(1000,999,{qualifying:true}).raw/3,'third realm equal weight');
 let saturated=stepFair(a,Object.fromEntries(servers.map(s=>[s,{rank:1,at:at+step,season:159}])),at+step);
 assert.ok(saturated.value<=103+1e-9);
 const repeat=stepFair(logged(saturated),{},at+2*step);near(repeat.value,saturated.value,'no stale catch-up');
});
