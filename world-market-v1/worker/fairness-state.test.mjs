import test from 'node:test';
import assert from 'node:assert/strict';
import {startFair,stepFair,continuityDivisor} from './fairness-state.mjs';
const t=Date.UTC(2026,11,31,14,0),jan=Date.UTC(2026,11,31,16,0);
const r=(rank,at=t,season=158)=>({rank,at,season});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
const start=(o,price=168.82)=>startFair({price,at:t,observations:o});
test('same rank price and index preserved on bridge',()=>{let s=start({AP:r(20),NA:r(1000)});let x=stepFair(s,{AP:r(20,t+1),NA:r(1000,t+1)},t+1);near(x.value,s.value);near(2800/continuityDivisor(2800,10005.5),10005.5)});
test('new season missing, first new rank no jump; subsequent improvement moves',()=>{let s=start({AP:r(20),NA:r(1000)});let x=stepFair(s,{},jan+1);near(x.value,s.value);x=stepFair(x,{AP:r(200,jan+2000,159)},jan+2000);near(x.value,s.value);x=stepFair(x,{AP:r(100,jan+3000,159)},jan+3000);assert.ok(x.value>s.value);assert.deepEqual(x.eligible,['AP','NA']);let y=stepFair(x,{NA:r(2,jan+4000,159)},jan+4000);near(x.value,y.value)});
test('oscillation no tick compounding, missing carry, restart persistence',()=>{let s=start({AP:r(51)});s=stepFair(s,{AP:r(51,jan+1,159)},jan+1);for(let i=2;i<200;i++){s=stepFair(JSON.parse(JSON.stringify(s)),{AP:r(i%2===0?49:51,jan+i,159)},jan+i)}near(s.value,168.82);let x=stepFair(s,{AP:r(49,jan+201,159)},jan+201);assert.ok(x.value>s.value);near(stepFair(x,{},jan+202).value,x.value)});
test('single server full weighting; new region does not dilute until next month',()=>{let a=start({AP:r(20)}),b=start({AP:r(20),NA:r(1000)});a=stepFair(a,{AP:r(2,t+1000),NA:r(1000,t+1000)},t+1000);b=stepFair(b,{AP:r(2,t+1000),NA:r(1000,t+1000)},t+1000);near(Math.log(a.value/168.82),2*Math.log(b.value/168.82));assert.deepEqual(a.eligible,['AP']);a=stepFair(a,{},jan+1);assert.deepEqual(a.eligible,['AP','NA']);near(a.value,168.82*1.03)});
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
