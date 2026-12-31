import {readFileSync,writeFileSync} from 'node:fs';
import {dayReturn} from './fairness-proposal.mjs';
import {initialize,advance,publicSummary} from './engine.mjs';
const seed=JSON.parse(readFileSync('data/seed.json')),live=JSON.parse(readFileSync('data/first-snapshot.json')),old=publicSummary(seed,advance(seed,initialize(seed),live.raw,live.linked,live.at));
const members=seed.members.filter(x=>x.type==='rank'),rows=[];
for(const s of members){
 const servers=['AP','NA','EU'].filter(r=>Number.isInteger(s.ranks[r])),a={},b={};
 for(const r of servers){
  a[r]={rank:s.ranks[r],season:seed.season};
  const found=live.raw[r].rows.filter(x=>x.name===s.lookup);
  const chosen=s.identityPolicy?r==='AP'?found.filter(x=>Math.abs(x.rank-s.ranks[r])<=Math.max(5,Math.ceil(s.ranks[r]*.2))):[]:found;
  if(chosen.length===1)b[r]={rank:chosen[0].rank,season:live.raw[r].season};
 }
 const oldPct=old.members.find(x=>x.id===s.id).pct;
 const fair=dayReturn(servers,a,b);
 // Counterfactual premium illustrates new rule only, not December official qualification.
 const hypothetical=dayReturn(servers,a,b,{qualifying:true});
 rows.push({name:s.name,market:s.market,servers,oldPct,newPct:fair.return*100,top50ScenarioPct:hypothetical.return*100});
}
const group=Object.keys(seed.markets).map(k=>{const g=rows.filter(r=>r.market===k),mean=f=>g.reduce((sum,r)=>sum+r[f],0)/g.length;return {market:seed.markets[k],rankOnlyCount:g.length,oldAverage:mean('oldPct'),qualityAverage:mean('newPct'),qualificationScenarioAverage:mean('top50ScenarioPct'),largestOldMove:g.reduce((a,b)=>Math.abs(a.oldPct)>Math.abs(b.oldPct)?a:b),largestNewMove:g.reduce((a,b)=>Math.abs(a.newPct)>Math.abs(b.newPct)?a:b)}});
writeFileSync('data/fairness-replay-private.json',JSON.stringify({asOf:live.at,baseAt:seed.baseAt,qualificationScenario:'hypothetical only, actual December 2026 is not 2027 qualifying period',group,rows},null,2));
console.log(JSON.stringify(group.map(g=>({market:g.market,n:g.rankOnlyCount,old:g.oldAverage.toFixed(3),fair:g.qualityAverage.toFixed(3),hypothetical:g.qualificationScenarioAverage.toFixed(3),maxOld:[g.largestOldMove.name,g.largestOldMove.oldPct.toFixed(2)],maxFair:[g.largestNewMove.name,g.largestNewMove.newPct.toFixed(2)]})),null,2));
