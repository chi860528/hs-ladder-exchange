import {entryInstrument} from "./ledger-core.mjs";
import {marketQuoteV10} from "./sentiment-model.mjs";
import {sentimentEpoch} from "./sentiment-ledger.mjs";
import {MAX_PREMIUM,computeFlowPressure,calibratedPremium} from "./flow-pricing.mjs";
export {MAX_PREMIUM,ACCOUNT_SCALE,MARKET_BUFFER,calibratedPremium} from "./flow-pricing.mjs";

// A claim contributes once; a switch changes exposure by twice its quantity.
// Both use the current weekly/manual epoch, not stance votes.
export function collectEpochFlow(ledger,epochId,now){
 const accounts=new Map();
 let buyLong=0,buyInverse=0,moveLong=0,moveInverse=0,claims=0,switches=0;
 const add=(uid,raw)=>accounts.set(uid,(accounts.get(uid)||0)+raw);
 for(const e of Object.values(ledger.events||{})){
  const at=e.referenceAt??e.fulfilledAt??e.fulfilledEventAt;
  if(e.state!=="granted"||!e.reference||e.sentimentEpoch!==epochId||!Number.isFinite(at)||at>now||!Number.isSafeInteger(e.units)||e.units<=0)continue;
  const long=entryInstrument(e)==="long";if(long)buyLong+=e.units;else buyInverse+=e.units;
  add(e.uid,long?e.units:-e.units);claims++;
 }
 const ids=new Set();
 for(const s of ledger.switches||[]){
  if(s.sentimentEpoch!==epochId||!Number.isFinite(s.at)||s.at>now||!Number.isSafeInteger(s.units)||s.units<=0||!["long","inverse"].includes(s.to)||!["long","inverse"].includes(s.from)||s.from===s.to||ids.has(s.id))continue;
  ids.add(s.id);const long=s.to==="long";if(long)moveLong+=s.units;else moveInverse+=s.units;
  add(s.uid,(long?2:-2)*s.units);switches++;
 }
 return {buyLong,buyInverse,moveLong,moveInverse,claims,switches,accounts};
}

export function directionalFlow(ledger,now=Date.now(),epochId=sentimentEpoch(ledger,now).id){
 const {accounts,...counts}=collectEpochFlow(ledger,epochId,now);
 const {buyLong,buyInverse,moveLong,moveInverse}=counts;
 return {epochId,...counts,accounts:accounts.size,buyNet:buyLong-buyInverse,switchNet:2*(moveLong-moveInverse),...computeFlowPressure(accounts)};
}

// Keep positional calibration compatible; the projector may supply the flow it
// just computed for this exact ledger and time. No cross-event cache.
export function marketQuoteV22(ledger,q,now=Date.now(),cal=null,flow=directionalFlow(ledger,now),view){
 const base=marketQuoteV10(ledger,q,now,view),adjustment=calibratedPremium(flow,cal);
 return {...base,model:"v22",price:base.fundamental*(1+adjustment),crowd:{...base.crowd,adjustment,flow,pressure:flow.pressure,calibrated:cal?.epochId===flow.epochId}};
}

export function computeMigrationCalibration(flow,{lastPoint:last,currentModel,currentEpochId,existingCalibration}){
 if(currentModel==="v22")return existingCalibration??null;
 if(!last||currentEpochId!==flow.epochId||!(last.long>0)||!(last.fundamental>0))return null;
 const adjustment=last.long/last.fundamental-1;
 if(!Number.isFinite(adjustment)||Math.abs(adjustment)>=MAX_PREMIUM)return null;
 return {epochId:flow.epochId,pressure:flow.pressure,adjustment};
}
export function migrationCalibration(ledger,state,now){
 if(state.marketModel==="v22")return state.marketV22Calibration??null;
 return computeMigrationCalibration(directionalFlow(ledger,now),{
  lastPoint:state.points?.at(-1),currentModel:state.marketModel,currentEpochId:state.marketEpochId,existingCalibration:state.marketV22Calibration
 });
}
