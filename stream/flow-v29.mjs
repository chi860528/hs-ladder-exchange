import {supportSummary,combinedSupportPremium} from "./support-ledger.mjs";
// Real stock demand only. Derivative subscriptions are recorded separately and
// cannot affect their own underlying. Explicit switches involving the common
// stock affect only the actual common-stock entry/exit leg.
import {entryInstrument} from './ledger.mjs';
import {sentimentEpoch,marketQuoteV10} from './sentiment.mjs';
import {calibratedPremium,MAX_PREMIUM,ACCOUNT_SCALE,MARKET_BUFFER} from './flow-v22.mjs';
export function directionalFlowV29(ledger,now=Date.now()){
 const epoch=sentimentEpoch(ledger,now),accounts=new Map();
 const add=(uid,n)=>accounts.set(uid,(accounts.get(uid)||0)+n);
 let buyLong=0,buyInverse=0,moveLong=0,moveInverse=0,claims=0,switches=0;
 for(const e of Object.values(ledger.events||{})){
  const at=e.referenceAt??e.fulfilledAt??e.fulfilledEventAt;
  if(e.state!=='granted'||!e.reference||e.sentimentEpoch!==epoch.id||!Number.isFinite(at)||at>now||!Number.isSafeInteger(e.units)||e.units<=0)continue;
  if(entryInstrument(e)==='long'){buyLong+=e.units;add(e.uid,e.units)}else buyInverse+=e.units;
  claims++;
 }
 const ids=new Set();for(const s of ledger.switches||[]){
  if(s.sentimentEpoch!==epoch.id||!Number.isFinite(s.at)||s.at>now||!Number.isSafeInteger(s.units)||s.units<=0||!['long','inverse'].includes(s.to)||!['long','inverse'].includes(s.from)||s.from===s.to||ids.has(s.id))continue;
  ids.add(s.id);if(s.to==='long'){moveLong+=s.units;add(s.uid,s.units)}else{moveInverse+=s.units;add(s.uid,-s.units)}switches++;
 }
 let closeLong=0;for(const c of ledger.closes||[]){if(c.from==="long"&&c.sentimentEpoch===epoch.id&&Number.isFinite(c.at)&&c.at<=now&&Number.isSafeInteger(c.units)&&c.units>0&&!ids.has(c.id)){ids.add(c.id);closeLong+=c.units;add(c.uid,-c.units)}}
 let net=0,gross=0;for(const raw of accounts.values()){const w=raw/(ACCOUNT_SCALE+Math.abs(raw));net+=w;gross+=Math.abs(w)}
 return {epochId:epoch.id,buyLong,buyInverse,moveLong,moveInverse,claims,switches,accounts:accounts.size,buyNet:buyLong,closeLong,switchNet:moveLong-moveInverse,net,gross,ratio:gross?net/gross:0,pressure:net/(MARKET_BUFFER+gross),policy:'common-stock-only'};
}
export function marketQuoteV29(ledger,q,now=Date.now(),cal=null,support=null){
 const base=marketQuoteV10(ledger,q,now),flow=directionalFlowV29(ledger,now),legacyAdjustment=calibratedPremium(flow,cal),cheering=supportSummary(support,now),adjustment=combinedSupportPremium(legacyAdjustment,cheering);
 return {...base,model:'v29',price:base.fundamental*(1+adjustment),crowd:{...base.crowd,flow,pressure:flow.pressure,adjustment,calibrated:cal?.epochId===flow.epochId}};
}
export function migrationCalibrationV29(ledger,state,now){
 if(state.marketModel==='v29')return state.marketV29Calibration??null;
 const f=directionalFlowV29(ledger,now),last=state.points?.at(-1);
 if(!last||state.marketEpochId!==f.epochId||!(last.long>0)||!(last.fundamental>0))return null;
 const adjustment=last.long/last.fundamental-1;if(!Number.isFinite(adjustment)||Math.abs(adjustment)>=MAX_PREMIUM)return null;
 return {epochId:f.epochId,pressure:f.pressure,adjustment};
}
