import test from 'node:test';
import assert from 'node:assert/strict';
import {startFair,stepFair,continuityDivisor} from './fairness-state.mjs';
import {rankMove} from './fairness-proposal.mjs';
const t=Date.UTC(2026,11,31,14,0),jan=Date.UTC(2026,11,31,16,0);
const r=(rank,at=t,season=158)=>({rank,at,season});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
const start=(o,price=168.82)=>startFair({price,at:t,observations:o});
test('same rank price and index preserved on bridge',()=>{let s=start({AP:r(20),NA:r(1000)});let x=stepFair(s,{AP:r(20,t+1),NA:r(1000,t+1)},t+1);near(x.value,s.value);near(2800/continuityDivisor(2800,10005.5),10005.5)});
test('new season missing, first new rank no jump; subsequent improvement moves',()=>{let s=start({AP:r(20),NA:r(1000)});let x=stepFair(s,{},jan+1);near(x.value,s.value);x=stepFair(x,{AP:r(200,jan+2000,159)},jan+2000);near(x.value,s.value);x=stepFair(x,{AP:r(100,jan+3000,159)},jan+3000);assert.ok(x.value>s.value);assert.deepEqual(x.eligible,['AP']);let y=stepFair(x,{NA:r(2,jan+4000,159)},jan+4000);near(x.value,y.value);assert.deepEqual(y.eligible,['AP','NA'])});
test('oscillation no tick compounding, missing carry, restart persistence',()=>{let s=start({AP:r(51)});s=stepFair(s,{AP:r(51,jan+1,159)},jan+1);for(let i=2;i<200;i++){s=stepFair(JSON.parse(JSON.stringify(s)),{AP:r(i%2===0?49:51,jan+i,159)},jan+i)}near(s.value,168.82);let x=stepFair(s,{AP:r(49,jan+201,159)},jan+201);assert.ok(x.value>s.value);near(stepFair(x,{},jan+202).value,x.value)});
test('new verified server joins at once, without diluting already earned returns',()=>{
 const d=Date.UTC(2027,0,2,1),obs=(rank,at)=>r(rank,at,159);
 const initial=startFair({price:100,at:d,observations:{AP:obs(20,d)}});
 const moved=stepFair(initial,{AP:obs(10,d+1000)},d+1000);
 const joined=stepFair(moved,{AP:obs(10,d+2000),NA:obs(24,d+2001)},d+2001);
 near(joined.value,moved.value);
 assert.deepEqual(joined.eligible,['AP','NA']);
 near(joined.appliedLogs.NA??0,0);
 const next=stepFair(joined,{NA:obs(20,d+3000)},d+3000);
 const expected=rankMove(24,20,{qualifying:true}).raw/2;
 near(Math.log(next.value/joined.value),expected);
 const eu=stepFair(JSON.parse(JSON.stringify(next)),{EU:obs(50,d+4000)},d+4000);
 near(eu.value,next.value);assert.deepEqual(eu.eligible,['AP','NA','EU']);
 const same=stepFair(eu,{AP:obs(10,d+5000),NA:obs(20,d+5000),EU:obs(50,d+5000)},d+5000);
 near(same.value,eu.value);
 assert.deepEqual(stepFair(same,{},d+6000).eligible,eu.eligible);
 const third=stepFair(same,{EU:obs(45,d+7000)},d+7000);
 near(Math.log(third.value/same.value),rankMove(50,45,{qualifying:true}).raw/3);
});
test('existing unweighted observation becomes eligible only on a new verified observation, no stale or duplicate join',()=>{
 const d=Date.UTC(2027,0,2,1),obs=(rank,at)=>r(rank,at,159);
 const a=startFair({price:97,at:d,observations:{AP:obs(6,d)}});
 // V34.1.2 persisted the newly observed NA rank but did not include it.
 a.observations.NA=obs(24,d+1000);a.at=d+1000;
 const expired=stepFair(a,{NA:obs(24,d+1000),EU:obs(3,d-13*60000)},d+2000);
 assert.deepEqual(expired.eligible,['AP']);near(expired.value,97);
 const b=stepFair(expired,{NA:obs(24,d+3000)},d+3000);
 assert.deepEqual(b.eligible,['AP','NA']);near(b.value,97);
});
test('simultaneous existing move and newcomer apply old weight before neutral join; daily cap cannot reset',()=>{
 const d=Date.UTC(2027,0,2,1),obs=(rank,at)=>r(rank,at,159);
 const a=startFair({price:100,at:d,observations:{AP:obs(1000,d)}});
 const join=stepFair(a,{AP:obs(1,d+1000),NA:obs(1000,d+1001)},d+1001);
 near(join.value,103);assert.deepEqual(join.eligible,['AP','NA']);
 const next=stepFair(join,{NA:obs(1,d+2000)},d+2000);
 near(next.value,103);assert.ok(next.targets.NA>next.appliedLogs.NA);
 const carry=stepFair(next,{NA:obs(1,d+86400000+1000)},d+86400000+1000);
 assert.ok(carry.value>103&&carry.value<=103*1.03+1e-10);
});
test('daily cap and late source no rewind',()=>{let x=start({AP:r(1000)});x=stepFair(x,{AP:r(1,t+1000)},t+1000);near(x.value,168.82*1.03);let y=stepFair(x,{AP:r(999,t+999)},t+2000);near(y.value,x.value);assert.equal(y.observations.AP.rank,1);let z=stepFair(y,{},jan+1);near(z.value,y.value)});

