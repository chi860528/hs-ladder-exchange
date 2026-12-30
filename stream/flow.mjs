import {marketQuoteV10,sentimentEpoch} from "./sentiment.mjs";
import {entryInstrument} from "./ledger.mjs";
export const BUY_FLOW_HALF_LIFE=12*60*60*1000;
// Only completed, deduplicated recognition events from the current epoch count as genuine new flow.
// A switch or reconfirmation is not another redemption and never regenerates this factor.
export function purchaseFlow(ledger,now=Date.now()){
 const epoch=sentimentEpoch(ledger,now),accounts=new Map();let decayedLong=0,decayedInverse=0,claims=0;
 for(const e of Object.values(ledger.events||{})){
  if(e.state!=="granted"||!e.reference||e.sentimentEpoch!==epoch.id)continue;
  const at=e.fulfilledEventAt??e.fulfilledAt??e.referenceAt;if(!Number.isFinite(at)||at>now)continue;
  const units=Number.isSafeInteger(e.units)&&e.units>0?e.units:1,n=units*Math.pow(0.5,(now-at)/BUY_FLOW_HALF_LIFE),side=entryInstrument(e);
  if(side==="long")decayedLong+=n;else decayedInverse+=n;
  accounts.set(e.uid,(accounts.get(e.uid)||0)+(side==="long"?n:-n));claims++;
 }
 let net=0,gross=0;
 for(const raw of accounts.values()){const w=raw/(500+Math.abs(raw));net+=w;gross+=Math.abs(w)}
 const adjustment=0.01*net/(2+gross);
 return {decayedLong,decayedInverse,net,gross,accounts:accounts.size,claims,adjustment,halfLifeMs:BUY_FLOW_HALF_LIFE};
}
export function marketQuoteV11(ledger,q,now=Date.now()){
 const base=marketQuoteV10(ledger,q,now),flow=purchaseFlow(ledger,now);
 const stanceAdjustment=base.crowd.adjustment*0.8,adjustment=stanceAdjustment+flow.adjustment;
 return {...base,model:"v11",price:base.fundamental*(1+adjustment),crowd:{...base.crowd,adjustment,stanceAdjustment,flowAdjustment:flow.adjustment,flow}};
}
