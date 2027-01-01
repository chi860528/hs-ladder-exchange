import {freshQuote} from "./quote.mjs";
import {advanceInverse,taipeiDay} from "./inverse.mjs";
import {projectBreadth,priceBreadth} from "./breadth.mjs";
import {prepareSeasonMarket,finishSeasonBridge} from "./season-bridge.mjs";
import {continuityView} from "./continuity-schema.mjs";
import {modelSpec,quoteTimestamp} from "./model-registry.mjs";
import {sentimentAccounts} from "./sentiment-model.mjs";
import {isQuoteUnchanged,buildQuotePayload} from "./quote-diff.mjs";

function attachCycleMetadata(market,inverseState,spec,model,now){
 const next={...market};
 let transitionAt=inverseState[spec.marker];
 if(!Number.isFinite(transitionAt)&&inverseState.marketModel!==model&&inverseState.points?.length)transitionAt=now;
 if(Number.isFinite(transitionAt)){
  next.modelTransitionAt=transitionAt;next.modelChangedToday=taipeiDay(transitionAt)===taipeiDay(now);
 }
 const epochChanged=spec.cycle&&inverseState.marketEpochId!==next.crowd.epochId;
 if(spec.cycle){
  const resetAt=epochChanged?now:inverseState.marketEpochObservedAt;
  next.resetObservedAt=resetAt;next.resetToday=Number.isFinite(resetAt)&&taipeiDay(resetAt)===taipeiDay(now);
 }
 return {market:next,transitionAt,epochChanged};
}

// Only the private draft receives persisted projection metadata; breadth
// metadata is attached after the inverse point exists.
function commitStateSnapshot(inverseState,{carry,model,spec,calibration,limited,transitionAt,market}){
 const state=structuredClone(inverseState);
 if(carry)state.continuity=carry.continuity;
 state.marketModel=model;
 if(spec.calibrationField)state[spec.calibrationField]=calibration;
 if(spec.dailyBaseField)state[spec.dailyBaseField]=limited.dailyBase;
 if(Number.isFinite(transitionAt))state[spec.marker]=transitionAt;
 if(spec.cycle){state.marketEpochId=market.crowd.epochId;state.marketEpochObservedAt=market.resetObservedAt}
 return state;
}
function commitBreadth(state,market,breadth,prior){
 state.breadthEpoch=breadth.epoch;state.breadthScores=breadth.scores;state.breadthLine=breadth.line;
 const point=state.points.at(-1),pb=priceBreadth(point,prior,prior?.priceBreadth?.line||0);
 point.audienceBreadth=breadth.summary;point.priceBreadth=pb;market.priceBreadth=pb;
}

// Project the exact quote pair that will be published, without touching live state.
export function projectMarket(ledger,raw,previous,inverseState,{event=false,now=Date.now(),model="v9",support=null}={}){
 if(!freshQuote(raw,now))return null;
 const spec=modelSpec(model),view=spec.cycle?sentimentAccounts(ledger,now):null,projection=spec.project(ledger,raw,inverseState,now,view,support);
 const carry=spec.bridge?prepareSeasonMarket({continuity:inverseState.continuity,lastPoint:inverseState.points?.at(-1)},projection.market,raw.season,now):null;
 if(spec.bridge&&!carry)return null;
 const quoteAt=quoteTimestamp(inverseState,raw,event,now);
 const scaled=carry?carry.market:projection.market;
 const limited=spec.limit?.(scaled,inverseState,raw.season,quoteAt,raw);
 const {market,transitionAt,epochChanged}=attachCycleMetadata(limited?.market??scaled,inverseState,spec,model,now);
 const breadth=spec.cycle?projectBreadth(ledger,inverseState,now,view):null;
 if(breadth)market.breadth=breadth.summary;
 if(isQuoteUnchanged(previous,raw,market,model,{epochChanged,breadthChanged:breadth?.changed})){
  // Update counts without inventing a new chart point.
  if(breadth)market.priceBreadth=previous.market?.priceBreadth;
  // Without a new quote at midnight the displayed cap belongs to the retained day.
  if(limited&&taipeiDay(previous.quoteAt??previous.observedAt)!==taipeiDay(quoteAt)&&previous.market?.crowd?.popularityLimit){
   market.crowd.popularityLimit=previous.market.crowd.popularityLimit;
  }
  return {quote:{...previous,market},state:inverseState,changed:false};
 }
 const state=commitStateSnapshot(inverseState,{carry,model,spec,calibration:projection.calibration,limited,transitionAt,market});
 const quote=buildQuotePayload(raw,market,quoteAt),prior=state.points.at(-1);
 quote.inverse=advanceInverse(state,quote,now,carry?.bridge);
 if(carry){
  state.continuity=finishSeasonBridge(state.continuity,carry.bridge,quote);
  quote.continuity=continuityView(state.continuity,quote.season,quote.inverse?.seriesId);
 }
 if(breadth)commitBreadth(state,market,breadth,prior);
 return {quote,state,changed:true};
}