test('opposite equal quality moves across days reverse without arithmetic loss, including the cap and top50',()=>{
 const d=Date.UTC(2027,0,3,2),anchor=(rank,at)=>r(rank,at,159);
 for(const [from,to] of [[20,2],[51,49]]){
  let s=startFair({price:100,at:d,observations:{AP:anchor(from,d)}});
  let a=stepFair(s,{AP:anchor(to,d+1000)},d+1000);
  let b=stepFair(a,{AP:anchor(from,d+86400000+1000)},d+86400000+1000);
  near(b.value,100);assert.ok(a.value<=103+1e-10);
 }
});

test('cap remainder survives a verified next day, but a reverse rank cannot manufacture gain; no stale catch-up',()=>{
 const d=Date.UTC(2027,0,3,2),obs=(rank,at)=>r(rank,at,159);
 let s=startFair({price:100,at:d,observations:{AP:obs(1000,d)}});
 let a=stepFair(s,{AP:obs(1,d+1000)},d+1000);near(a.value,103);
 let stale=stepFair(a,{},d+86400000);near(stale.value,a.value);
 let reverse=stepFair(stale,{AP:obs(1000,d+86400000+1000)},d+86400000+1000);near(reverse.value,100);
 let carry=stepFair(stale,{AP:obs(1,d+86400000+1000)},d+86400000+1000);
 near(carry.value,103*1.03);assert.ok(carry.targets.AP>carry.appliedLogs.AP);
});

test('unchanged roster remains equivalent to original fixed-day log-anchor formula',()=>{
 const start=Date.UTC(2027,0,2,1),obs=(rank,at)=>r(rank,at,159);
 let state=startFair({price:100,at:start,observations:{AP:obs(6,start),NA:obs(24,start),EU:obs(30,start)}});
 for(let i=1;i<=600;i++){
  const at=start+i*300000,rows={};
  for(const [j,s] of ['AP','NA','EU'].entries()) if((i+j)%7!==0)
   rows[s]=obs(1+((i*17+j*31)%104),at);
  state=stepFair(JSON.parse(JSON.stringify(state)),rows,at);
  const expected=state.base*Math.exp(state.eligible.reduce((sum,s)=>sum+(state.appliedLogs[s]??0)-(state.dailyAnchors[s]??0),0)/state.eligible.length);
  near(state.value,expected);
  assert.ok(state.value<=state.base*1.03+1e-9&&state.value>=state.base/1.03-1e-9);
 }
});
