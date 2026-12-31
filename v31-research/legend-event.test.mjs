import assert from 'node:assert/strict';
import test from 'node:test';
import {newLegendSeason,observeLegend,totalLegendBonus} from './legend-event.mjs';
const t=Date.parse('2027-02-01T05:00:00+08:00');
const o=(server,rank,at,season=160,identityConfirmed=true)=>({server,rank,at,season,identityConfirmed});
test('single and triple servers have equal maximum milestone return, independent of initial rank',()=>{
 for(const roster of [['AP'],['AP','NA','EU']]){
  let s=newLegendSeason(160,roster);
  for(const [i,k] of roster.entries()){const tt=t+i*600001;let a=observeLegend(s,o(k,i?200:1,tt));assert.equal(a.awardLog,0);a=observeLegend(a.state,o(k,77,tt+300000));assert.ok(a.awardLog>0);s=a.state;}
  assert.ok(Math.abs(totalLegendBonus(s)-.003)<1e-12);
 }
});
test('same timestamp, stale season, unknown identity, new server and re-entry award nothing',()=>{
 let s=newLegendSeason(160,['AP']);const a=observeLegend(s,o('AP',12,t));s=a.state;
 for(const x of [o('AP',12,t),o('AP',12,t+1,159),o('AP',12,t+2,160,false),o('NA',22,t+3)])assert.equal(observeLegend(s,x).awardLog,0);
 const good=observeLegend(s,o('AP',15,t+300000));s=JSON.parse(JSON.stringify(good.state));assert.ok(good.awardLog>0);
 assert.equal(observeLegend(s,o('AP',1,t+600000)).awardLog,0);
 assert.equal(observeLegend(s,o('AP',1,t+700000,161)).awardLog,0);
});
test('long observation gap restarts confirmation, no fabricated milestone',()=>{
 let s=newLegendSeason(160,['AP']);s=observeLegend(s,o('AP',99,t)).state;
 let b=observeLegend(s,o('AP',15,t+31*60000));assert.equal(b.awardLog,0);b=observeLegend(b.state,o('AP',14,t+36*60000));assert.ok(b.awardLog>0);
});
