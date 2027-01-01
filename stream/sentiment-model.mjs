import {createPositionReadModel} from "./position-read-model.mjs";
import {price} from "./quote.mjs";
import {sentimentEpoch,activatedAccountIds} from "./sentiment-ledger.mjs";
export {activatedAccountIds as activatedAccounts};
export const V10_PARAMS=Object.freeze({switchWeight:0.5,maxAdjustment:0.05,smoothingAccounts:4});
export function sentimentAccounts(ledger,now=Date.now(),readModel=createPositionReadModel(ledger)){
 const epoch=sentimentEpoch(ledger,now),activated=activatedAccountIds(ledger,now,epoch.id),accounts=new Map();
 for(const e of readModel.getLots(ledger)){
  const a=accounts.get(e.uid)||{uid:e.uid,long:0,inverse:0,weightedLong:0,weightedInverse:0};const side=e.instrument;
  a[side]+=e.units;
  // Only this epoch's recent switched lots carry the 50% weight. Earlier positions have no lingering switch penalty.
  const factor=e.source==="switch"&&e.sentimentEpoch===epoch.id?V10_PARAMS.switchWeight:1;
  a[side==="long"?"weightedLong":"weightedInverse"]+=e.units*factor;accounts.set(e.uid,a);
 }
 for(const a of accounts.values()){const total=a.long+a.inverse;a.active=activated.has(a.uid);a.longRatio=a.long/total;a.inverseRatio=a.inverse/total;a.longVote=a.active?a.weightedLong/total:0;a.inverseVote=a.active?a.weightedInverse/total:0;a.net=a.longVote-a.inverseVote}
 return {epoch,accounts};
}
export function marketQuoteV10(ledger,q,now=Date.now(),view=sentimentAccounts(ledger,now)){
 const {epoch,accounts}=view;let long=0,inverse=0,n=0;
 for(const a of accounts.values())if(a.active){long+=a.longVote;inverse+=a.inverseVote;n++}
 const net=long-inverse,ratio=n?net/n:0,adjustment=V10_PARAMS.maxAdjustment*net/(n+V10_PARAMS.smoothingAccounts),fundamental=q.fundamentalPrice??price(q.rank);
 return {model:"v10",fundamental,price:fundamental*(1+adjustment),crowd:{long,inverse,net,ratio,adjustment,accounts:n,totalAccounts:accounts.size,neutral:Math.max(0,n-long-inverse),epochId:epoch.id,epochAt:epoch.at,epochKind:epoch.kind,nextResetAt:epoch.nextAt,switchWeight:V10_PARAMS.switchWeight}};
}
