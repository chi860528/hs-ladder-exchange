import {sentimentAccounts} from "./sentiment-model.mjs";
import {EPS} from "./quote.mjs";
const dir=v=>v>EPS?1:v< -EPS?-1:0;
// The audience gauge is anonymous. Account-score snapshots stay local and are not in the public points API.
export function projectBreadth(ledger,state,now=Date.now(),view=sentimentAccounts(ledger,now)){
 const {epoch,accounts}=view,scores=Object.create(null);let bull=0,bear=0,neutral=0;
 for(const a of accounts.values())if(a.active){let v=a.longRatio-a.inverseRatio;scores[a.uid]=v;const d=dir(v);if(d>0)bull++;else if(d<0)bear++;else neutral++}
 const sameEpoch=state.breadthEpoch===epoch.id,prior=sameEpoch?state.breadthScores||{}:{};
 let advances=0,declines=0;const ids=new Set([...Object.keys(prior),...Object.keys(scores)]);
 for(const uid of ids){const d=(scores[uid]||0)-(prior[uid]||0);const sign=dir(d);if(sign>0)advances++;else if(sign<0)declines++}
 const line=sameEpoch?(state.breadthLine||0)+advances-declines:0;
 const changed=!sameEpoch||advances>0||declines>0||Object.keys(scores).length!==Object.keys(prior).length;
 // First observed point of a new epoch establishes zero, not a fabricated pre-observation path.
 return {scores,epoch:epoch.id,line,changed,summary:{epochId:epoch.id,bull,bear,neutral,active:bull+bear+neutral,all:accounts.size,advances:sameEpoch?advances:0,declines:sameEpoch?declines:0,line}};
}
export function priceBreadth(point,prev,oldLine=0){
 if(!prev||prev.marketModel!==point.marketModel||prev.season!==point.season||prev.seriesId!==point.seriesId||![prev.long,prev.inverse,point.long,point.inverse].every(Number.isFinite))return {line:0,advances:0,declines:0,unchanged:0,comparable:false};
 const changes=[point.long-prev.long,point.inverse-prev.inverse].map(dir),advances=changes.filter(x=>x>0).length,declines=changes.filter(x=>x<0).length;
 return {line:oldLine+advances-declines,advances,declines,unchanged:2-advances-declines,comparable:true};
}
