import {marketQuoteV10} from "./sentiment-model.mjs";
import {sentimentEpoch} from "./sentiment-ledger.mjs";
import {entryInstrument,entryUnits} from "./ledger-core.mjs";
import {computeFlowPressure,halfLifeDecay,MARKET_BUFFER} from "./flow-pricing.mjs";
export const BUY_FLOW_HALF_LIFE=12*60*60*1000;
const BUY_WEIGHT=.01,SWITCH_WEIGHT=.005;
// Only completed, deduplicated recognition events from the current epoch count as genuine new flow.
// A switch or reconfirmation is not another redemption and never regenerates this factor.
export function purchaseFlow(ledger,now=Date.now(),epochId=sentimentEpoch(ledger,now).id){
 const accounts=new Map();let decayedLong=0,decayedInverse=0,claims=0;
 for(const e of Object.values(ledger.events||{})){
  if(e.state!=="granted"||!e.reference||e.sentimentEpoch!==epochId)continue;
  const at=e.fulfilledEventAt??e.fulfilledAt??e.referenceAt;if(!Number.isFinite(at)||at>now)continue;
  const units=entryUnits(e),n=halfLifeDecay(units,now-at,BUY_FLOW_HALF_LIFE),side=entryInstrument(e);
  if(side==="long")decayedLong+=n;else decayedInverse+=n;
  accounts.set(e.uid,(accounts.get(e.uid)||0)+(side==="long"?n:-n));claims++;
 }
 const {net,gross}=computeFlowPressure(accounts);
 const adjustment=BUY_WEIGHT*net/(MARKET_BUFFER+gross);
 return {decayedLong,decayedInverse,net,gross,accounts:accounts.size,claims,adjustment,halfLifeMs:BUY_FLOW_HALF_LIFE};
}
export function marketQuoteV11(ledger,q,now=Date.now(),view){
 const base=marketQuoteV10(ledger,q,now,view),flow=purchaseFlow(ledger,now,base.crowd.epochId);
 const stanceAdjustment=base.crowd.adjustment*0.8,adjustment=stanceAdjustment+flow.adjustment;
 return {...base,model:"v11",price:base.fundamental*(1+adjustment),crowd:{...base.crowd,adjustment,stanceAdjustment,flowAdjustment:flow.adjustment,flow}};
}
// Net switched quantities from this epoch, not gross switch turnover. A later equal reversal cancels exactly.
export function switchFlow(ledger,now=Date.now(),epochId=sentimentEpoch(ledger,now).id){
 const accounts=new Map();let movedLong=0,movedInverse=0,operations=0;
 for(const s of ledger.switches||[]){
  if(s.sentimentEpoch!==epochId||!Number.isFinite(s.at)||s.at>now||!Number.isSafeInteger(s.units)||s.units<=0)continue;
  if(s.to==="long")movedLong+=s.units;else movedInverse+=s.units;
  accounts.set(s.uid,(accounts.get(s.uid)||0)+(s.to==="long"?s.units:-s.units));operations++;
 }
 const {net,gross}=computeFlowPressure(accounts);
 return {movedLong,movedInverse,net,gross,accounts:accounts.size,operations,adjustment:SWITCH_WEIGHT*net/(MARKET_BUFFER+gross)};
}
export function marketQuoteV12(ledger,q,now=Date.now(),view){
 const base=marketQuoteV10(ledger,q,now,view),flow=purchaseFlow(ledger,now,base.crowd.epochId),sw=switchFlow(ledger,now,base.crowd.epochId);
 const stanceAdjustment=base.crowd.adjustment*0.7,adjustment=stanceAdjustment+flow.adjustment+sw.adjustment;
 return {...base,model:"v12",price:base.fundamental*(1+adjustment),crowd:{...base.crowd,adjustment,stanceAdjustment,flowAdjustment:flow.adjustment,switchAdjustment:sw.adjustment,flow,switchFlow:sw}};
}
