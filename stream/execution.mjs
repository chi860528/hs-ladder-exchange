import {freshQuote,quoteForInstrument,entryInstrument} from "./ledger.mjs";
import {marketQuoteV9} from "./market.mjs";
import {advanceInverse,taipeiDay} from "./inverse.mjs";
import {marketQuoteV10,sentimentEpoch} from "./sentiment.mjs";
import {projectBreadth,priceBreadth} from "./breadth.mjs";
import {marketQuoteV11,marketQuoteV12} from "./flow.mjs";
import {marketQuoteV22,migrationCalibration} from "./flow-v22.mjs";
import {marketQuoteV29,migrationCalibrationV29} from "./flow-v29.mjs";
import {prepareSeasonMarket,finishSeasonBridge,continuityView,scaleMarket} from "./continuity.mjs";
import {eventImpact} from "./market-tape.mjs";
// Project exactly the quote pair that will be published, without touching live state.
export function projectMarket(ledger,raw,previous,inverseState,{event=false,now=Date.now(),model="v9",support=null}={}){
 if(!freshQuote(raw,now))return null;
 const cycleModel=model==="v10"||model==="v11"||model==="v12"||model==="v22"||model==="v29";
 const calibration=model==="v29"?migrationCalibrationV29(ledger,inverseState,now):model==="v22"?migrationCalibration(ledger,inverseState,now):null;
 let market=model==="v29"?marketQuoteV29(ledger,raw,now,calibration,support):model==="v22"?marketQuoteV22(ledger,raw,now,calibration):model==="v12"?marketQuoteV12(ledger,raw,now):model==="v11"?marketQuoteV11(ledger,raw,now):model==="v10"?marketQuoteV10(ledger,raw,now):marketQuoteV9(ledger,raw);
 const carry=(model==="v22"||model==="v29")?prepareSeasonMarket(inverseState,market,raw.season,now):null;if(model==="v22"||model==="v29"){if(!carry)return null;market=carry.market}
 const marker=model==="v29"?"modelV29At":model==="v22"?"modelV22At":model==="v12"?"modelV12At":model==="v11"?"modelV11At":model==="v10"?"modelV10At":"modelV9At";let transitionAt=inverseState[marker];
 if(!Number.isFinite(transitionAt)&&inverseState.marketModel!==model&&inverseState.points?.length)transitionAt=now;
 if(Number.isFinite(transitionAt)){market.modelTransitionAt=transitionAt;market.modelChangedToday=taipeiDay(transitionAt)===taipeiDay(now)}
 const epochChanged=cycleModel&&inverseState.marketEpochId!==market.crowd.epochId;
 if(cycleModel){const resetAt=epochChanged?now:inverseState.marketEpochObservedAt;market.resetObservedAt=resetAt;market.resetToday=Number.isFinite(resetAt)&&taipeiDay(resetAt)===taipeiDay(now)}
 const breadth=cycleModel?projectBreadth(ledger,inverseState,now):null;
 if(breadth)market.breadth=breadth.summary;
 const same=!epochChanged&&!breadth?.changed&&previous&&!previous.isFallback&&previous.observedAt===raw.observedAt&&previous.rank===raw.rank&&previous.season===raw.season&&previous.market?.model===model&&previous.market?.price===market.price&&JSON.stringify(previous.includedRegions||[])===JSON.stringify(raw.includedRegions||[]);
 // Counts can change without moving the quote; update them, but don't manufacture a new chart point.
 if(same){if(breadth)market.priceBreadth=previous.market?.priceBreadth;return {quote:{...previous,market},state:inverseState,changed:false}}
 const state=structuredClone(inverseState);if(carry)state.continuity=carry.continuity;state.marketModel=model;if(model==="v22")state.marketV22Calibration=calibration;if(model==="v29")state.marketV29Calibration=calibration;if(Number.isFinite(transitionAt))state[marker]=transitionAt;if(cycleModel){state.marketEpochId=market.crowd.epochId;state.marketEpochObservedAt=market.resetObservedAt}
 const last=state.series?.lastAt??0,quoteAt=event?Math.max(now,last+1):Math.max(raw.observedAt,last+1);
 const quote={region:raw.region,player:raw.player,season:raw.season,rank:raw.rank,observedAt:raw.observedAt,isFallback:false,market,quoteAt,...(raw.region==="GLOBAL"?{fundamentalPrice:raw.fundamentalPrice,primaryRegion:raw.primaryRegion,includedRegions:raw.includedRegions,regionBaseAt:raw.regionBaseAt,regionBaseReason:raw.regionBaseReason}:{})};
 const prior=state.points.at(-1);quote.inverse=advanceInverse(state,quote,now,carry?.bridge);if(carry){finishSeasonBridge(state,carry.bridge,quote);quote.continuity=continuityView(state,quote.season,quote.inverse?.seriesId)}
 if(breadth){
  state.breadthEpoch=breadth.epoch;state.breadthScores=breadth.scores;state.breadthLine=breadth.line;
  const point=state.points.at(-1),pb=priceBreadth(point,prior,prior?.priceBreadth?.line||0);
  point.audienceBreadth=breadth.summary;point.priceBreadth=pb;market.priceBreadth=pb;
 }
 return {quote,state,changed:true};
}
const ref=(q,side,now)=>{const r=quoteForInstrument(q,side,now);return r?{...r,quoteAt:q.quoteAt??q.observedAt}:null};
// Mutates only a disposable proposed ledger; an actual commit persists both the proposal and projected quote.
export function completeClaim(candidate,key,live,state,now=Date.now(),model="v9",support=null){
 const e=candidate.events[key];if(e?.state!=="awaiting_quote")return null;
 const side=entryInstrument(e),before=ref(live,side,now);if(!before)return null;
 const beforeMarket=model==="v29"?scaleMarket(marketQuoteV29(candidate,live,now,state.marketV29Calibration,support),state,live.season):model==="v22"?scaleMarket(marketQuoteV22(candidate,live,now,state.marketV22Calibration),state,live.season):model==="v12"?marketQuoteV12(candidate,live,now):null;
 e.state="granted";e.reference=before;if(model==="v10"||model==="v11"||model==="v12"||model==="v22"||model==="v29")e.sentimentEpoch=sentimentEpoch(candidate,Math.min(now,e.fulfilledEventAt??e.fulfilledAt??now)).id;
 let projected=projectMarket(candidate,live,live,state,{event:true,now,model,support});
 const after=projected&&ref(projected.quote,side,now);
 if(!after){e.state="awaiting_quote";e.reference=null;delete e.sentimentEpoch;return null}
 e.reference=after;e.executionBasis="afterImpact";e.referenceAt=now;if(beforeMarket)e.impact=eventImpact(beforeMarket,projected.quote);return projected;
}
export function executeSwitch(candidate,sw,live,state,now=Date.now(),model="v9",support=null){
 const beforeMarket=model==="v29"?scaleMarket(marketQuoteV29(candidate,live,now,state.marketV29Calibration,support),state,live.season):model==="v22"?scaleMarket(marketQuoteV22(candidate,live,now,state.marketV22Calibration),state,live.season):model==="v12"?marketQuoteV12(candidate,live,now):null;
 if(model==="v10"||model==="v11"||model==="v12"||model==="v22"||model==="v29")sw.sentimentEpoch=sentimentEpoch(candidate,now).id;(candidate.switches??=[]).push(sw);const projected=projectMarket(candidate,live,live,state,{event:true,now,model,support});
 const after=projected&&ref(projected.quote,sw.to,now);
 if(!after)throw Error("人氣反映後新方向無有效行情，換邊尚未執行。請稍後再試。");
 sw.reference=after;sw.executionBasis="afterImpact";sw.referenceAt=now;if(beforeMarket)sw.impact=eventImpact(beforeMarket,projected.quote);return projected;
}
