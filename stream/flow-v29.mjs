import {supportSummary,combinedSupportPremium} from "./support-ledger.mjs";
// Real stock demand only. Derivative subscriptions are recorded separately and
// cannot affect their own underlying. Explicit switches involving the common
// stock affect only the actual common-stock entry/exit leg.
import {entryInstrument} from './ledger-core.mjs';
import {price as ladderPrice} from './quote.mjs';
import {sentimentEpoch} from './sentiment-ledger.mjs';
import {marketQuoteV10} from './sentiment-model.mjs';
import {calibrationAtClose,calibratedPremium,MAX_PREMIUM,computeFlowPressure} from './flow-pricing.mjs';
import {localDay as taipeiDay} from './time.mjs';
export const DAILY_POPULARITY_LIMIT=.05;
const positive=n=>Number.isFinite(n)&&n>0,clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const finiteBase=b=>b&&Number.isSafeInteger(b.season)&&Number.isSafeInteger(b.day)&&positive(b.at)&&positive(b.price)&&positive(b.fundamental);
export function directionalFlowV29(ledger,now=Date.now(),epochId=sentimentEpoch(ledger,now).id){
 const accounts=new Map();
 const add=(uid,n)=>accounts.set(uid,(accounts.get(uid)||0)+n);
 let buyLong=0,buyInverse=0,moveLong=0,moveInverse=0,claims=0,switches=0;
 for(const e of Object.values(ledger.events||{})){
  const at=e.referenceAt??e.fulfilledAt??e.fulfilledEventAt;
  if(e.state!=='granted'||!e.reference||e.sentimentEpoch!==epochId||!Number.isFinite(at)||at>now||!Number.isSafeInteger(e.units)||e.units<=0)continue;
  if(entryInstrument(e)==='long'){buyLong+=e.units;add(e.uid,e.units)}else buyInverse+=e.units;
  claims++;
 }
 const ids=new Set();for(const s of ledger.switches||[]){
  if(s.sentimentEpoch!==epochId||!Number.isFinite(s.at)||s.at>now||!Number.isSafeInteger(s.units)||s.units<=0||!['long','inverse'].includes(s.to)||!['long','inverse'].includes(s.from)||s.from===s.to||ids.has(s.id))continue;
  ids.add(s.id);if(s.to==='long'){moveLong+=s.units;add(s.uid,s.units)}else{moveInverse+=s.units;add(s.uid,-s.units)}switches++;
 }
 let closeLong=0;for(const c of ledger.closes||[]){if(c.from==="long"&&c.sentimentEpoch===epochId&&Number.isFinite(c.at)&&c.at<=now&&Number.isSafeInteger(c.units)&&c.units>0&&!ids.has(c.id)){ids.add(c.id);closeLong+=c.units;add(c.uid,-c.units)}}
 return {epochId,buyLong,buyInverse,moveLong,moveInverse,claims,switches,accounts:accounts.size,buyNet:buyLong,closeLong,switchNet:moveLong-moveInverse,...computeFlowPressure(accounts),policy:'common-stock-only'};
}
export function marketQuoteV29(ledger,q,now=Date.now(),cal=null,support=null,flow=directionalFlowV29(ledger,now),view){
 const base=marketQuoteV10(ledger,q,now,view),legacyAdjustment=calibratedPremium(flow,cal),cheering=supportSummary(support,now),adjustment=combinedSupportPremium(legacyAdjustment,cheering);
 return {...base,model:'v29',price:base.fundamental*(1+adjustment),crowd:{...base.crowd,flow,pressure:flow.pressure,adjustment,calibrated:cal?.epochId===flow.epochId}};
}
// Daily attribution is additive in the previous actual price:
// popularity = P/P0 - F/F0, where F is the ranking-only fundamental.
// Use the SAME verified prior-session anchor throughout a Taipei day. Never
// apply +/-5% separately to each event, or to the ranking return itself.
export function limitDailyPopularity(market,state,season,quoteAt,rawQuote=null){
 const F=market.fundamental,P=market.price,day=taipeiDay(quoteAt),s=state.series,points=state.points||[];
 if(!positive(F)||!positive(P)||!positive(quoteAt))return {market,dailyBase:null};
 const raw=P/F-1,ap=Math.max(-MAX_PREMIUM,Math.min(MAX_PREMIUM,raw));
 const freshBasis=!s||s.season!==season||s.day!==day&&(day-s.day>1||!positive(s.lastPrice));
 let base=null,anchorMissing=false;
 if(freshBasis){
  // A new season or missing day has no comparable prior quote. Start from the
  // actual first observation (which season continuity may already have bridged).
  // The one explicitly verified historical seed used by inverse.mjs is safe.
  const seedAt=Date.parse("2026-12-29T23:50:17+08:00");
  const historical=!s&&season===158&&day===taipeiDay(seedAt)+1&&(rawQuote?.region==="AP"||rawQuote?.primaryRegion==="AP");
  base=historical?{season,day,at:seedAt,price:ladderPrice(21),fundamental:ladderPrice(21)}:{season,day,at:quoteAt,price:ap===raw?P:F*(1+ap),fundamental:F};
 }else{
  const at=s.day===day?s.baseAt:s.lastAt,b=state.marketV29DailyBase;
  if(finiteBase(b)&&b.season===season&&b.day===day&&b.at===at)base=b;
  else {
   const p=points.find(x=>x.t===at&&x.season===season&&positive(x.long)&&positive(x.fundamental));
   if(p)base={season,day,at,price:p.long,fundamental:p.fundamental};
   else if(season===158&&at===Date.parse("2026-12-29T23:50:17+08:00")&&s.baseRank===21&&positive(s.baseLong))base={season,day,at,price:s.baseLong,fundamental:s.baseLong};
   else anchorMissing=true;
  }
 }
 let applied=ap,direction=null;
 if(base){
  const prior=base.price/base.fundamental-1,band=DAILY_POPULARITY_LIMIT*base.price/F,lo=Math.max(-MAX_PREMIUM,prior-band),hi=Math.min(MAX_PREMIUM,prior+band);
  if(lo<=hi){applied=clamp(ap,lo,hi);direction=ap>hi?"upper":ap<lo?"lower":null}
  else{
   // This cannot occur for a validated V29 prior premium. Do not invent
   // a new anchor for a corrupt/unsupported archive; keep the safe absolute cap.
   anchorMissing=true;base=null;
  }
 }
 if(anchorMissing){
  // Very old/pruned data might lack the original day's fundamental. Freeze
  // the last observed premium when available; ranking updates remain uncapped.
  const p=points.at(-1);
  applied=p?.season===season&&positive(p.long)&&positive(p.fundamental)?clamp(p.long/p.fundamental-1,-MAX_PREMIUM,MAX_PREMIUM):0;
 }
 const price=applied===raw?P:F*(1+applied),dailyContribution=base?price/base.price-F/base.fundamental:null;
 if(dailyContribution!==null&&Math.abs(dailyContribution)>=DAILY_POPULARITY_LIMIT-1e-10)direction=dailyContribution>0?"upper":"lower";
 return {market:{...market,price,crowd:{...market.crowd,adjustment:applied,popularityLimit:{limit:DAILY_POPULARITY_LIMIT,rawAdjustment:ap,appliedAdjustment:applied,dailyContribution,baseAt:base?.at??null,baseFundamental:base?.fundamental??null,basePrice:base?.price??null,season,day,direction,status:anchorMissing?"anchor-missing":direction??"open"}}},dailyBase:base};
}
export function migrationCalibrationV29(ledger,state,now,flow){
 if(state.marketModel==='v29')return state.marketV29Calibration??null;
 return calibrationAtClose(flow??directionalFlowV29(ledger,now),state.points?.at(-1),state.marketEpochId);
}
