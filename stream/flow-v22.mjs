import {entryInstrument} from "./ledger.mjs";
import {marketQuoteV10,sentimentEpoch} from "./sentiment.mjs";
export const MAX_PREMIUM=.05, ACCOUNT_SCALE=500, MARKET_BUFFER=2;
// Each completed claim contributes exactly one signed quantity. A same-account
// transfer changes exposure by twice its quantity (sell then buy), logged once.
// Both are counted within the same weekly/manual epoch, not again as stance votes.
export function directionalFlow(ledger,now=Date.now()){
 const epoch=sentimentEpoch(ledger,now),accounts=new Map();
 let buyLong=0,buyInverse=0,moveLong=0,moveInverse=0,claims=0,switches=0;
 const add=(uid,raw)=>accounts.set(uid,(accounts.get(uid)||0)+raw);
 for(const e of Object.values(ledger.events||{})){
  const at=e.referenceAt??e.fulfilledAt??e.fulfilledEventAt;
  if(e.state!=="granted"||!e.reference||e.sentimentEpoch!==epoch.id||!Number.isFinite(at)||at>now||!Number.isSafeInteger(e.units)||e.units<=0)continue;
  const long=entryInstrument(e)==="long";if(long)buyLong+=e.units;else buyInverse+=e.units;
  add(e.uid,long?e.units:-e.units);claims++;
 }
 const ids=new Set();
 for(const s of ledger.switches||[]){
  if(s.sentimentEpoch!==epoch.id||!Number.isFinite(s.at)||s.at>now||!Number.isSafeInteger(s.units)||s.units<=0||!["long","inverse"].includes(s.to)||!["long","inverse"].includes(s.from)||s.from===s.to||ids.has(s.id))continue;
  ids.add(s.id);const long=s.to==="long";if(long)moveLong+=s.units;else moveInverse+=s.units;
  add(s.uid,(long?2:-2)*s.units);switches++;
 }
 let net=0,gross=0;
 for(const raw of accounts.values()){const w=raw/(ACCOUNT_SCALE+Math.abs(raw));net+=w;gross+=Math.abs(w)}
 return {epochId:epoch.id,buyLong,buyInverse,moveLong,moveInverse,claims,switches,accounts:accounts.size,
  buyNet:buyLong-buyInverse,switchNet:2*(moveLong-moveInverse),net,gross,ratio:gross?net/gross:0,pressure:net/(MARKET_BUFFER+gross)};
}
// On upgrade only, preserve the old premium at the current flow reading.
// Continuous monotonic piecewise-linear mapping to the same +/-5% endpoints;
// calibration expires automatically at the next weekly/manual reset.
export function calibratedPremium(flow,cal){
 const p=flow.pressure;
 if(!cal||cal.epochId!==flow.epochId||!Number.isFinite(cal.pressure)||Math.abs(cal.pressure)>=1||!Number.isFinite(cal.adjustment)||Math.abs(cal.adjustment)>=MAX_PREMIUM)return MAX_PREMIUM*p;
 const a=cal.pressure,b=cal.adjustment;
 return p>=a?b+(MAX_PREMIUM-b)*(p-a)/(1-a):b+(b+MAX_PREMIUM)*(p-a)/(1+a);
}
export function marketQuoteV22(ledger,q,now=Date.now(),cal=null){
 const base=marketQuoteV10(ledger,q,now),flow=directionalFlow(ledger,now),adjustment=calibratedPremium(flow,cal);
 return {...base,model:"v22",price:base.fundamental*(1+adjustment),crowd:{...base.crowd,adjustment,flow,pressure:flow.pressure,calibrated:cal?.epochId===flow.epochId}};
}
export function migrationCalibration(ledger,inverseState,now){
 if(inverseState.marketModel==="v22")return inverseState.marketV22Calibration??null;
 const f=directionalFlow(ledger,now),last=inverseState.points?.at(-1);
 if(!last||inverseState.marketEpochId!==f.epochId||!(last.long>0)||!(last.fundamental>0))return null;
 const adjustment=last.long/last.fundamental-1;
 if(!Number.isFinite(adjustment)||Math.abs(adjustment)>=MAX_PREMIUM)return null;
 return {epochId:f.epochId,pressure:f.pressure,adjustment};
}
